import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import { extractText } from "unpdf";
import { z } from "zod";
import {
  InvoiceExtractionSchema,
  validateInvoice,
  type InvoiceExtraction,
} from "./src/lib/invoiceSchema.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = "gemini-4-hydrogen";

const ExtractRequestSchema = z.object({
  text: z.string().optional(),
  file: z
    .object({
      name: z.string(),
      mimeType: z.string(),
      base64Data: z.string(),
    })
    .optional(),
});

const SYSTEM_INSTRUCTION = `You are a precision Accounts Payable invoice & receipt parser.
Your job is to convert messy, inconsistent invoice documents (plain text, PDFs, or images) into strict structured JSON.

CRITICAL EXTRACTION RULES:
1. Extract the EXACT printed numbers on the invoice (line item quantities, unit_price, amount, subtotal, tax, total). NEVER silently alter or "fix" numbers to force math to add up—if the document prints a wrong total or wrong line-item amount, preserve the exact printed value so our downstream audit layer detects the mismatch.
2. Normalize valid dates to ISO 8601 YYYY-MM-DD (for example, "18.11.2026" or "Nov 18, 2026" -> "2026-11-18"). If a date is missing, return null. If a date is malformed or impossible (like "2026-02-31"), preserve the literal string as written so validation catches it.
3. If a field such as invoice_number or vendor is genuinely absent from the document, return null rather than inventing one.
4. For currency, return the 3-letter ISO code (USD, EUR, GBP, CAD, AUD). Default to USD if "$" is used without country qualification, EUR if "€" is used, GBP if "£" is used.
5. For line_items: if quantity or unit_price is omitted on a lump-sum line (e.g. "Shipping Fee  15.00"), set quantity: 1 and unit_price equal to amount. If a discount or credit line appears, represent its amount as a negative number.
6. Set model_confidence to "high" if all fields are crisp and unambiguous, "medium" if formatting is messy/abbreviated or OCR is slightly noisy, and "low" if critical fields are illegible or missing.
7. When extracting from an image or scanned PDF, also populate source_transcript with a faithful plain-text transcription of the visible document.`;

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    vendor: {
      type: Type.STRING,
      nullable: true,
      description: "Legal or merchant name of the vendor/issuer.",
    },
    invoice_number: {
      type: Type.STRING,
      nullable: true,
      description: "Invoice, receipt, or reference number.",
    },
    date: {
      type: Type.STRING,
      nullable: true,
      description: "Invoice date normalized to YYYY-MM-DD if valid.",
    },
    currency: {
      type: Type.STRING,
      description: "Three-letter ISO currency code such as USD, EUR, GBP.",
    },
    line_items: {
      type: Type.ARRAY,
      description: "All itemized charges, fees, or discounts on the invoice.",
      items: {
        type: Type.OBJECT,
        properties: {
          description: {
            type: Type.STRING,
            description: "Item or service description.",
          },
          quantity: {
            type: Type.NUMBER,
            description: "Quantity billed (default 1 if lump sum).",
          },
          unit_price: {
            type: Type.NUMBER,
            description: "Price per single unit.",
          },
          amount: {
            type: Type.NUMBER,
            description: "Printed line total amount.",
          },
        },
        required: ["description", "quantity", "unit_price", "amount"],
      },
    },
    subtotal: {
      type: Type.NUMBER,
      nullable: true,
      description: "Printed subtotal before tax, or null if not printed.",
    },
    tax: {
      type: Type.NUMBER,
      description: "Total tax amount (0 if tax-exempt or not charged).",
    },
    total: {
      type: Type.NUMBER,
      description: "Exact printed grand total on the invoice.",
    },
    model_confidence: {
      type: Type.STRING,
      description: 'Confidence rating: "high", "medium", or "low".',
    },
    extraction_notes: {
      type: Type.STRING,
      nullable: true,
      description: "Optional brief note on any ambiguity or formatting quirk.",
    },
    source_transcript: {
      type: Type.STRING,
      nullable: true,
      description: "Plain-text transcript when source is an image or PDF.",
    },
  },
  required: [
    "vendor",
    "invoice_number",
    "date",
    "currency",
    "line_items",
    "subtotal",
    "tax",
    "total",
    "model_confidence",
  ],
};

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error(
      "GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets."
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function callGeminiWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes("429") ||
        msg.includes("503") ||
        msg.includes("UNAVAILABLE") ||
        msg.includes("RESOURCE_EXHAUSTED");
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 800 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "20mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, model: MODEL_NAME });
  });

  app.post("/api/extract", async (req, res) => {
    const startedAt = Date.now();
    try {
      const parsedReq = ExtractRequestSchema.safeParse(req.body);
      if (!parsedReq.success) {
        return res.status(400).json({
          error: "Invalid request payload.",
          details: parsedReq.error.flatten(),
        });
      }

      const { text, file } = parsedReq.data;
      if ((!text || !text.trim()) && !file) {
        return res.status(400).json({
          error: "Provide invoice text or upload a PDF, image, or text file.",
        });
      }

      const ai = getGeminiClient();
      let localRawText = text?.trim() ?? "";
      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> =
        [];

      if (file) {
        const cleanBase64 = file.base64Data.includes(",")
          ? file.base64Data.split(",")[1]
          : file.base64Data;
        const mime = file.mimeType.toLowerCase();

        if (mime === "text/plain" || mime === "text/csv" || file.name.endsWith(".txt")) {
          localRawText = Buffer.from(cleanBase64, "base64").toString("utf-8").trim();
          parts.push({
            text: `Extract all structured invoice fields from this document (${file.name}):\n\n${localRawText}`,
          });
        } else if (mime === "application/pdf") {
          // Parse PDF text locally first so we can display source text & aid extraction
          try {
            const pdfBuffer = Buffer.from(cleanBase64, "base64");
            const extractedPdf = await extractText(new Uint8Array(pdfBuffer), {
              mergePages: true,
            });
            if (typeof extractedPdf.text === "string" && extractedPdf.text.trim()) {
              localRawText = extractedPdf.text.trim();
            }
          } catch (pdfErr) {
            console.warn("Local PDF text parse fallback to multimodal vision:", pdfErr);
          }

          parts.push({
            inlineData: {
              mimeType: "application/pdf",
              data: cleanBase64,
            },
          });
          parts.push({
            text: localRawText
              ? `Extract all structured invoice fields from this PDF (${file.name}). Locally extracted text reference:\n\n${localRawText}`
              : `Extract all structured invoice fields from this PDF (${file.name}) and include source_transcript.`,
          });
        } else if (mime.startsWith("image/")) {
          parts.push({
            inlineData: {
              mimeType: mime,
              data: cleanBase64,
            },
          });
          parts.push({
            text: `Extract all structured invoice fields from this image (${file.name}) and transcribe the visible text into source_transcript.`,
          });
        } else {
          return res.status(400).json({
            error: `Unsupported file type: ${file.mimeType}. Upload a PDF, PNG, JPG, WEBP, or TXT file.`,
          });
        }
      } else if (localRawText) {
        parts.push({
          text: `Extract all structured invoice fields from this invoice text:\n\n${localRawText}`,
        });
      }

      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: { parts },
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            responseMimeType: "application/json",
            responseSchema: RESPONSE_SCHEMA,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      const rawJson = (response.text ?? "").trim();
      if (!rawJson) {
        return res.status(502).json({
          error: "Model returned an empty response. Please try again.",
        });
      }

      let rawObj: Record<string, unknown>;
      try {
        rawObj = JSON.parse(rawJson) as Record<string, unknown>;
      } catch {
        return res.status(502).json({
          error: "Model output was not valid JSON.",
          rawOutput: rawJson,
        });
      }

      const sourceTranscript =
        typeof rawObj.source_transcript === "string" ? rawObj.source_transcript : undefined;

      // Validate strictly against Zod schema (TypeScript equivalent of Pydantic)
      const zodCheck = InvoiceExtractionSchema.safeParse({
        vendor: rawObj.vendor ?? null,
        invoice_number: rawObj.invoice_number ?? null,
        date: rawObj.date ?? null,
        currency: typeof rawObj.currency === "string" && rawObj.currency ? rawObj.currency : "USD",
        line_items: Array.isArray(rawObj.line_items) ? rawObj.line_items : [],
        subtotal: typeof rawObj.subtotal === "number" ? rawObj.subtotal : null,
        tax: typeof rawObj.tax === "number" ? rawObj.tax : 0,
        total: typeof rawObj.total === "number" ? rawObj.total : 0,
        model_confidence:
          rawObj.model_confidence === "high" ||
          rawObj.model_confidence === "medium" ||
          rawObj.model_confidence === "low"
            ? rawObj.model_confidence
            : "medium",
        extraction_notes:
          typeof rawObj.extraction_notes === "string" ? rawObj.extraction_notes : null,
      });

      if (!zodCheck.success) {
        return res.status(422).json({
          error: "Extracted JSON failed schema validation.",
          details: zodCheck.error.flatten(),
        });
      }

      const extracted: InvoiceExtraction = zodCheck.data;
      const validation = validateInvoice(extracted);

      return res.json({
        extracted,
        validation,
        rawText: localRawText || sourceTranscript || "",
        timingMs: Date.now() - startedAt,
        model: MODEL_NAME,
      });
    } catch (err: unknown) {
      console.error("Extraction error:", err);
      const message = err instanceof Error ? err.message : "Unknown extraction error";
      if (message.includes("API_KEY_INVALID") || message.includes("PERMISSION_DENIED")) {
        return res.status(401).json({
          error:
            "Gemini API authentication failed. Check GEMINI_API_KEY in the Settings > Secrets panel.",
        });
      }
      if (message.includes("RESOURCE_EXHAUSTED") || message.includes("429")) {
        return res.status(429).json({
          error: "Gemini API rate limit reached. Wait a few seconds and retry.",
        });
      }
      return res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexHtml = path.join(distDir, "index.html");
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send("Build not found. Run npm run build first.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`LedgerParse server listening on http://localhost:${PORT}`);
  });
}

startServer();
