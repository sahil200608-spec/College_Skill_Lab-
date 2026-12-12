import React, { useState } from "react";
import { Play, CheckCircle2, XCircle, Loader2, AlertCircle } from "lucide-react";
import { SAMPLE_INVOICES } from "../data/sampleInvoices.ts";
import {
  scoreAgainstGroundTruth,
  type SampleBenchmarkResult,
} from "../lib/exportAndMetrics.ts";
import { formatMoney } from "../lib/invoiceSchema.ts";

export const AccuracySuiteView: React.FC = () => {
  const [results, setResults] = useState<SampleBenchmarkResult[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [progressIndex, setProgressIndex] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const runSuite = async () => {
    setIsRunning(true);
    setErrorMessage(null);
    setResults([]);
    setProgressIndex(0);

    const collected: SampleBenchmarkResult[] = [];

    for (let i = 0; i < SAMPLE_INVOICES.length; i++) {
      const sample = SAMPLE_INVOICES[i];
      setProgressIndex(i + 1);
      try {
        const res = await fetch("/api/extract", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: sample.rawText }),
        });
        const payload = await res.json();
        if (!res.ok) {
          throw new Error(payload.error || `Failed on ${sample.title}`);
        }

        const fields = scoreAgainstGroundTruth(
          payload.extracted,
          payload.validation,
          sample.groundTruth,
          sample.expectedMismatch
        );
        const fieldValues = Object.values(fields);
        const score = fieldValues.filter(Boolean).length;

        collected.push({
          sampleId: sample.id,
          title: sample.title,
          layoutType: sample.layoutType,
          extracted: payload.extracted,
          validation: payload.validation,
          fields,
          score,
          maxScore: fieldValues.length,
          timingMs: payload.timingMs ?? 0,
        });
        setResults([...collected]);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Benchmark aborted";
        setErrorMessage(`Stopped at ${sample.title}: ${msg}`);
        break;
      }
    }

    setIsRunning(false);
  };

  const totalScore = results.reduce((acc, r) => acc + r.score, 0);
  const totalPossible = results.reduce((acc, r) => acc + r.maxScore, 0);
  const overallAccuracy =
    totalPossible > 0 ? ((totalScore / totalPossible) * 100).toFixed(1) : null;

  const mismatchCorrect = results.filter((r) => r.fields.validationFlag).length;
  const avgLatency =
    results.length > 0
      ? Math.round(results.reduce((acc, r) => acc + r.timingMs, 0) / results.length)
      : null;

  const fieldKeys: Array<{ key: keyof SampleBenchmarkResult["fields"]; label: string }> = [
    { key: "vendor", label: "Vendor" },
    { key: "invoiceNumber", label: "Invoice No." },
    { key: "date", label: "ISO Date" },
    { key: "lineItemsCount", label: "Item Count" },
    { key: "lineItemsSum", label: "Items Sum" },
    { key: "tax", label: "Tax" },
    { key: "total", label: "Total" },
    { key: "validationFlag", label: "Audit Flag" },
  ];

  return (
    <section className="mx-auto max-w-6xl px-6 py-8">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Field-Level Accuracy Suite
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Evaluates live extraction and rule-based mismatch detection across all {SAMPLE_INVOICES.length} invoice layouts against ground truth.
          </p>
        </div>

        <button
          type="button"
          disabled={isRunning}
          onClick={runSuite}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400 whitespace-nowrap shrink-0"
        >
          {isRunning ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Running {progressIndex} / {SAMPLE_INVOICES.length}...
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" />
              Run 15-Layout Benchmark
            </>
          )}
        </button>
      </div>

      {errorMessage && (
        <div className="mb-6 flex items-start gap-2.5 rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Summary KPI strip */}
      <div className="mb-6 grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Field-level accuracy</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {overallAccuracy !== null ? `${overallAccuracy}%` : "—"}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
            {totalPossible > 0 ? `${totalScore} / ${totalPossible} checks` : "Run suite to measure"}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Layouts evaluated</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {results.length} / {SAMPLE_INVOICES.length}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Diverse invoice formats</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Audit flag accuracy</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {results.length > 0 ? `${mismatchCorrect} / ${results.length}` : "—"}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Erroneous vs valid detection</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Avg extraction time</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {avgLatency !== null ? `${avgLatency} ms` : "—"}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">End-to-end API + Zod check</p>
        </div>
      </div>

      {/* Per-field breakdown */}
      {results.length > 0 && (
        <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-sm font-semibold text-slate-900">
            Accuracy by extracted field
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8">
            {fieldKeys.map(({ key, label }) => {
              const passed = results.filter((r) => r.fields[key]).length;
              const pct = Math.round((passed / results.length) * 100);
              return (
                <div key={key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600">{label}</span>
                    <span className="font-mono font-medium tabular-nums text-slate-900">
                      {pct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full transition-all ${
                        pct === 100
                          ? "bg-emerald-600"
                          : pct >= 80
                            ? "bg-blue-600"
                            : "bg-amber-600"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Results grid */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        {results.length === 0 && !isRunning ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-900">
              Ready to measure field-level accuracy
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Click "Run 15-Layout Benchmark" to extract all 15 sample invoices through the schema pipeline and compare every field against ground truth.
            </p>
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-2.5 font-medium">Sample Layout</th>
                <th className="px-3 py-2.5 text-center font-medium">Vendor</th>
                <th className="px-3 py-2.5 text-center font-medium">Inv #</th>
                <th className="px-3 py-2.5 text-center font-medium">Date</th>
                <th className="px-3 py-2.5 text-center font-medium">Items</th>
                <th className="px-3 py-2.5 text-center font-medium">Sum</th>
                <th className="px-3 py-2.5 text-center font-medium">Tax</th>
                <th className="px-3 py-2.5 text-center font-medium">Total</th>
                <th className="px-3 py-2.5 text-center font-medium">Audit</th>
                <th className="px-4 py-2.5 text-right font-medium">Extracted Total</th>
                <th className="px-4 py-2.5 text-right font-medium">Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {results.map((r) => (
                <tr key={r.sampleId} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2.5">
                    <p className="font-medium text-slate-900">{r.title}</p>
                    <p className="text-[11px] text-slate-500">{r.layoutType}</p>
                  </td>
                  {fieldKeys.map(({ key }) => (
                    <td key={key} className="px-3 py-2.5 text-center">
                      {r.fields[key] ? (
                        <CheckCircle2 className="mx-auto h-4 w-4 text-emerald-600" />
                      ) : (
                        <XCircle className="mx-auto h-4 w-4 text-rose-600" />
                      )}
                    </td>
                  ))}
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-800">
                    {formatMoney(r.extracted.total, r.extracted.currency)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-medium tabular-nums text-slate-900">
                    {r.score}/{r.maxScore}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
};
