import { useState, useEffect } from 'react';
import { PDFDocument } from 'pdf-lib';
import { Upload, Files, Download, ArrowUp, ArrowDown, Trash2, AlertCircle } from 'lucide-react';

export default function PdfMerger({ easyMode }) {
  const [files, setFiles] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const [downloadUrl, setDownloadUrl] = useState(null);

  useEffect(() => {
    return () => {
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    };
  }, [downloadUrl]);

  const handleAddFiles = (e) => {
    const selected = Array.from(e.target.files || []).filter(
      (f) => f.type === 'application/pdf'
    );
    e.target.value = '';

    if (selected.length === 0) {
      setError('Please select valid PDF files.');
      return;
    }
    setError('');
    setDownloadUrl(null);
    setFiles((prev) => [...prev, ...selected]);
  };

  const moveFile = (index, direction) => {
    const updated = [...files];
    const target = index + direction;
    if (target < 0 || target >= updated.length) return;
    [updated[index], updated[target]] = [updated[target], updated[index]];
    setFiles(updated);
    setDownloadUrl(null);
  };

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
    setDownloadUrl(null);
  };

  const handleMerge = async () => {
    if (files.length < 2) {
      setError('Please add at least 2 PDF files to merge.');
      return;
    }
    setError('');
    setIsProcessing(true);

    try {
      const mergedPdf = await PDFDocument.create();

      for (const file of files) {
        const buffer = await file.arrayBuffer();
        const pdf = await PDFDocument.load(buffer);
        const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
        copiedPages.forEach((page) => mergedPdf.addPage(page));
      }

      const bytes = await mergedPdf.save();
      const blob = new Blob([bytes], { type: 'application/pdf' });
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(URL.createObjectURL(blob));
    } catch {
      setError('One of the PDFs could not be read or is password-protected.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <label className="block border-2 border-dashed border-slate-300 hover:border-indigo-500 rounded-2xl p-8 text-center cursor-pointer bg-slate-50 hover:bg-indigo-50/40 transition">
        <input
          type="file"
          accept="application/pdf"
          multiple
          onChange={handleAddFiles}
          className="hidden"
        />
        <Upload className="w-10 h-10 text-indigo-600 mx-auto mb-3" />
        <p className={`font-semibold ${easyMode ? 'text-xl' : 'text-base'}`}>
          Click to add PDF files (you can pick multiple)
        </p>
        <p className="text-sm text-slate-500 mt-1">
          Reorder them below before merging • 100% private
        </p>
      </label>

      {files.length > 0 && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="space-y-2">
            {files.map((file, idx) => (
              <div
                key={`${file.name}-${idx}`}
                className="flex items-center justify-between bg-white border border-slate-200 rounded-xl px-4 py-3"
              >
                <span className="font-medium truncate pr-4">
                  {idx + 1}. {file.name}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => moveFile(idx, -1)}
                    disabled={idx === 0}
                    className="p-2 rounded-lg hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                    title="Move Up"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveFile(idx, 1)}
                    disabled={idx === files.length - 1}
                    className="p-2 rounded-lg hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                    title="Move Down"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeFile(idx)}
                    className="p-2 rounded-lg hover:bg-red-50 text-red-600 cursor-pointer"
                    title="Remove"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={handleMerge}
            disabled={isProcessing}
            className={`w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer transition ${
              easyMode ? 'py-4 text-xl' : 'py-3'
            }`}
          >
            <Files className="w-5 h-5" />
            {isProcessing ? 'Merging PDFs...' : `Merge ${files.length} PDFs`}
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center gap-2 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {downloadUrl && (
        <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-4">
          <p className="font-bold text-emerald-900">Your combined PDF is ready!</p>
          <a
            href={downloadUrl}
            download="merged-document.pdf"
            className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-2"
          >
            <Download className="w-5 h-5" /> Download PDF
          </a>
        </div>
      )}
    </div>
  );
}