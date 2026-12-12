# Project Requirements — LedgerParse

## 1. System & Runtime Requirements
- **Node.js**: `>= 22.14.0` (verified on `v22.23.5`)
- **Package Manager**: `npm` (dependencies declared in `package.json`)
- **Environment Variables** (see `.env.example`):
  - `GEMINI_API_KEY`: Required server-side API key for `@google/genai`
  - `PORT`: Server port (defaults to `3000`)
  - `APP_URL`: Optional hosted application URL

## 2. Package Dependencies (`package.json`)

### Production Dependencies
- `@google/genai` (`^3.9.0`) — Gemini structured JSON & multimodal extraction SDK
- `zod` (`^4.6.7`) — Runtime JSON schema validation
- `unpdf` (`^3.0.0`) — Local PDF text extraction
- `express` (`^4.21.2`) — Backend API server (`/api/extract`, `/api/health`)
- `dotenv` (`^17.2.3`) — Environment variable loading
- `react` / `react-dom` (`^19.0.1`) — Frontend UI framework
- `lucide-react` (`^0.546.0`) — UI icons
- `motion` (`^12.23.24`) — UI transitions
- `@tailwindcss/vite` (`^4.3.3`) — Tailwind CSS v4 integration
- `vite` (`^8.3.0`) — Frontend bundler & dev middleware

### Development Dependencies
- `typescript` (`^7.0.2`), `tsx` (`^4.21.0`), `tailwindcss` (`^4.3.3`), `autoprefixer` (`^10.4.21`), `esbuild` (`^0.25.0`), `@types/node`, `@types/express`, `@types/react`, `@types/react-dom`

## 3. Functional Requirements
1. **Multi-Format Input**:
   - Accept uploaded PDF, PNG, JPG, WEBP, or TXT files (up to 12 MB) via drag-and-drop or file picker.
   - Accept raw pasted invoice or receipt text.
2. **Structured JSON Extraction**:
   - Extract `vendor`, `invoice_number`, `date`, `currency`, `line_items` (`description`, `quantity`, `unit_price`, `amount`), `subtotal`, `tax`, `total`, and `model_confidence`.
   - Preserve exact printed numbers on the source document without silent auto-correction.
3. **Rule-Based Validation Layer**:
   - Verify `sum(line_items.amount) + tax == total` within `±0.02` tolerance and flag exact discrepancies.
   - Verify `quantity × unit_price == amount` for every line item.
   - Verify `subtotal` consistency when printed.
   - Validate calendar-valid ISO `YYYY-MM-DD` date formatting.
   - Flag missing required fields (`vendor`, `invoice_number`, `date`, `line_items`) and assign confidence (`high`, `medium`, `low`) with human-review routing.
4. **Human Review, Editing & Export**:
   - Side-by-side comparison of original source (rendered PDF/image or parsed text) and extracted fields.
   - Inline editing for all header fields and line items with instant rule re-validation.
   - RFC-4180 CSV and JSON export for individual invoices and session batches.
5. **Sample Dataset & Accuracy Evaluation**:
   - 15 varied invoice layouts covering B2B tables, thermal receipts, European VAT, SaaS statements, unstructured email prose, and deliberate error/edge cases (`src/data/sampleInvoices.ts`).
   - Built-in Accuracy Suite measuring field-level accuracy and mismatch detection rate against ground truth across all 15 layouts.
