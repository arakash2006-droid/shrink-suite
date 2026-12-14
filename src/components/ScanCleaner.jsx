import { useState, useRef } from 'react';
import { PDFDocument } from 'pdf-lib';
import { Upload, Sparkles, Download, RotateCcw } from 'lucide-react';

const PRESETS = [
  { id: 'whiteboard', label: 'Magic Whiteboard (B&W)', brightness: 122, contrast: 165, grayscale: true },
  { id: 'receipt', label: 'Dark Text / Receipt', brightness: 130, contrast: 190, grayscale: true },
  { id: 'color', label: 'Clean Color Document', brightness: 115, contrast: 135, grayscale: false },
];

export default function ScanCleaner({ easyMode }) {
  const [origUrl, setOrigUrl] = useState(null);
  const [cleanUrl, setCleanUrl] = useState(null);
  const [activePreset, setActivePreset] = useState('whiteboard');
  const [brightness, setBrightness] = useState(122);
  const [contrast, setContrast] = useState(165);
  const [grayscale, setGrayscale] = useState(true);
  const [isExporting, setIsExporting] = useState(false);

  const sourceImgRef = useRef(null);

  const renderCleaned = (img, b, c, isGray) => {
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.filter = `brightness(${b}%) contrast(${c}%) ${isGray ? 'grayscale(100%)' : ''}`;
    ctx.drawImage(img, 0, 0);

    setCleanUrl(canvas.toDataURL('image/jpeg', 0.92));
  };

  const handleUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;

    if (origUrl) URL.revokeObjectURL(origUrl);
    const url = URL.createObjectURL(file);
    setOrigUrl(url);

    const img = new Image();
    img.onload = () => {
      sourceImgRef.current = img;
      renderCleaned(img, brightness, contrast, grayscale);
    };
    img.src = url;
  };

  const applyPreset = (preset) => {
    setActivePreset(preset.id);
    setBrightness(preset.brightness);
    setContrast(preset.contrast);
    setGrayscale(preset.grayscale);
    if (sourceImgRef.current) {
      renderCleaned(sourceImgRef.current, preset.brightness, preset.contrast, preset.grayscale);
    }
  };

  const updateSlider = (newB, newC, newG) => {
    setActivePreset('custom');
    setBrightness(newB);
    setContrast(newC);
    setGrayscale(newG);
    if (sourceImgRef.current) {
      renderCleaned(sourceImgRef.current, newB, newC, newG);
    }
  };

  const handleDownloadPdf = async () => {
    if (!cleanUrl) return;
    setIsExporting(true);
    try {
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
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'cleaned-document.pdf';
      link.click();
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <label className="block border-2 border-dashed border-slate-300 hover:border-indigo-500 rounded-2xl p-8 text-center cursor-pointer bg-slate-50 hover:bg-indigo-50/40 transition">
        <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
        <Upload className="w-10 h-10 text-indigo-600 mx-auto mb-2" />
        <p className={`font-semibold ${easyMode ? 'text-xl' : 'text-base'}`}>
          Upload Phone Photo of Document, Certificate, or Bill
        </p>
        <p className="text-sm text-slate-500 mt-1">
          Removes gray room shadows & turns background crisp white • 100% offline
        </p>
      </label>

      {cleanUrl && (
        <div className="space-y-5">
          {/* One-Click Mode Presets */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Quick Scan Presets
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className={`py-2.5 px-4 rounded-xl border text-sm font-semibold cursor-pointer transition ${
                    activePreset === p.id
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-700 border-slate-300 hover:border-indigo-400'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Fine-Tune Controls */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Paper Brightness: {brightness}%
              </label>
              <input
                type="range"
                min="90"
                max="170"
                value={brightness}
                onChange={(e) => updateSlider(Number(e.target.value), contrast, grayscale)}
                className="w-full cursor-pointer"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Ink Contrast: {contrast}%
              </label>
              <input
                type="range"
                min="100"
                max="230"
                value={contrast}
                onChange={(e) => updateSlider(brightness, Number(e.target.value), grayscale)}
                className="w-full cursor-pointer"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 font-semibold text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={grayscale}
                  onChange={(e) => updateSlider(brightness, contrast, e.target.checked)}
                  className="w-4 h-4"
                />
                Black & White
              </label>
              <button
                type="button"
                onClick={() => applyPreset(PRESETS[0])}
                title="Reset"
                className="p-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 text-slate-600" />
              </button>
            </div>
          </div>

          {/* Side-by-Side Comparison */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="border border-slate-200 rounded-xl p-3 bg-slate-50">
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

          {/* Export Buttons */}
          <div className="flex flex-wrap gap-3">
            <button
              onClick={handleDownloadPdf}
              disabled={isExporting}
              className={`flex-1 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold flex items-center justify-center gap-2 cursor-pointer transition ${
                easyMode ? 'py-4 text-xl' : 'py-3'
              }`}
            >
              <Download className="w-5 h-5" />
              {isExporting ? 'Creating PDF...' : 'Download Clean A4 PDF'}
            </button>
            <a
              href={cleanUrl}
              download="cleaned-scan.jpg"
              className={`px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center justify-center gap-2 ${
                easyMode ? 'py-4 text-xl' : 'py-3'
              }`}
            >
              <Download className="w-5 h-5" /> Save JPG
            </a>
          </div>
        </div>
      )}
    </div>
  );
}