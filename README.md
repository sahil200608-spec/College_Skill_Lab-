# LedgerParse — Invoice & Receipt Data Extraction

LedgerParse converts messy, inconsistent invoices and receipts (PDF, PNG/JPG images, or pasted plain text) into schema-validated JSON, runs deterministic arithmetic and formatting audit rules, flags discrepancies for human review, and exports clean line-item CSVs.

## Capabilities

1. **Multimodal & Text Extraction (`POST /api/extract`)**:
   - Local text parsing for `.txt` and digital `.pdf` files (via `unpdf`), paired with multimodal Gemini structured extraction (`gemini-4-hydrogen` with strict `responseSchema`).
   - Preserves exact printed numbers rather than silently auto-correcting math errors so downstream audit rules catch discrepancies.
2. **Strict Schema Validation (`src/lib/invoiceSchema.ts`)**:
   - Enforces a fixed JSON contract using `zod` (`vendor`, `invoice_number`, `date`, `currency`, `line_items[]`, `subtotal`, `tax`, `total`, `model_confidence`).
3. **Rule-Based Audit Layer (`validateInvoice`)**:
   - **Sum Check**: Verifies `sum(line_items.amount) + tax == total` within `±0.02` tolerance and reports exact discrepancies (e.g., `Mismatch: items plus tax = 60.50, total reads 62.00`).
   - **Line-Item Math Check**: Verifies `quantity × unit_price == amount` per row.
   - **Subtotal Check**: Verifies printed subtotal matches summed line items when present.
   - **Date Format Check**: Enforces valid calendar `YYYY-MM-DD` dates (e.g., rejects `2026-02-30`).
   - **Missing Fields & Confidence Flag**: Flags missing vendor, invoice number, date, or line items and routes the record for human review before export.
4. **Side-by-Side Review & Inline Editing**:
   - Displays the original document/image/PDF alongside extracted fields, supports inline editing of every field and line item with live rule re-validation, and exports RFC-4180 CSV or JSON.
5. **15-Layout Sample Library & Field-Level Accuracy Suite**:
   - Includes 15 varied invoice layouts (B2B corporate tables, thermal POS receipts, European VAT `DD.MM.YYYY`, SaaS usage credits, unstructured email prose, freight waybills, and 5+ deliberate error/edge-case invoices).
   - Built-in **Accuracy Suite** runs live extraction across all 15 layouts and scores 8 checks per invoice (120 field checks total): Vendor, Invoice No., ISO Date, Line Item Count, Items Sum, Tax, Total, and Audit Flag.

## Architecture

- `server.ts`: Express server exposing `/api/extract` and `/api/health`, handling PDF text extraction (`unpdf`), `@google/genai` calls, and Zod validation.
- `src/lib/invoiceSchema.ts`: Shared Zod schemas and deterministic rule-based validator.
- `src/data/sampleInvoices.ts`: 15 sample invoices with ground-truth expectations.
- `src/lib/exportAndMetrics.ts`: CSV serializer, field-level accuracy scorer, and `localStorage` queue persistence.
- `src/components/`: `ExtractorInputView`, `InvoiceReviewView`, `ReviewQueueView`, `SampleLibraryView`, `AccuracySuiteView`.

## Running Locally

```bash
npm install
npm run dev
```

Set `GEMINI_API_KEY` in your environment or AI Studio Secrets panel. Production builds use `npm run build` and `npm start`.
