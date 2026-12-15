import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Film,
  Image as ImageIcon,
  IndianRupee,
  Link2,
  MapPin,
  MessageSquare,
  Phone,
  PhoneOff,
  Play,
  Users,
  Volume2,
} from 'lucide-react';
import {
  Attachment,
  CallParticipant,
  ChatMessage,
  LocationMetadata,
  PaymentMetadata,
} from '../types/chat';
import { PlatformLinkIcon, getUrlHostname } from './PlatformLinkIcon';
import { formatVideoDuration, useResolvedMediaUrl } from '../utils/localVideoVault';
import { PoweredByEcoFooter } from './PoweredByEcoFooter';

export type SharedHistorySection =
  | 'overview'
  | 'media'
  | 'files'
  | 'links'
  | 'payments'
  | 'calls'
  | 'maps';

interface SharedHistoryPageProps {
  messages: ChatMessage[];
  callParticipants: CallParticipant[];
  onBackToChat: () => void;
  onJumpToMessage: (messageId: string) => void;
  onPreviewMedia: (attachment: Attachment) => void;
  onPreviewDocument: (attachment: Attachment) => void;
  onViewLocation: (location: LocationMetadata) => void;
}

const SharedVideoThumb: React.FC<{ attachment: Attachment }> = ({ attachment }) => {
  const url = useResolvedMediaUrl(attachment);
  const durationBadge = formatVideoDuration(attachment.durationSec);
  return (
    <>
      {url ? (
        <video
          src={url}
          poster={attachment.posterDataUrl || undefined}
          muted
          playsInline
          preload="metadata"
          className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity"
        />
      ) : attachment.posterDataUrl ? (
        <img
          src={attachment.posterDataUrl}
          alt={attachment.name}
          className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity"
        />
      ) : null}
      {durationBadge && (
        <span className="pointer-events-none absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md bg-black/75 text-white text-[10px] font-mono font-bold tabular-nums">
          {durationBadge}
        </span>
      )}
    </>
  );
};

interface MediaArchiveItem {
  key: string;
  messageId: string;
  attachment: Attachment;
  senderName: string;
  createdAt: number;
}

interface FileArchiveItem {
  key: string;
  messageId: string;
  attachment: Attachment;
  senderName: string;
  createdAt: number;
}

interface LinkArchiveItem {
  key: string;
  messageId: string;
  url: string;
  title: string;
  description?: string;
  isLiveLink: boolean;
  senderName: string;
  createdAt: number;
}

interface PaymentArchiveItem {
  key: string;
  messageId: string;
  senderName: string;
  payment: PaymentMetadata;
  createdAt: number;
}

interface CallArchiveItem {
  key: string;
  messageId: string;
  startedBy: string;
  startedAt: number;
  endedAt?: number;
  durationSec?: number;
  participantCount?: number;
  status: 'completed' | 'live' | 'started_only' | 'ended_only';
}

interface MapArchiveItem {
  key: string;
  messageId: string;
  senderName: string;
  location: LocationMetadata;
  createdAt: number;
}

const URL_EXTRACT_REGEX = /https?:\/\/[^\s]+/gi;

function formatDate(ts: number): string {
  return new Intl.DateTimeFormat(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(ts);
}

function formatTime(ts: number): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(ts);
}

function formatDurationHuman(totalSec?: number): string {
  if (typeof totalSec !== 'number' || totalSec <= 0) return 'Under 1s';
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = Math.floor(totalSec % 60);
  if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export const SharedHistoryPage: React.FC<SharedHistoryPageProps> = ({
  messages,
  callParticipants,
  onBackToChat,
  onJumpToMessage,
  onPreviewMedia,
  onPreviewDocument,
  onViewLocation,
}) => {
  const [section, setSection] = useState<SharedHistorySection>('overview');
  const [mediaTab, setMediaTab] = useState<'images' | 'videos'>('images');
  const mediaPagerRef = useRef<HTMLDivElement>(null);
  const programmaticTargetRef = useRef<'images' | 'videos' | null>(null);
  const programmaticTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (programmaticTimerRef.current) {
        window.clearTimeout(programmaticTimerRef.current);
      }
    };
  }, []);

  const {
    images,
    videos,
    files,
    links,
    payments,
    calls,
    maps,
  } = useMemo(() => {
    const imgList: MediaArchiveItem[] = [];
    const vidList: MediaArchiveItem[] = [];
    const fileList: FileArchiveItem[] = [];
    const linkList: LinkArchiveItem[] = [];
    const payList: PaymentArchiveItem[] = [];
    const mapList: MapArchiveItem[] = [];
    const rawCallMsgs: ChatMessage[] = [];

    const sortedChronological = [...messages].sort((a, b) => a.createdAt - b.createdAt);

    for (const msg of sortedChronological) {
      const sender =
        msg.role === 'assistant' ? msg.senderName || 'MrBot' : msg.senderName || 'Member';

      if (msg.callLog) {
        rawCallMsgs.push(msg);
        continue;
      }

      if (Array.isArray(msg.attachments)) {
        for (const att of msg.attachments) {
          if (att.kind === 'image') {
            imgList.push({
              key: `${msg.id}_${att.id}`,
              messageId: msg.id,
              attachment: att,
              senderName: sender,
              createdAt: msg.createdAt,
            });
          } else if (att.kind === 'video') {
            vidList.push({
              key: `${msg.id}_${att.id}`,
              messageId: msg.id,
              attachment: att,
              senderName: sender,
              createdAt: msg.createdAt,
            });
          } else if (att.kind === 'audio' || att.kind === 'text') {
            fileList.push({
              key: `${msg.id}_${att.id}`,
              messageId: msg.id,
              attachment: att,
              senderName: sender,
              createdAt: msg.createdAt,
            });
          }
        }
      }

      const seenUrlsInMsg = new Set<string>();
      if (msg.liveLink?.url) {
        seenUrlsInMsg.add(msg.liveLink.url);
        linkList.push({
          key: `${msg.id}_live`,
          messageId: msg.id,
          url: msg.liveLink.url,
          title: msg.liveLink.title || getUrlHostname(msg.liveLink.url) || 'Live Link',
          description: msg.liveLink.description,
          isLiveLink: true,
          senderName: sender,
          createdAt: msg.createdAt,
        });
      }

      if (msg.content) {
        const matches = msg.content.match(URL_EXTRACT_REGEX) || [];
        matches.forEach((rawUrl, idx) => {
          const cleanUrl = rawUrl.replace(/[),.;]+$/, '');
          if (!cleanUrl || seenUrlsInMsg.has(cleanUrl)) return;
          seenUrlsInMsg.add(cleanUrl);
          linkList.push({
            key: `${msg.id}_url_${idx}`,
            messageId: msg.id,
            url: cleanUrl,
            title: getUrlHostname(cleanUrl) || cleanUrl,
            isLiveLink: false,
            senderName: sender,
            createdAt: msg.createdAt,
          });
        });
      }

      if (msg.payment) {
        payList.push({
          key: `${msg.id}_pay`,
          messageId: msg.id,
          senderName: sender,
          payment: msg.payment,
          createdAt: msg.createdAt,
        });
      }

      if (msg.location) {
        mapList.push({
          key: `${msg.id}_map`,
          messageId: msg.id,
          senderName: sender,
          location: msg.location,
          createdAt: msg.createdAt,
        });
      }
    }

    // Group callLog started + ended events into unified call session records
    const callSessions: CallArchiveItem[] = [];
    let pendingStart: ChatMessage | null = null;

    rawCallMsgs.forEach((cMsg, idx) => {
      const log = cMsg.callLog!;
      const isLast = idx === rawCallMsgs.length - 1;
      if (log.event === 'started') {
        if (pendingStart) {
          callSessions.push({
            key: `${pendingStart.id}_call`,
            messageId: pendingStart.id,
            startedBy: pendingStart.callLog?.actorName || 'Member',
            startedAt: pendingStart.createdAt,
            status: 'started_only',
          });
        }
        pendingStart = cMsg;
        if (isLast) {
          callSessions.push({
            key: `${cMsg.id}_call`,
            messageId: cMsg.id,
            startedBy: log.actorName || 'Member',
            startedAt: cMsg.createdAt,
            participantCount: callParticipants.length > 0 ? callParticipants.length : undefined,
            status: callParticipants.length > 0 ? 'live' : 'started_only',
          });
          pendingStart = null;
        }
      } else if (log.event === 'ended') {
        if (pendingStart) {
          callSessions.push({
            key: `${pendingStart.id}_${cMsg.id}`,
            messageId: pendingStart.id,
            startedBy: pendingStart.callLog?.actorName || log.actorName || 'Member',
            startedAt: pendingStart.createdAt,
            endedAt: cMsg.createdAt,
            durationSec: log.durationSec,
            participantCount: log.participantCount,
            status: 'completed',
          });
          pendingStart = null;
        } else {
          callSessions.push({
            key: `${cMsg.id}_ended`,
            messageId: cMsg.id,
            startedBy: log.actorName || 'Member',
            startedAt: cMsg.createdAt,
            endedAt: cMsg.createdAt,
            durationSec: log.durationSec,
            participantCount: log.participantCount,
            status: 'ended_only',
          });
        }
      }
    });

    return {
      images: imgList.reverse(),
      videos: vidList.reverse(),
      files: fileList.reverse(),
      links: linkList.reverse(),
      payments: payList.reverse(),
      calls: callSessions.reverse(),
      maps: mapList.reverse(),
    };
  }, [callParticipants.length, messages]);

  const scrollMediaTo = (target: 'images' | 'videos') => {
    setMediaTab(target);
    const pager = mediaPagerRef.current;
    if (!pager) return;
    programmaticTargetRef.current = target;
    if (programmaticTimerRef.current) {
      window.clearTimeout(programmaticTimerRef.current);
    }
    programmaticTimerRef.current = window.setTimeout(() => {
      programmaticTargetRef.current = null;
      programmaticTimerRef.current = null;
    }, 500);
    pager.scrollTo({
      left: target === 'videos' ? pager.clientWidth : 0,
      behavior: 'smooth',
    });
  };

  const handleMediaPagerScroll = () => {
    const pager = mediaPagerRef.current;
    if (!pager || pager.clientWidth <= 0) return;
    if (programmaticTargetRef.current) {
      const expectedLeft =
        programmaticTargetRef.current === 'videos' ? pager.clientWidth : 0;
      if (Math.abs(pager.scrollLeft - expectedLeft) <= 6) {
        programmaticTargetRef.current = null;
        if (programmaticTimerRef.current) {
          window.clearTimeout(programmaticTimerRef.current);
          programmaticTimerRef.current = null;
        }
      }
      return;
    }
    const isRightSide = pager.scrollLeft >= pager.clientWidth * 0.5;
    const nextTab = isRightSide ? 'videos' : 'images';
    if (nextTab !== mediaTab) {
      setMediaTab(nextTab);
    }
  };

  const sectionTitleMap: Record<SharedHistorySection, string> = {
    overview: 'Media, Files & History',
    media: 'Media',
    files: 'Files & Audio',
    links: 'Link History',
    payments: 'Payment History',
    calls: 'Call History',
    maps: 'Google Map History',
  };

  const sectionSubtitleMap: Record<SharedHistorySection, string> = {
    overview: 'Everything shared across this BeepBoop community',
    media: `${images.length} image${images.length === 1 ? '' : 's'} · ${videos.length} video${videos.length === 1 ? '' : 's'}`,
    files: `${files.length} shared file${files.length === 1 ? '' : 's'} & audio`,
    links: `${links.length} shared link${links.length === 1 ? '' : 's'}`,
    payments: `${payments.length} payment record${payments.length === 1 ? '' : 's'}`,
    calls: `${calls.length} group audio call${calls.length === 1 ? '' : 's'}`,
    maps: `${maps.length} shared Google Map location${maps.length === 1 ? '' : 's'}`,
  };

  const overviewItems: Array<{
    id: Exclude<SharedHistorySection, 'overview'>;
    title: string;
    detail: string;
    countLabel: string;
    iconBgClass: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'media',
      title: 'Media',
      detail: 'Images on the left, Videos on the right',
      countLabel: `${images.length + videos.length}`,
      iconBgClass: 'bg-purple-600/15 dark:bg-purple-400/20 text-purple-700 dark:text-purple-200',
      icon: <ImageIcon className="w-5 h-5" />,
    },
    {
      id: 'files',
      title: 'Files',
      detail: 'PDFs, documents, code & audio recordings',
      countLabel: `${files.length}`,
      iconBgClass: 'bg-violet-600/15 dark:bg-violet-400/20 text-violet-700 dark:text-violet-200',
      icon: <FileText className="w-5 h-5" />,
    },
    {
      id: 'links',
      title: 'Link History',
      detail: 'All URLs and live links shared in chat',
      countLabel: `${links.length}`,
      iconBgClass: 'bg-indigo-600/15 dark:bg-indigo-400/20 text-indigo-700 dark:text-indigo-200',
      icon: <Link2 className="w-5 h-5" />,
    },
    {
      id: 'payments',
      title: 'Payment History',
      detail: 'Who paid whom, amount, date & time',
      countLabel: `${payments.length}`,
      iconBgClass: 'bg-emerald-500/18 dark:bg-emerald-400/20 text-emerald-700 dark:text-emerald-300',
      icon: <IndianRupee className="w-5 h-5" />,
    },
    {
      id: 'calls',
      title: 'Call History',
      detail: 'Caller, date, time & call duration',
      countLabel: `${calls.length}`,
      iconBgClass: 'bg-sky-500/18 dark:bg-sky-400/20 text-sky-700 dark:text-sky-300',
      icon: <Phone className="w-5 h-5" />,
    },
    {
      id: 'maps',
      title: 'Google Map History',
      detail: 'Shared places, senders & dates',
      countLabel: `${maps.length}`,
      iconBgClass: 'bg-red-500/16 dark:bg-red-400/20 text-red-600 dark:text-red-300',
      icon: <MapPin className="w-5 h-5" />,
    },
  ];

  return (
    <div className="relative z-10 flex-1 min-w-0 h-full flex flex-col bg-[#F3EEFC]/95 dark:bg-[#1C1033]/95 backdrop-blur-sm overflow-hidden">
      {/* Top Header */}
      <div className="shrink-0 px-4 sm:px-8 pt-4 sm:pt-6 pb-3.5 border-b border-purple-400/20 dark:border-purple-300/15 bg-[#F3EEFC]/90 dark:bg-[#1C1033]/90 backdrop-blur-md">
        <div className="max-w-4xl mx-auto w-full flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (section === 'overview') {
                  onBackToChat();
                } else {
                  setSection('overview');
                }
              }}
              aria-label={section === 'overview' ? 'Back to chat' : 'Back to history overview'}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl bg-white/80 dark:bg-[#2B1B4E] text-[#130728] dark:text-white hover:bg-white dark:hover:bg-[#34225B] transition-colors shadow-xs cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-extrabold font-sans text-[#130728] dark:text-white tracking-tight truncate">
                {sectionTitleMap[section]}
              </h1>
              <p className="text-xs sm:text-sm font-medium text-[#3B1E6D] dark:text-purple-200/85 truncate tabular-nums">
                {sectionSubtitleMap[section]}
              </p>
            </div>
          </div>

          {section !== 'overview' && (
            <button
              type="button"
              onClick={onBackToChat}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-purple-800 dark:text-purple-100 bg-white/75 dark:bg-[#2B1B4E] hover:bg-white dark:hover:bg-[#35235E] border border-purple-400/30 dark:border-purple-300/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Back to Chat
            </button>
          )}
        </div>
      </div>

      {/* Main Scrollable Content */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 py-5 sm:py-6">
        <div className="max-w-4xl mx-auto w-full">
          {section === 'overview' && (
            <div className="space-y-3">
              {overviewItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'media') setMediaTab('images');
                    setSection(item.id);
                  }}
                  className="w-full min-h-[72px] flex items-center justify-between gap-4 px-4 sm:px-5 py-3.5 rounded-2xl border border-purple-400/25 dark:border-purple-300/15 bg-white/75 dark:bg-[#261844]/85 hover:bg-white dark:hover:bg-[#2E1E52] transition-all text-left shadow-xs cursor-pointer group"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${item.iconBgClass}`}
                    >
                      {item.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm sm:text-base font-bold text-[#130728] dark:text-white truncate">
                        {item.title}
                      </div>
                      <div className="text-xs text-[#442874] dark:text-purple-200/80 truncate mt-0.5">
                        {item.detail}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs sm:text-sm font-bold text-purple-800 dark:text-purple-200 tabular-nums">
                      {item.countLabel}
                    </span>
                    <ChevronRight className="w-4 h-4 text-purple-700 dark:text-purple-300 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </button>
              ))}
            </div>
          )}

          {section === 'media' && (
            <div className="space-y-4">
              {/* Two-Category Interactive Switcher + Horizontal Swipe Navigation */}
              <div className="flex items-center justify-between gap-3">
                <div
                  role="tablist"
                  aria-label="Media categories"
                  className="inline-flex items-center gap-1 p-1 rounded-xl border border-purple-400/30 dark:border-purple-300/20 bg-white/70 dark:bg-[#261844]/85"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mediaTab === 'images'}
                    onClick={() => scrollMediaTo('images')}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      mediaTab === 'images'
                        ? 'bg-purple-700 text-white dark:bg-purple-500 shadow-xs'
                        : 'text-[#210F3F] dark:text-purple-200 hover:bg-purple-400/15'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Images</span>
                    <span className="tabular-nums opacity-85">({images.length})</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={mediaTab === 'videos'}
                    onClick={() => scrollMediaTo('videos')}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      mediaTab === 'videos'
                        ? 'bg-purple-700 text-white dark:bg-purple-500 shadow-xs'
                        : 'text-[#210F3F] dark:text-purple-200 hover:bg-purple-400/15'
                    }`}
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span>Videos</span>
                    <span className="tabular-nums opacity-85">({videos.length})</span>
                  </button>
                </div>

                <div className="hidden sm:flex items-center gap-1.5 text-xs text-[#442874] dark:text-purple-200/80">
                  <button
                    type="button"
                    onClick={() => scrollMediaTo('images')}
                    disabled={mediaTab === 'images'}
                    aria-label="Scroll left to Images"
                    className="p-2 rounded-xl border border-purple-400/25 dark:border-purple-300/20 bg-white/70 dark:bg-[#261844] disabled:opacity-35 hover:bg-white dark:hover:bg-[#322058] transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollMediaTo('videos')}
                    disabled={mediaTab === 'videos'}
                    aria-label="Scroll right to Videos"
                    className="p-2 rounded-xl border border-purple-400/25 dark:border-purple-300/20 bg-white/70 dark:bg-[#261844] disabled:opacity-35 hover:bg-white dark:hover:bg-[#322058] transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Horizontal Scroll-Snap Container: Left = Images, Right = Videos */}
              <div
                ref={mediaPagerRef}
                onScroll={handleMediaPagerScroll}
                className="flex w-full overflow-x-auto snap-x snap-mandatory scroll-smooth rounded-2xl"
              >
                {/* Left Pane: Images */}
                <section
                  aria-label="Images section"
                  className="w-full shrink-0 snap-start pr-1"
                >
                  {images.length === 0 ? (
                    <div className="py-16 px-4 rounded-2xl border border-purple-400/25 dark:border-purple-300/15 bg-white/60 dark:bg-[#261844]/65 text-center space-y-2">
                      <ImageIcon className="w-8 h-8 text-purple-600/60 dark:text-purple-300/60 mx-auto" />
                      <p className="text-sm font-semibold text-[#130728] dark:text-white">
                        No images shared yet
                      </p>
                      <p className="text-xs text-[#442874] dark:text-purple-200/75">
                        Photos shared in the community chat will appear here. Scroll right for Videos.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                      {images.map((item) => (
                        <div
                          key={item.key}
                          className="group relative rounded-2xl overflow-hidden border border-purple-400/30 dark:border-purple-300/20 bg-white/75 dark:bg-[#261844] shadow-xs"
                        >
                          <button
                            type="button"
                            onClick={() => onPreviewMedia(item.attachment)}
                            className="block w-full aspect-square overflow-hidden bg-black/10 cursor-pointer"
                          >
                            {item.attachment.dataUrl ? (
                              <img
                                src={item.attachment.dataUrl}
                                alt={item.attachment.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                            ) : null}
                          </button>
                          <div className="px-2.5 py-2 flex items-center justify-between gap-1.5">
                            <div className="min-w-0">
                              <div className="text-[11px] font-semibold text-[#130728] dark:text-white truncate">
                                {item.senderName}
                              </div>
                              <div className="text-[10px] text-[#442874] dark:text-purple-200/75 truncate tabular-nums">
                                {formatDate(item.createdAt)} · {formatTime(item.createdAt)}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onJumpToMessage(item.messageId)}
                              title="View in chat"
                              aria-label="View image message in chat"
                              className="p-1.5 rounded-lg text-purple-700 dark:text-purple-200 hover:bg-purple-500/15 shrink-0 cursor-pointer"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Right Pane: Videos */}
                <section
                  aria-label="Videos section"
                  className="w-full shrink-0 snap-start pl-1"
                >
                  {videos.length === 0 ? (
                    <div className="py-16 px-4 rounded-2xl border border-purple-400/25 dark:border-purple-300/15 bg-white/60 dark:bg-[#261844]/65 text-center space-y-2">
                      <Film className="w-8 h-8 text-purple-600/60 dark:text-purple-300/60 mx-auto" />
                      <p className="text-sm font-semibold text-[#130728] dark:text-white">
                        No videos shared yet
                      </p>
                      <p className="text-xs text-[#442874] dark:text-purple-200/75">
                        Videos shared in the community chat will appear here. Scroll left for Images.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {videos.map((item) => (
                        <div
                          key={item.key}
                          className="group relative rounded-2xl overflow-hidden border border-purple-400/30 dark:border-purple-300/20 bg-white/75 dark:bg-[#261844] shadow-xs"
                        >
                          <button
                            type="button"
                            onClick={() => onPreviewMedia(item.attachment)}
                            className="relative block w-full aspect-video overflow-hidden bg-black cursor-pointer"
                          >
                            <SharedVideoThumb attachment={item.attachment} />
                            <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
                              <span className="w-11 h-11 rounded-full bg-purple-700/85 text-white flex items-center justify-center shadow-lg">
                                <Play className="w-5 h-5 ml-0.5" />
                              </span>
                            </span>
                          </button>
                          <div className="px-3 py-2.5 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#130728] dark:text-white truncate">
                                {item.attachment.name}
                              </div>
                              <div className="text-[11px] text-[#442874] dark:text-purple-200/80 truncate tabular-nums">
                                {item.senderName} · {formatDate(item.createdAt)} · {formatTime(item.createdAt)}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onJumpToMessage(item.messageId)}
                              title="View in chat"
                              aria-label="View video message in chat"
                              className="p-2 rounded-lg text-purple-700 dark:text-purple-200 hover:bg-purple-500/15 shrink-0 cursor-pointer"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}

          {section === 'files' && (
            <div className="space-y-3">
              {files.length === 0 ? (
                <div className="py-16 px-4 rounded-2xl border border-purple-400/25 dark:border-purple-300/15 bg-white/60 dark:bg-[#261844]/65 text-center space-y-2">
                  <FileText className="w-8 h-8 text-purple-600/60 dark:text-purple-300/60 mx-auto" />
                  <p className="text-sm font-semibold text-[#130728] dark:text-white">
                    No files or audio shared yet
                  </p>
                  <p className="text-xs text-[#442874] dark:text-purple-200/75">
                    Documents, PDFs, code files, and audio clips shared in chat appear here.
                  </p>
                </div>
              ) : (
                files.map((item) => {
                  const isAudio = item.attachment.kind === 'audio';
                  return (
                    <div
                      key={item.key}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-purple-400/25 dark:border-purple-300/15 bg-white/75 dark:bg-[#261844]/85 shadow-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            isAudio
                              ? 'bg-purple-600/15 dark:bg-purple-400/20 text-purple-700 dark:text-purple-200'
                              : 'bg-emerald-500/15 dark:bg-emerald-400/20 text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {isAudio ? (
                            <Volume2 className="w-5 h-5" />
                          ) : (
                            <FileText className="w-5 h-5" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#130728] dark:text-white truncate">
                            {item.attachment.name}
                          </div>
                          <div className="text-xs text-[#442874] dark:text-purple-200/80 truncate tabular-nums">
                            {item.senderName} · {Math.max(1, Math.round(item.attachment.size / 1024))} KB · {formatDate(item.createdAt)} · {formatTime(item.createdAt)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isAudio ? (
                          <audio
                            controls
                            preload="metadata"
                            src={item.attachment.dataUrl || undefined}
                            className="h-9 max-w-[230px]"
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => onPreviewDocument(item.attachment)}
                            className="px-3 py-2 rounded-xl text-xs font-semibold bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Open File
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onJumpToMessage(item.messageId)}
                          title="View in chat"
                          aria-label="View file message in chat"
                          className="p-2.5 rounded-xl border border-purple-400/25 dark:border-purple-300/20 text-purple-700 dark:text-purple-200 hover:bg-purple-500/15 transition-colors cursor-pointer"
                        >
                          <MessageSquare className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {section === 'links' && (
            <div className="space-y-3">
              {links.length === 0 ? (
                <div className="py-16 px-4 rounded-2xl border border-purple-400/25 dark:border-purple-300/15 bg-white/60 dark:bg-[#261844]/65 text-center space-y-2">
                  <Link2 className="w-8 h-8 text-purple-600/60 dark:text-purple-300/60 mx-auto" />
                  <p className="text-sm font-semibold text-[#130728] dark:text-white">
                    No links shared yet
                  </p>
                  <p className="text-xs text-[#442874] dark:text-purple-200/75">
                    Every link shared in this community will be listed here with sender and timestamp.
                  </p>
                </div>
              ) : (
                links.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-3 p-4 rounded-2xl border border-purple-400/25 dark:border-purple-300/15 bg-white/75 dark:bg-[#261844]/85 shadow-xs"
                  >
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 min-w-0 flex-1 group"
                    >
                      <span className="w-10 h-10 rounded-xl bg-purple-500/15 dark:bg-purple-400/20 flex items-center justify-center shrink-0">
                        <PlatformLinkIcon url={item.url} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-sm font-bold text-[#130728] dark:text-white truncate group-hover:text-purple-700 dark:group-hover:text-purple-300 transition-colors">
                            {item.title}
                          </span>
                          <ExternalLink className="w-3.5 h-3.5 text-purple-600 dark:text-purple-300 shrink-0" />
                        </div>
                        <div className="text-xs text-purple-700 dark:text-purple-300 truncate">
                          {item.url}
                        </div>
                        <div className="text-[11px] text-[#442874] dark:text-purple-200/75 truncate mt-0.5 tabular-nums">
                          {item.senderName} · {formatDate(item.createdAt)} · {formatTime(item.createdAt)}
                        </div>
                      </div>
                    </a>

                    <button
                      type="button"
                      onClick={() => onJumpToMessage(item.messageId)}
                      title="View in chat"
                      aria-label="View link message in chat"
                      className="p-2.5 rounded-xl border border-purple-400/25 dark:border-purple-300/20 text-purple-700 dark:text-purple-200 hover:bg-purple-500/15 transition-colors shrink-0 cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {section === 'payments' && (
            <div className="space-y-3">
              {payments.length === 0 ? (
                <div className="py-16 px-4 rounded-2xl border border-purple-400/25 dark:border-purple-300/15 bg-white/60 dark:bg-[#261844]/65 text-center space-y-2">
                  <IndianRupee className="w-8 h-8 text-emerald-600/60 dark:text-emerald-300/60 mx-auto" />
                  <p className="text-sm font-semibold text-[#130728] dark:text-white">
                    No payments recorded yet
                  </p>
                  <p className="text-xs text-[#442874] dark:text-purple-200/75">
                    Community transfers and member splits will appear here with exact dates and times.
                  </p>
                </div>
              ) : (
                payments.map((item) => {
                  const p = item.payment;
                  const statusKey: 'completed' | 'pending' | 'user_dropped' | 'failed' =
                    p.status === 'pending' || p.status === 'user_dropped' || p.status === 'failed'
                      ? p.status
                      : 'completed';
                  const ledgerTheme = {
                    completed: {
                      card: 'border-emerald-500/30 bg-emerald-500/10 dark:bg-emerald-500/12',
                      icon: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300',
                      amount: 'text-emerald-800 dark:text-emerald-300',
                      meta: 'text-emerald-950/80 dark:text-emerald-100/80',
                      label: 'Success',
                      noteColor: '',
                      button: 'border-emerald-500/30 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-500/15',
                    },
                    pending: {
                      card: 'border-amber-500/40 bg-amber-400/14 dark:bg-amber-400/15',
                      icon: 'bg-amber-500/25 text-amber-700 dark:text-amber-300',
                      amount: 'text-amber-700 dark:text-amber-300',
                      meta: 'text-amber-950/85 dark:text-amber-100/85',
                      label: 'Pending',
                      noteColor: 'text-amber-700 dark:text-amber-200',
                      button: 'border-amber-500/35 text-amber-800 dark:text-amber-200 hover:bg-amber-500/15',
                    },
                    user_dropped: {
                      card: 'border-blue-500/35 bg-blue-500/12 dark:bg-blue-500/14',
                      icon: 'bg-blue-500/20 text-blue-700 dark:text-blue-300',
                      amount: 'text-blue-700 dark:text-blue-300',
                      meta: 'text-blue-950/80 dark:text-blue-100/80',
                      label: 'User Dropped',
                      noteColor: 'text-blue-700 dark:text-blue-200',
                      button: 'border-blue-500/30 text-blue-700 dark:text-blue-200 hover:bg-blue-500/15',
                    },
                    failed: {
                      card: 'border-red-500/35 bg-red-500/10 dark:bg-red-500/14',
                      icon: 'bg-red-500/20 text-red-700 dark:text-red-300',
                      amount: 'text-red-700 dark:text-red-300',
                      meta: 'text-red-900/80 dark:text-red-100/80',
                      label: 'Failed',
                      noteColor: 'text-red-700 dark:text-red-200',
                      button: 'border-red-500/30 text-red-700 dark:text-red-200 hover:bg-red-500/15',
                    },
                  }[statusKey];
                  const recipientLabel = p.isAllMembers
                    ? `All Members (${p.recipientCount || 'All'})`
                    : p.recipientName || 'Member';
                  return (
                    <div
                      key={item.key}
                      className={`flex items-center justify-between gap-3 p-4 rounded-2xl border shadow-xs transition-colors ${ledgerTheme.card}`}
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <span
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${ledgerTheme.icon}`}
                        >
                          {p.isAllMembers ? (
                            <Users className="w-5 h-5" />
                          ) : (
                            <IndianRupee className="w-5 h-5" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <div className="text-sm font-bold text-[#130728] dark:text-white truncate">
                              {item.senderName} → {recipientLabel}
                            </div>
                            <div
                              className={`text-base font-black tabular-nums shrink-0 ${ledgerTheme.amount}`}
                            >
                              ₹{p.amount.toLocaleString('en-IN')}
                            </div>
                          </div>

                          <div
                            className={`flex flex-wrap items-center gap-2 text-xs tabular-nums ${ledgerTheme.meta}`}
                          >
                            <span className="font-bold uppercase tracking-wider text-[10px]">
                              {ledgerTheme.label}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{formatDate(item.createdAt)}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatTime(item.createdAt)}</span>
                            {p.isAllMembers && p.amountPerMember && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>₹{p.amountPerMember.toLocaleString('en-IN')} / member</span>
                              </>
                            )}
                          </div>

                          {p.note && (
                            <div className="text-xs text-[#210F3F] dark:text-purple-100/90 truncate">
                              Note: {p.note}
                            </div>
                          )}
                          {(statusKey === 'failed' || statusKey === 'user_dropped') &&
                            p.failureReason && (
                              <div className={`text-xs font-medium truncate ${ledgerTheme.noteColor}`}>
                                {p.failureReason}
                              </div>
                            )}
                          {statusKey === 'pending' && (
                            <div className={`text-xs font-medium truncate ${ledgerTheme.noteColor}`}>
                              Awaiting Cashfree settlement — updates automatically to green
                            </div>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onJumpToMessage(item.messageId)}
                        title="View in chat"
                        aria-label="View payment message in chat"
                        className={`p-2.5 rounded-xl border transition-colors shrink-0 cursor-pointer ${ledgerTheme.button}`}
                      >
                        <MessageSquare className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {section === 'calls' && (
            <div className="space-y-3">
              {calls.length === 0 ? (
                <div className="py-16 px-4 rounded-2xl border border-purple-400/25 dark:border-purple-300/15 bg-white/60 dark:bg-[#261844]/65 text-center space-y-2">
                  <Phone className="w-8 h-8 text-purple-600/60 dark:text-purple-300/60 mx-auto" />
                  <p className="text-sm font-semibold text-[#130728] dark:text-white">
                    No calls yet
                  </p>
                  <p className="text-xs text-[#442874] dark:text-purple-200/75">
                    Group audio call dates, start times, callers, and durations appear here.
                  </p>
                </div>
              ) : (
                calls.map((item) => {
                  const isLive = item.status === 'live';
                  return (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-3 p-4 rounded-2xl border border-purple-400/25 dark:border-purple-300/15 bg-white/75 dark:bg-[#261844]/85 shadow-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            isLive
                              ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                              : item.status === 'completed'
                                ? 'bg-purple-600/15 dark:bg-purple-400/20 text-purple-700 dark:text-purple-200'
                                : 'bg-slate-500/15 text-purple-800 dark:text-purple-200'
                          }`}
                        >
                          {isLive || item.status === 'started_only' ? (
                            <Phone className="w-5 h-5" />
                          ) : (
                            <PhoneOff className="w-5 h-5" />
                          )}
                        </span>

                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="text-sm font-bold text-[#130728] dark:text-white truncate">
                            {item.status === 'ended_only'
                              ? `Group Audio Call Ended (${item.startedBy})`
                              : `${item.startedBy} started group audio call`}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#442874] dark:text-purple-200/80 tabular-nums">
                            <span>{formatDate(item.startedAt)}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatTime(item.startedAt)}</span>
                            {typeof item.durationSec === 'number' && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-semibold text-[#130728] dark:text-purple-100">
                                  Duration {formatDurationHuman(item.durationSec)}
                                </span>
                              </>
                            )}
                            {isLive && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                                  Live now
                                </span>
                              </>
                            )}
                            {typeof item.participantCount === 'number' && item.participantCount > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{item.participantCount} joined</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onJumpToMessage(item.messageId)}
                        title="View in chat"
                        aria-label="View call log in chat"
                        className="p-2.5 rounded-xl border border-purple-400/25 dark:border-purple-300/20 text-purple-700 dark:text-purple-200 hover:bg-purple-500/15 transition-colors shrink-0 cursor-pointer"
                      >
                        <MessageSquare className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {section === 'maps' && (
            <div className="space-y-3">
              {maps.length === 0 ? (
                <div className="py-16 px-4 rounded-2xl border border-purple-400/25 dark:border-purple-300/15 bg-white/60 dark:bg-[#261844]/65 text-center space-y-2">
                  <MapPin className="w-8 h-8 text-red-500/65 mx-auto" />
                  <p className="text-sm font-semibold text-[#130728] dark:text-white">
                    No Google Map locations shared yet
                  </p>
                  <p className="text-xs text-[#442874] dark:text-purple-200/75">
                    Locations pinned and confirmed on Google Maps appear here with sender and date.
                  </p>
                </div>
              ) : (
                maps.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-3 p-4 rounded-2xl border border-purple-400/25 dark:border-purple-300/15 bg-white/75 dark:bg-[#261844]/85 hover:bg-white dark:hover:bg-[#2F1E54] transition-colors shadow-xs"
                  >
                    <button
                      type="button"
                      onClick={() => onViewLocation(item.location)}
                      className="flex items-start gap-3 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <span className="w-10 h-10 rounded-xl bg-red-500/15 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0 mt-0.5">
                        <MapPin className="w-5 h-5" />
                      </span>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-sm font-bold text-[#130728] dark:text-white truncate">
                            {item.location.name || 'Google Maps Location'}
                          </span>
                          {item.location.purpose && (
                            <span className="text-xs font-semibold text-purple-700 dark:text-purple-300 shrink-0">
                              · {item.location.purpose}
                            </span>
                          )}
                        </div>
                        {item.location.address && item.location.address !== item.location.name && (
                          <div className="text-xs text-[#442874] dark:text-purple-200/80 truncate">
                            {item.location.address}
                          </div>
                        )}
                        <div className="text-[11px] text-[#442874] dark:text-purple-200/75 truncate tabular-nums">
                          {item.senderName} · {formatDate(item.createdAt)} · {formatTime(item.createdAt)}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onJumpToMessage(item.messageId)}
                      title="View in chat"
                      aria-label="View location message in chat"
                      className="p-2.5 rounded-xl border border-purple-400/25 dark:border-purple-300/20 text-purple-700 dark:text-purple-200 hover:bg-purple-500/15 transition-colors shrink-0 cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          <PoweredByEcoFooter className="pt-6 pb-1" />
        </div>
      </div>
    </div>
  );
};
