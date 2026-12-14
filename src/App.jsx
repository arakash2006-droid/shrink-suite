import { useState, useEffect } from 'react';
import {
  PackageCheck, ShieldAlert, Sparkles, Scissors,
  FilePlus2, Mic, ArrowLeft, ShieldCheck, Eye, Lock
} from 'lucide-react';
import ImagePdfShrink from './components/ImagePdfShrink';
import PortalPacker from './components/PortalPacker';
import IdRedactor from './components/IdRedactor';
import ScanCleaner from './components/ScanCleaner';
import PdfExtractor from './components/PdfExtractor';
import PdfMerger from './components/PdfMerger';
import PhotoToPdf from './components/PhotoToPdf';
import PdfTemplateCloner from './components/PdfTemplateCloner';
import TextVoiceToPdf from './components/TextVoiceToPdf';

const SECONDARY_TOOLS = [
  {
    id: 'portal-pack',
    title: 'Exam & Portal Auto-Packer',
    desc: 'Batch-resize photo, signature & PDFs for Kerala PSC, UPSC, SSC & job forms',
    badge: 'Popular',
    icon: PackageCheck,
  },
  {
    id: 'redact',
    title: 'ID & Sensitive Info Redactor',
    desc: 'Permanently black out Aadhaar/PAN numbers & addresses before sharing',
    badge: 'Privacy',
    icon: ShieldAlert,
  },
  {
    id: 'scan-clean',
    title: 'Clean My Document Scan',
    desc: 'Turn dark, shadowed phone photos into crisp white printable PDFs',
    icon: Sparkles,
  },
  {
    id: 'pdf-tools',
    title: 'Extract, Merge & Photo PDF',
    desc: 'Pull specific pages, combine PDFs, or convert camera scans to PDF',
    icon: Scissors,
  },
  {
    id: 'template-clone',
    title: 'Clone PDF Layout',
    desc: 'Upload a sample PDF and generate a new PDF in the exact same structure',
    badge: 'New',
    icon: FilePlus2,
  },
  {
    id: 'voice-text',
    title: 'Text & Voice to PDF',
    desc: 'Speak into your mic or type notes and save as a clean PDF',
    icon: Mic,
  },
];

export default function App() {
  const [activeTool, setActiveTool] = useState(null);
  const [easyMode, setEasyMode] = useState(false);
  const [safeShare, setSafeShare] = useState(true);
  const [pdfSubTab, setPdfSubTab] = useState('extract');

  // Sync tool navigation with browser/phone Back button
  const openTool = (toolId) => {
    window.history.pushState({ tool: toolId }, '');
    setActiveTool(toolId);
  };

  const goHome = () => {
    if (window.history.state?.tool) {
      window.history.back();
    } else {
      setActiveTool(null);
    }
  };

  useEffect(() => {
    const handlePopState = (e) => {
      setActiveTool(e.state?.tool || null);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  return (
    <div className={`min-h-screen bg-slate-50 text-slate-900 ${easyMode ? 'text-lg' : 'text-base'}`}>
      {/* Top Bar */}
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {activeTool && (
              <button
                onClick={goHome}
                className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center gap-1 font-medium cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" /> Home
              </button>
            )}
            <h1
              onClick={goHome}
              style={{ color: '#4f46e5' }}
              className="text-2xl font-bold tracking-tight text-indigo-600 cursor-pointer"
            >
              Shrink
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setSafeShare(!safeShare)}
              title="Strips hidden GPS location and camera metadata from images"
              className={`px-3.5 py-2 rounded-full text-sm font-medium flex items-center gap-1.5 border cursor-pointer transition ${
                safeShare
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                  : 'bg-white text-slate-600 border-slate-300'
              }`}
            >
              <Lock className="w-4 h-4" />
              {safeShare ? 'Safe Share: ON' : 'Safe Share: OFF'}
            </button>

            <button
              onClick={() => setEasyMode(!easyMode)}
              className={`px-4 py-2 rounded-full text-sm font-medium flex items-center gap-2 border cursor-pointer transition ${
                easyMode
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              <Eye className="w-4 h-4" />
              {easyMode ? 'Easy Mode: ON' : 'Easy Mode'}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-6">
        {!activeTool ? (
          <>
            {/* PRIORITY SPOTLIGHT: Instant Shrinker */}
            <section className="bg-white border-2 border-indigo-200 rounded-2xl p-6 sm:p-8 mb-8 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
                  <ShieldCheck className="w-4 h-4" /> 100% Offline • Files Never Leave Your Device
                </div>
                <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full">
                  Priority Tool • Quick Shrinker
                </span>
              </div>

              <h2 className={`${easyMode ? 'text-3xl' : 'text-2xl'} font-bold text-slate-900 mb-1`}>
                Shrink Image or PDF to Exact Size
              </h2>
              <p className="text-slate-600 mb-6">
                Drop a photo, certificate, or resume below to fit strict portal KB limits instantly.
              </p>

              <ImagePdfShrink easyMode={easyMode} safeShare={safeShare} />
            </section>

            {/* SECONDARY TOOLS GRID */}
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800">More Smart Tools</h3>
              <span className="text-xs text-slate-500">All 100% browser-based</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {SECONDARY_TOOLS.map((tool) => {
                const Icon = tool.icon;
                return (
                  <button
                    key={tool.id}
                    onClick={() => openTool(tool.id)}
                    className={`text-left bg-white border-2 border-slate-200 hover:border-indigo-500 rounded-2xl transition shadow-sm hover:shadow-md cursor-pointer flex flex-col justify-between ${
                      easyMode ? 'p-7' : 'p-6'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                          <Icon className="w-6 h-6" />
                        </div>
                        {tool.badge && (
                          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                            {tool.badge}
                          </span>
                        )}
                      </div>
                      <h4 className={`${easyMode ? 'text-xl' : 'text-lg'} font-bold text-slate-900 mb-1`}>
                        {tool.title}
                      </h4>
                      <p className="text-slate-600 text-sm leading-relaxed">{tool.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          /* Active Tool Workspace */
          <div className="bg-white border-2 border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
            <h2 className="text-2xl font-bold text-slate-900 mb-6">
              {SECONDARY_TOOLS.find((t) => t.id === activeTool)?.title}
            </h2>

            {activeTool === 'portal-pack' && <PortalPacker easyMode={easyMode} />}
            {activeTool === 'redact' && <IdRedactor easyMode={easyMode} />}
            {activeTool === 'scan-clean' && <ScanCleaner easyMode={easyMode} />}
            {activeTool === 'template-clone' && <PdfTemplateCloner easyMode={easyMode} />}
            {activeTool === 'voice-text' && <TextVoiceToPdf easyMode={easyMode} />}

            {activeTool === 'pdf-tools' && (
              <div className="space-y-6">
                <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-4">
                  {[
                    { id: 'extract', label: 'Extract Pages' },
                    { id: 'merge', label: 'Merge PDFs' },
                    { id: 'photo', label: 'Photo to PDF' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setPdfSubTab(tab.id)}
                      className={`px-4 py-2 rounded-xl font-semibold text-sm cursor-pointer transition ${
                        pdfSubTab === tab.id
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {pdfSubTab === 'extract' && <PdfExtractor easyMode={easyMode} />}
                {pdfSubTab === 'merge' && <PdfMerger easyMode={easyMode} />}
                {pdfSubTab === 'photo' && <PhotoToPdf easyMode={easyMode} />}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}