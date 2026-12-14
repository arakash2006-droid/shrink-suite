import { useState, useRef, useEffect } from 'react';
import { Upload, ShieldAlert, Undo2, Download } from 'lucide-react';

export default function IdRedactor({ easyMode }) {
  const [imgSrc, setImgSrc] = useState(null);
  const [fileName, setFileName] = useState('redacted.jpg');
  const [boxes, setBoxes] = useState([]);
  const [currentBox, setCurrentBox] = useState(null);
  const [isDrawing, setIsDrawing] = useState(false);

  const canvasRef = useRef(null);
  const imageRef = useRef(null);

  const handleUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    setFileName(`redacted-${file.name.replace(/\.[^.]+$/, '')}.jpg`);
    setBoxes([]);
    setImgSrc(URL.createObjectURL(file));
  };

  useEffect(() => {
    if (!imgSrc || !canvasRef.current) return;
    const img = new Image();
    img.onload = () => {
      imageRef.current = img;
      const canvas = canvasRef.current;
      canvas.width = img.width;
      canvas.height = img.height;
      redraw(img, [], null);
    };
    img.src = imgSrc;

    return () => URL.revokeObjectURL(imgSrc);
  }, [imgSrc]);

  useEffect(() => {
    if (imageRef.current) {
      redraw(imageRef.current, boxes, currentBox);
    }
  }, [boxes, currentBox]);

  const redraw = (img, savedBoxes, activeBox) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);

    ctx.fillStyle = '#000000';
    for (const b of savedBoxes) {
      ctx.fillRect(b.x, b.y, b.w, b.h);
    }
    if (activeBox) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
      ctx.fillRect(activeBox.x, activeBox.y, activeBox.w, activeBox.h);
    }
  };

  const getCoords = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startDraw = (e) => {
    const { x, y } = getCoords(e);
    setIsDrawing(true);
    setCurrentBox({ x, y, w: 0, h: 0 });
  };

  const moveDraw = (e) => {
    if (!isDrawing || !currentBox) return;
    const { x, y } = getCoords(e);
    setCurrentBox({ ...currentBox, w: x - currentBox.x, h: y - currentBox.y });
  };

  const endDraw = () => {
    if (!isDrawing || !currentBox) return;
    setIsDrawing(false);
    if (Math.abs(currentBox.w) > 5 && Math.abs(currentBox.h) > 5) {
      setBoxes((prev) => [...prev, currentBox]);
    }
    setCurrentBox(null);
  };

  const handleDownload = () => {
    if (!canvasRef.current) return;
    const link = document.createElement('a');
    link.download = fileName;
    link.href = canvasRef.current.toDataURL('image/jpeg', 0.92);
    link.click();
  };

  return (
    <div className="space-y-6">
      <label className="block border-2 border-dashed border-slate-300 hover:border-indigo-500 rounded-2xl p-7 text-center cursor-pointer bg-slate-50 hover:bg-indigo-50/40 transition">
        <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
        <Upload className="w-9 h-9 text-indigo-600 mx-auto mb-2" />
        <p className={`font-semibold ${easyMode ? 'text-xl' : 'text-base'}`}>
          Upload ID Card, Receipt, or Document Image
        </p>
        <p className="text-sm text-slate-500 mt-1">
          Drag your mouse or finger over sensitive numbers to permanently black them out
        </p>
      </label>

      {imgSrc && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <span className="text-sm font-medium text-slate-700 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-amber-600" />
              Drag boxes over private info ({boxes.length} applied)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setBoxes((prev) => prev.slice(0, -1))}
                disabled={boxes.length === 0}
                className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-sm font-medium flex items-center gap-1 disabled:opacity-40 cursor-pointer"
              >
                <Undo2 className="w-4 h-4" /> Undo
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" /> Save Censored Image
              </button>
            </div>
          </div>

          <div className="border border-slate-300 rounded-xl overflow-hidden bg-slate-900 flex justify-center">
            <canvas
              ref={canvasRef}
              onMouseDown={startDraw}
              onMouseMove={moveDraw}
              onMouseUp={endDraw}
              onMouseLeave={endDraw}
              onTouchStart={startDraw}
              onTouchMove={moveDraw}
              onTouchEnd={endDraw}
              className="max-w-full max-h-125 cursor-crosshair touch-none"
            />
          </div>
        </div>
      )}
    </div>
  );
}