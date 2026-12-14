import { useState, useRef, useEffect } from 'react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { Mic, Square, Download, FileText, Trash2, AlertCircle } from 'lucide-react';

const LANGUAGES = [
  { code: 'en-IN', label: 'English (India)' },
  { code: 'en-US', label: 'English (US)' },
  { code: 'ml-IN', label: 'Malayalam (മലയാളം)' },
  { code: 'hi-IN', label: 'Hindi (हिन्दी)' },
];

export default function TextVoiceToPdf({ easyMode }) {
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [interimText, setInterimText] = useState('');
  const [lang, setLang] = useState('en-IN');
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState('');

  const recognitionRef = useRef(null);
  const shouldKeepListeningRef = useRef(false);

  // Stop mic cleanly if user leaves this tool
  useEffect(() => {
    return () => {
      shouldKeepListeningRef.current = false;
      recognitionRef.current?.stop();
    };
  }, []);

  const toggleMic = () => {
    setError('');

    if (isListening) {
      shouldKeepListeningRef.current = false;
      recognitionRef.current?.stop();
      setIsListening(false);
      setInterimText('');
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError('Live voice typing requires Google Chrome or Microsoft Edge.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = lang;

    recognition.onresult = (event) => {
      let finalChunk = '';
      let liveChunk = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalChunk += transcript + ' ';
        } else {
          liveChunk += transcript;
        }
      }

      if (finalChunk) {
        setText((prev) => (prev ? `${prev.trim()} ${finalChunk}` : finalChunk));
      }
      setInterimText(liveChunk);
    };

    recognition.onerror = (event) => {
      if (event.error === 'not-allowed') {
        setError('Microphone permission denied. Please allow mic access in your browser.');
        shouldKeepListeningRef.current = false;
        setIsListening(false);
      }
    };

    // Auto-restart if browser pauses recognition during a brief silence
    recognition.onend = () => {
      setInterimText('');
      if (shouldKeepListeningRef.current) {
        try {
          recognition.start();
        } catch {
          setIsListening(false);
        }
      } else {
        setIsListening(false);
      }
    };

    recognitionRef.current = recognition;
    shouldKeepListeningRef.current = true;
    recognition.start();
    setIsListening(true);
  };

  const handleSavePdf = async () => {
    setError('');
    const fullContent = `${text} ${interimText}`.trim();

    if (!fullContent) {
      setError('Type or speak some content before saving as a PDF.');
      return;
    }

    // Note: Standard PDF built-in fonts support Latin/English characters;
    // for Malayalam/Hindi scripts, render via an offscreen canvas image so every glyph prints cleanly.
    const hasNonLatin = /[^\u0000-\u00FF]/.test(`${title} ${fullContent}`);

    try {
      const pdfDoc = await PDFDocument.create();

      if (hasNonLatin) {
        const canvas = document.createElement('canvas');
        const scale = 2;
        const pageW = 595 * scale;
        const pageH = 842 * scale;
        canvas.width = pageW;
        canvas.height = pageH;
        const ctx = canvas.getContext('2d');

        const drawBlankPage = () => {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, pageW, pageH);
          ctx.fillStyle = '#111827';
        };

        drawBlankPage();
        const margin = 54 * scale;
        const maxWidth = pageW - margin * 2;
        let y = 70 * scale;

        if (title.trim()) {
          ctx.font = `bold ${18 * scale}px sans-serif`;
          ctx.fillText(title.trim(), margin, y);
          y += 34 * scale;
        }

        const fontSize = (easyMode ? 14 : 12) * scale;
        const lineHeight = fontSize * 1.55;
        ctx.font = `${fontSize}px sans-serif`;

        for (const para of fullContent.split('\n')) {
          const words = para.split(/\s+/);
          let line = '';

          for (const word of words) {
            const test = line ? `${line} ${word}` : word;
            if (ctx.measureText(test).width <= maxWidth) {
              line = test;
            } else {
              if (y > pageH - margin) {
                const jpgBytes = await fetch(canvas.toDataURL('image/jpeg', 0.92)).then((r) => r.arrayBuffer());
                const img = await pdfDoc.embedJpg(jpgBytes);
                const page = pdfDoc.addPage([595, 842]);
                page.drawImage(img, { x: 0, y: 0, width: 595, height: 842 });
                drawBlankPage();
                ctx.font = `${fontSize}px sans-serif`;
                y = margin;
              }
              ctx.fillText(line, margin, y);
              y += lineHeight;
              line = word;
            }
          }

          if (line) {
            if (y > pageH - margin) {
              const jpgBytes = await fetch(canvas.toDataURL('image/jpeg', 0.92)).then((r) => r.arrayBuffer());
              const img = await pdfDoc.embedJpg(jpgBytes);
              const page = pdfDoc.addPage([595, 842]);
              page.drawImage(img, { x: 0, y: 0, width: 595, height: 842 });
              drawBlankPage();
              ctx.font = `${fontSize}px sans-serif`;
              y = margin;
            }
            ctx.fillText(line, margin, y);
            y += lineHeight;
          }
          y += 8 * scale;
        }

        const jpgBytes = await fetch(canvas.toDataURL('image/jpeg', 0.92)).then((r) => r.arrayBuffer());
        const img = await pdfDoc.embedJpg(jpgBytes);
        const page = pdfDoc.addPage([595, 842]);
        page.drawImage(img, { x: 0, y: 0, width: 595, height: 842 });
      } else {
        const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
        const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

        let page = pdfDoc.addPage([595, 842]);
        let y = 780;

        if (title.trim()) {
          page.drawText(title.trim(), {
            x: 54,
            y,
            size: 18,
            font: boldFont,
            color: rgb(0.1, 0.1, 0.15),
          });
          y -= 32;
        }

        const fontSize = easyMode ? 14 : 12;
        const lineHeight = fontSize * 1.5;
        const maxWidth = 487;

        for (const paragraph of fullContent.split('\n')) {
          const words = paragraph.split(/\s+/);
          let line = '';

          for (const word of words) {
            const test = line ? `${line} ${word}` : word;
            if (font.widthOfTextAtSize(test, fontSize) <= maxWidth) {
              line = test;
            } else {
              if (y < 54) {
                page = pdfDoc.addPage([595, 842]);
                y = 780;
              }
              page.drawText(line, { x: 54, y, size: fontSize, font, color: rgb(0.12, 0.12, 0.14) });
              y -= lineHeight;
              line = word;
            }
          }

          if (line) {
            if (y < 54) {
              page = pdfDoc.addPage([595, 842]);
              y = 780;
            }
            page.drawText(line, { x: 54, y, size: fontSize, font, color: rgb(0.12, 0.12, 0.14) });
            y -= lineHeight;
          }
          y -= 6;
        }
      }

      const bytes = await pdfDoc.save();
      const blob = new Blob([bytes], { type: 'application/pdf' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      const cleanedTitle = title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const safeName = cleanedTitle || 'voice-notes';
      link.download = `${safeName}.pdf`;
      link.click();
    } catch {
      setError('Could not generate the PDF. Please try again.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Controls: Title, Language & Mic Button */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Document Title (optional)"
          className={`flex-1 min-w-[200px] border border-slate-300 rounded-xl px-4 py-3 bg-white font-semibold ${
            easyMode ? 'text-xl' : 'text-base'
          }`}
        />

        <select
          value={lang}
          disabled={isListening}
          onChange={(e) => setLang(e.target.value)}
          className="border border-slate-300 rounded-xl px-3.5 py-3 bg-white text-sm font-semibold text-slate-700 cursor-pointer disabled:opacity-50"
        >
          {LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={toggleMic}
          className={`px-5 py-3 rounded-xl font-semibold flex items-center gap-2 cursor-pointer transition ${
            isListening
              ? 'bg-red-600 text-white animate-pulse'
              : 'bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100'
          }`}
        >
          {isListening ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          {isListening ? 'Stop Mic' : 'Speak to Type'}
        </button>
      </div>

      {/* Live Speech Preview Banner */}
      {isListening && (
        <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-sm text-indigo-900 flex items-center gap-2">
        <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping shrink-0" />
          <span>
            <strong>Listening:</strong>{' '}
            {interimText ? (
              <span className="italic">{interimText}...</span>
            ) : (
              <span className="text-indigo-600">Speak clearly into your microphone...</span>
            )}
          </span>
        </div>
      )}

      {/* Main Editable Textarea */}
      <div className="relative">
        <textarea
          rows={9}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type your letter, application, or notes here—or click 'Speak to Type' to dictate hands-free..."
          className={`w-full border border-slate-300 rounded-xl p-4 bg-white focus:outline-none focus:border-indigo-600 ${
            easyMode ? 'text-xl leading-relaxed' : 'text-base'
          }`}
        />

        {text && (
          <div className="flex justify-between items-center mt-2 text-xs text-slate-500">
            <span>{text.trim().split(/\s+/).filter(Boolean).length} words</span>
            <button
              type="button"
              onClick={() => {
                setText('');
                setInterimText('');
              }}
              className="text-red-600 hover:underline flex items-center gap-1 font-medium cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear Text
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center gap-2 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <button
        type="button"
        onClick={handleSavePdf}
        className={`w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer transition ${
          easyMode ? 'py-4 text-xl' : 'py-3'
        }`}
      >
        <FileText className="w-5 h-5" />
        <Download className="w-5 h-5" /> Save as Clean PDF
      </button>
    </div>
  );
}