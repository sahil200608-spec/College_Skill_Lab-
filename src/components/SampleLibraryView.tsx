import React, { useMemo, useState } from "react";
import { Search, Play, FileText, AlertTriangle, CheckCircle2 } from "lucide-react";
import { SAMPLE_INVOICES, type SampleInvoice } from "../data/sampleInvoices.ts";
import { formatMoney } from "../lib/invoiceSchema.ts";

interface SampleLibraryViewProps {
  onLoadIntoInput: (sample: SampleInvoice) => void;
  onRunExtractionNow: (sample: SampleInvoice) => void;
}

type CategoryFilter = "all" | "valid" | "erroneous_total" | "edge_case";

export const SampleLibraryView: React.FC<SampleLibraryViewProps> = ({
  onLoadIntoInput,
  onRunExtractionNow,
}) => {
  const [filter, setFilter] = useState<CategoryFilter>("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>(SAMPLE_INVOICES[0].id);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SAMPLE_INVOICES.filter((s) => {
      if (filter !== "all" && s.category !== filter) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.layoutType.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q)
      );
    });
  }, [filter, query]);

  const activeSample =
    filtered.find((s) => s.id === selectedId) ?? filtered[0] ?? SAMPLE_INVOICES[0];

  const validCount = SAMPLE_INVOICES.filter((s) => s.category === "valid").length;
  const erroneousCount = SAMPLE_INVOICES.filter(
    (s) => s.category === "erroneous_total"
  ).length;
  const edgeCount = SAMPLE_INVOICES.filter((s) => s.category === "edge_case").length;

  return (
    <section className="mx-auto max-w-6xl px-6 py-8">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Sample Invoice Library
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            15 varied layouts spanning B2B tables, thermal receipts, European VAT, unstructured email prose, and deliberate arithmetic errors.
          </p>
        </div>
      </div>

      {/* Filter and search toolbar */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(
            [
              { id: "all", label: `All (${SAMPLE_INVOICES.length})` },
              { id: "valid", label: `Valid (${validCount})` },
              { id: "erroneous_total", label: `Erroneous Total (${erroneousCount})` },
              { id: "edge_case", label: `Missing / Date (${edgeCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by vendor or layout..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
          />
        </div>
      </div>

      {/* Split catalog + inspector */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-7">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No sample invoices match your filter.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Vendor & Layout</th>
                  <th className="px-4 py-2.5 font-medium">Audit Expects</th>
                  <th className="px-4 py-2.5 text-right font-medium">Printed Total</th>
                  <th className="px-4 py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((sample) => {
                  const isSelected = activeSample?.id === sample.id;
                  return (
                    <tr
                      key={sample.id}
                      onClick={() => setSelectedId(sample.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? "bg-blue-50/50" : "hover:bg-slate-50/80"
                      }`}
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{sample.title}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {sample.layoutType} · {sample.groundTruth.line_items.length} items
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        {sample.expectedMismatch ? (
                          <span className="inline-flex items-center gap-1 text-amber-800">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                            <span>Flagged</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-emerald-800">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                            <span>Verified</span>
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-medium tabular-nums text-slate-900">
                        {formatMoney(
                          sample.groundTruth.total,
                          sample.groundTruth.currency
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRunExtractionNow(sample);
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap shrink-0"
                        >
                          <Play className="h-3 w-3" />
                          Extract
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Right preview pane */}
        {activeSample && (
          <div className="rounded-xl border border-slate-200 bg-white lg:col-span-5">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-sm font-semibold text-slate-900">
                {activeSample.title}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {activeSample.layoutType} · {activeSample.description}
              </p>
            </div>
            <div className="p-5">
              <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3.5 font-mono text-[11px] leading-relaxed text-slate-800">
                {activeSample.rawText}
              </pre>

              <div className="mt-4 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onLoadIntoInput(activeSample)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Load in input
                </button>
                <button
                  type="button"
                  onClick={() => onRunExtractionNow(activeSample)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <Play className="h-3.5 w-3.5" />
                  Extract & review
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
