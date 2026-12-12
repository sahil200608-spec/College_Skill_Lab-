import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Pencil,
  Download,
  Copy,
  Check,
  Plus,
  Trash2,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import {
  formatMoney,
  validateInvoice,
  type InvoiceExtraction,
  type LineItem,
} from "../lib/invoiceSchema.ts";
import {
  buildCsvContent,
  downloadTextFile,
  type SavedInvoiceRecord,
} from "../lib/exportAndMetrics.ts";

interface InvoiceReviewViewProps {
  record: SavedInvoiceRecord;
  onUpdateExtracted: (updated: InvoiceExtraction) => void;
  onBackToInput: () => void;
}

export const InvoiceReviewView: React.FC<InvoiceReviewViewProps> = ({
  record,
  onUpdateExtracted,
  onBackToInput,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [showLineItems, setShowLineItems] = useState(true);
  const [copiedJson, setCopiedJson] = useState(false);
  const [sourceMode, setSourceMode] = useState<"text" | "preview">(
    record.fileDataUrl ? "preview" : "text"
  );

  const data = record.extracted;
  const validation = validateInvoice(data);
  const hasSumMismatch = validation.issues.some((i) => i.code === "SUM_MISMATCH");

  const updateField = <K extends keyof InvoiceExtraction>(
    key: K,
    value: InvoiceExtraction[K]
  ) => {
    onUpdateExtracted({
      ...data,
      [key]: value,
    });
  };

  const updateLineItem = (index: number, patch: Partial<LineItem>) => {
    const next = data.line_items.map((item, i) =>
      i === index ? { ...item, ...patch } : item
    );
    onUpdateExtracted({ ...data, line_items: next });
  };

  const addLineItem = () => {
    onUpdateExtracted({
      ...data,
      line_items: [
        ...data.line_items,
        { description: "New item", quantity: 1, unit_price: 0, amount: 0 },
      ],
    });
    setShowLineItems(true);
  };

  const removeLineItem = (index: number) => {
    onUpdateExtracted({
      ...data,
      line_items: data.line_items.filter((_, i) => i !== index),
    });
  };

  const handleExportCsv = () => {
    const updatedRecord: SavedInvoiceRecord = {
      ...record,
      validation,
    };
    const csv = buildCsvContent([updatedRecord]);
    const safeName = (data.invoice_number || data.vendor || "invoice")
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, "-");
    downloadTextFile(`${safeName}-extracted.csv`, csv, "text/csv;charset=utf-8;");
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      // Clipboard blocked in restricted iframe fallback
      downloadTextFile(
        `${(data.invoice_number || "invoice").replace(/[^a-z0-9-_]+/gi, "-")}.json`,
        JSON.stringify(data, null, 2),
        "application/json"
      );
    }
  };

  const confidenceLabel =
    validation.confidence === "high"
      ? "High confidence"
      : validation.confidence === "medium"
        ? "Medium confidence"
        : "Low confidence";

  return (
    <section className="mx-auto max-w-6xl px-6 py-8">
      {/* Context header */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <button
            type="button"
            onClick={onBackToInput}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Extractor
          </button>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Invoice Data Extractor · Review
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>{record.sourceName}</span>
            <span aria-hidden="true">·</span>
            <span>{confidenceLabel}</span>
            {record.timingMs ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{record.timingMs} ms</span>
              </>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopyJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            {copiedJson ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                Copied JSON
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy JSON
              </>
            )}
          </button>
        </div>
      </div>

      {/* Side-by-side split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        {/* Left pane: Original source */}
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">Original source</h2>
            {record.fileDataUrl && (
              <div className="flex items-center gap-1 rounded-md bg-slate-100 p-0.5">
                <button
                  type="button"
                  onClick={() => setSourceMode("preview")}
                  className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    sourceMode === "preview"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Document
                </button>
                <button
                  type="button"
                  onClick={() => setSourceMode("text")}
                  className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    sourceMode === "text"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Parsed text
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 p-5">
            {sourceMode === "preview" && record.fileDataUrl ? (
              record.fileMimeType === "application/pdf" ? (
                <object
                  data={record.fileDataUrl}
                  type="application/pdf"
                  className="h-[480px] w-full rounded-lg border border-slate-200"
                >
                  <pre className="max-h-[480px] overflow-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-800">
                    {record.rawText || "PDF preview unavailable in this browser."}
                  </pre>
                </object>
              ) : (
                <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                  <img
                    src={record.fileDataUrl}
                    alt={record.sourceName}
                    referrerPolicy="no-referrer"
                    className="max-h-[520px] w-full object-contain"
                  />
                </div>
              )
            ) : (
              <pre className="max-h-[520px] overflow-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50/70 p-4 font-mono text-xs leading-relaxed text-slate-800">
                {record.rawText || "No plain-text transcript available."}
              </pre>
            )}
          </div>
        </div>

        {/* Right pane: Extracted fields */}
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">Extracted fields</h2>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {data.currency} · {data.line_items.length}{" "}
              {data.line_items.length === 1 ? "item" : "items"}
            </span>
          </div>

          <div className="flex-1 divide-y divide-slate-100 px-5">
            {/* Vendor */}
            <div className="grid grid-cols-12 items-center gap-4 py-3">
              <label className="col-span-4 text-xs font-medium text-slate-500">
                Vendor
              </label>
              <div className="col-span-8">
                {isEditing ? (
                  <input
                    type="text"
                    value={data.vendor ?? ""}
                    onChange={(e) => updateField("vendor", e.target.value || null)}
                    className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                ) : (
                  <span className="text-sm font-medium text-slate-900">
                    {data.vendor || (
                      <span className="text-rose-600">Missing vendor</span>
                    )}
                  </span>
                )}
              </div>
            </div>

            {/* Invoice no. */}
            <div className="grid grid-cols-12 items-center gap-4 py-3">
              <label className="col-span-4 text-xs font-medium text-slate-500">
                Invoice no.
              </label>
              <div className="col-span-8">
                {isEditing ? (
                  <input
                    type="text"
                    value={data.invoice_number ?? ""}
                    onChange={(e) =>
                      updateField("invoice_number", e.target.value || null)
                    }
                    className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                ) : (
                  <span className="font-mono text-sm text-slate-900">
                    {data.invoice_number || (
                      <span className="font-sans text-amber-700">Not present</span>
                    )}
                  </span>
                )}
              </div>
            </div>

            {/* Date & Currency */}
            <div className="grid grid-cols-12 items-center gap-4 py-3">
              <label className="col-span-4 text-xs font-medium text-slate-500">
                Date (YYYY-MM-DD)
              </label>
              <div className="col-span-8 flex items-center gap-3">
                {isEditing ? (
                  <>
                    <input
                      type="text"
                      value={data.date ?? ""}
                      onChange={(e) => updateField("date", e.target.value || null)}
                      placeholder="YYYY-MM-DD"
                      className="w-44 rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={data.currency}
                      maxLength={3}
                      onChange={(e) =>
                        updateField("currency", e.target.value.toUpperCase())
                      }
                      className="w-20 rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-sm text-slate-900 uppercase focus:border-blue-600 focus:outline-none"
                    />
                  </>
                ) : (
                  <span className="font-mono text-sm text-slate-900 tabular-nums">
                    {data.date || <span className="font-sans text-rose-600">Missing date</span>}
                  </span>
                )}
              </div>
            </div>

            {/* Line items expandable table */}
            <div className="py-3">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setShowLineItems((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-900"
                >
                  <span>Line items ({data.line_items.length})</span>
                  {showLineItems ? (
                    <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                  )}
                </button>
                {isEditing && (
                  <button
                    type="button"
                    onClick={addLineItem}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add line item
                  </button>
                )}
              </div>

              {showLineItems && (
                <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-3 py-2 font-medium">Description</th>
                        <th className="px-3 py-2 text-right font-medium">Qty</th>
                        <th className="px-3 py-2 text-right font-medium">Unit price</th>
                        <th className="px-3 py-2 text-right font-medium">Amount</th>
                        {isEditing && <th className="w-9 px-2 py-2" />}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.line_items.map((item, idx) => {
                        const hasLineIssue = validation.lineItemMismatches.includes(idx);
                        return (
                          <tr
                            key={idx}
                            className={
                              hasLineIssue ? "bg-amber-50/70" : "hover:bg-slate-50/70"
                            }
                          >
                            <td className="px-3 py-2 text-slate-800">
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={item.description}
                                  onChange={(e) =>
                                    updateLineItem(idx, { description: e.target.value })
                                  }
                                  className="w-full rounded border border-slate-300 px-2 py-1 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                                />
                              ) : (
                                <span>{item.description}</span>
                              )}
                            </td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700">
                              {isEditing ? (
                                <input
                                  type="number"
                                  step="any"
                                  value={item.quantity}
                                  onChange={(e) =>
                                    updateLineItem(idx, {
                                      quantity: parseFloat(e.target.value) || 0,
                                    })
                                  }
                                  className="w-16 rounded border border-slate-300 px-1.5 py-1 text-right font-mono text-xs focus:border-blue-600 focus:outline-none"
                                />
                              ) : (
                                item.quantity
                              )}
                            </td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700">
                              {isEditing ? (
                                <input
                                  type="number"
                                  step="0.01"
                                  value={item.unit_price}
                                  onChange={(e) =>
                                    updateLineItem(idx, {
                                      unit_price: parseFloat(e.target.value) || 0,
                                    })
                                  }
                                  className="w-24 rounded border border-slate-300 px-1.5 py-1 text-right font-mono text-xs focus:border-blue-600 focus:outline-none"
                                />
                              ) : (
                                item.unit_price.toFixed(2)
                              )}
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-medium tabular-nums text-slate-900">
                              {isEditing ? (
                                <input
                                  type="number"
                                  step="0.01"
                                  value={item.amount}
                                  onChange={(e) =>
                                    updateLineItem(idx, {
                                      amount: parseFloat(e.target.value) || 0,
                                    })
                                  }
                                  className="w-24 rounded border border-slate-300 px-1.5 py-1 text-right font-mono text-xs focus:border-blue-600 focus:outline-none"
                                />
                              ) : (
                                item.amount.toFixed(2)
                              )}
                            </td>
                            {isEditing && (
                              <td className="px-2 py-2 text-right">
                                <button
                                  type="button"
                                  aria-label={`Remove line ${idx + 1}`}
                                  onClick={() => removeLineItem(idx)}
                                  className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                      {data.line_items.length === 0 && (
                        <tr>
                          <td
                            colSpan={isEditing ? 5 : 4}
                            className="px-3 py-4 text-center text-xs text-slate-500"
                          >
                            No line items extracted.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Tax */}
            <div className="grid grid-cols-12 items-center gap-4 py-3">
              <label className="col-span-4 text-xs font-medium text-slate-500">
                Tax
              </label>
              <div className="col-span-8">
                {isEditing ? (
                  <input
                    type="number"
                    step="0.01"
                    value={data.tax}
                    onChange={(e) =>
                      updateField("tax", parseFloat(e.target.value) || 0)
                    }
                    className="w-36 rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                ) : (
                  <span className="font-mono text-sm text-slate-900 tabular-nums">
                    {formatMoney(data.tax, data.currency)}
                  </span>
                )}
              </div>
            </div>

            {/* Total */}
            <div className="grid grid-cols-12 items-center gap-4 py-3">
              <label className="col-span-4 text-xs font-medium text-slate-500">
                Total
              </label>
              <div className="col-span-8 flex items-center justify-between">
                {isEditing ? (
                  <input
                    type="number"
                    step="0.01"
                    value={data.total}
                    onChange={(e) =>
                      updateField("total", parseFloat(e.target.value) || 0)
                    }
                    className="w-36 rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-sm font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                ) : (
                  <span className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                    {formatMoney(data.total, data.currency)}
                  </span>
                )}
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  Computed: {formatMoney(validation.computedTotal, data.currency)}
                </span>
              </div>
            </div>
          </div>

          {/* Validation Status Banner */}
          <div className="px-5 py-4">
            {validation.needsHumanReview ? (
              <div
                className={`rounded-lg border p-3.5 ${
                  hasSumMismatch
                    ? "border-amber-300 bg-amber-50/80 text-amber-950"
                    : "border-amber-200 bg-amber-50/60 text-amber-950"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-amber-950">
                      {validation.summaryBanner}
                    </p>
                    {validation.issues.length > 1 && (
                      <ul className="mt-2 space-y-1 text-xs text-amber-900">
                        {validation.issues.map((issue, i) => (
                          <li key={i} className="font-mono text-[11px]">
                            • {issue.message}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5 text-emerald-950">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <div>
                  <p className="text-xs font-semibold text-emerald-950">
                    {validation.summaryBanner}
                  </p>
                  <p className="mt-0.5 text-xs text-emerald-800">
                    All schema fields, ISO date format, and line-item arithmetic checks passed.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Footer actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/60 px-5 py-3.5">
            <button
              type="button"
              onClick={() => setIsEditing((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                isEditing
                  ? "border-blue-600 bg-blue-50 text-blue-800 hover:bg-blue-100"
                  : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
              }`}
            >
              <Pencil className="h-3.5 w-3.5" />
              {isEditing ? "Save edits" : "Edit fields"}
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
