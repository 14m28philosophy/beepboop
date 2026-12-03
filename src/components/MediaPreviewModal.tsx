import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Download,
  ExternalLink,
  Film,
  Image as ImageIcon,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Attachment } from '../types/chat';

interface MediaPreviewModalProps {
  attachment: Attachment | null;
  onClose: () => void;
}

const MIN_ZOOM = 50;
const MAX_ZOOM = 400;
const ZOOM_STEP = 25;

export const MediaPreviewModal: React.FC<MediaPreviewModalProps> = ({
  attachment,
  onClose,
}) => {
  const [zoom, setZoom] = useState<number>(100);
  const [baseSize, setBaseSize] = useState<{ width: number; height: number } | null>(
    null
  );
  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    setZoom(100);
    setBaseSize(null);
  }, [attachment?.id]);

  useEffect(() => {
    if (!attachment?.dataUrl) {
      setBlobUrl(null);
      return;
    }

    let revoked = false;
    let createdUrl: string | null = null;

    fetch(attachment.dataUrl)
      .then((res) => res.blob())
      .then((blob) => {
        if (revoked) return;
        createdUrl = URL.createObjectURL(blob);
        setBlobUrl(createdUrl);
      })
      .catch(() => {
        if (!revoked) {
          setBlobUrl(attachment.dataUrl);
        }
      });

    return () => {
      revoked = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [attachment?.dataUrl]);

  const zoomIn = useCallback(() => {
    setZoom((prev) => Math.min(MAX_ZOOM, prev + ZOOM_STEP));
  }, []);

  const zoomOut = useCallback(() => {
    setZoom((prev) => Math.max(MIN_ZOOM, prev - ZOOM_STEP));
  }, []);

  const resetZoom = useCallback(() => {
    setZoom(100);
  }, []);

  useEffect(() => {
    if (!attachment) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        zoomIn();
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        zoomOut();
      } else if (e.key === '0') {
        e.preventDefault();
        resetZoom();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [attachment, onClose, resetZoom, zoomIn, zoomOut]);

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (!img.naturalWidth || !img.naturalHeight) return;
    const maxWidth = Math.max(260, window.innerWidth - 72);
    const maxHeight = Math.max(220, window.innerHeight - 170);
    const scale = Math.min(1, maxWidth / img.naturalWidth, maxHeight / img.naturalHeight);
    setBaseSize({
      width: Math.round(img.naturalWidth * scale),
      height: Math.round(img.naturalHeight * scale),
    });
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || attachment?.kind === 'image') {
      if (Math.abs(e.deltaY) < 4) return;
      if (e.deltaY < 0) {
        zoomIn();
      } else {
        zoomOut();
      }
    }
  };

  const mediaHref = blobUrl || attachment?.dataUrl || '';
  const sizeKb = attachment ? Math.max(1, Math.round(attachment.size / 1024)) : 0;

  return (
    <AnimatePresence>
      {attachment && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          role="dialog"
          aria-modal="true"
          aria-label={`Fullscreen media preview: ${attachment.name}`}
          className="fixed inset-0 z-50 flex flex-col bg-[#120A22]/96 backdrop-blur-2xl text-purple-50"
        >
          {/* Minimal Translucent Floating Header */}
          <header className="relative z-20 px-5 sm:px-7 pt-4 pb-3 flex items-center justify-between gap-4 bg-gradient-to-b from-[#120A22]/90 via-[#120A22]/50 to-transparent shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-purple-400/15 border border-purple-300/15 text-purple-200 flex items-center justify-center shrink-0">
                {attachment.kind === 'video' ? (
                  <Film className="w-4 h-4" />
                ) : (
                  <ImageIcon className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-white truncate max-w-[200px] sm:max-w-md">
                  {attachment.name}
                </h2>
                <div className="text-xs text-purple-300/85 tabular-nums flex items-center gap-2">
                  <span>{sizeKb} KB</span>
                  <span aria-hidden="true">·</span>
                  <span>{zoom}%</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close fullscreen media preview"
              title="Close (Esc)"
              className="w-10 h-10 rounded-full border border-purple-300/20 bg-[#251742]/80 hover:bg-[#36225F] text-purple-100 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </header>

          {/* Spacious Fullscreen Media Canvas */}
          <div
            onWheel={handleWheel}
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                onClose();
              }
            }}
            className="flex-1 overflow-auto flex px-4 sm:px-8 pb-24 pt-2"
          >
            {attachment.kind === 'video' ? (
              <div
                style={{
                  width: `${Math.min(100, zoom)}%`,
                  maxWidth: zoom > 100 ? 'none' : '1120px',
                  transform: zoom > 100 ? `scale(${zoom / 100})` : undefined,
                  transformOrigin: 'center center',
                }}
                className="m-auto transition-transform duration-150"
              >
                <video
                  src={mediaHref}
                  controls
                  autoPlay
                  playsInline
                  className="w-full max-h-[76vh] rounded-2xl border border-purple-300/20 bg-black shadow-2xl"
                />
              </div>
            ) : (
              <motion.img
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                src={attachment.dataUrl}
                alt={attachment.name}
                referrerPolicy="no-referrer"
                onLoad={handleImageLoad}
                onDoubleClick={() => setZoom((z) => (z === 100 ? 200 : 100))}
                style={
                  baseSize
                    ? {
                        width: `${Math.round(baseSize.width * (zoom / 100))}px`,
                        height: `${Math.round(baseSize.height * (zoom / 100))}px`,
                      }
                    : {
                        maxWidth: zoom === 100 ? '100%' : 'none',
                        maxHeight: zoom === 100 ? 'calc(100vh - 11rem)' : 'none',
                        transform: zoom !== 100 ? `scale(${zoom / 100})` : undefined,
                      }
                }
                className="m-auto rounded-2xl object-contain shadow-2xl select-none transition-[width,height] duration-150 cursor-zoom-in"
              />
            )}
          </div>

          {/* Floating Bottom Glass Control Dock */}
          <div className="pointer-events-none fixed bottom-5 inset-x-0 z-30 flex justify-center px-4">
            <div className="pointer-events-auto inline-flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-2 rounded-2xl border border-purple-300/20 bg-[#23153E]/85 backdrop-blur-xl shadow-2xl">
              <button
                type="button"
                onClick={zoomOut}
                disabled={zoom <= MIN_ZOOM}
                aria-label="Zoom out"
                title="Zoom out (-)"
                className="p-2 rounded-xl text-purple-100 hover:bg-purple-400/20 disabled:opacity-35 transition-colors cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={resetZoom}
                title="Reset zoom (100%)"
                className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-white hover:bg-purple-400/20 tabular-nums whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                {zoom}%
              </button>

              <button
                type="button"
                onClick={zoomIn}
                disabled={zoom >= MAX_ZOOM}
                aria-label="Zoom in"
                title="Zoom in (+)"
                className="p-2 rounded-xl text-purple-100 hover:bg-purple-400/20 disabled:opacity-35 transition-colors cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={resetZoom}
                disabled={zoom === 100}
                aria-label="Reset zoom"
                title="Reset zoom"
                className="p-2 rounded-xl text-purple-200 hover:bg-purple-400/20 disabled:opacity-35 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <span aria-hidden="true" className="w-px h-5 bg-purple-300/20 mx-0.5" />

              {mediaHref && (
                <a
                  href={mediaHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-purple-600 hover:bg-purple-500 text-white transition-colors whitespace-nowrap shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open</span>
                </a>
              )}

              {mediaHref && (
                <a
                  href={mediaHref}
                  download={attachment.name || 'media'}
                  aria-label="Download media"
                  title="Download"
                  className="p-2 rounded-xl text-purple-100 hover:bg-purple-400/20 transition-colors shrink-0"
                >
                  <Download className="w-4 h-4" />
                </a>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
