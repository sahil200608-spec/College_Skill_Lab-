import React, { useMemo, useState } from "react";
import { Download, Trash2, ExternalLink, AlertTriangle, CheckCircle2 } from "lucide-react";
import {
  buildCsvContent,
  downloadTextFile,
  type SavedInvoiceRecord,
} from "../lib/exportAndMetrics.ts";
import { formatMoney } from "../lib/invoiceSchema.ts";

interface ReviewQueueViewProps {
  records: SavedInvoiceRecord[];
  onOpenRecord: (record: SavedInvoiceRecord) => void;
  onDeleteRecord: (id: string) => void;
  onClearAll: () => void;
  onGoToExtractor: () => void;
}

export const ReviewQueueView: React.FC<ReviewQueueViewProps> = ({
  records,
  onOpenRecord,
  onDeleteRecord,
  onClearAll,
  onGoToExtractor,
}) => {
  const [statusFilter, setStatusFilter] = useState<"all" | "flagged" | "verified">("all");

  const filtered = useMemo(() => {
    return records.filter((r) => {
      if (statusFilter === "flagged") return r.validation.needsHumanReview;
      if (statusFilter === "verified") return !r.validation.needsHumanReview;
      return true;
    });
  }, [records, statusFilter]);

  const flaggedCount = records.filter((r) => r.validation.needsHumanReview).length;
  const verifiedCount = records.length - flaggedCount;

  const handleBatchCsv = () => {
    if (filtered.length === 0) return;
    const csv = buildCsvContent(filtered);
    downloadTextFile("invoices-batch-export.csv", csv, "text/csv;charset=utf-8;");
  };

  return (
    <section className="mx-auto max-w-6xl px-6 py-8">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Review Queue
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Extracted invoices saved in this browser session. Inspect flagged discrepancies or export verified batches to CSV.
          </p>
        </div>

        {records.length > 0 && (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClearAll}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-rose-700 whitespace-nowrap shrink-0"
            >
              Clear queue
            </button>
            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={handleBatchCsv}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:bg-slate-300 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Export Filtered CSV ({filtered.length})
            </button>
          </div>
        )}
      </div>

      {records.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
          <p className="text-sm font-medium text-slate-900">
            No invoices extracted yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Extract an invoice from a PDF, image, pasted text, or the Sample Library to populate your review queue.
          </p>
          <button
            type="button"
            onClick={onGoToExtractor}
            className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            Go to Extractor
          </button>
        </div>
      ) : (
        <>
          <div className="mb-4 flex items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
            {(
              [
                { id: "all", label: `All (${records.length})` },
                { id: "flagged", label: `Flagged (${flaggedCount})` },
                { id: "verified", label: `Verified (${verifiedCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === tab.id
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Vendor</th>
                  <th className="px-4 py-2.5 font-medium">Invoice No.</th>
                  <th className="px-4 py-2.5 font-medium">Date</th>
                  <th className="px-4 py-2.5 text-right font-medium">Items</th>
                  <th className="px-4 py-2.5 text-right font-medium">Tax</th>
                  <th className="px-4 py-2.5 text-right font-medium">Total</th>
                  <th className="px-4 py-2.5 font-medium">Audit Status</th>
                  <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">
                        {rec.extracted.vendor || "Unknown vendor"}
                      </p>
                      <p className="text-[11px] text-slate-500">{rec.sourceName}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-800">
                      {rec.extracted.invoice_number || "—"}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-slate-700">
                      {rec.extracted.date || "—"}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {rec.extracted.line_items.length}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {formatMoney(rec.extracted.tax, rec.extracted.currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-medium tabular-nums text-slate-900">
                      {formatMoney(rec.extracted.total, rec.extracted.currency)}
                    </td>
                    <td className="px-4 py-3">
                      {rec.validation.needsHumanReview ? (
                        <span className="inline-flex items-center gap-1 text-amber-800">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                          <span>Needs review</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-emerald-800">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          <span>Verified</span>
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenRecord(rec)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap shrink-0"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Review
                        </button>
                        <button
                          type="button"
                          aria-label="Delete invoice record"
                          onClick={() => onDeleteRecord(rec.id)}
                          className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
};
