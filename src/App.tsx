import React, { useEffect, useState } from "react";
import { ExtractorInputView, type UploadedFilePayload } from "./components/ExtractorInputView.tsx";
import { InvoiceReviewView } from "./components/InvoiceReviewView.tsx";
import { SampleLibraryView } from "./components/SampleLibraryView.tsx";
import { AccuracySuiteView } from "./components/AccuracySuiteView.tsx";
import { ReviewQueueView } from "./components/ReviewQueueView.tsx";
import { SAMPLE_INVOICES, type SampleInvoice } from "./data/sampleInvoices.ts";
import {
  buildCsvContent,
  downloadTextFile,
  loadSavedQueue,
  persistSavedQueue,
  type SavedInvoiceRecord,
} from "./lib/exportAndMetrics.ts";
import { validateInvoice, type InvoiceExtraction } from "./lib/invoiceSchema.ts";

type ActiveTab = "extractor" | "review" | "queue" | "library" | "accuracy";

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("extractor");
  const [pastedText, setPastedText] = useState<string>(SAMPLE_INVOICES[0].rawText);
  const [uploadedFile, setUploadedFile] = useState<UploadedFilePayload | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [queue, setQueue] = useState<SavedInvoiceRecord[]>(() => loadSavedQueue());
  const [activeRecordId, setActiveRecordId] = useState<string | null>(null);

  useEffect(() => {
    persistSavedQueue(queue);
  }, [queue]);

  const activeRecord =
    queue.find((r) => r.id === activeRecordId) ?? queue[0] ?? null;

  const runExtraction = async (options?: {
    textOverride?: string;
    sourceNameOverride?: string;
    sourceTypeOverride?: SavedInvoiceRecord["sourceType"];
    ignoreUploadedFile?: boolean;
  }) => {
    setIsExtracting(true);
    setErrorMessage(null);

    try {
      const useFile = !options?.ignoreUploadedFile ? uploadedFile : null;
      const textToSend = options?.textOverride ?? pastedText;

      const body = useFile
        ? {
            file: {
              name: useFile.name,
              mimeType: useFile.mimeType,
              base64Data: useFile.base64Data,
            },
          }
        : { text: textToSend };

      const response = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "Failed to extract invoice data.");
      }

      const now = new Date().toISOString();
      const sourceType: SavedInvoiceRecord["sourceType"] =
        options?.sourceTypeOverride ??
        (useFile
          ? useFile.mimeType === "application/pdf"
            ? "pdf"
            : useFile.mimeType.startsWith("image/")
              ? "image"
              : "text"
          : "text");

      const newRecord: SavedInvoiceRecord = {
        id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        sourceName:
          options?.sourceNameOverride ??
          (useFile ? useFile.name : payload.extracted.vendor || "Pasted invoice text"),
        sourceType,
        rawText: payload.rawText || textToSend,
        fileDataUrl: useFile?.previewDataUrl,
        fileMimeType: useFile?.mimeType,
        extracted: payload.extracted,
        validation: payload.validation,
        createdAt: now,
        updatedAt: now,
        timingMs: payload.timingMs,
      };

      setQueue((prev) => [newRecord, ...prev]);
      setActiveRecordId(newRecord.id);
      setActiveTab("review");
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "An unexpected error occurred."
      );
    } finally {
      setIsExtracting(false);
    }
  };

  const handleUpdateExtracted = (updated: InvoiceExtraction) => {
    if (!activeRecord) return;
    const validation = validateInvoice(updated);
    const updatedAt = new Date().toISOString();
    setQueue((prev) =>
      prev.map((rec) =>
        rec.id === activeRecord.id
          ? { ...rec, extracted: updated, validation, updatedAt }
          : rec
      )
    );
  };

  const handleLoadSampleIntoInput = (sample: SampleInvoice) => {
    setUploadedFile(null);
    setPastedText(sample.rawText);
    setErrorMessage(null);
    setActiveTab("extractor");
  };

  const handleRunSampleNow = (sample: SampleInvoice) => {
    setUploadedFile(null);
    setPastedText(sample.rawText);
    setActiveTab("extractor");
    void runExtraction({
      textOverride: sample.rawText,
      sourceNameOverride: `${sample.title} (${sample.layoutType})`,
      sourceTypeOverride: "sample",
      ignoreUploadedFile: true,
    });
  };

  const handleTopBarExport = () => {
    if (activeTab === "review" && activeRecord) {
      const csv = buildCsvContent([activeRecord]);
      const safeName = (
        activeRecord.extracted.invoice_number ||
        activeRecord.extracted.vendor ||
        "invoice"
      )
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, "-");
      downloadTextFile(`${safeName}-extracted.csv`, csv, "text/csv;charset=utf-8;");
      return;
    }
    if (queue.length > 0) {
      const csv = buildCsvContent(queue);
      downloadTextFile("ledgerparse-queue.csv", csv, "text/csv;charset=utf-8;");
      return;
    }
    setActiveTab("extractor");
  };

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: "extractor", label: "Extractor" },
    { id: "queue", label: `Review Queue (${queue.length})` },
    { id: "library", label: "Sample Library" },
    { id: "accuracy", label: "Accuracy Suite" },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-3.5">
          {/* Zone 1: Brand wordmark */}
          <a
            href="#extractor"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab("extractor");
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            LedgerParse
          </a>

          {/* Zone 2: Concise single-line navigation links */}
          <nav className="flex items-center gap-6 overflow-x-auto text-sm font-medium">
            {navItems.map((item) => {
              const isCurrent =
                activeTab === item.id ||
                (activeTab === "review" && item.id === "extractor");
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`border-b-2 py-1 text-xs transition-colors whitespace-nowrap shrink-0 ${
                    isCurrent
                      ? "border-slate-900 text-slate-900"
                      : "border-transparent text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleTopBarExport}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              {queue.length > 0 || activeTab === "review"
                ? "Export CSV"
                : "Start Extraction"}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {activeTab === "extractor" && (
          <ExtractorInputView
            pastedText={pastedText}
            onChangeText={setPastedText}
            uploadedFile={uploadedFile}
            onSelectFile={setUploadedFile}
            onExtract={() => void runExtraction()}
            isExtracting={isExtracting}
            errorMessage={errorMessage}
            onLoadSample={handleLoadSampleIntoInput}
            onOpenLibrary={() => setActiveTab("library")}
          />
        )}

        {activeTab === "review" && activeRecord && (
          <InvoiceReviewView
            record={activeRecord}
            onUpdateExtracted={handleUpdateExtracted}
            onBackToInput={() => setActiveTab("extractor")}
          />
        )}

        {activeTab === "queue" && (
          <ReviewQueueView
            records={queue}
            onOpenRecord={(rec) => {
              setActiveRecordId(rec.id);
              setActiveTab("review");
            }}
            onDeleteRecord={(id) => {
              setQueue((prev) => prev.filter((r) => r.id !== id));
              if (activeRecordId === id) setActiveRecordId(null);
            }}
            onClearAll={() => {
              setQueue([]);
              setActiveRecordId(null);
            }}
            onGoToExtractor={() => setActiveTab("extractor")}
          />
        )}

        {activeTab === "library" && (
          <SampleLibraryView
            onLoadIntoInput={handleLoadSampleIntoInput}
            onRunExtractionNow={handleRunSampleNow}
          />
        )}

        {activeTab === "accuracy" && <AccuracySuiteView />}
      </main>
    </div>
  );
}
