import { useState } from 'react';
import JSZip from 'jszip';
import { PackageCheck, Download, Upload, CheckCircle2, AlertCircle } from 'lucide-react';

const PORTAL_PRESETS = [
  {
    id: 'kpsc',
    name: 'Kerala PSC (Thulasi)',
    slots: [
      { key: 'photo', label: 'Passport Photo', width: 150, height: 200, minKb: 10, maxKb: 30, fileName: 'kpsc-photo.jpg' },
      { key: 'sign', label: 'Signature', width: 150, height: 100, minKb: 5, maxKb: 30, fileName: 'kpsc-signature.jpg' },
    ],
  },
  {
    id: 'ssc-upsc',
    name: 'SSC / UPSC Standard',
    slots: [
      { key: 'photo', label: 'Passport Photo', width: 200, height: 230, minKb: 20, maxKb: 50, fileName: 'photo.jpg' },
      { key: 'sign', label: 'Signature', width: 140, height: 60, minKb: 10, maxKb: 20, fileName: 'signature.jpg' },
    ],
  },
  {
    id: 'custom',
    name: 'Custom KB Range & Pixels',
    slots: [
      { key: 'custom1', label: 'Custom Image', width: 300, height: 300, minKb: 20, maxKb: 100, fileName: 'custom-sized.jpg' },
    ],
  },
];

async function processSlotImage(file, { width, height, minKb, maxKb }) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  const srcRatio = bitmap.width / bitmap.height;
  const dstRatio = width / height;
  let sx = 0, sy = 0, sw = bitmap.width, sh = bitmap.height;

  if (srcRatio > dstRatio) {
    sw = bitmap.height * dstRatio;
    sx = (bitmap.width - sw) / 2;
  } else {
    sh = bitmap.width / dstRatio;
    sy = (bitmap.height - sh) / 2;
  }
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, width, height);

  const toBlob = (q) => new Promise((res) => canvas.toBlob(res, 'image/jpeg', q));

  let low = 0.1, high = 0.98, bestBlob = await toBlob(0.8);
  for (let i = 0; i < 8; i++) {
    const mid = (low + high) / 2;
    const blob = await toBlob(mid);
    if (blob.size <= maxKb * 1024) {
      bestBlob = blob;
      low = mid;
    } else {
      high = mid;
    }
  }

  if (bestBlob.size < minKb * 1024) {
    const maxQBlob = await toBlob(1.0);
    if (maxQBlob.size <= maxKb * 1024) bestBlob = maxQBlob;
  }

  return bestBlob;
}

export default function PortalPacker({ easyMode }) {
  const [selectedPresetId, setSelectedPresetId] = useState('kpsc');
  const [customConfig, setCustomConfig] = useState({ width: 300, height: 300, minKb: 20, maxKb: 100 });
  const [files, setFiles] = useState({});
  const [results, setResults] = useState({});
  const [zipUrl, setZipUrl] = useState(null);
  const [isPacking, setIsPacking] = useState(false);
  const [error, setError] = useState('');

  const preset = PORTAL_PRESETS.find((p) => p.id === selectedPresetId);
  const activeSlots = selectedPresetId === 'custom'
    ? [{ ...preset.slots[0], ...customConfig }]
    : preset.slots;

  const handlePackAll = async () => {
    setError('');
    setIsPacking(true);
    try {
      const zip = new JSZip();
      const newResults = {};
      let count = 0;

      for (const slot of activeSlots) {
        const file = files[slot.key];
        if (!file) continue;
        const blob = await processSlotImage(file, slot);
        zip.file(slot.fileName, blob);
        newResults[slot.key] = {
          url: URL.createObjectURL(blob),
          kb: (blob.size / 1024).toFixed(1),
          fileName: slot.fileName,
          dims: `${slot.width}×${slot.height} px`,
        };
        count++;
      }

      if (count === 0) {
        throw new Error('Please upload at least one image first.');
      }

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      if (zipUrl) URL.revokeObjectURL(zipUrl);
      setZipUrl(URL.createObjectURL(zipBlob));
      setResults(newResults);
    } catch (err) {
      setError(err.message || 'Failed to pack files.');
    } finally {
      setIsPacking(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <label className="block font-semibold mb-2">1. Select Exam / Portal Rule:</label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {PORTAL_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setSelectedPresetId(p.id);
                setResults({});
                setZipUrl(null);
              }}
              className={`p-3.5 rounded-xl border text-left font-semibold cursor-pointer transition ${
                selectedPresetId === p.id
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-slate-50 text-slate-800 border-slate-300 hover:border-indigo-400'
              }`}
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {selectedPresetId === 'custom' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
          {[
            { label: 'Width (px)', key: 'width' },
            { label: 'Height (px)', key: 'height' },
            { label: 'Min KB', key: 'minKb' },
            { label: 'Max KB', key: 'maxKb' },
          ].map((field) => (
            <div key={field.key}>
              <label className="block text-xs font-semibold text-slate-600 mb-1">{field.label}</label>
              <input
                type="number"
                value={customConfig[field.key]}
                onChange={(e) =>
                  setCustomConfig({ ...customConfig, [field.key]: Number(e.target.value) })
                }
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white font-semibold"
              />
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {activeSlots.map((slot) => (
          <div key={slot.key} className="border-2 border-dashed border-slate-300 rounded-xl p-5 bg-slate-50">
            <div className="flex justify-between items-start mb-2">
              <h4 className="font-bold">{slot.label}</h4>
              <span className="text-xs font-semibold bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded">
                {slot.width}×{slot.height} px • {slot.minKb}–{slot.maxKb} KB
              </span>
            </div>

            <label className="mt-3 flex items-center justify-center gap-2 py-3 px-4 bg-white border border-slate-300 hover:border-indigo-500 rounded-xl cursor-pointer font-medium text-sm">
              <Upload className="w-4 h-4 text-indigo-600" />
              <span className="truncate">
                {files[slot.key] ? files[slot.key].name : `Choose ${slot.label}`}
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setFiles({ ...files, [slot.key]: e.target.files?.[0] })}
                className="hidden"
              />
            </label>

            {results[slot.key] && (
              <div className="mt-3 flex items-center justify-between text-xs text-emerald-800 bg-emerald-50 p-2.5 rounded-lg border border-emerald-200">
                <span className="flex items-center gap-1 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  {results[slot.key].kb} KB ({results[slot.key].dims})
                </span>
                <a
                  href={results[slot.key].url}
                  download={results[slot.key].fileName}
                  className="underline font-bold"
                >
                  Save JPG
                </a>
              </div>
            )}
          </div>
        ))}
      </div>

      <button
        onClick={handlePackAll}
        disabled={isPacking}
        className={`w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer transition ${
          easyMode ? 'py-4 text-xl' : 'py-3'
        }`}
      >
        <PackageCheck className="w-5 h-5" />
        {isPacking ? 'Formatting Files...' : 'Format & Pack All Files'}
      </button>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center gap-2 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {zipUrl && (
        <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-4">
          <p className="font-bold text-emerald-900">Portal Pack ZIP is ready!</p>
          <a
            href={zipUrl}
            download={`${selectedPresetId}-portal-pack.zip`}
            className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-2"
          >
            <Download className="w-5 h-5" /> Download ZIP
          </a>
        </div>
      )}
    </div>
  );
}