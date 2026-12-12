import { z } from "zod";

export const LineItemSchema = z.object({
  description: z.string(),
  quantity: z.number(),
  unit_price: z.number(),
  amount: z.number(),
});

export const InvoiceExtractionSchema = z.object({
  vendor: z.string().nullable(),
  invoice_number: z.string().nullable(),
  date: z.string().nullable(),
  currency: z.string().default("USD"),
  line_items: z.array(LineItemSchema),
  subtotal: z.number().nullable(),
  tax: z.number(),
  total: z.number(),
  model_confidence: z.enum(["high", "medium", "low"]).default("high"),
  extraction_notes: z.string().nullable().optional(),
});

export type LineItem = z.infer<typeof LineItemSchema>;
export type InvoiceExtraction = z.infer<typeof InvoiceExtractionSchema>;

export type IssueSeverity = "error" | "warning";

export interface ValidationIssue {
  code:
    | "SUM_MISMATCH"
    | "LINE_ITEM_MATH"
    | "SUBTOTAL_MISMATCH"
    | "DATE_FORMAT"
    | "MISSING_FIELD"
    | "LOW_MODEL_CONFIDENCE";
  severity: IssueSeverity;
  field: string;
  message: string;
}

export interface ValidationResult {
  isValid: boolean;
  needsHumanReview: boolean;
  confidence: "high" | "medium" | "low";
  itemsSum: number;
  computedTotal: number;
  difference: number;
  lineItemMismatches: number[];
  issues: ValidationIssue[];
  summaryBanner: string;
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatMoney(value: number, currency = "USD"): string {
  const num = Number.isFinite(value) ? value.toFixed(2) : "0.00";
  const symbolMap: Record<string, string> = {
    USD: "$",
    EUR: "€",
    GBP: "£",
    CAD: "CA$",
    AUD: "A$",
  };
  const sym = symbolMap[currency.toUpperCase()] ?? `${currency} `;
  return `${sym}${num}`;
}

export function isValidIsoDate(dateStr: string | null | undefined): boolean {
  if (!dateStr) return false;
  const trimmed = dateStr.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function validateInvoice(data: InvoiceExtraction): ValidationResult {
  const issues: ValidationIssue[] = [];
  const lineItemMismatches: number[] = [];

  // 1. Missing required fields
  if (!data.vendor || !data.vendor.trim()) {
    issues.push({
      code: "MISSING_FIELD",
      severity: "error",
      field: "vendor",
      message: "Vendor name is missing.",
    });
  }
  if (!data.invoice_number || !data.invoice_number.trim()) {
    issues.push({
      code: "MISSING_FIELD",
      severity: "warning",
      field: "invoice_number",
      message: "Invoice number was not found in the document.",
    });
  }
  if (!data.date || !data.date.trim()) {
    issues.push({
      code: "MISSING_FIELD",
      severity: "error",
      field: "date",
      message: "Invoice date is missing.",
    });
  } else if (!isValidIsoDate(data.date)) {
    issues.push({
      code: "DATE_FORMAT",
      severity: "warning",
      field: "date",
      message: `Date "${data.date}" is not in strict YYYY-MM-DD format.`,
    });
  }

  if (!data.line_items || data.line_items.length === 0) {
    issues.push({
      code: "MISSING_FIELD",
      severity: "error",
      field: "line_items",
      message: "No line items were extracted.",
    });
  }

  // 2. Per-line arithmetic check: quantity * unit_price === amount
  let itemsSum = 0;
  for (let idx = 0; idx < (data.line_items ?? []).length; idx++) {
    const item = data.line_items[idx];
    const expectedLine = round2(item.quantity * item.unit_price);
    itemsSum = round2(itemsSum + item.amount);
    if (Math.abs(expectedLine - item.amount) > 0.02) {
      lineItemMismatches.push(idx);
      issues.push({
        code: "LINE_ITEM_MATH",
        severity: "warning",
        field: `line_items[${idx}]`,
        message: `Line ${idx + 1} ("${item.description}"): ${item.quantity} × ${item.unit_price.toFixed(2)} = ${expectedLine.toFixed(2)}, but amount reads ${item.amount.toFixed(2)}.`,
      });
    }
  }

  // 3. Subtotal check (if present)
  if (
    data.subtotal !== null &&
    data.subtotal !== undefined &&
    Number.isFinite(data.subtotal) &&
    Math.abs(round2(itemsSum - data.subtotal)) > 0.02
  ) {
    issues.push({
      code: "SUBTOTAL_MISMATCH",
      severity: "warning",
      field: "subtotal",
      message: `Line items sum to ${itemsSum.toFixed(2)}, but printed subtotal reads ${data.subtotal.toFixed(2)}.`,
    });
  }

  // 4. Total check: itemsSum + tax === total
  const taxVal = Number.isFinite(data.tax) ? data.tax : 0;
  const totalVal = Number.isFinite(data.total) ? data.total : 0;
  const computedTotal = round2(itemsSum + taxVal);
  const difference = round2(totalVal - computedTotal);

  if (Math.abs(difference) > 0.02) {
    issues.push({
      code: "SUM_MISMATCH",
      severity: "error",
      field: "total",
      message: `Mismatch: items plus tax = ${computedTotal.toFixed(2)}, total reads ${totalVal.toFixed(2)}`,
    });
  }

  if (data.model_confidence === "low") {
    issues.push({
      code: "LOW_MODEL_CONFIDENCE",
      severity: "warning",
      field: "model_confidence",
      message: "Extractor reported low confidence on one or more fields.",
    });
  }

  const hasErrors = issues.some((i) => i.severity === "error");
  const hasWarnings = issues.some((i) => i.severity === "warning");

  let confidence: "high" | "medium" | "low" = data.model_confidence ?? "high";
  if (hasErrors) {
    confidence = "low";
  } else if (hasWarnings && confidence === "high") {
    confidence = "medium";
  }

  const needsHumanReview = hasErrors || hasWarnings || confidence !== "high";

  const sumIssue = issues.find((i) => i.code === "SUM_MISMATCH");
  let summaryBanner = `Verified: items plus tax = ${computedTotal.toFixed(2)}, matches total ${totalVal.toFixed(2)}.`;
  if (sumIssue) {
    summaryBanner = `${sumIssue.message}. Flagged for human review before export.`;
  } else if (hasErrors || hasWarnings) {
    summaryBanner = `${issues[0].message} Flagged for human review before export.`;
  }

  return {
    isValid: !hasErrors && !hasWarnings,
    needsHumanReview,
    confidence,
    itemsSum,
    computedTotal,
    difference,
    lineItemMismatches,
    issues,
    summaryBanner,
  };
}
