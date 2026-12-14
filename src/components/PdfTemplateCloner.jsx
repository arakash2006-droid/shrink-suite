import { useState } from 'react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';
import { Upload, FilePlus2, Download, Sparkles, AlertCircle } from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

async function analyzePdfStructure(buffer) {
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
  const page = await pdf.getPage(1);
  const viewport = page.getViewport({ scale: 1.0 });
  const textContent = await page.getTextContent();

  let minX = viewport.width;
  let maxX = 0;
  let maxY = 0;
  const fontSizes = [];
  const sampleLines = [];

  for (const item of textContent.items) {
    if (!item.str || !item.str.trim()) continue;
    const x = item.transform[4];
    const y = item.transform[5];
    const fontSize = Math.round(Math.hypot(item.transform[0], item.transform[1])) || 11;

    if (x < minX) minX = x;
    if (x + item.width > maxX) maxX = x + item.width;
    if (y > maxY) maxY = y;
    fontSizes.push(fontSize);
    if (sampleLines.length < 12) sampleLines.push(item.str.trim());
  }

  fontSizes.sort((a, b) => a - b);
  const bodySize = fontSizes.length ? fontSizes[Math.floor(fontSizes.length * 0.4)] : 11;
  const headingSize = fontSizes.length ? Math.max(...fontSizes) : 16;

  return {
    pageWidth: viewport.width,
    pageHeight: viewport.height,
    marginLeft: minX < viewport.width * 0.4 ? Math.max(36, minX) : 54,
    marginRight: maxX > viewport.width * 0.6 ? Math.max(36, viewport.width - maxX) : 54,
    marginTop: maxY > 0 ? Math.max(40, viewport.height - maxY) : 54,
    bodySize: Math.min(Math.max(bodySize, 9), 14),
    headingSize: Math.min(Math.max(headingSize, 13), 24),
    previewStructure: sampleLines.join('\n'),
  };
}

function wrapParagraph(text, font, fontSize, maxWidth) {
  const words = text.split(/\s+/);
  const lines = [];
  let current = '';

  for (const word of words) {
    const testLine = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(testLine, fontSize) <= maxWidth) {
      current = testLine;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export default function PdfTemplateCloner({ easyMode }) {
  const [refFile, setRefFile] = useState(null);
  const [styleProfile, setStyleProfile] = useState(null);
  const [newContent, setNewContent] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const [downloadUrl, setDownloadUrl] = useState(null);

  const handleReferenceUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || file.type !== 'application/pdf') {
      setError('Please upload a valid reference PDF.');
      return;
    }

    setError('');
    setDownloadUrl(null);
    setRefFile(file);

    try {
      const buffer = await file.arrayBuffer();
      const profile = await analyzePdfStructure(buffer);
      setStyleProfile(profile);
      if (!newContent) {
        setNewContent(profile.previewStructure);
      }
    } catch {
      setError('Could not read the structure of this PDF.');
    }
  };

  const handleGenerate = async () => {
    if (!styleProfile || !newContent.trim()) {
      setError('Upload a reference PDF and enter your content first.');
      return;
    }

    setError('');
    setIsProcessing(true);

    try {
      const outPdf = await PDFDocument.create();
      const regularFont = await outPdf.embedFont(StandardFonts.Helvetica);
      const boldFont = await outPdf.embedFont(StandardFonts.HelveticaBold);

      const { pageWidth, pageHeight, marginLeft, marginRight, marginTop, bodySize, headingSize } =
        styleProfile;
      const usableWidth = pageWidth - marginLeft - marginRight;

      let page = outPdf.addPage([pageWidth, pageHeight]);
      let cursorY = pageHeight - marginTop;

      const blocks = newContent.split('\n');

      blocks.forEach((rawLine, index) => {
        const line = rawLine.trim();
        if (!line) {
          cursorY -= bodySize * 0.9;
          return;
        }

        const isHeading =
          index === 0 || line.startsWith('#') || (line.length < 55 && line === line.toUpperCase());
        const cleanText = line.replace(/^#+\s*/, '');
        const fontSize = isHeading ? headingSize : bodySize;
        const font = isHeading ? boldFont : regularFont;
        const lineHeight = fontSize * 1.4;

        const wrappedLines = wrapParagraph(cleanText, font, fontSize, usableWidth);

        for (const wLine of wrappedLines) {
          if (cursorY - lineHeight < 48) {
            page = outPdf.addPage([pageWidth, pageHeight]);
            cursorY = pageHeight - marginTop;
          }
          page.drawText(wLine, {
            x: marginLeft,
            y: cursorY,
            size: fontSize,
            font,
            color: rgb(0.1, 0.1, 0.12),
          });
          cursorY -= lineHeight;
        }

        if (isHeading) cursorY -= 4;
      });

      const pdfBytes = await outPdf.save();
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(URL.createObjectURL(blob));
    } catch (err) {
      setError(err.message || 'Failed to generate structured PDF.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <label className="block border-2 border-dashed border-slate-300 hover:border-indigo-500 rounded-2xl p-7 text-center cursor-pointer bg-slate-50 hover:bg-indigo-50/40 transition">
        <input type="file" accept="application/pdf" onChange={handleReferenceUpload} className="hidden" />
        <Upload className="w-9 h-9 text-indigo-600 mx-auto mb-2" />
        <p className={`font-semibold ${easyMode ? 'text-xl' : 'text-base'}`}>
          {refFile ? `Reference Layout: ${refFile.name}` : '1. Upload Sample PDF (for layout & structure)'}
        </p>
        <p className="text-sm text-slate-500 mt-1">
          Detects page size, margins, heading size & spacing locally in your browser
        </p>
      </label>

      {styleProfile && (
        <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200 text-sm text-indigo-950 flex flex-wrap gap-4 justify-between">
          <span className="flex items-center gap-1.5 font-semibold">
            <Sparkles className="w-4 h-4 text-indigo-600" /> Layout Matched:
          </span>
          <span>Page: {Math.round(styleProfile.pageWidth)}×{Math.round(styleProfile.pageHeight)} pt</span>
          <span>Margins: {Math.round(styleProfile.marginLeft)} pt</span>
          <span>Heading: {styleProfile.headingSize} pt • Body: {styleProfile.bodySize} pt</span>
        </div>
      )}

      <div>
        <label className="block font-semibold mb-2">
          2. Enter or edit your content (use # for headings):
        </label>
        <textarea
          rows={8}
          value={newContent}
          onChange={(e) => setNewContent(e.target.value)}
          placeholder={`# APPLICATION FOR LEAVE\nRespected Sir/Madam,\nWrite your new content here and it will follow the uploaded PDF's structure...`}
          className={`w-full border border-slate-300 rounded-xl p-4 bg-white focus:outline-none focus:border-indigo-600 ${
            easyMode ? 'text-lg' : 'text-sm'
          }`}
        />
      </div>

      <button
        onClick={handleGenerate}
        disabled={isProcessing}
        className={`w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer transition ${
          easyMode ? 'py-4 text-xl' : 'py-3'
        }`}
      >
        <FilePlus2 className="w-5 h-5" />
        {isProcessing ? 'Generating Matched PDF...' : 'Generate PDF in Same Structure'}
      </button>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center gap-2 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {downloadUrl && (
        <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-4">
          <p className="font-bold text-emerald-900">Your structured PDF is ready!</p>
          <a
            href={downloadUrl}
            download={`structured-${refFile?.name || 'document.pdf'}`}
            className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-2"
          >
            <Download className="w-5 h-5" /> Download PDF
          </a>
        </div>
      )}
    </div>
  );
}