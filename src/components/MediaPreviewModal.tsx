import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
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
import { formatVideoDuration, useResolvedMediaUrl } from '../utils/localVideoVault';

export interface EphemeralMediaSession {
  messageId: string;
  mode: 'picture' | 'video';
  ttlSec: number;
  videoDurationSec?: number;
  expiresAtMs?: number;
}

interface MediaPreviewModalProps {
  mediaItems: Attachment[] | null;
  initialIndex?: number;
  onClose: () => void;
  ephemeralSession?: EphemeralMediaSession | null;
  onEphemeralVaporized?: (messageId: string) => void;
}

const MIN_ZOOM = 50;
const MAX_ZOOM = 400;
const ZOOM_STEP = 25;

const SlideThumbnail: React.FC<{
  item: Attachment;
  isActive: boolean;
  onClick: () => void;
}> = ({ item, isActive, onClick }) => {
  const thumbSrc = item.kind === 'video' ? item.posterDataUrl : item.dataUrl;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      aria-label={`View ${item.name}`}
      className={`relative w-12 h-12 rounded-xl overflow-hidden border shrink-0 transition-all cursor-pointer ${
        isActive
          ? 'border-purple-300 ring-2 ring-purple-400 scale-105 opacity-100 shadow-lg'
          : 'border-white/20 opacity-55 hover:opacity-90'
      }`}
    >
      {thumbSrc ? (
        <img
          src={thumbSrc}
          alt={item.name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full bg-[#2A1B4D] flex items-center justify-center text-purple-200">
          {item.kind === 'video' ? (
            <Film className="w-4 h-4" />
          ) : (
            <ImageIcon className="w-4 h-4" />
          )}
        </div>
      )}
      {item.kind === 'video' && (
        <span
          aria-hidden="true"
          className="absolute bottom-0.5 right-0.5 w-4 h-4 rounded-md bg-black/70 text-white flex items-center justify-center"
        >
          <Film className="w-2.5 h-2.5" />
        </span>
      )}
    </button>
  );
};

export const MediaPreviewModal: React.FC<MediaPreviewModalProps> = ({
  mediaItems,
  initialIndex = 0,
  onClose,
  ephemeralSession = null,
  onEphemeralVaporized,
}) => {
  const items = mediaItems && mediaItems.length > 0 ? mediaItems : null;
  const [currentIndex, setCurrentIndex] = useState<number>(initialIndex);
  const [slideDirection, setSlideDirection] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(100);
  const [baseSize, setBaseSize] = useState<{ width: number; height: number } | null>(
    null
  );
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [videoFailed, setVideoFailed] = useState(false);
  const [vaporizing, setVaporizing] = useState(false);
  const [ephemeralRemainingSec, setEphemeralRemainingSec] = useState<number | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const vaporizeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!items) return;
    const safeIdx = Math.max(0, Math.min(items.length - 1, initialIndex));
    setCurrentIndex(safeIdx);
    setSlideDirection(0);
    setVaporizing(false);
    if (vaporizeTimerRef.current) {
      window.clearTimeout(vaporizeTimerRef.current);
      vaporizeTimerRef.current = null;
    }
  }, [items, initialIndex]);

  const attachment = items ? items[Math.max(0, Math.min(items.length - 1, currentIndex))] : null;
  const hasMultiple = Boolean(items && items.length > 1);
  const resolvedMediaSource = useResolvedMediaUrl(attachment);

  useEffect(() => {
    setZoom(100);
    setBaseSize(null);
    setVideoFailed(false);
  }, [attachment?.id]);

  const triggerVaporizeClose = useCallback(() => {
    if (vaporizeTimerRef.current) return;
    setVaporizing(true);
    const msgId = ephemeralSession?.messageId;
    vaporizeTimerRef.current = window.setTimeout(() => {
      vaporizeTimerRef.current = null;
      if (msgId) {
        onEphemeralVaporized?.(msgId);
      }
      setVaporizing(false);
      onClose();
    }, 700);
  }, [ephemeralSession?.messageId, onClose, onEphemeralVaporized]);

  useEffect(() => {
    return () => {
      if (vaporizeTimerRef.current) {
        window.clearTimeout(vaporizeTimerRef.current);
        vaporizeTimerRef.current = null;
      }
    };
  }, []);

  // View-Once timed playback controller:
  // - Picture: 5s timer then vaporizes
  // - Video: plays full duration (tracked via video element + fallback deadline) then vaporizes
  useEffect(() => {
    if (!attachment || !ephemeralSession) {
      setEphemeralRemainingSec(null);
      return;
    }

    if (attachment.kind === 'image' || ephemeralSession.mode === 'picture') {
      const picTtl = ephemeralSession.mode === 'picture' ? Math.max(5, Math.min(10, ephemeralSession.ttlSec || 5)) : 5;
      const targetDeadline =
        ephemeralSession.expiresAtMs && ephemeralSession.expiresAtMs > Date.now()
          ? Math.min(Date.now() + picTtl * 1000, ephemeralSession.expiresAtMs)
          : Date.now() + picTtl * 1000;

      const updatePicTick = () => {
        const left = Math.max(0, Math.ceil((targetDeadline - Date.now()) / 1000));
        setEphemeralRemainingSec(left);
        if (left <= 0) {
          triggerVaporizeClose();
        }
      };

      updatePicTick();
      const id = window.setInterval(updatePicTick, 250);
      return () => window.clearInterval(id);
    }

    // Video view-once mode: track actual video playback time + safe upper duration bound
    const fallbackSec = Math.max(
      5,
      ephemeralSession.videoDurationSec ||
        attachment.durationSec ||
        ephemeralSession.ttlSec ||
        30
    );
    const hardDeadline = Date.now() + (fallbackSec + 8) * 1000;
    setEphemeralRemainingSec(Math.ceil(fallbackSec));

    const id = window.setInterval(() => {
      const vid = videoRef.current;
      if (vid && Number.isFinite(vid.duration) && vid.duration > 0) {
        const left = Math.max(0, Math.ceil(vid.duration - vid.currentTime));
        setEphemeralRemainingSec(left);
        if (vid.ended || (vid.duration > 0 && vid.currentTime >= vid.duration - 0.15)) {
          triggerVaporizeClose();
        }
        return;
      }
      const left = Math.max(0, Math.ceil((hardDeadline - Date.now()) / 1000));
      setEphemeralRemainingSec(left);
      if (left <= 0 || videoFailed) {
        triggerVaporizeClose();
      }
    }, 300);

    return () => window.clearInterval(id);
  }, [attachment, ephemeralSession, triggerVaporizeClose, videoFailed]);

  useEffect(() => {
    if (!resolvedMediaSource) {
      setBlobUrl(null);
      return;
    }

    if (
      resolvedMediaSource.startsWith('blob:') ||
      resolvedMediaSource.startsWith('/api/media/videos/')
    ) {
      setBlobUrl(resolvedMediaSource);
      return;
    }

    let revoked = false;
    let createdUrl: string | null = null;

    fetch(resolvedMediaSource)
      .then((res) => res.blob())
      .then((blob) => {
        if (revoked) return;
        createdUrl = URL.createObjectURL(blob);
        setBlobUrl(createdUrl);
      })
      .catch(() => {
        if (!revoked) {
          setBlobUrl(resolvedMediaSource);
        }
      });

    return () => {
      revoked = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [resolvedMediaSource]);

  const zoomIn = useCallback(() => {
    setZoom((prev) => Math.min(MAX_ZOOM, prev + ZOOM_STEP));
  }, []);

  const zoomOut = useCallback(() => {
    setZoom((prev) => Math.max(MIN_ZOOM, prev - ZOOM_STEP));
  }, []);

  const resetZoom = useCallback(() => {
    setZoom(100);
  }, []);

  const goPrev = useCallback(() => {
    if (!items || items.length <= 1) return;
    setSlideDirection(-1);
    setCurrentIndex((prev) => (prev - 1 + items.length) % items.length);
  }, [items]);

  const goNext = useCallback(() => {
    if (!items || items.length <= 1) return;
    setSlideDirection(1);
    setCurrentIndex((prev) => (prev + 1) % items.length);
  }, [items]);

  useEffect(() => {
    if (!attachment) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && hasMultiple) {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'ArrowRight' && hasMultiple) {
        e.preventDefault();
        goNext();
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
  }, [attachment, goNext, goPrev, hasMultiple, onClose, resetZoom, zoomIn, zoomOut]);

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (!img.naturalWidth || !img.naturalHeight) return;
    const maxWidth = Math.max(260, window.innerWidth - 96);
    const maxHeight = Math.max(220, window.innerHeight - (hasMultiple ? 230 : 170));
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

  const mediaHref = blobUrl || resolvedMediaSource || null;
  const sizeLabel = attachment
    ? attachment.size >= 1024 * 1024
      ? `${(attachment.size / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.max(1, Math.round(attachment.size / 1024))} KB`
    : '0 KB';
  const durationLabel =
    attachment?.kind === 'video' ? formatVideoDuration(attachment.durationSec) : '';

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
                <h2 className="text-sm font-semibold text-white truncate max-w-[180px] sm:max-w-md">
                  {attachment.name}
                </h2>
                <div className="text-xs text-purple-300/85 tabular-nums flex items-center gap-2">
                  {hasMultiple && items && (
                    <>
                      <span className="font-semibold text-purple-200">
                        {currentIndex + 1} / {items.length}
                      </span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span>{sizeLabel}</span>
                  {durationLabel && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{durationLabel}</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>{zoom}%</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {ephemeralSession && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-purple-600/85 border border-purple-300/40 text-white text-xs font-bold tabular-nums shadow-md">
                  <span className="w-4 h-4 rounded-full bg-white text-purple-900 text-[10px] font-extrabold flex items-center justify-center">
                    1
                  </span>
                  <span>
                    {vaporizing
                      ? 'Vaporizing…'
                      : ephemeralRemainingSec !== null
                        ? `Vaporizes in ${formatVideoDuration(ephemeralRemainingSec)}`
                        : 'View-Once'}
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close fullscreen media preview"
                title="Close (Esc)"
                className="w-10 h-10 rounded-full border border-purple-300/20 bg-[#251742]/80 hover:bg-[#36225F] text-purple-100 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Spacious Fullscreen Slideshow Canvas */}
          <div
            onWheel={handleWheel}
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                onClose();
              }
            }}
            className="relative flex-1 overflow-auto flex px-4 sm:px-14 pb-28 pt-2"
          >
            {hasMultiple && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    goPrev();
                  }}
                  aria-label="Previous media"
                  title="Previous (Left arrow)"
                  className="fixed left-3 sm:left-5 top-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-full border border-purple-300/25 bg-[#23153E]/85 hover:bg-purple-600/80 text-white shadow-xl backdrop-blur-md flex items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    goNext();
                  }}
                  aria-label="Next media"
                  title="Next (Right arrow)"
                  className="fixed right-3 sm:right-5 top-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-full border border-purple-300/25 bg-[#23153E]/85 hover:bg-purple-600/80 text-white shadow-xl backdrop-blur-md flex items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={attachment.id}
                initial={{
                  opacity: 0,
                  x: slideDirection === 0 ? 0 : slideDirection > 0 ? 36 : -36,
                  scale: 0.98,
                }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{
                  opacity: 0,
                  x: slideDirection === 0 ? 0 : slideDirection > 0 ? -36 : 36,
                  scale: 0.98,
                }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className={`m-auto flex items-center justify-center ${
                  vaporizing ? 'vaporize-exit' : ''
                }`}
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
                    {mediaHref && !videoFailed ? (
                      <video
                        ref={videoRef}
                        key={mediaHref}
                        src={mediaHref}
                        poster={attachment.posterDataUrl || undefined}
                        controls
                        controlsList={ephemeralSession ? 'nodownload' : undefined}
                        autoPlay
                        playsInline
                        onEnded={() => {
                          if (ephemeralSession) {
                            triggerVaporizeClose();
                          }
                        }}
                        onError={() => setVideoFailed(true)}
                        className="w-full max-h-[70vh] rounded-2xl border border-purple-300/20 bg-black shadow-2xl"
                      />
                    ) : attachment.posterDataUrl ? (
                      <div className="relative rounded-2xl overflow-hidden border border-purple-300/20 bg-black shadow-2xl">
                        <img
                          src={attachment.posterDataUrl}
                          alt={attachment.name}
                          className="w-full max-h-[70vh] object-contain opacity-75"
                        />
                        <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/90 to-transparent text-center text-xs text-purple-200">
                          {videoFailed
                            ? 'Video stream is unavailable on the server right now. Only the thumbnail is cached.'
                            : 'Loading video stream…'}
                        </div>
                      </div>
                    ) : (
                      <div className="w-72 sm:w-96 h-60 rounded-2xl border border-purple-300/20 bg-[#1B1033] flex flex-col items-center justify-center gap-2 text-purple-200 text-sm px-4 text-center">
                        <Film className="w-8 h-8 opacity-80" />
                        <span>
                          {videoFailed
                            ? 'Video clip unavailable — stream cache expired.'
                            : 'Loading video…'}
                        </span>
                      </div>
                    )}
                  </div>
                ) : (mediaHref || attachment.dataUrl) ? (
                  <img
                    src={attachment.dataUrl || mediaHref || undefined}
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
                            maxHeight: zoom === 100 ? 'calc(100vh - 14rem)' : 'none',
                            transform: zoom !== 100 ? `scale(${zoom / 100})` : undefined,
                          }
                    }
                    className="m-auto rounded-2xl object-contain shadow-2xl select-none transition-[width,height] duration-150 cursor-zoom-in"
                  />
                ) : null}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Floating Bottom Slideshow Strip + Glass Control Dock */}
          <div className="pointer-events-none fixed bottom-4 inset-x-0 z-30 flex flex-col items-center gap-2.5 px-4">
            {hasMultiple && items && (
              <div className="pointer-events-auto flex items-center gap-2 px-3 py-2 rounded-2xl border border-purple-300/20 bg-[#1D1135]/85 backdrop-blur-xl shadow-xl max-w-full overflow-x-auto">
                {items.map((item, idx) => (
                  <SlideThumbnail
                    key={item.id || idx}
                    item={item}
                    isActive={idx === currentIndex}
                    onClick={() => {
                      setSlideDirection(idx > currentIndex ? 1 : -1);
                      setCurrentIndex(idx);
                    }}
                  />
                ))}
              </div>
            )}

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

              {mediaHref && !ephemeralSession && (
                <>
                  <span aria-hidden="true" className="w-px h-5 bg-purple-300/20 mx-0.5" />
                  <a
                    href={mediaHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-purple-600 hover:bg-purple-500 text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open</span>
                  </a>
                  <a
                    href={mediaHref}
                    download={attachment.name || 'media'}
                    aria-label="Download media"
                    title="Download"
                    className="p-2 rounded-xl text-purple-100 hover:bg-purple-400/20 transition-colors shrink-0"
                  >
                    <Download className="w-4 h-4" />
                  </a>
                </>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
