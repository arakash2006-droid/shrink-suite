import { useState, useEffect } from 'react';
import { PDFDocument } from 'pdf-lib';
import { Upload, Image as ImageIcon, Download, Trash2, AlertCircle } from 'lucide-react';

export default function PhotoToPdf({ easyMode }) {
  const [images, setImages] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const [downloadUrl, setDownloadUrl] = useState(null);

  useEffect(() => {
    return () => {
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    };
  }, [downloadUrl]);

  const handleAddImages = (e) => {
    const selected = Array.from(e.target.files || []).filter((f) =>
      f.type.startsWith('image/')
    );
    e.target.value = '';

    if (selected.length === 0) {
      setError('Please select JPG or PNG images.');
      return;
    }
    setError('');
    setDownloadUrl(null);
    setImages((prev) => [...prev, ...selected]);
  };

  const removeImage = (index) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
    setDownloadUrl(null);
  };

  const handleCreatePdf = async () => {
    if (images.length === 0) return;
    setError('');
    setIsProcessing(true);

    try {
      const pdfDoc = await PDFDocument.create();

      for (const file of images) {
        const imgBitmap = await createImageBitmap(file);
        const canvas = document.createElement('canvas');
        canvas.width = imgBitmap.width;
        canvas.height = imgBitmap.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(imgBitmap, 0, 0);
        imgBitmap.close();

        const jpgDataUrl = canvas.toDataURL('image/jpeg', 0.88);
        const jpgBytes = await fetch(jpgDataUrl).then((r) => r.arrayBuffer());
        const embedded = await pdfDoc.embedJpg(jpgBytes);

        const page = pdfDoc.addPage([595, 842]);
        const maxW = 535;
        const maxH = 782;
        const scale = Math.min(maxW / embedded.width, maxH / embedded.height, 1);
        const w = embedded.width * scale;
        const h = embedded.height * scale;

        page.drawImage(embedded, {
          x: (595 - w) / 2,
          y: (842 - h) / 2,
          width: w,
          height: h,
        });
      }

      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(URL.createObjectURL(blob));
    } catch {
      setError('Failed to convert one or more images to PDF.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <label className="block border-2 border-dashed border-slate-300 hover:border-indigo-500 rounded-2xl p-8 text-center cursor-pointer bg-slate-50 hover:bg-indigo-50/40 transition">
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={handleAddImages}
          className="hidden"
        />
        <Upload className="w-10 h-10 text-indigo-600 mx-auto mb-3" />
        <p className={`font-semibold ${easyMode ? 'text-xl' : 'text-base'}`}>
          Click to select photos or document scans
        </p>
        <p className="text-sm text-slate-500 mt-1">
          Each photo becomes an A4 page in your PDF • 100% offline
        </p>
      </label>

      {images.length > 0 && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="space-y-2">
            {images.map((img, idx) => (
              <div
                key={`${img.name}-${idx}`}
                className="flex items-center justify-between bg-white border border-slate-200 rounded-xl px-4 py-3"
              >
                <span className="font-medium truncate pr-4">
                  Page {idx + 1}: {img.name}
                </span>
                <button
                  type="button"
                  onClick={() => removeImage(idx)}
                  className="p-2 rounded-lg hover:bg-red-50 text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <button
            onClick={handleCreatePdf}
            disabled={isProcessing}
            className={`w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer transition ${
              easyMode ? 'py-4 text-xl' : 'py-3'
            }`}
          >
            <ImageIcon className="w-5 h-5" />
            {isProcessing ? 'Building PDF...' : `Convert ${images.length} Photo(s) to PDF`}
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
          <p className="font-bold text-emerald-900">Your Photo PDF is ready!</p>
          <a
            href={downloadUrl}
            download="scanned-photos.pdf"
            className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-2"
          >
            <Download className="w-5 h-5" /> Download PDF
          </a>
        </div>
      )}
    </div>
  );
}