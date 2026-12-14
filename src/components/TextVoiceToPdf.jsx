import { useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import { Upload, Sparkles, Download } from 'lucide-react';

export default function ScanCleaner({ easyMode }) {
  const [origUrl, setOrigUrl] = useState(null);
  const [cleanUrl, setCleanUrl] = useState(null);
  const [contrast, setContrast] = useState(145);
  const [brightness, setBrightness] = useState(118);
  const [grayscale, setGrayscale] = useState(true);
  const [sourceImg, setSourceImg] = useState(null);

  const applyFilter = (img, b, c, isGray) => {
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');

    ctx.filter = `brightness(${b}%) contrast(${c}%) ${isGray ? 'grayscale(100%)' : ''}`;
    ctx.drawImage(img, 0, 0);
    setCleanUrl(canvas.toDataURL('image/jpeg', 0.9));
  };

  const handleUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;

    if (origUrl) URL.revokeObjectURL(origUrl);
    const url = URL.createObjectURL(file);
    setOrigUrl(url);

    const img = new Image();
    img.onload = () => {
      setSourceImg(img);
      applyFilter(img, brightness, contrast, grayscale);
    };
    img.src = url;
  };

  const updateSettings = (newB, newC, newG) => {
    setBrightness(newB);
    setContrast(newC);
    setGrayscale(newG);
    if (sourceImg) applyFilter(sourceImg, newB, newC, newG);
  };

  const handleDownloadPdf = async () => {
    if (!cleanUrl) return;
    const pdfDoc = await PDFDocument.create();
    const jpgBytes = await fetch(cleanUrl).then((r) => r.arrayBuffer());
    const embedded = await pdfDoc.embedJpg(jpgBytes);

    const page = pdfDoc.addPage([595, 842]);
    const scale = Math.min(535 / embedded.width, 782 / embedded.height, 1);
    const w = embedded.width * scale;
    const h = embedded.height * scale;

    page.drawImage(embedded, {
      x: (595 - w) / 2,
      y: (842 - h) / 2,
      width: w,
      height: h,
    });

    const bytes = await pdfDoc.save();
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const blobUrl = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = 'cleaned-scan.pdf';
    link.click();

    setTimeout(() => URL.revokeObjectURL(blobUrl), 100);
  };

  return (
    <div className="space-y-6">
      <label className="block border-2 border-dashed border-slate-300 hover:border-indigo-500 rounded-2xl p-7 text-center cursor-pointer bg-slate-50 hover:bg-indigo-50/40 transition">
        <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
        <Upload className="w-9 h-9 text-indigo-600 mx-auto mb-2" />
        <p className={`font-semibold ${easyMode ? 'text-xl' : 'text-base'}`}>
          Upload Phone Photo of Document, Note, or Certificate
        </p>
        <p className="text-sm text-slate-500 mt-1">
          Removes gray shadows & turns background crisp white
        </p>
      </label>

      {cleanUrl && (
        <div className="space-y-5">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Paper Brightness: {brightness}%
              </label>
              <input
                type="range"
                min="90"
                max="160"
                value={brightness}
                onChange={(e) => updateSettings(Number(e.target.value), contrast, grayscale)}
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Text Contrast: {contrast}%
              </label>
              <input
                type="range"
                min="100"
                max="220"
                value={contrast}
                onChange={(e) => updateSettings(brightness, Number(e.target.value), grayscale)}
                className="w-full"
              />
            </div>
            <label className="flex items-center gap-2 font-semibold text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={grayscale}
                onChange={(e) => updateSettings(brightness, contrast, e.target.checked)}
                className="w-4 h-4"
              />
              Black & White Document Mode
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="border rounded-xl p-3 bg-slate-50">
              <p className="text-xs font-bold text-slate-500 mb-2">BEFORE (Original Photo)</p>
              <img src={origUrl} alt="Original" className="w-full max-h-80 object-contain rounded" />
            </div>
            <div className="border-2 border-indigo-200 rounded-xl p-3 bg-white">
              <p className="text-xs font-bold text-indigo-600 mb-2 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> AFTER (Cleaned Scan)
              </p>
              <img src={cleanUrl} alt="Cleaned" className="w-full max-h-80 object-contain rounded" />
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={handleDownloadPdf}
              className="flex-1 py-3 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-5 h-5" /> Download Clean PDF
            </button>
            <a
              href={cleanUrl}
              download="cleaned-scan.jpg"
              className="py-3 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center justify-center gap-2"
            >
              <Download className="w-5 h-5" /> Save JPG
            </a>
          </div>
        </div>
      )}
    </div>
  );
}