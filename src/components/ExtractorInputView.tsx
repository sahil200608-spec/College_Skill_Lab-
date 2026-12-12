import React, { useRef, useState } from "react";
import { FileUp, FileText, X, ArrowRight, Loader2, AlertCircle } from "lucide-react";
import { SAMPLE_INVOICES, type SampleInvoice } from "../data/sampleInvoices.ts";

export interface UploadedFilePayload {
  name: string;
  mimeType: string;
  size: number;
  base64Data: string;
  previewDataUrl?: string;
}

interface ExtractorInputViewProps {
  pastedText: string;
  onChangeText: (text: string) => void;
  uploadedFile: UploadedFilePayload | null;
  onSelectFile: (file: UploadedFilePayload | null) => void;
  onExtract: () => void;
  isExtracting: boolean;
  errorMessage: string | null;
  onLoadSample: (sample: SampleInvoice) => void;
  onOpenLibrary: () => void;
}

const ACCEPTED_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const ExtractorInputView: React.FC<ExtractorInputViewProps> = ({
  pastedText,
  onChangeText,
  uploadedFile,
  onSelectFile,
  onExtract,
  isExtracting,
  errorMessage,
  onLoadSample,
  onOpenLibrary,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const handleFile = (file: File) => {
    setFileError(null);
    const mime =
      file.type ||
      (file.name.endsWith(".pdf")
        ? "application/pdf"
        : file.name.endsWith(".txt")
          ? "text/plain"
          : "");

    if (!ACCEPTED_TYPES.includes(mime) && !file.name.match(/\.(pdf|png|jpe?g|webp|txt)$/i)) {
      setFileError("Unsupported format. Please upload a PDF, PNG, JPG, WEBP, or TXT file.");
      return;
    }

    if (file.size > 12 * 1024 * 1024) {
      setFileError("File exceeds 12 MB limit.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      onSelectFile({
        name: file.name,
        mimeType: mime || "application/octet-stream",
        size: file.size,
        base64Data: result,
        previewDataUrl:
          mime.startsWith("image/") || mime === "application/pdf" ? result : undefined,
      });
    };
    reader.onerror = () => {
      setFileError("Failed to read the selected file.");
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) handleFile(dropped);
  };

  const quickSamples = [
    SAMPLE_INVOICES[0], // ACME Supplies (mismatch)
    SAMPLE_INVOICES[1], // Northstar Logistics
    SAMPLE_INVOICES[2], // Summit Hardware receipt
    SAMPLE_INVOICES[5], // Atelier Braun EUR
  ];

  const canExtract = Boolean(uploadedFile || pastedText.trim()) && !isExtracting;

  return (
    <section className="mx-auto max-w-6xl px-6 py-8">
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Invoice Data Extractor
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Upload an invoice (PDF or image) or paste its raw text to extract structured JSON and audit totals.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span>15 sample layouts available</span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={onOpenLibrary}
            className="font-medium text-blue-700 hover:text-blue-800 hover:underline whitespace-nowrap shrink-0"
          >
            Browse Sample Library
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="grid grid-cols-1 divide-y divide-slate-200 lg:grid-cols-2 lg:divide-x lg:divide-y-0">
          {/* Left column: Upload a file */}
          <div className="flex flex-col p-6">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Upload a file</h2>
              <span className="text-xs text-slate-500">PDF, PNG, JPG, or TXT</span>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed px-6 py-10 text-center transition-colors ${
                isDragging
                  ? "border-blue-600 bg-blue-50/50"
                  : "border-slate-300 bg-slate-50/60 hover:border-slate-400"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,.txt"
                className="hidden"
                onChange={(e) => {
                  const chosen = e.target.files?.[0];
                  if (chosen) handleFile(chosen);
                  e.target.value = "";
                }}
              />

              {uploadedFile ? (
                <div className="flex w-full max-w-sm flex-col items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 max-w-full">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {uploadedFile.name}
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                      {uploadedFile.mimeType} · {formatBytes(uploadedFile.size)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                    >
                      Replace file
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectFile(null)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-rose-700 whitespace-nowrap shrink-0"
                    >
                      <X className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600">
                    <FileUp className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-medium text-slate-900">
                    Drop an invoice here
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    PDF, PNG, JPG, WEBP, or TXT up to 12 MB
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-4 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
                  >
                    Choose file
                  </button>
                </>
              )}
            </div>

            {fileError && (
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{fileError}</span>
              </div>
            )}
          </div>

          {/* Right column: Or paste invoice text */}
          <div className="flex flex-col p-6">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Or paste invoice text
              </h2>
              {pastedText.trim() && (
                <button
                  type="button"
                  onClick={() => onChangeText("")}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800 whitespace-nowrap shrink-0"
                >
                  Clear text
                </button>
              )}
            </div>

            <textarea
              value={pastedText}
              onChange={(e) => onChangeText(e.target.value)}
              placeholder={`ACME Supplies\nInvoice INV-2041\nDate 2026-11-18\n\nWidgets x 4            40.00\nCables x 2             15.00\nTax                     5.50\nTotal                  62.00`}
              rows={10}
              className="w-full flex-1 resize-y rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 font-mono text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
            />

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500">Quick fill:</span>
              {quickSamples.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => onLoadSample(sample)}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-100 whitespace-nowrap shrink-0"
                >
                  {sample.title}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom action bar */}
        <div className="flex flex-col gap-3 border-t border-slate-200 bg-slate-50/60 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={!canExtract}
              onClick={onExtract}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300 whitespace-nowrap shrink-0"
            >
              {isExtracting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Extracting & validating...
                </>
              ) : (
                <>
                  Extract data
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
            <span className="text-xs text-slate-500">
              {uploadedFile
                ? `Ready to process ${uploadedFile.name}`
                : "PDFs and text are parsed locally first, then validated against strict JSON schema."}
            </span>
          </div>
        </div>
      </div>

      {errorMessage && (
        <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
          <div>
            <p className="font-medium">Extraction failed</p>
            <p className="mt-0.5 text-xs text-rose-800">{errorMessage}</p>
          </div>
        </div>
      )}
    </section>
  );
};
