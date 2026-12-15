import React, { useEffect, useState } from 'react';
import { Download, ExternalLink, Eye, Play, Radio } from 'lucide-react';
import { auth } from '../firebase';
import { Attachment, LiveLinkMetadata } from '../types/chat';
import { formatVideoDuration, useResolvedMediaUrl } from '../utils/localVideoVault';
import {
  PlatformLinkIcon,
  extractYouTubeVideoId,
  getWebsiteBrandMeta,
} from './PlatformLinkIcon';

function toSafeHttpUrl(rawUrl: string): string | undefined {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // Ignore invalid URL
  }
  return undefined;
}

function formatReadableBytes(bytes?: number): string {
  const safe = typeof bytes === 'number' && bytes > 0 ? bytes : 1024;
  if (safe >= 1024 * 1024) {
    return `${(safe / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(safe / 1024))} KB`;
}

function getFileExtension(name: string, fallback = 'FILE'): string {
  const match = /\.([a-z0-9]{1,8})$/i.exec((name || '').trim());
  return match ? match[1].toUpperCase() : fallback;
}

const DefaultPictureArtwork: React.FC<{ label?: string }> = ({ label }) => (
  <div className="w-full h-44 rounded-lg bg-gradient-to-br from-[#EFE7FD] via-[#E1D2FA] to-[#D2B9F7] flex flex-col items-center justify-center p-4 text-[#3B1E6D] relative overflow-hidden">
    <svg viewBox="0 0 120 84" className="w-28 h-20 drop-shadow-xs" aria-hidden="true">
      <rect x="6" y="8" width="108" height="68" rx="10" fill="#FBFBF9" stroke="#7C3AED" strokeWidth="2" />
      <circle cx="38" cy="30" r="9" fill="#FBBF24" />
      <path d="M16 64L46 38L66 54L82 42L104 64H16Z" fill="#8B5CF6" fillOpacity="0.82" />
      <path d="M46 64L74 44L104 64H46Z" fill="#5B21B6" fillOpacity="0.72" />
      <path
        d="M14 22V14H22M98 14H106V22M14 62V70H22M98 70H106V62"
        fill="none"
        stroke="#4C1D95"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
    <span className="mt-1 font-mono text-[10px] font-bold tracking-wider uppercase truncate max-w-full">
      {label || 'Photo Preview'}
    </span>
  </div>
);

const DefaultVideoArtwork: React.FC<{ label?: string }> = ({ label }) => (
  <div className="w-full h-44 bg-gradient-to-br from-[#170E2E] via-[#221445] to-[#110A22] flex flex-col items-center justify-center p-4 text-purple-100 relative overflow-hidden">
    <svg viewBox="0 0 120 84" className="w-28 h-20" aria-hidden="true">
      <rect x="14" y="18" width="92" height="54" rx="10" fill="#2E1C59" stroke="#A78BFA" strokeWidth="2" />
      <path d="M18 18L28 8H42L32 18H18ZM46 18L56 8H70L60 18H46ZM74 18L84 8H98L88 18H74Z" fill="#C4B5FD" />
      <rect x="20" y="24" width="6" height="8" rx="1.5" fill="#7C3AED" />
      <rect x="20" y="38" width="6" height="8" rx="1.5" fill="#7C3AED" />
      <rect x="20" y="52" width="6" height="8" rx="1.5" fill="#7C3AED" />
      <rect x="94" y="24" width="6" height="8" rx="1.5" fill="#7C3AED" />
      <rect x="94" y="38" width="6" height="8" rx="1.5" fill="#7C3AED" />
      <rect x="94" y="52" width="6" height="8" rx="1.5" fill="#7C3AED" />
      <circle cx="60" cy="45" r="14" fill="#7C3AED" />
      <path d="M56 38.5L67 45L56 51.5V38.5Z" fill="#FFFFFF" />
    </svg>
    <span className="mt-1 font-mono text-[10px] font-bold tracking-wider text-purple-200/90 uppercase truncate max-w-full">
      {label || 'Video Clip'}
    </span>
  </div>
);

interface AttachmentCardProps {
  attachment: Attachment;
  renderTitle: (name: string) => React.ReactNode;
  onOpen: () => void;
  onDownload: () => void;
  highlightOverlay?: React.ReactNode;
  isHighlighted?: boolean;
}

export const PhotoAttachmentCard: React.FC<AttachmentCardProps> = ({
  attachment,
  renderTitle,
  onOpen,
  onDownload,
  highlightOverlay,
  isHighlighted,
}) => {
  const [imgBroken, setImgBroken] = useState(false);
  const ext = getFileExtension(attachment.name, 'IMG');
  const sizeText = formatReadableBytes(attachment.size);

  useEffect(() => {
    setImgBroken(false);
  }, [attachment.dataUrl]);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={(e) => {
        e.stopPropagation();
        onOpen();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          onOpen();
        }
      }}
      aria-label={`Open photo ${attachment.name}`}
      className={`group/photo relative w-[258px] sm:w-[292px] rounded-2xl border border-purple-400/45 dark:border-purple-300/30 bg-purple-500/16 dark:bg-purple-500/20 backdrop-blur-md p-3.5 shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 space-y-2.5 text-left cursor-pointer ${
        isHighlighted ? 'reply-bubble-glitter' : ''
      }`}
    >
      {highlightOverlay}

      <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-[#210F3F] dark:text-purple-100">
        <span className="font-bold tracking-tight truncate">beepboop.gallery</span>
        <span className="tabular-nums opacity-80 shrink-0">
          {ext} · {sizeText}
        </span>
      </div>

      {/* Physical matte Polaroid gallery frame */}
      <div className="relative -rotate-[0.6deg] group-hover/photo:rotate-0 transition-transform duration-200 bg-[#FBFBF9] text-[#171717] rounded-xl p-2 shadow-[0_10px_20px_-8px_rgba(0,0,0,0.28)] space-y-2">
        <div className="w-full rounded-lg overflow-hidden bg-neutral-100 border border-neutral-200/80">
          {attachment.dataUrl && !imgBroken ? (
            <img
              src={attachment.dataUrl}
              alt={attachment.name}
              referrerPolicy="no-referrer"
              onError={() => setImgBroken(true)}
              className="w-full h-44 object-cover group-hover/photo:scale-[1.02] transition-transform duration-300"
            />
          ) : (
            <DefaultPictureArtwork label={attachment.name} />
          )}
        </div>

        <div className="px-1 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-[#171717] truncate">
              {renderTitle(attachment.name)}
            </div>
            <div className="text-[10px] font-mono text-neutral-500">
              Photo print · Tap to zoom
            </div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDownload();
            }}
            aria-label={`Download ${attachment.name}`}
            title={`Download ${attachment.name}`}
            className="min-w-[40px] min-h-[40px] rounded-xl border border-neutral-200 bg-neutral-50 hover:bg-purple-100 text-neutral-800 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="w-full px-3.5 py-2 rounded-full bg-[#111111] text-[#E9D5FF] text-[11px] font-mono font-semibold flex items-center justify-between">
        <span>View full photo</span>
        <span aria-hidden="true">↗</span>
      </div>
    </div>
  );
};

export const VideoAttachmentCard: React.FC<AttachmentCardProps> = ({
  attachment,
  renderTitle,
  onOpen,
  onDownload,
  highlightOverlay,
  isHighlighted,
}) => {
  const videoUrl = useResolvedMediaUrl(attachment);
  const [videoLoadFailed, setVideoLoadFailed] = useState(false);
  const durationBadge = formatVideoDuration(attachment.durationSec);
  const sizeText = formatReadableBytes(attachment.size);
  const ext = getFileExtension(attachment.name, 'MP4');

  useEffect(() => {
    setVideoLoadFailed(false);
  }, [videoUrl]);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={(e) => {
        e.stopPropagation();
        onOpen();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          onOpen();
        }
      }}
      aria-label={`Play video ${attachment.name}`}
      className={`group/video relative w-[264px] sm:w-[300px] rounded-2xl border border-indigo-400/40 bg-[#170E2E]/95 text-white p-3.5 shadow-md hover:-translate-y-0.5 hover:border-indigo-300/70 transition-all duration-200 space-y-2.5 text-left cursor-pointer ${
        isHighlighted ? 'reply-bubble-glitter' : ''
      }`}
    >
      {highlightOverlay}

      <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-indigo-200">
        <span className="font-bold tracking-tight truncate">beepboop.cinema</span>
        <span className="tabular-nums opacity-85 shrink-0">
          {ext} · {durationBadge || sizeText}
        </span>
      </div>

      {/* Cinema widescreen stage with top/bottom sprocket trim */}
      <div className="relative rounded-xl overflow-hidden border border-indigo-300/25 bg-black">
        <div className="relative w-full h-44 bg-black">
          {videoUrl && !videoLoadFailed ? (
            <video
              src={videoUrl}
              poster={attachment.posterDataUrl || undefined}
              muted
              playsInline
              preload="metadata"
              onError={() => setVideoLoadFailed(true)}
              className="w-full h-full object-cover bg-black"
            />
          ) : attachment.posterDataUrl ? (
            <img
              src={attachment.posterDataUrl}
              alt={attachment.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover bg-black"
            />
          ) : (
            <DefaultVideoArtwork label={attachment.name} />
          )}

          {/* Measured contrast scrim + 48x48 center play affordance */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent flex items-center justify-center">
            <span className="w-12 h-12 rounded-full bg-white/95 text-[#170E2E] group-hover/video:scale-110 transition-transform duration-200 flex items-center justify-center shadow-lg">
              <Play className="w-5 h-5 ml-0.5 fill-current" />
            </span>
          </div>

          <div className="pointer-events-none absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-2 text-[11px] font-mono text-white/95 tabular-nums">
            <span className="truncate font-semibold">{renderTitle(attachment.name)}</span>
            {durationBadge && (
              <span className="shrink-0 font-bold text-indigo-200">{durationBadge}</span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex-1 px-3.5 py-2 rounded-full bg-indigo-500/25 border border-indigo-300/25 text-indigo-100 text-[11px] font-mono font-semibold flex items-center justify-between">
          <span>Watch clip · {sizeText}</span>
          <span aria-hidden="true">▸</span>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDownload();
          }}
          aria-label={`Download ${attachment.name}`}
          title={`Download ${attachment.name}`}
          className="min-w-[40px] min-h-[40px] rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

function renderFileCategoryEmblem(extUpper: string, isPdf: boolean) {
  if (isPdf) {
    return (
      <svg viewBox="0 0 44 52" className="w-11 h-13 shrink-0" aria-hidden="true">
        <path
          d="M6 2H29L40 13V46C40 48.2 38.2 50 36 50H6C3.8 50 2 48.2 2 46V6C2 3.8 3.8 2 6 2Z"
          fill="#FEE2E2"
          stroke="#DC2626"
          strokeWidth="2"
        />
        <path d="M29 2V11C29 12.1 29.9 13 31 13H40L29 2Z" fill="#FCA5A5" />
        <rect x="6" y="23" width="30" height="14" rx="4" fill="#DC2626" />
        <text
          x="21"
          y="33"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="9.5"
          fontWeight="900"
          fontFamily="monospace"
        >
          PDF
        </text>
      </svg>
    );
  }

  if (['CSV', 'XLS', 'XLSX', 'TSV', 'NUMBERS'].includes(extUpper)) {
    return (
      <svg viewBox="0 0 44 52" className="w-11 h-13 shrink-0" aria-hidden="true">
        <path
          d="M6 2H29L40 13V46C40 48.2 38.2 50 36 50H6C3.8 50 2 48.2 2 46V6C2 3.8 3.8 2 6 2Z"
          fill="#DCFCE7"
          stroke="#15803D"
          strokeWidth="2"
        />
        <path d="M29 2V11C29 12.1 29.9 13 31 13H40L29 2Z" fill="#86EFAC" />
        <rect x="10" y="21" width="22" height="18" rx="2" fill="none" stroke="#15803D" strokeWidth="1.8" />
        <path d="M10 27H32M10 33H32M21 21V39" stroke="#15803D" strokeWidth="1.5" />
      </svg>
    );
  }

  if (['JS', 'TS', 'TSX', 'JSX', 'JSON', 'PY', 'HTML', 'CSS', 'SQL', 'MD', 'XML', 'YAML'].includes(extUpper)) {
    return (
      <svg viewBox="0 0 44 52" className="w-11 h-13 shrink-0" aria-hidden="true">
        <path
          d="M6 2H29L40 13V46C40 48.2 38.2 50 36 50H6C3.8 50 2 48.2 2 46V6C2 3.8 3.8 2 6 2Z"
          fill="#E0E7FF"
          stroke="#4338CA"
          strokeWidth="2"
        />
        <path d="M29 2V11C29 12.1 29.9 13 31 13H40L29 2Z" fill="#A5B4FC" />
        <path
          d="M17 25L11 30L17 35M25 25L31 30L25 35M22.5 23L19.5 37"
          fill="none"
          stroke="#3730A3"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (['ZIP', 'RAR', '7Z', 'TAR', 'GZ'].includes(extUpper)) {
    return (
      <svg viewBox="0 0 44 52" className="w-11 h-13 shrink-0" aria-hidden="true">
        <path
          d="M6 2H29L40 13V46C40 48.2 38.2 50 36 50H6C3.8 50 2 48.2 2 46V6C2 3.8 3.8 2 6 2Z"
          fill="#FEF3C7"
          stroke="#B45309"
          strokeWidth="2"
        />
        <path d="M29 2V11C29 12.1 29.9 13 31 13H40L29 2Z" fill="#FCD34D" />
        <rect x="18" y="16" width="6" height="4" fill="#92400E" />
        <rect x="18" y="22" width="6" height="4" fill="#92400E" />
        <rect x="16" y="28" width="10" height="10" rx="2" fill="#B45309" />
      </svg>
    );
  }

  if (['TXT', 'DOC', 'DOCX', 'RTF'].includes(extUpper)) {
    return (
      <svg viewBox="0 0 44 52" className="w-11 h-13 shrink-0" aria-hidden="true">
        <path
          d="M6 2H29L40 13V46C40 48.2 38.2 50 36 50H6C3.8 50 2 48.2 2 46V6C2 3.8 3.8 2 6 2Z"
          fill="#DBEAFE"
          stroke="#1D4ED8"
          strokeWidth="2"
        />
        <path d="M29 2V11C29 12.1 29.9 13 31 13H40L29 2Z" fill="#93C5FD" />
        <path d="M10 22H32M10 29H32M10 36H24" stroke="#1E40AF" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }

  // Default fallback artwork when a file type is unfamiliar or unknown
  return (
    <svg viewBox="0 0 44 52" className="w-11 h-13 shrink-0" aria-hidden="true">
      <path
        d="M6 2H29L40 13V46C40 48.2 38.2 50 36 50H6C3.8 50 2 48.2 2 46V6C2 3.8 3.8 2 6 2Z"
        fill="#E0F2FE"
        stroke="#0284C7"
        strokeWidth="2"
      />
      <path d="M29 2V11C29 12.1 29.9 13 31 13H40L29 2Z" fill="#7DD3FC" />
      <circle cx="20" cy="29" r="7" fill="none" stroke="#0369A1" strokeWidth="2.2" />
      <path d="M25.2 34.2L30 39" stroke="#0369A1" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export const DocumentAttachmentCard: React.FC<AttachmentCardProps> = ({
  attachment,
  renderTitle,
  onOpen,
  onDownload,
  highlightOverlay,
  isHighlighted,
}) => {
  const isPdf =
    attachment.mimeType === 'application/pdf' || /\.pdf$/i.test(attachment.name);
  const ext = getFileExtension(attachment.name, isPdf ? 'PDF' : 'FILE');
  const sizeText = formatReadableBytes(attachment.size);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={(e) => {
        e.stopPropagation();
        onOpen();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          onOpen();
        }
      }}
      aria-label={`Preview ${attachment.name}`}
      className={`group/doc relative w-[262px] sm:w-[296px] rounded-2xl border backdrop-blur-md p-3.5 shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 space-y-2.5 text-left cursor-pointer ${
        isPdf
          ? 'border-rose-500/35 bg-rose-500/14 dark:bg-rose-500/16 text-rose-950 dark:text-rose-50'
          : 'border-sky-500/35 bg-sky-500/14 dark:bg-sky-500/16 text-sky-950 dark:text-sky-50'
      } ${isHighlighted ? 'reply-bubble-glitter' : ''}`}
    >
      {highlightOverlay}

      <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
        <span className="font-bold tracking-tight truncate">
          {isPdf ? 'beepboop.pdf' : 'beepboop.files'}
        </span>
        <span className="tabular-nums opacity-80 shrink-0">
          {ext} · {sizeText}
        </span>
      </div>

      {/* Crisp paper folio */}
      <div className="relative -rotate-[0.6deg] group-hover/doc:rotate-0 transition-transform duration-200 bg-[#FBFBF9] text-[#171717] rounded-xl p-3 shadow-[0_10px_20px_-8px_rgba(0,0,0,0.22)] space-y-2.5">
        <div className="flex items-center gap-3 min-w-0">
          {renderFileCategoryEmblem(ext, isPdf)}
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="text-xs font-extrabold text-[#171717] truncate">
              {renderTitle(attachment.name)}
            </div>
            <div className="text-[10.5px] font-mono text-neutral-600 tabular-nums">
              {isPdf ? 'PDF Dossier' : `${ext} Attachment`} · {sizeText}
            </div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDownload();
            }}
            aria-label={`Download ${attachment.name}`}
            title={`Download ${attachment.name}`}
            className="min-w-[40px] min-h-[40px] rounded-xl border border-neutral-200 bg-neutral-50 hover:bg-neutral-200/70 text-neutral-800 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
          </button>
        </div>

        <div className="border-t border-dashed border-neutral-300" />

        <div className="flex items-center justify-between text-[10px] font-mono text-neutral-500">
          <span>{isPdf ? 'Interactive page viewer' : 'Quick file inspector'}</span>
          <span className="inline-flex items-center gap-1 font-bold text-neutral-800">
            <Eye className="w-3 h-3" />
            Preview
          </span>
        </div>
      </div>

      <div
        className={`w-full px-3.5 py-2 rounded-full bg-[#111111] text-[11px] font-mono font-semibold flex items-center justify-between ${
          isPdf ? 'text-rose-200' : 'text-sky-200'
        }`}
      >
        <span>{isPdf ? 'Open PDF reader' : 'Inspect file'}</span>
        <span aria-hidden="true">↗</span>
      </div>
    </div>
  );
};

interface ClientLinkPreviewData {
  title?: string;
  description?: string;
  imageUrl?: string;
  siteName?: string;
}

const clientLinkCache = new Map<string, ClientLinkPreviewData>();

function useLinkPreviewMetadata(url: string): {
  data: ClientLinkPreviewData;
  isLoading: boolean;
} {
  const ytId = extractYouTubeVideoId(url);
  const defaultYtThumb = ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : undefined;

  const [data, setData] = useState<ClientLinkPreviewData>(() => {
    const existing = clientLinkCache.get(url);
    if (existing) return existing;
    return defaultYtThumb ? { imageUrl: defaultYtThumb } : {};
  });
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    if (!url) return false;
    return !clientLinkCache.has(url);
  });

  useEffect(() => {
    if (!url) {
      setIsLoading(false);
      return;
    }
    const existing = clientLinkCache.get(url);
    if (existing) {
      setData(existing);
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    const load = async () => {
      try {
        const user = auth.currentUser;
        if (!user) return;
        const token = await user.getIdToken();
        const res = await fetch('/api/link-preview', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ url }),
        });
        if (!res.ok || cancelled) return;
        const json = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          preview?: ClientLinkPreviewData;
        };
        if (!cancelled && json.ok && json.preview) {
          const merged: ClientLinkPreviewData = {
            ...json.preview,
            imageUrl: json.preview.imageUrl || defaultYtThumb,
          };
          clientLinkCache.set(url, merged);
          setData(merged);
        }
      } catch {
        // Retain graceful synchronous preview fallback
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [defaultYtThumb, url]);

  return { data, isLoading };
}

const DefaultLinkBannerArtwork: React.FC<{
  url: string;
  domain: string;
  accentHex: string;
  isLoading?: boolean;
}> = ({ url, domain, accentHex, isLoading }) => (
  <div
    className={`w-full h-36 relative overflow-hidden flex flex-col items-center justify-center p-4 ${
      isLoading ? 'luxury-shimmer' : ''
    }`}
    style={{
      background: `radial-gradient(circle at 20% 20%, ${accentHex}28, transparent 58%), radial-gradient(circle at 82% 85%, ${accentHex}22, transparent 55%), linear-gradient(135deg, #F5F2FC 0%, #EAE2FA 100%)`,
    }}
  >
    <div className="relative z-10 flex flex-col items-center gap-2">
      <div className="w-12 h-12 rounded-2xl bg-white shadow-sm ring-1 ring-black/10 flex items-center justify-center p-1.5">
        <PlatformLinkIcon url={url} className="w-9 h-9" />
      </div>
      <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-neutral-700">
        {domain}
      </span>
    </div>
  </div>
);

export const RichUrlPreviewCard: React.FC<{ url: string }> = ({ url }) => {
  const safeHref = toSafeHttpUrl(url);
  const brand = getWebsiteBrandMeta(url);
  const { data: preview, isLoading } = useLinkPreviewMetadata(safeHref || '');
  const [imgBroken, setImgBroken] = useState(false);

  useEffect(() => {
    setImgBroken(false);
  }, [preview.imageUrl]);

  const displayTitle =
    preview.title || `${brand.platformName} · ${brand.domain}`;

  return (
    <a
      href={safeHref || '#'}
      target={safeHref ? '_blank' : undefined}
      rel="noopener noreferrer"
      onClick={(e) => {
        e.stopPropagation();
        if (!safeHref) e.preventDefault();
      }}
      className={`group/urlcard relative overflow-hidden block w-[272px] sm:w-[308px] rounded-2xl border backdrop-blur-md p-3.5 shadow-sm hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200 space-y-2.5 text-left cursor-pointer ${brand.glassClass}`}
    >
      {/* Subtle diagonal light-sheen sweep on hover */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent -skew-x-12 transition-transform duration-700 group-hover/urlcard:translate-x-[340%]"
      />

      <div className="relative z-10 flex items-center justify-between gap-2 text-[10px] font-mono">
        <div className="flex items-center gap-2 font-bold min-w-0">
          <PlatformLinkIcon url={url} className="w-5 h-5" />
          <span className="truncate">{brand.domain}</span>
        </div>
        <span className="uppercase tracking-wider font-semibold opacity-80 shrink-0">
          {brand.platformName}
        </span>
      </div>

      <div className="relative z-10 bg-[#FBFBF9] text-[#171717] rounded-xl overflow-hidden shadow-[0_10px_22px_-8px_rgba(0,0,0,0.22)]">
        <div className="relative w-full overflow-hidden border-b border-neutral-200/80 bg-neutral-100">
          {preview.imageUrl && !imgBroken ? (
            <img
              src={preview.imageUrl}
              alt={displayTitle}
              referrerPolicy="no-referrer"
              onError={() => setImgBroken(true)}
              className="w-full h-36 object-cover group-hover/urlcard:scale-[1.03] transition-transform duration-300"
            />
          ) : (
            <DefaultLinkBannerArtwork
              url={url}
              domain={brand.domain}
              accentHex={brand.accentHex}
              isLoading={isLoading}
            />
          )}

          {/* Website emblem anchored on preview image corner */}
          <div className="absolute top-2 left-2">
            <PlatformLinkIcon url={url} className="w-7 h-7" />
          </div>
        </div>

        <div className="p-3 space-y-1">
          <div className="text-xs sm:text-[13px] font-extrabold text-[#171717] line-clamp-2 leading-snug">
            {displayTitle}
          </div>
          {preview.description && (
            <div className="text-[11px] text-neutral-600 line-clamp-2 leading-relaxed">
              {preview.description}
            </div>
          )}
          <div className="text-[10px] font-mono text-neutral-500 truncate pt-0.5">
            {url}
          </div>
        </div>
      </div>

      <div
        className={`relative z-10 w-full px-3.5 py-2 rounded-full bg-[#111111] text-[11px] font-mono font-semibold flex items-center justify-between ${brand.buttonAccentTextClass}`}
      >
        <span className="truncate">Visit {brand.domain}</span>
        <ExternalLink className="w-3.5 h-3.5 shrink-0 group-hover/urlcard:translate-x-0.5 transition-transform" />
      </div>
    </a>
  );
};

export const RichLiveLinkCard: React.FC<{ liveLink: LiveLinkMetadata }> = ({
  liveLink,
}) => {
  const safeHref = toSafeHttpUrl(liveLink.url);
  const brand = getWebsiteBrandMeta(liveLink.url);
  const { data: preview, isLoading } = useLinkPreviewMetadata(safeHref || '');
  const [imgBroken, setImgBroken] = useState(false);

  useEffect(() => {
    setImgBroken(false);
  }, [preview.imageUrl]);

  return (
    <a
      href={safeHref || '#'}
      target={safeHref ? '_blank' : undefined}
      rel="noopener noreferrer"
      onClick={(e) => {
        e.stopPropagation();
        if (!safeHref) e.preventDefault();
      }}
      className={`group/livelink relative overflow-hidden block w-[272px] sm:w-[308px] rounded-2xl border backdrop-blur-md p-3.5 shadow-sm hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200 space-y-2.5 text-left cursor-pointer ${brand.glassClass}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent -skew-x-12 transition-transform duration-700 group-hover/livelink:translate-x-[340%]"
      />

      <div className="relative z-10 flex items-center justify-between gap-2 text-[10px] font-mono">
        <div className="flex items-center gap-1.5 font-bold min-w-0">
          <Radio className="w-3.5 h-3.5 text-red-500 animate-pulse shrink-0" />
          <span className="uppercase tracking-wider">Live Stream</span>
        </div>
        <span className="truncate opacity-80">{brand.domain}</span>
      </div>

      <div className="relative z-10 bg-[#FBFBF9] text-[#171717] rounded-xl overflow-hidden shadow-[0_10px_22px_-8px_rgba(0,0,0,0.22)]">
        <div className="relative w-full overflow-hidden border-b border-neutral-200/80 bg-neutral-100">
          {preview.imageUrl && !imgBroken ? (
            <img
              src={preview.imageUrl}
              alt={liveLink.title}
              referrerPolicy="no-referrer"
              onError={() => setImgBroken(true)}
              className="w-full h-36 object-cover group-hover/livelink:scale-[1.03] transition-transform duration-300"
            />
          ) : (
            <DefaultLinkBannerArtwork
              url={liveLink.url}
              domain={brand.domain}
              accentHex={brand.accentHex}
              isLoading={isLoading}
            />
          )}
          <div className="absolute top-2 left-2">
            <PlatformLinkIcon url={liveLink.url} className="w-7 h-7" />
          </div>
        </div>

        <div className="p-3 space-y-1">
          <div className="text-sm font-extrabold text-[#171717] truncate">
            {liveLink.title}
          </div>
          {liveLink.description && (
            <div className="text-[11px] text-neutral-600 line-clamp-2 leading-relaxed">
              {liveLink.description}
            </div>
          )}
          <div className="text-[10px] font-mono text-neutral-500 truncate pt-0.5">
            {liveLink.url}
          </div>
        </div>
      </div>

      <div className="relative z-10 w-full px-3.5 py-2 rounded-full bg-[#111111] text-rose-200 text-[11px] font-mono font-semibold flex items-center justify-between">
        <span>Join live link</span>
        <ExternalLink className="w-3.5 h-3.5 shrink-0 group-hover/livelink:translate-x-0.5 transition-transform" />
      </div>
    </a>
  );
};
