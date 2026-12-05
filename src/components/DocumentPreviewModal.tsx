import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FileText,
  Search,
  X,
} from 'lucide-react';
import { Attachment } from '../types/chat';

interface DocumentPreviewModalProps {
  attachment: Attachment | null;
  onClose: () => void;
}

function parseCsvRows(text: string): string[][] {
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .slice(0, 200)
    .map((line) => {
      const cells: string[] = [];
      let current = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          inQuotes = !inQuotes;
        } else if (ch === ',' && !inQuotes) {
          cells.push(current.trim());
          current = '';
        } else {
          current += ch;
        }
      }
      cells.push(current.trim());
      return cells;
    });
}

function dataUrlToBlob(dataUrl: string, fallbackMime = 'application/pdf'): Blob | null {
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx < 0) return null;
    const meta = dataUrl.slice(0, commaIdx);
    const b64 = dataUrl.slice(commaIdx + 1);
    const mimeMatch = meta.match(/^data:([^;]+);base64/i);
    const mime = mimeMatch ? mimeMatch[1] : fallbackMime;
    const binaryStr = atob(b64);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      bytes[i] = binaryStr.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}

export const DocumentPreviewModal: React.FC<DocumentPreviewModalProps> = ({
  attachment,
  onClose,
}) => {
  const [viewMode, setViewMode] = useState<'formatted' | 'raw'>('formatted');
  const [findQuery, setFindQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);

  const isPdf = Boolean(
    attachment &&
      (attachment.mimeType === 'application/pdf' || /\.pdf$/i.test(attachment.name))
  );

  useEffect(() => {
    setFindQuery('');
    if (attachment) {
      const lower = attachment.name.toLowerCase();
      if (
        lower.endsWith('.md') ||
        lower.endsWith('.csv') ||
        lower.endsWith('.json')
      ) {
        setViewMode('formatted');
      } else {
        setViewMode('raw');
      }
    }
  }, [attachment]);

  useEffect(() => {
    if (!attachment || !isPdf || !attachment.dataUrl) {
      setPdfBlobUrl(null);
      return;
    }
    const blob = dataUrlToBlob(attachment.dataUrl, 'application/pdf');
    if (!blob) {
      setPdfBlobUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(blob);
    setPdfBlobUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [attachment, isPdf]);

  useEffect(() => {
    if (!attachment) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [attachment, onClose]);

  const rawText = attachment?.textContent ?? '';

  const stats = useMemo(() => {
    const lines = rawText ? rawText.split(/\r?\n/).length : 0;
    const chars = rawText.length;
    const kb = attachment ? Math.max(1, Math.round(attachment.size / 1024)) : 0;
    return { lines, chars, kb };
  }, [rawText, attachment]);

  const extension = useMemo(() => {
    if (!attachment) return '';
    const idx = attachment.name.lastIndexOf('.');
    return idx >= 0 ? attachment.name.slice(idx + 1).toLowerCase() : 'txt';
  }, [attachment]);

  const formattedJson = useMemo(() => {
    if (extension !== 'json' || !rawText) return null;
    try {
      return JSON.stringify(JSON.parse(rawText), null, 2);
    } catch {
      return null;
    }
  }, [extension, rawText]);

  const csvRows = useMemo(() => {
    if (extension !== 'csv' || !rawText) return null;
    return parseCsvRows(rawText);
  }, [extension, rawText]);

  const filteredLines = useMemo(() => {
    const allLines = (formattedJson ?? rawText).split(/\r?\n/);
    if (!findQuery.trim()) {
      return allLines.map((line, index) => ({ lineNumber: index + 1, text: line }));
    }
    const q = findQuery.toLowerCase();
    return allLines
      .map((line, index) => ({ lineNumber: index + 1, text: line }))
      .filter((item) => item.text.toLowerCase().includes(q));
  }, [rawText, formattedJson, findQuery]);

  const handleCopy = async () => {
    if (!rawText) return;
    try {
      await navigator.clipboard.writeText(rawText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownload = () => {
    if (!attachment) return;
    if (attachment.dataUrl) {
      const a = document.createElement('a');
      a.href = pdfBlobUrl || attachment.dataUrl;
      a.download = attachment.name || (isPdf ? 'document.pdf' : 'document');
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }
    const blob = new Blob([rawText], { type: attachment.mimeType || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = attachment.name || 'document.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <AnimatePresence>
      {attachment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`Document preview: ${attachment.name}`}
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-purple-950/35 backdrop-blur-sm"
          />

          {/* Modal Surface */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl border border-purple-400/35 dark:border-purple-300/20 bg-[#EAE2FB] dark:bg-[#291A48] shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-purple-400/25 dark:border-purple-300/15 bg-[#DFD2F7] dark:bg-[#312056] flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-purple-500/20 text-purple-700 dark:text-purple-200 flex items-center justify-center shrink-0">
                  {isPdf || extension === 'md' || extension === 'txt' ? (
                    <FileText className="w-4.5 h-4.5" />
                  ) : (
                    <FileCode2 className="w-4.5 h-4.5" />
                  )}
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-[#210F3F] dark:text-white truncate">
                    {attachment.name}
                  </h2>
                  <div className="text-xs text-purple-700 dark:text-purple-200 tabular-nums flex items-center gap-2">
                    <span>{stats.kb} KB</span>
                    {isPdf ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>PDF Document</span>
                      </>
                    ) : (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{stats.lines.toLocaleString()} lines</span>
                        <span aria-hidden="true">·</span>
                        <span>{stats.chars.toLocaleString()} chars</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {!isPdf && (
                  <>
                    {/* Segmented Formatted / Raw View */}
                    <div className="flex items-center p-1 rounded-xl bg-[#D4C4F4] dark:bg-[#23153D]">
                      <button
                        type="button"
                        onClick={() => setViewMode('formatted')}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          viewMode === 'formatted'
                            ? 'bg-[#EAE2FB] dark:bg-[#3D2966] text-[#210F3F] dark:text-white shadow-xs'
                            : 'text-purple-800 dark:text-purple-200 hover:text-[#210F3F] dark:hover:text-white'
                        }`}
                      >
                        Formatted
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('raw')}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          viewMode === 'raw'
                            ? 'bg-[#EAE2FB] dark:bg-[#3D2966] text-[#210F3F] dark:text-white shadow-xs'
                            : 'text-purple-800 dark:text-purple-200 hover:text-[#210F3F] dark:hover:text-white'
                        }`}
                      >
                        Line View
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleCopy}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-purple-200/90 dark:border-purple-300/15 text-purple-800 dark:text-purple-200 hover:bg-purple-100/80 dark:hover:bg-purple-500/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copied ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>
                  </>
                )}

                {isPdf && pdfBlobUrl && (
                  <a
                    href={pdfBlobUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-purple-400/40 dark:border-purple-300/20 text-purple-900 dark:text-purple-100 hover:bg-purple-300/35 dark:hover:bg-purple-500/20 transition-colors whitespace-nowrap shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Tab</span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={handleDownload}
                  aria-label="Download document"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-purple-700 hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close document preview"
                  className="p-2 rounded-xl text-purple-600 dark:text-purple-300 hover:text-[#2B174D] dark:hover:text-white hover:bg-purple-100/80 dark:hover:bg-purple-500/15 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* In-document Find Bar (visible in Line View for non-PDF text documents) */}
            {!isPdf && viewMode === 'raw' && (
              <div className="px-5 py-2.5 border-b border-purple-400/20 dark:border-purple-300/15 bg-[#E3D8F9] dark:bg-[#23153D] flex items-center justify-between gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-3.5 h-3.5 text-purple-600 dark:text-purple-300 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={findQuery}
                    onChange={(e) => setFindQuery(e.target.value)}
                    placeholder="Filter lines by keyword…"
                    className="w-full pl-8 pr-8 py-1.5 rounded-xl text-xs bg-[#EAE2FB] dark:bg-[#2F1F52] border border-purple-400/35 dark:border-purple-300/20 text-[#210F3F] dark:text-purple-50 placeholder:text-purple-600/70 dark:placeholder:text-purple-300/60 outline-none focus:border-purple-500"
                  />
                  {findQuery && (
                    <button
                      type="button"
                      onClick={() => setFindQuery('')}
                      aria-label="Clear filter"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-purple-600 dark:text-purple-300 hover:text-[#210F3F] dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <span className="text-xs text-purple-700 dark:text-purple-200 tabular-nums">
                  {filteredLines.length} {filteredLines.length === 1 ? 'line' : 'lines'} shown
                </span>
              </div>
            )}

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5">
              {isPdf ? (
                pdfBlobUrl ? (
                  <div className="w-full h-[64vh] rounded-xl overflow-hidden border border-purple-400/35 dark:border-purple-300/20 bg-white">
                    <iframe
                      title={attachment.name}
                      src={`${pdfBlobUrl}#toolbar=1&navpanes=1`}
                      className="w-full h-full border-0"
                    />
                  </div>
                ) : (
                  <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
                    <FileText className="w-10 h-10 text-purple-700 dark:text-purple-300" />
                    <p className="text-sm font-medium text-[#210F3F] dark:text-purple-100">
                      Preview unavailable for this PDF binary. You can download it directly below.
                    </p>
                    <button
                      type="button"
                      onClick={handleDownload}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-purple-700 hover:bg-purple-800 text-white cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>Download {attachment.name}</span>
                    </button>
                  </div>
                )
              ) : !rawText ? (
                <div className="py-12 text-center text-sm text-purple-700 dark:text-purple-300">
                  This file has no readable text content to preview.
                </div>
              ) : viewMode === 'formatted' && extension === 'md' ? (
                <div className="prose-gama text-[#210F3F] dark:text-purple-50 max-w-none">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{rawText}</ReactMarkdown>
                </div>
              ) : viewMode === 'formatted' && extension === 'csv' && csvRows ? (
                <div className="overflow-x-auto border border-purple-400/30 dark:border-purple-300/20 rounded-xl bg-[#EAE2FB] dark:bg-[#23153D]">
                  <table className="w-full text-xs text-left border-collapse tabular-nums">
                    {csvRows.length > 0 && (
                      <thead className="bg-[#DDD0F6] dark:bg-[#312056] text-[#210F3F] dark:text-white">
                        <tr>
                          {csvRows[0].map((cell, cIdx) => (
                            <th
                              key={cIdx}
                              className="px-3.5 py-2.5 font-semibold border-b border-purple-400/25 dark:border-purple-300/15 whitespace-nowrap"
                            >
                              {cell}
                            </th>
                          ))}
                        </tr>
                      </thead>
                    )}
                    <tbody className="divide-y divide-purple-400/20 dark:divide-purple-300/10 text-[#210F3F] dark:text-purple-100">
                      {csvRows.slice(1).map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-purple-400/10 dark:hover:bg-purple-400/10">
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="px-3.5 py-2 whitespace-nowrap">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : viewMode === 'formatted' && extension !== 'json' && !['js', 'ts', 'tsx', 'jsx', 'py', 'html', 'css'].includes(extension) ? (
                <div className="text-[15px] leading-relaxed text-[#210F3F] dark:text-purple-50 whitespace-pre-wrap font-sans">
                  {rawText}
                </div>
              ) : (
                <div className="rounded-xl border border-purple-400/30 dark:border-purple-300/20 bg-[#1B1032] text-purple-50 overflow-x-auto">
                  <table className="w-full text-xs font-mono leading-relaxed border-collapse">
                    <tbody>
                      {filteredLines.map((item) => (
                        <tr
                          key={item.lineNumber}
                          className="hover:bg-purple-400/10"
                        >
                          <td className="select-none text-right pr-4 pl-3 py-0.5 text-purple-300/60 tabular-nums w-12 align-top border-r border-purple-300/10">
                            {item.lineNumber}
                          </td>
                          <td className="pl-4 pr-4 py-0.5 whitespace-pre text-purple-50">
                            {item.text || ' '}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
