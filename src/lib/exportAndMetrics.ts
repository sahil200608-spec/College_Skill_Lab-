import type { InvoiceExtraction, ValidationResult } from "./invoiceSchema.ts";

export interface SavedInvoiceRecord {
  id: string;
  sourceName: string;
  sourceType: "text" | "pdf" | "image" | "sample";
  rawText: string;
  fileDataUrl?: string;
  fileMimeType?: string;
  extracted: InvoiceExtraction;
  validation: ValidationResult;
  createdAt: string;
  updatedAt: string;
  timingMs?: number;
}

function csvCell(value: string | number | boolean | null | undefined): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvContent(records: SavedInvoiceRecord[]): string {
  const headers = [
    "Source",
    "Vendor",
    "Invoice No.",
    "Date",
    "Currency",
    "Line #",
    "Item Description",
    "Quantity",
    "Unit Price",
    "Line Amount",
    "Invoice Tax",
    "Invoice Total",
    "Computed Total",
    "Validation Status",
    "Confidence",
    "Review Notes",
  ];

  const rows: string[] = [headers.map(csvCell).join(",")];

  for (const record of records) {
    const { extracted, validation } = record;
    const statusLabel = validation.isValid ? "Verified" : "Flagged for Review";
    const notes = validation.issues.map((i) => i.message).join(" | ");

    if (extracted.line_items.length === 0) {
      rows.push(
        [
          record.sourceName,
          extracted.vendor ?? "",
          extracted.invoice_number ?? "",
          extracted.date ?? "",
          extracted.currency,
          0,
          "",
          0,
          0,
          0,
          extracted.tax.toFixed(2),
          extracted.total.toFixed(2),
          validation.computedTotal.toFixed(2),
          statusLabel,
          validation.confidence,
          notes,
        ]
          .map(csvCell)
          .join(",")
      );
    } else {
      extracted.line_items.forEach((item, index) => {
        rows.push(
          [
            record.sourceName,
            extracted.vendor ?? "",
            extracted.invoice_number ?? "",
            extracted.date ?? "",
            extracted.currency,
            index + 1,
            item.description,
            item.quantity,
            item.unit_price.toFixed(2),
            item.amount.toFixed(2),
            extracted.tax.toFixed(2),
            extracted.total.toFixed(2),
            validation.computedTotal.toFixed(2),
            statusLabel,
            validation.confidence,
            notes,
          ]
            .map(csvCell)
            .join(",")
        );
      });
    }
  }

  return rows.join("\r\n");
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export interface FieldComparison {
  vendor: boolean;
  invoiceNumber: boolean;
  date: boolean;
  lineItemsCount: boolean;
  lineItemsSum: boolean;
  tax: boolean;
  total: boolean;
  validationFlag: boolean;
}

export interface SampleBenchmarkResult {
  sampleId: string;
  title: string;
  layoutType: string;
  extracted: InvoiceExtraction;
  validation: ValidationResult;
  fields: FieldComparison;
  score: number;
  maxScore: number;
  timingMs: number;
}

function normalizeVendor(val: string | null | undefined): string {
  if (!val) return "";
  return val
    .toLowerCase()
    .replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, " ")
    .replace(/\b(inc|llc|ltd|gmbh|corp|co)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeId(val: string | null | undefined): string {
  if (!val) return "";
  return val.trim().toLowerCase().replace(/^#/, "");
}

export function scoreAgainstGroundTruth(
  extracted: InvoiceExtraction,
  validation: ValidationResult,
  truth: InvoiceExtraction,
  expectedMismatch: boolean
): FieldComparison {
  const truthItemsSum = truth.line_items.reduce((acc, i) => acc + i.amount, 0);

  return {
    vendor: normalizeVendor(extracted.vendor) === normalizeVendor(truth.vendor),
    invoiceNumber:
      normalizeId(extracted.invoice_number) === normalizeId(truth.invoice_number),
    date: (extracted.date ?? "").trim() === (truth.date ?? "").trim(),
    lineItemsCount: extracted.line_items.length === truth.line_items.length,
    lineItemsSum: Math.abs(validation.itemsSum - truthItemsSum) <= 0.02,
    tax: Math.abs((extracted.tax ?? 0) - (truth.tax ?? 0)) <= 0.02,
    total: Math.abs((extracted.total ?? 0) - (truth.total ?? 0)) <= 0.02,
    validationFlag: validation.needsHumanReview === expectedMismatch,
  };
}

const STORAGE_KEY = "ledgerparse_review_queue_v1";

export function loadSavedQueue(): SavedInvoiceRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistSavedQueue(records: SavedInvoiceRecord[]): void {
  try {
    // Strip large binary fileDataUrl if storage gets tight, keeping rawText + extracted data
    const compact = records.map((r) => ({
      ...r,
      fileDataUrl:
        r.fileDataUrl && r.fileDataUrl.length < 350_000 ? r.fileDataUrl : undefined,
    }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
