import { useState, useEffect } from 'react';
import imageCompression from 'browser-image-compression';
import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';
import { Upload, Minimize2, Download, CheckCircle2, AlertCircle } from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

const PRESETS = [
  { label: 'Under 50 KB', sub: 'Passport Photo', kb: 50 },
  { label: 'Under 100 KB', sub: 'ID / Signature', kb: 100 },
  { label: 'Under 200 KB', sub: 'Portal Limit', kb: 200 },
  { label: 'Under 500 KB', sub: 'Resume / Form', kb: 500 },
];

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function ImagePdfShrink({ easyMode }) {
  const [file, setFile] = useState(null);
  const [targetKb, setTargetKb] = useState(200);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  // Clean up object URL on unmount or when result changes
  useEffect(() => {
    return () => {
      if (result?.url) URL.revokeObjectURL(result.url);
    };
  }, [result]);

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    const isImage = selected.type.startsWith('image/');
    const isPdf = selected.type === 'application/pdf';
    if (!isImage && !isPdf) {
      setError('Please upload an Image (JPG, PNG, WebP) or a PDF file.');
      return;
    }

    setError('');
    setResult(null);
    setFile(selected);
  };

  const shrinkImage = async (imgFile, maxKb) => {
    const targetMB = (maxKb * 0.92) / 1024;
    let compressed = await imageCompression(imgFile, {
      maxSizeMB: Math.max(targetMB, 0.015),
      maxWidthOrHeight: maxKb <= 60 ? 800 : 1600,
      useWebWorker: true,
      initialQuality: 0.85,
    });

    if (compressed.size > maxKb * 1024) {
      compressed = await imageCompression(compressed, {
        maxSizeMB: Math.max(targetMB * 0.8, 0.01),
        maxWidthOrHeight: 600,
        useWebWorker: true,
        initialQuality: 0.6,
      });
    }
    return compressed;
  };

  const shrinkPdf = async (pdfFile, maxKb) => {
    const buffer = await pdfFile.arrayBuffer();
    const targetBytes = maxKb * 1024;

    // 1. Try lossless metadata & object stream optimization first
    const doc = await PDFDocument.load(buffer.slice(0));
    doc.setTitle('');
    doc.setAuthor('');
    doc.setSubject('');
    const losslessBytes = await doc.save({ useObjectStreams: true });
    if (losslessBytes.byteLength <= targetBytes) {
      return new Blob([losslessBytes], { type: 'application/pdf' });
    }

    // 2. Iterative page rasterization & JPEG compression
    // Use .slice(0) because pdfjs transfers/detaches the ArrayBuffer to its worker
    const loadingTask = pdfjsLib.getDocument({ data: buffer.slice(0) });
    const pdf = await loadingTask.promise;
    const numPages = pdf.numPages;

    const attempts = [
      { scale: 1.3, quality: 0.72 },
      { scale: 1.0, quality: 0.55 },
      { scale: 0.85, quality: 0.42 },
      { scale: 0.7, quality: 0.3 },
    ];

    let bestBlob = null;

    for (const { scale, quality } of attempts) {
      const outPdf = await PDFDocument.create();

      for (let i = 1; i <= numPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');

        await page.render({ canvasContext: ctx, viewport }).promise;
        const jpgDataUrl = canvas.toDataURL('image/jpeg', quality);
        const jpgBytes = await fetch(jpgDataUrl).then((r) => r.arrayBuffer());

        const embeddedImg = await outPdf.embedJpg(jpgBytes);
        const origViewport = page.getViewport({ scale: 1.0 });
        const newPage = outPdf.addPage([origViewport.width, origViewport.height]);
        newPage.drawImage(embeddedImg, {
          x: 0,
          y: 0,
          width: origViewport.width,
          height: origViewport.height,
        });
      }

      const outBytes = await outPdf.save({ useObjectStreams: true });
      bestBlob = new Blob([outBytes], { type: 'application/pdf' });
      if (bestBlob.size <= targetBytes) break;
    }

    return bestBlob;
  };

  const handleShrink = async () => {
    if (!file) return;
    const numericTarget = Math.max(10, Number(targetKb) || 200);
    setError('');
    setIsProcessing(true);

    try {
      const outputBlob = file.type.startsWith('image/')
        ? await shrinkImage(file, numericTarget)
        : await shrinkPdf(file, numericTarget);

      const savedPct = Math.max(
        0,
        Math.round(((file.size - outputBlob.size) / file.size) * 100)
      );

      setResult({
        url: URL.createObjectURL(outputBlob),
        newSize: outputBlob.size,
        savedPct,
        underTarget: outputBlob.size <= numericTarget * 1024,
      });
    } catch (err) {
      setError(err.message || 'Could not shrink this file.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* File Upload Box */}
      <label className="block border-2 border-dashed border-slate-300 hover:border-indigo-500 rounded-2xl p-8 text-center cursor-pointer bg-slate-50 hover:bg-indigo-50/40 transition">
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          onChange={handleFileChange}
          className="hidden"
        />
        <Upload className="w-10 h-10 text-indigo-600 mx-auto mb-3" />
        <p className={`font-semibold ${easyMode ? 'text-xl' : 'text-base'}`}>
          {file ? `${file.name} (${formatBytes(file.size)})` : 'Click to choose an Image or PDF'}
        </p>
        <p className="text-sm text-slate-500 mt-1">
          Supports JPG, PNG, WebP, and PDF • 100% offline in your browser
        </p>
      </label>

      {/* Target Size Controls */}
      {file && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-5">
          <div>
            <label className="block font-semibold mb-2">
              1. Pick a portal size limit (or type custom KB):
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
              {PRESETS.map((preset) => (
                <button
                  key={preset.kb}
                  type="button"
                  onClick={() => setTargetKb(preset.kb)}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition ${
                    Number(targetKb) === preset.kb
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-800 border-slate-300 hover:border-indigo-400'
                  }`}
                >
                  <div className="font-bold text-sm">{preset.label}</div>
                  <div
                    className={`text-xs ${
                      Number(targetKb) === preset.kb ? 'text-indigo-100' : 'text-slate-500'
                    }`}
                  >
                    {preset.sub}
                  </div>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-slate-700">Custom Target (KB):</span>
              <input
                type="number"
                min="10"
                max="10000"
                value={targetKb}
                onChange={(e) => setTargetKb(e.target.value)}
                className="w-32 border border-slate-300 rounded-xl px-3 py-2 bg-white font-semibold"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleShrink}
            disabled={isProcessing}
            className={`w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer transition ${
              easyMode ? 'py-4 text-xl' : 'py-3'
            }`}
          >
            <Minimize2 className="w-5 h-5" />
            {isProcessing ? 'Shrinking File...' : `Shrink to Under ${targetKb} KB`}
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

      {/* Result Banner */}
      {result && (
        <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" />
            <div>
              <p className="font-bold text-emerald-900">
                {formatBytes(file.size)} → {formatBytes(result.newSize)} ({result.savedPct}% smaller)
              </p>
              <p className="text-sm text-emerald-700">
                {result.underTarget
                  ? `Fits strictly under your ${targetKb} KB limit!`
                  : 'Compressed as far as safely possible while keeping text readable.'}
              </p>
            </div>
          </div>

          <a
            href={result.url}
            download={`shrunk-${file.name}`}
            className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-2 shrink-0"
          >
            <Download className="w-5 h-5" /> Download
          </a>
        </div>
      )}
    </div>
  );
}