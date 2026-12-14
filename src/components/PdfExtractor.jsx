import { useState, useEffect } from 'react';
import { PDFDocument } from 'pdf-lib';
import { Upload, Scissors, Download, FileText, AlertCircle } from 'lucide-react';

function parsePageRanges(input, totalPages) {
  const indices = new Set();
  const parts = input.split(',').map((s) => s.trim()).filter(Boolean);

  for (const part of parts) {
    if (part.includes('-')) {
      const [start, end] = part.split('-').map(Number);
      if (start >= 1 && end <= totalPages && start <= end) {
        for (let p = start; p <= end; p++) indices.add(p - 1);
      }
    } else {
      const page = Number(part);
      if (page >= 1 && page <= totalPages) indices.add(page - 1);
    }
  }
  return Array.from(indices).sort((a, b) => a - b);
}

export default function PdfExtractor({ easyMode }) {
  const [file, setFile] = useState(null);
  const [totalPages, setTotalPages] = useState(0);
  const [rangeInput, setRangeInput] = useState('');
  const [error, setError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [downloadUrl, setDownloadUrl] = useState(null);
  const [extractedCount, setExtractedCount] = useState(0);

  // Clean up object URLs on unmount to prevent memory leaks
  useEffect(() => {
    return () => {
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    };
  }, [downloadUrl]);

  const handleFileUpload = async (e) => {
    const selected = e.target.files?.[0];
    if (!selected || selected.type !== 'application/pdf') {
      setError('Please select a valid PDF file.');
      return;
    }

    setError('');
    setDownloadUrl(null);
    setFile(selected);

    try {
      const buffer = await selected.arrayBuffer();
      const pdf = await PDFDocument.load(buffer);
      const count = pdf.getPageCount();
      setTotalPages(count);
      setRangeInput(count > 1 ? `1-${Math.min(2, count)}` : '1');
    } catch {
      setError('Could not read this PDF. It may be password-protected.');
      setFile(null);
    }
  };

  const handleExtract = async () => {
    if (!file) return;
    setError('');
    setIsProcessing(true);

    try {
      const indices = parsePageRanges(rangeInput, totalPages);
      if (indices.length === 0) {
        throw new Error(`Enter valid page numbers between 1 and ${totalPages} (e.g., 1, 3-5).`);
      }

      const buffer = await file.arrayBuffer();
      const sourcePdf = await PDFDocument.load(buffer);
      const newPdf = await PDFDocument.create();

      const copiedPages = await newPdf.copyPages(sourcePdf, indices);
      copiedPages.forEach((page) => newPdf.addPage(page));

      const pdfBytes = await newPdf.save();
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });

      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(URL.createObjectURL(blob));
      setExtractedCount(indices.length);
    } catch (err) {
      setError(err.message || 'Failed to extract pages.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* File Drop / Upload Box */}
      <label className="block border-2 border-dashed border-slate-300 hover:border-indigo-500 rounded-2xl p-8 text-center cursor-pointer bg-slate-50 hover:bg-indigo-50/40 transition">
        <input type="file" accept="application/pdf" onChange={handleFileUpload} className="hidden" />
        <Upload className="w-10 h-10 text-indigo-600 mx-auto mb-3" />
        <p className={`font-semibold ${easyMode ? 'text-xl' : 'text-base'}`}>
          {file ? file.name : 'Click to choose a PDF file'}
        </p>
        <p className="text-sm text-slate-500 mt-1">
          {totalPages > 0 ? `Total pages: ${totalPages}` : '100% private — processed locally on your device'}
        </p>
      </label>

      {/* Page Range Input */}
      {totalPages > 0 && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <label className="block font-semibold mb-1">
              Which pages do you want to keep? (1 to {totalPages})
            </label>
            <input
              type="text"
              value={rangeInput}
              onChange={(e) => setRangeInput(e.target.value)}
              placeholder="e.g. 1, 3-5, 8"
              className={`w-full border border-slate-300 rounded-xl px-4 py-3 bg-white focus:outline-none focus:border-indigo-600 ${
                easyMode ? 'text-xl' : 'text-base'
              }`}
            />
            <p className="text-xs text-slate-500 mt-1.5">
              Tip: Use commas for single pages and dashes for ranges (for example: <strong>1, 4-6</strong>).
            </p>
          </div>

          <button
            onClick={handleExtract}
            disabled={isProcessing}
            className={`w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer transition ${
              easyMode ? 'py-4 text-xl' : 'py-3'
            }`}
          >
            <Scissors className="w-5 h-5" />
            {isProcessing ? 'Extracting Pages...' : 'Create New PDF'}
          </button>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center gap-2 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Download Output */}
      {downloadUrl && (
        <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <FileText className="w-8 h-8 text-emerald-600 shrink-0" />
            <div>
              <p className="font-bold text-emerald-900">Ready to download!</p>
              <p className="text-sm text-emerald-700">
                Extracted {extractedCount} {extractedCount === 1 ? 'page' : 'pages'} into a new PDF.
              </p>
            </div>
          </div>

          <a
            href={downloadUrl}
            download={`extracted-${file.name}`}
            className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-2 shrink-0"
          >
            <Download className="w-5 h-5" /> Download PDF
          </a>
        </div>
      )}
    </div>
  );
}