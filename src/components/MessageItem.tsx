import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  Check,
  CheckCheck,
  Clock,
  Copy,
  CornerUpLeft,
  Crown,
  Download,
  Images,
  IndianRupee,
  Lock,
  MapPin,
  Mic,
  Pause,
  Pencil,
  Phone,
  PhoneOff,
  Pin,
  PinOff,
  Play,
  Plus,
  RotateCcw,
  SmilePlus,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  Unlock,
  Users,
  Video,
  Volume2,
  X,
} from 'lucide-react';
import { getAvatarColorClass, getFirstLetter } from '../data/communityProfiles';
import {
  Attachment,
  ChatMessage,
  DirectMessageDeliveryStatus,
  LocationMetadata,
  MemberProfile,
} from '../types/chat';
import { getBotBubbleThemeClasses } from '../utils/botStyles';
import { getChatThemeComposerPalette } from '../utils/chatThemes';
import { BeepBoopIcon } from './BeepBoopIcon';
import { BotChartCard } from './BotChartCard';
import { MrBotAvatar } from './MrBotAvatar';
import {
  DocumentAttachmentCard,
  PhotoAttachmentCard,
  RichLiveLinkCard,
  RichUrlPreviewCard,
  VideoAttachmentCard,
} from './RichMessageMediaCards';
import { VerifiedBadge } from './VerifiedBadge';
import { NoteOrbitAvatar } from './NoteOrbitAvatar';
import { getActiveMemberNote } from '../utils/statusTokenParser';
import { findMemberMentionRanges } from '../utils/mentions';
import { loadLocalVideoBlob } from '../utils/localVideoVault';
import { StackedMediaDeckCard } from './StackedMediaDeckCard';
import { PollCard } from './PollCard';
import { GameBadgeCrest } from './GameBadgeCrest';
import { AnimatedReactionEmoji } from './AnimatedReactionEmoji';
import {
  DEFAULT_QUICK_PLUSH_EMOJIS,
  OFFICIAL_PLUSH_REACTION_CATEGORIES,
  getPlushEmojiAsset,
  getReactionVisualSpec,
  isOfficialPlushEmoji,
  normalizeEmojiKey,
} from '../utils/animatedReactions';
import {
  getCachedVoiceTranscript,
  onVoiceTranscriptUpdated,
  transcribeVoiceAttachment,
  VoiceTranscriptEntry,
} from '../utils/voiceTranscription';

interface MessageItemProps {
  message: ChatMessage;
  currentMemberId: string | null;
  senderAvatarUrl?: string;
  senderMember?: MemberProfile;
  memberById?: Record<string, MemberProfile>;
  readByMembers?: MemberProfile[];
  canFounderModerate?: boolean;
  canAdminModerate?: boolean;
  canDeleteBotMessages?: boolean;
  canUseBot?: boolean;
  canPin?: boolean;
  selectionMode?: boolean;
  isSelected?: boolean;
  replyCount?: number;
  isHighlighted?: boolean;
  searchQuery?: string;
  onToggleSelect?: (messageId: string) => void;
  onTogglePin?: (message: ChatMessage) => void;
  onToggleReaction?: (messageId: string, emoji: string) => void;
  onVotePoll?: (messageId: string, optionId: string) => void;
  onTogglePollClosed?: (messageId: string, closed: boolean) => void;
  onReplyMessage: (message: ChatMessage) => void;
  onJumpToMessage: (messageId: string) => void;
  onJumpToLatestReply: (targetMessageId: string) => void;
  isBeingEdited?: boolean;
  onStartEditMessage?: (message: ChatMessage) => void;
  onResolveBotProposal?: (
    message: ChatMessage,
    decision: 'approved' | 'rejected'
  ) => void;
  onDeleteMessage: (message: ChatMessage, canDeleteForEveryone: boolean) => void;
  onPreviewDocument: (attachment: Attachment) => void;
  onPreviewMedia: (attachment: Attachment, mediaList?: Attachment[]) => void;
  onViewLocation?: (location: LocationMetadata) => void;
  onSelectMemberCustomStatus?: (member: MemberProfile) => void;
  memberNames?: string[];
  getIdToken?: () => Promise<string | null>;
  chatThemeId?: string;
  themeMode?: 'dark' | 'light';
  chatScope?: 'community' | 'direct';
  dmDeliveryStatus?: DirectMessageDeliveryStatus;
  onJoinGameVs?: (message: ChatMessage) => void;
  onResolveGameVs?: (message: ChatMessage) => void;
  ephemeralNowMs?: number;
  onOpenEphemeralMedia?: (message: ChatMessage, mediaAttachments: Attachment[]) => void;
}

const DEFAULT_QUICK_REACTION_EMOJIS = DEFAULT_QUICK_PLUSH_EMOJIS;
const FAV_EMOJIS_STORAGE_KEY = 'beepboop_fav_emojis_v3';
const FAV_EMOJIS_EVENT = 'beepboop:fav-emojis-updated';

const REACTION_CATEGORIES = OFFICIAL_PLUSH_REACTION_CATEGORIES;

function readFavoriteReactions(): string[] {
  try {
    const raw = localStorage.getItem(FAV_EMOJIS_STORAGE_KEY);
    if (!raw) return DEFAULT_QUICK_REACTION_EMOJIS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const seen = new Set<string>();
      const cleaned: string[] = [];
      for (const e of parsed) {
        if (typeof e !== 'string') continue;
        const trimmed = e.trim();
        if (!trimmed || trimmed.length > 16 || !isOfficialPlushEmoji(trimmed)) continue;
        const canonical = getPlushEmojiAsset(trimmed)?.emoji || trimmed;
        const normKey = normalizeEmojiKey(canonical);
        if (seen.has(normKey)) continue;
        seen.add(normKey);
        cleaned.push(canonical);
        if (cleaned.length >= 8) break;
      }
      if (cleaned.length >= 2) return cleaned;
    }
  } catch {
    // Fallback to defaults
  }
  return DEFAULT_QUICK_REACTION_EMOJIS;
}

function writeFavoriteReactions(list: string[]): void {
  try {
    localStorage.setItem(FAV_EMOJIS_STORAGE_KEY, JSON.stringify(list));
    window.dispatchEvent(new CustomEvent(FAV_EMOJIS_EVENT));
  } catch {
    // Ignore storage error
  }
}

function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

const WAVEFORM_BAR_COUNT = 24;

function buildWaveformProfile(seed: string): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < WAVEFORM_BAR_COUNT; i++) {
    hash ^= i * 73 + 17;
    hash = Math.imul(hash, 16777619);
    const norm = ((hash >>> 0) % 100) / 100;
    const envelope = 0.55 + 0.45 * Math.sin(((i + 1) / (WAVEFORM_BAR_COUNT + 1)) * Math.PI);
    bars.push(Math.max(20, Math.min(92, Math.round((26 + norm * 64) * envelope))));
  }
  return bars;
}

function renderHighlightedText(text: string, query: string): React.ReactNode {
  const q = query.trim();
  if (!q || !text) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = text.split(regex);
  if (parts.length <= 1) return text;
  const lowerQ = q.toLowerCase();
  return parts.map((part, idx) =>
    part.toLowerCase() === lowerQ ? (
      <mark
        key={idx}
        className="search-match-glow inline rounded px-0.5 bg-amber-300/85 dark:bg-amber-400/35 text-[#210F3F] dark:text-amber-50 font-semibold ring-1 ring-amber-500/60 dark:ring-amber-300/60"
      >
        {part}
      </mark>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

const URL_REGEX = /(https?:\/\/[^\s]+)/g;
const PURE_URL_REGEX = /^https?:\/\/[^\s]+$/i;

function trimTrailingUrlPunctuation(raw: string): string {
  return raw.replace(/[),.;!?\]"']+$/g, '');
}

function extractFirstUrl(text: string): string | null {
  if (!text) return null;
  const match = text.match(URL_REGEX);
  return match ? trimTrailingUrlPunctuation(match[0]) || null : null;
}

function renderTextWithMentions(
  text: string,
  query: string,
  memberNames: string[],
  isOwn: boolean
): React.ReactNode {
  if (!text) return null;
  const ranges = findMemberMentionRanges(text, memberNames);
  if (ranges.length === 0) {
    return renderHighlightedText(text, query);
  }

  const mentionClassName = isOwn
    ? 'inline font-semibold text-[#5B21B6] dark:text-[#EDE9FE] bg-white/55 dark:bg-purple-950/60 ring-1 ring-purple-600/35 dark:ring-purple-300/45 px-1 rounded-md'
    : 'inline font-semibold text-[#6D28D9] dark:text-[#DDD6FE] bg-purple-600/18 dark:bg-purple-500/28 ring-1 ring-purple-600/30 dark:ring-purple-300/35 px-1 rounded-md';

  const nodes: React.ReactNode[] = [];
  let cursor = 0;

  ranges.forEach((range, idx) => {
    if (range.start > cursor) {
      nodes.push(
        <React.Fragment key={`plain_${idx}`}>
          {renderHighlightedText(text.slice(cursor, range.start), query)}
        </React.Fragment>
      );
    }
    const mentionText = text.slice(range.start, range.end);
    nodes.push(
      <span key={`mention_${idx}`} className={mentionClassName}>
        {renderHighlightedText(mentionText, query)}
      </span>
    );
    cursor = range.end;
  });

  if (cursor < text.length) {
    nodes.push(
      <React.Fragment key="plain_end">
        {renderHighlightedText(text.slice(cursor), query)}
      </React.Fragment>
    );
  }

  return nodes;
}

function renderContentWithLinks(
  text: string,
  query: string,
  memberNames: string[],
  isOwn: boolean
): React.ReactNode {
  if (!text) return null;
  const parts = text.split(URL_REGEX);
  return parts.map((part, i) => {
    if (URL_REGEX.test(part)) {
      URL_REGEX.lastIndex = 0;
      const cleanHref = trimTrailingUrlPunctuation(part);
      const trailing = part.slice(cleanHref.length);
      return (
        <React.Fragment key={i}>
          <a
            href={cleanHref || part}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-purple-600 dark:text-purple-300 underline font-medium hover:text-purple-800 dark:hover:text-white break-all"
          >
            {renderHighlightedText(cleanHref || part, query)}
          </a>
          {trailing}
        </React.Fragment>
      );
    }
    return (
      <React.Fragment key={i}>
        {renderTextWithMentions(part, query, memberNames, isOwn)}
      </React.Fragment>
    );
  });
}

interface VoiceNotePlayerProps {
  attachment: Attachment;
  isOwn: boolean;
  getIdToken?: () => Promise<string | null>;
}

const VoiceNotePlayer: React.FC<VoiceNotePlayerProps> = ({
  attachment,
  isOwn,
  getIdToken,
}) => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const freqDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const sourceConnectedRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState<number>(attachment.durationSec || 0);
  const [transcriptExpanded, setTranscriptExpanded] = useState(false);
  const [transcriptEntry, setTranscriptEntry] = useState<VoiceTranscriptEntry | null>(
    () => getCachedVoiceTranscript(attachment.id)
  );
  const [transcribing, setTranscribing] = useState(false);
  const [transcriptError, setTranscriptError] = useState<string | null>(null);

  useEffect(() => {
    setTranscriptEntry(getCachedVoiceTranscript(attachment.id));
    return onVoiceTranscriptUpdated(attachment.id, (entry) => {
      setTranscriptEntry(entry);
      setTranscriptError(null);
    });
  }, [attachment.id]);

  const handleToggleTranscription = async () => {
    if (transcriptExpanded) {
      setTranscriptExpanded(false);
      return;
    }

    setTranscriptExpanded(true);
    const cached = getCachedVoiceTranscript(attachment.id);
    if (cached && !cached.isSilent && cached.transcript.trim()) {
      setTranscriptEntry(cached);
      setTranscriptError(null);
      return;
    }

    if (!getIdToken) {
      setTranscriptError('Sign in to view transcription.');
      return;
    }

    setTranscribing(true);
    setTranscriptError(null);
    try {
      const result = await transcribeVoiceAttachment(attachment, getIdToken, {
        forceRetry: true,
      });
      setTranscriptEntry(result);
    } catch (err) {
      setTranscriptError(
        err instanceof Error && err.message
          ? err.message
          : 'Unable to transcribe this voice message.'
      );
    } finally {
      setTranscribing(false);
    }
  };

  const baseBars = useMemo(
    () => buildWaveformProfile(attachment.id || attachment.name),
    [attachment.id, attachment.name]
  );
  const [liveBars, setLiveBars] = useState<number[]>(baseBars);

  useEffect(() => {
    setLiveBars(baseBars);
  }, [baseBars]);

  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      setLiveBars(baseBars);
      return;
    }

    const tick = (now: number) => {
      const analyser = analyserRef.current;
      const freqData = freqDataRef.current;
      let hasLiveSignal = false;

      if (analyser && freqData) {
        analyser.getByteFrequencyData(freqData);
        let energySum = 0;
        for (let i = 0; i < freqData.length; i++) {
          energySum += freqData[i];
        }
        if (energySum > 0) {
          hasLiveSignal = true;
          const nextBars = baseBars.map((base, idx) => {
            const binStart = Math.floor((idx / WAVEFORM_BAR_COUNT) * Math.min(freqData.length, 24));
            const binVal = freqData[binStart] || 0;
            const ampRatio = binVal / 255;
            return Math.max(18, Math.min(98, Math.round(base * 0.35 + ampRatio * 86)));
          });
          setLiveBars(nextBars);
        }
      }

      if (!hasLiveSignal) {
        const t = now * 0.0085;
        const nextBars = baseBars.map((base, idx) => {
          const waveA = Math.sin(t + idx * 0.62);
          const waveB = Math.cos(t * 1.45 - idx * 0.38);
          const mod = 0.56 + 0.44 * ((waveA + waveB) * 0.5 + 0.5);
          return Math.max(18, Math.min(96, Math.round(base * (0.45 + mod * 0.72))));
        });
        setLiveBars(nextBars);
      }

      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [baseBars, isPlaying]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const ensureAudioAnalyser = () => {
    const audio = audioRef.current;
    if (!audio || sourceConnectedRef.current) {
      if (audioCtxRef.current?.state === 'suspended') {
        void audioCtxRef.current.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.65;
      const source = ctx.createMediaElementSource(audio);
      source.connect(analyser);
      analyser.connect(ctx.destination);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      freqDataRef.current = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      sourceConnectedRef.current = true;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
    } catch {
      // Fall back gracefully to harmonic playback animation
    }
  };

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      ensureAudioAnalyser();
      void audio.play().catch(() => setIsPlaying(false));
    } else {
      audio.pause();
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const audio = audioRef.current;
    const effectiveDuration =
      audio && Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : duration;
    if (!audio || effectiveDuration <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * effectiveDuration;
    setCurrentTime(audio.currentTime);
  };

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      className={`w-[252px] sm:w-[292px] rounded-2xl border backdrop-blur-md p-3 shadow-sm space-y-2 transition-colors ${
        isOwn
          ? 'bg-violet-500/22 dark:bg-[#4B3082]/90 border-purple-400/45 dark:border-purple-300/30 text-[#210F3F] dark:text-purple-50'
          : 'bg-purple-400/18 dark:bg-[#2F1F52]/90 border-purple-400/35 dark:border-purple-300/25 text-[#210F3F] dark:text-purple-50'
      }`}
    >
      <audio
        ref={audioRef}
        src={attachment.dataUrl || undefined}
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
        }}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) {
            setDuration(d);
          }
        }}
        onTimeUpdate={(e) => {
          setCurrentTime(e.currentTarget.currentTime);
        }}
      />

      <div className="flex items-center justify-between gap-2 text-[10px] font-mono opacity-85">
        <span className="inline-flex items-center gap-1 font-bold tracking-tight">
          <Mic className="w-3 h-3" />
          <span>beepboop.voice</span>
        </span>
        <span className="tabular-nums font-semibold">
          {formatAudioTime(isPlaying || currentTime > 0 ? currentTime : duration)}
        </span>
      </div>

      <div className="flex items-center gap-3 bg-[#FBFBF9] text-[#171717] rounded-xl px-3 py-2.5 shadow-2xs">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            togglePlay();
          }}
          aria-label={isPlaying ? 'Pause voice message' : 'Play voice message'}
          className="w-11 h-11 rounded-full bg-purple-700 text-white hover:bg-purple-800 flex items-center justify-center shrink-0 transition-transform active:scale-95 shadow-xs cursor-pointer"
        >
          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
        </button>

        <div className="flex-1 min-w-0 space-y-1.5">
          <div
            onClick={handleSeek}
            role="slider"
            aria-label="Voice message waveform"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(currentTime)}
            tabIndex={0}
            className="h-7 w-full flex items-center justify-between gap-[2.5px] cursor-pointer select-none"
          >
            {liveBars.map((heightPct, idx) => {
              const barProgress = ((idx + 0.5) / WAVEFORM_BAR_COUNT) * 100;
              const isPlayed = barProgress <= progress;
              return (
                <span
                  key={idx}
                  style={{ height: `${heightPct}%` }}
                  className={`w-[3px] rounded-full transition-[height,background-color] duration-100 ${
                    isPlayed
                      ? 'bg-purple-700'
                      : isPlaying
                        ? 'bg-purple-500/45'
                        : 'bg-neutral-300'
                  }`}
                />
              );
            })}
          </div>

          <div className="flex items-center justify-between text-[10px] font-mono text-neutral-600 tabular-nums">
            <span className="inline-flex items-center gap-1 font-semibold">
              <Volume2 className={`w-3 h-3 ${isPlaying ? 'animate-pulse text-purple-700' : ''}`} />
              <span>{isPlaying ? 'Playing voice note' : 'Voice memo'}</span>
            </span>
            <span>{formatAudioTime(duration)}</span>
          </div>
        </div>
      </div>

      {/* Subtle clickable transcription text directly under the voice card */}
      <div className="pt-0.5 px-0.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void handleToggleTranscription();
          }}
          className="block w-full text-left cursor-pointer bg-transparent border-0 p-0 focus-visible:outline-none"
        >
          {!transcriptExpanded ? (
            <span className="text-[11.5px] font-medium text-purple-900/75 dark:text-purple-100/75 hover:text-purple-950 dark:hover:text-white transition-colors">
              View transcription
            </span>
          ) : transcribing ? (
            <span className="text-[11.5px] italic text-purple-900/75 dark:text-purple-100/75">
              Transcribing…
            </span>
          ) : transcriptError ? (
            <span className="text-[11.5px] text-red-700 dark:text-red-300">
              {transcriptError}
            </span>
          ) : (
            <span className="block text-[12px] leading-relaxed text-[#210F3F] dark:text-purple-50 whitespace-pre-wrap break-words select-text">
              {transcriptEntry?.isSilent || !transcriptEntry?.transcript
                ? 'No speech detected in this voice message.'
                : transcriptEntry.transcript}
            </span>
          )}
        </button>
      </div>
    </div>
  );
};

function isVoiceMessageAttachment(att: Attachment): boolean {
  if (att.attachmentSource === 'file') return false;
  if (att.attachmentSource === 'voice') return true;
  return /^voice-message-/i.test(att.name || '');
}

function triggerAttachmentDownload(att: Attachment): void {
  const fileName = att.name || 'download';
  const saveBlob = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  if (att.kind === 'video' && (att.localVideoId || att.id)) {
    void loadLocalVideoBlob(att.localVideoId || att.id).then((blob) => {
      if (blob && blob.size > 0) {
        saveBlob(blob);
      } else if (att.dataUrl) {
        fetch(att.dataUrl)
          .then((res) => res.blob())
          .then((remoteBlob) => saveBlob(remoteBlob))
          .catch(() => {});
      }
    });
    return;
  }

  if (att.dataUrl) {
    fetch(att.dataUrl)
      .then((res) => res.blob())
      .then((blob) => saveBlob(blob))
      .catch(() => {
        const link = document.createElement('a');
        link.href = att.dataUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        link.remove();
      });
    return;
  }

  if (typeof att.textContent === 'string') {
    const blob = new Blob([att.textContent], {
      type: att.mimeType || 'text/plain;charset=utf-8',
    });
    saveBlob(blob);
  }
}

interface SharedAudioFilePlayerProps {
  attachment: Attachment;
  onDownload: () => void;
}

const SharedAudioFilePlayer: React.FC<SharedAudioFilePlayerProps> = ({
  attachment,
  onDownload,
}) => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState<number>(attachment.durationSec || 0);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      void audio.play().catch(() => setIsPlaying(false));
    } else {
      audio.pause();
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const audio = audioRef.current;
    const effectiveDuration =
      audio && Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : duration;
    if (!audio || effectiveDuration <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * effectiveDuration;
    setCurrentTime(audio.currentTime);
  };

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const extMatch = /\.([a-z0-9]{2,5})$/i.exec(attachment.name || '');
  const formatBadge = (extMatch?.[1] || attachment.mimeType.split('/')[1] || 'AUDIO').toUpperCase();
  const sizeKb = Math.max(1, Math.round((attachment.size || 0) / 1024));

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="w-[264px] sm:w-[300px] rounded-2xl border border-indigo-400/40 dark:border-indigo-300/30 bg-indigo-500/15 dark:bg-[#221740]/95 backdrop-blur-md p-3.5 text-[#170E2E] dark:text-purple-50 shadow-sm space-y-2.5"
    >
      <audio
        ref={audioRef}
        src={attachment.dataUrl || undefined}
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
        }}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) {
            setDuration(d);
          }
        }}
        onTimeUpdate={(e) => {
          setCurrentTime(e.currentTarget.currentTime);
        }}
      />

      <div className="flex items-center justify-between gap-2 text-[10px] font-mono opacity-85">
        <span className="font-bold tracking-tight truncate">beepboop.audio</span>
        <span className="tabular-nums shrink-0">
          {formatBadge} · {sizeKb} KB
        </span>
      </div>

      {/* Crisp Vinyl Single Sleeve */}
      <div className="bg-[#FBFBF9] text-[#171717] rounded-xl p-3 shadow-2xs space-y-2.5">
        <div className="flex items-center gap-3 min-w-0">
          {/* Spinning vinyl disc icon */}
          <div className="w-11 h-11 shrink-0 flex items-center justify-center">
            <svg
              viewBox="0 0 40 40"
              className={`w-11 h-11 ${isPlaying ? 'animate-[spin_4s_linear_infinite]' : ''}`}
              aria-hidden="true"
            >
              <circle cx="20" cy="20" r="18" fill="#18181B" />
              <circle cx="20" cy="20" r="14" fill="none" stroke="#3F3F46" strokeWidth="0.9" />
              <circle cx="20" cy="20" r="10.5" fill="none" stroke="#3F3F46" strokeWidth="0.9" />
              <circle cx="20" cy="20" r="6.5" fill="#4F46E5" />
              <circle cx="20" cy="20" r="2.2" fill="#FBFBF9" />
            </svg>
          </div>

          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="text-xs font-extrabold text-[#171717] truncate">
              {attachment.name}
            </div>
            <div className="text-[10.5px] font-mono text-neutral-600 tabular-nums">
              Audio Track · {formatBadge} · {sizeKb} KB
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
            className="min-w-[40px] min-h-[40px] rounded-xl border border-neutral-200 bg-neutral-50 hover:bg-indigo-100 text-neutral-800 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              togglePlay();
            }}
            aria-label={isPlaying ? 'Pause audio track' : 'Play audio track'}
            className="w-10 h-10 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>

          <div className="flex-1 min-w-0 space-y-1">
            <div
              onClick={handleSeek}
              role="slider"
              aria-label="Audio track scrubber"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(currentTime)}
              tabIndex={0}
              className="h-2.5 w-full rounded-full bg-indigo-500/20 overflow-hidden cursor-pointer relative"
            >
              <div
                style={{ width: `${progress}%` }}
                className="h-full rounded-full bg-indigo-600 transition-[width] duration-100"
              />
            </div>
            <div className="flex items-center justify-between text-[10px] font-mono text-neutral-600 tabular-nums">
              <span>{formatAudioTime(currentTime)}</span>
              <span>{formatAudioTime(duration)}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="w-full px-3.5 py-1.5 rounded-full bg-[#111111] text-indigo-200 text-[10.5px] font-mono font-semibold flex items-center justify-between">
        <span>{isPlaying ? 'Now playing audio' : 'Tap play to listen'}</span>
        <span aria-hidden="true">{isPlaying ? '♫' : '▶'}</span>
      </div>
    </div>
  );
};

const SWIPE_THRESHOLD = 52;
const MAX_SWIPE = 76;

export const MessageItem: React.FC<MessageItemProps> = ({
  message,
  currentMemberId,
  senderAvatarUrl,
  senderMember,
  memberById = {},
  readByMembers = [],
  canFounderModerate = false,
  canAdminModerate = false,
  canDeleteBotMessages = false,
  canUseBot = false,
  canPin = false,
  selectionMode = false,
  isSelected = false,
  replyCount = 0,
  isHighlighted = false,
  searchQuery = '',
  onToggleSelect,
  onTogglePin,
  onToggleReaction,
  onVotePoll,
  onTogglePollClosed,
  onReplyMessage,
  onJumpToMessage,
  onJumpToLatestReply,
  isBeingEdited = false,
  onStartEditMessage,
  onResolveBotProposal,
  onDeleteMessage,
  onPreviewDocument,
  onPreviewMedia,
  onViewLocation,
  onSelectMemberCustomStatus,
  memberNames = [],
  getIdToken,
  chatThemeId = 'default-silk',
  themeMode = 'light',
  chatScope = 'community',
  dmDeliveryStatus,
  onJoinGameVs,
  onResolveGameVs,
  ephemeralNowMs,
  onOpenEphemeralMedia,
}) => {
  const [copied, setCopied] = useState(false);
  const [swipeOffsetX, setSwipeOffsetX] = useState(0);
  const [botProfileOpen, setBotProfileOpen] = useState(false);
  const [reactionPickerOpen, setReactionPickerOpen] = useState(false);
  const [expandedReactionDrawer, setExpandedReactionDrawer] = useState(false);
  const [customizingFavorites, setCustomizingFavorites] = useState(false);
  const [favoriteEmojis, setFavoriteEmojis] = useState<string[]>(() =>
    readFavoriteReactions()
  );
  const [inspectingReactionEmoji, setInspectingReactionEmoji] = useState<string | null>(null);
  const [allReactionsOpen, setAllReactionsOpen] = useState(false);
  const [justPinned, setJustPinned] = useState(false);
  const prevPinnedRef = useRef<boolean>(Boolean(message.pinned));

  const uiPalette = useMemo(
    () => getChatThemeComposerPalette(chatThemeId, themeMode),
    [chatThemeId, themeMode]
  );

  const swipeStartRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    mode: 'none' | 'horizontal' | 'vertical';
  } | null>(null);
  const suppressNextTapRef = useRef(false);

  useEffect(() => {
    const nowPinned = Boolean(message.pinned);
    if (nowPinned && !prevPinnedRef.current) {
      setJustPinned(true);
      const timer = window.setTimeout(() => setJustPinned(false), 1700);
      prevPinnedRef.current = true;
      return () => window.clearTimeout(timer);
    }
    prevPinnedRef.current = nowPinned;
    if (!nowPinned) {
      setJustPinned(false);
    }
  }, [message.pinned]);

  const isAssistant = message.role === 'assistant';
  const isMrBot =
    isAssistant &&
    (message.senderId === '__mrbot__' || message.senderName === 'MrBot');
  const isAlienMessage =
    isAssistant &&
    (message.senderId === '__alien__' || Boolean(message.alienEvent));
  const isOwn =
    message.role === 'user' &&
    (!message.senderId || message.senderId === currentMemberId);
  const isVoiceOnly =
    Boolean(message.attachments?.length) &&
    message.attachments!.every((a) => a.kind === 'audio' && isVoiceMessageAttachment(a)) &&
    !message.content.trim();
  const trimmedMessageText = message.content.trim();
  const isPureUrlMessage = PURE_URL_REGEX.test(trimmedMessageText);
  const isAutoLocationText = Boolean(
    message.location && /^Shared (?:Google Maps )?location\b/i.test(trimmedMessageText)
  );
  const isAutoGameVsText = Boolean(
    message.gameVs &&
      /^(?:(?:⚔️\s*)?Game VS Challenge\b|Challenged\b.+\bNeon World VS Battle!?$)/i.test(
        trimmedMessageText
      )
  );
  const hideTextBubble = Boolean(
    message.payment ||
    message.liveLink ||
    message.poll ||
    message.alienEvent ||
    message.gameVs ||
    isPureUrlMessage ||
    isAutoLocationText ||
    isAutoGameVsText ||
    (message.location && !trimmedMessageText) ||
    (message.attachments && message.attachments.length > 0 && !trimmedMessageText)
  );
  const isAlienNoticeMessage =
    message.role === 'user' && trimmedMessageText.startsWith('[ALIEN_MODE_NOTICE]');
  const ephemeralMeta = message.ephemeral;
  const effectiveNowMs = ephemeralNowMs ?? Date.now();
  const isVaporizingMessage = Boolean(
    ephemeralMeta?.mode === 'message' &&
      ephemeralMeta.expiresAtMs &&
      ephemeralMeta.expiresAtMs > 0 &&
      effectiveNowMs >= ephemeralMeta.expiresAtMs
  );
  const ephemeralRemainingSec =
    ephemeralMeta?.expiresAtMs && ephemeralMeta.expiresAtMs > effectiveNowMs
      ? Math.max(1, Math.ceil((ephemeralMeta.expiresAtMs - effectiveNowMs) / 1000))
      : 0;
  const canEditMessage =
    isOwn &&
    !isVoiceOnly &&
    !ephemeralMeta &&
    !isAlienNoticeMessage &&
    !message.payment &&
    !message.location &&
    !message.liveLink &&
    !message.poll &&
    !message.gameVs &&
    !message.alienEvent &&
    !isPureUrlMessage &&
    !(message.attachments && message.attachments.length > 0) &&
    Boolean(trimmedMessageText);
  const canReplyToThisMessage = !isMrBot || canUseBot;

  const isGuardMessage = isAssistant && message.senderId === '__guard__';
  const isSystemMessage = isAssistant && message.senderId === '__system__';
  const canDelete = isOwn
    ? true
    : isAssistant
      ? isSystemMessage
        ? canFounderModerate
        : isGuardMessage || isAlienMessage
          ? canAdminModerate
          : isMrBot
            ? canDeleteBotMessages
            : canFounderModerate
      : canFounderModerate;

  useEffect(() => {
    if (isSelected) {
      setReactionPickerOpen(false);
    }
  }, [isSelected]);

  useEffect(() => {
    const syncFavs = () => setFavoriteEmojis(readFavoriteReactions());
    window.addEventListener(FAV_EMOJIS_EVENT, syncFavs);
    return () => window.removeEventListener(FAV_EMOJIS_EVENT, syncFavs);
  }, []);

  useEffect(() => {
    if (!reactionPickerOpen) {
      setExpandedReactionDrawer(false);
      setCustomizingFavorites(false);
      return;
    }
    const handleOutside = () => {
      setReactionPickerOpen(false);
      setExpandedReactionDrawer(false);
      setCustomizingFavorites(false);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setReactionPickerOpen(false);
        setExpandedReactionDrawer(false);
        setCustomizingFavorites(false);
      }
    };
    window.addEventListener('click', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('click', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [reactionPickerOpen]);

  useEffect(() => {
    if (!inspectingReactionEmoji && !allReactionsOpen) return;
    const closeInspector = () => {
      setInspectingReactionEmoji(null);
      setAllReactionsOpen(false);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInspectingReactionEmoji(null);
        setAllReactionsOpen(false);
      }
    };
    window.addEventListener('click', closeInspector);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('click', closeInspector);
      window.removeEventListener('keydown', handleKey);
    };
  }, [allReactionsOpen, inspectingReactionEmoji]);

  const visibleContent = message.content;

  const formattedTime = new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(message.createdAt);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  // Swipe-to-Reply pointer handlers:
  // - Own messages (isOwn): swipe LEFT (negative X)
  // - Incoming / others' messages (!isOwn): swipe RIGHT (positive X)
  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (isBeingEdited) return;
    const target = e.target as HTMLElement | null;
    if (
      target &&
      target.closest('button, a, input, textarea, select, video, audio')
    ) {
      return;
    }
    swipeStartRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      mode: 'none',
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const tracker = swipeStartRef.current;
    if (!tracker || tracker.pointerId !== e.pointerId) return;

    const dx = e.clientX - tracker.startX;
    const dy = e.clientY - tracker.startY;

    if (tracker.mode === 'none') {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        tracker.mode = 'vertical';
        return;
      }
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.15) {
        const validDirection = isOwn ? dx < 0 : dx > 0;
        if (!validDirection || !canReplyToThisMessage) {
          tracker.mode = 'vertical';
          return;
        }
        tracker.mode = 'horizontal';
      }
    }

    if (tracker.mode === 'horizontal') {
      if (isOwn) {
        setSwipeOffsetX(Math.max(-MAX_SWIPE, Math.min(0, dx)));
      } else {
        setSwipeOffsetX(Math.min(MAX_SWIPE, Math.max(0, dx)));
      }
    }
  };

  const finishSwipe = (e: React.PointerEvent<HTMLElement>) => {
    const tracker = swipeStartRef.current;
    if (!tracker || tracker.pointerId !== e.pointerId) return;
    swipeStartRef.current = null;

    if (tracker.mode === 'horizontal') {
      suppressNextTapRef.current = true;
      if (tracker.mode === 'horizontal' && Math.abs(swipeOffsetX) >= SWIPE_THRESHOLD) {
        onReplyMessage(message);
      }
    }
    setSwipeOffsetX(0);
  };

  const handleBubbleTap = (e: React.MouseEvent<HTMLElement>) => {
    if (isBeingEdited || message.callLog) return;
    if (suppressNextTapRef.current) {
      suppressNextTapRef.current = false;
      return;
    }
    const target = e.target as HTMLElement | null;
    if (
      target &&
      target.closest('button, a, input, textarea, select, video, audio, [role="slider"]')
    ) {
      return;
    }
    e.stopPropagation();
    setReactionPickerOpen(false);
    onToggleSelect?.(message.id);
  };

  const swipeReady = Math.abs(swipeOffsetX) >= SWIPE_THRESHOLD;

  const innerGlitterOverlay = isHighlighted ? (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden"
    >
      <span className="reply-bubble-glitter-sweep absolute inset-y-0 w-2/3" />
    </span>
  ) : null;

  const renderReplyQuote = () => {
    if (!message.replyTo) return null;
    const quote = message.replyTo;
    return (
      <button
        type="button"
        onClick={() => onJumpToMessage(quote.id)}
        style={{
          backgroundColor: uiPalette.replyQuoteBg,
          borderColor: uiPalette.replyQuoteBorder,
        }}
        className="relative z-10 w-full text-left px-3 py-2 rounded-xl border backdrop-blur-md transition-opacity hover:opacity-90 cursor-pointer"
      >
        <div
          className="flex items-center gap-1.5 text-[11px] font-semibold"
          style={{ color: uiPalette.replyQuoteTitle }}
        >
          <CornerUpLeft className="w-3 h-3 shrink-0" />
          <span className="truncate">
            {renderHighlightedText(quote.senderName, searchQuery)}
          </span>
        </div>
        <div
          className="text-xs truncate mt-0.5"
          style={{ color: uiPalette.replyQuoteSnippet }}
        >
          {renderHighlightedText(quote.contentSnippet, searchQuery)}
        </div>
      </button>
    );
  };

  const renderAttachments = (alignEnd: boolean) => {
    if (!message.attachments || message.attachments.length === 0) return null;
    const highlightOverlayNode = !message.content ? innerGlitterOverlay : undefined;
    const highlightFlag = Boolean(isHighlighted && !message.content);
    const mediaAttachments = message.attachments.filter(
      (a) => a.kind === 'image' || a.kind === 'video'
    );
    const nonMediaAttachments = message.attachments.filter(
      (a) => a.kind !== 'image' && a.kind !== 'video'
    );

    const hasMultiMedia = mediaAttachments.length >= 2;
    const isViewOnceMedia = Boolean(
      ephemeralMeta && (ephemeralMeta.mode === 'picture' || ephemeralMeta.mode === 'video')
    );
    const viewOnceHasVideo = mediaAttachments.some((a) => a.kind === 'video') || ephemeralMeta?.mode === 'video';
    const viewOnceExpired = Boolean(
      isViewOnceMedia &&
        ((ephemeralMeta?.expiresAtMs &&
          ephemeralMeta.expiresAtMs > 0 &&
          effectiveNowMs >= ephemeralMeta.expiresAtMs) ||
          (ephemeralMeta?.openedByPeer && (!ephemeralMeta.expiresAtMs || ephemeralMeta.expiresAtMs === 0)))
    );
    const viewOnceViewingNow = Boolean(
      isViewOnceMedia &&
        !viewOnceExpired &&
        ephemeralMeta?.openedByPeer &&
        ephemeralMeta.expiresAtMs &&
        effectiveNowMs < ephemeralMeta.expiresAtMs
    );
    const firstVideoDur =
      ephemeralMeta?.videoDurationSec ||
      mediaAttachments.find((a) => a.kind === 'video' && a.durationSec)?.durationSec ||
      0;

    return (
      <div className={`flex flex-col ${alignEnd ? 'items-end' : 'items-start'} gap-2.5`}>
        {mediaAttachments.length > 0 && isViewOnceMedia ? (
          viewOnceExpired ? (
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                backgroundColor: isOwn ? uiPalette.ownBubbleBg : uiPalette.peerBubbleBg,
                borderColor: isOwn ? uiPalette.ownBubbleBorder : uiPalette.peerBubbleBorder,
                color: uiPalette.metaMutedText,
              }}
              className="px-3.5 py-2.5 rounded-2xl border backdrop-blur-md text-xs italic flex items-center gap-2 max-w-[300px]"
            >
              <span className="w-5 h-5 rounded-full border border-dashed border-current flex items-center justify-center text-[10px] font-bold not-italic shrink-0 opacity-75">
                1
              </span>
              <span>
                {viewOnceHasVideo
                  ? 'This one-time video expired and vaporized after its timer ended.'
                  : 'This one-time photo expired and vaporized after viewing.'}
              </span>
            </div>
          ) : (
            <button
              type="button"
              disabled={isOwn || !onOpenEphemeralMedia}
              onClick={(e) => {
                e.stopPropagation();
                if (!isOwn) {
                  onOpenEphemeralMedia?.(message, mediaAttachments);
                }
              }}
              style={{
                backgroundColor: isOwn ? uiPalette.ownBubbleBg : uiPalette.peerBubbleBg,
                borderColor: isOwn ? uiPalette.ownBubbleBorder : uiPalette.peerBubbleBorder,
                color: isOwn ? uiPalette.ownBubbleText : uiPalette.peerBubbleText,
              }}
              className={`px-3.5 py-2.5 rounded-2xl border backdrop-blur-xl flex items-center gap-3 max-w-[290px] text-left transition-all ${
                isOwn
                  ? 'cursor-default opacity-90'
                  : 'cursor-pointer hover:brightness-105 active:scale-[0.98] shadow-sm'
              }`}
            >
              <span
                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${
                  viewOnceViewingNow
                    ? 'bg-amber-500 text-white'
                    : 'border-2 border-dashed border-purple-500 dark:border-purple-300 text-purple-700 dark:text-purple-200'
                }`}
              >
                1
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">
                  {mediaAttachments.length > 1
                    ? `View-Once Media (${mediaAttachments.length})`
                    : viewOnceHasVideo
                      ? `View-Once Video${firstVideoDur ? ` · ${formatAudioTime(firstVideoDur)}` : ''}`
                      : 'View-Once Photo'}
                </div>
                <div className="text-[11px] opacity-75 truncate">
                  {isOwn
                    ? viewOnceViewingNow
                      ? 'Being viewed now…'
                      : viewOnceHasVideo
                        ? 'Sent · Vanishes after playback'
                        : 'Sent · Vanishes 5s after opened'
                    : viewOnceViewingNow
                      ? `Active · ${ephemeralRemainingSec}s left`
                      : viewOnceHasVideo
                        ? 'Tap to watch once · Auto-vaporizes after video'
                        : 'Tap to view · Vaporizes in 5s'}
                </div>
              </div>
            </button>
          )
        ) : hasMultiMedia ? (
          <StackedMediaDeckCard
            mediaAttachments={mediaAttachments}
            senderName={message.senderName || 'Member'}
            isOwn={isOwn}
            onPreviewMedia={onPreviewMedia}
            alignEnd={alignEnd}
          />
        ) : (
          mediaAttachments.length === 1 && (
            <div className={`flex flex-wrap ${alignEnd ? 'justify-end' : 'justify-start'}`}>
              {mediaAttachments[0].kind === 'image' ? (
                <PhotoAttachmentCard
                  attachment={mediaAttachments[0]}
                  renderTitle={(name) => renderHighlightedText(name, searchQuery)}
                  onOpen={() => onPreviewMedia(mediaAttachments[0], mediaAttachments)}
                  onDownload={() => triggerAttachmentDownload(mediaAttachments[0])}
                  highlightOverlay={highlightOverlayNode}
                  isHighlighted={highlightFlag}
                />
              ) : (
                <VideoAttachmentCard
                  attachment={mediaAttachments[0]}
                  renderTitle={(name) => renderHighlightedText(name, searchQuery)}
                  onOpen={() => onPreviewMedia(mediaAttachments[0], mediaAttachments)}
                  onDownload={() => triggerAttachmentDownload(mediaAttachments[0])}
                  highlightOverlay={highlightOverlayNode}
                  isHighlighted={highlightFlag}
                />
              )}
            </div>
          )
        )}

        {/* Non-media attachments (Voice notes, audio files, documents) */}
        {nonMediaAttachments.length > 0 && (
          <div
            className={`flex flex-wrap ${
              alignEnd ? 'justify-end' : 'justify-start'
            } gap-2.5`}
          >
            {nonMediaAttachments.map((att) =>
              att.kind === 'audio' ? (
                <div
                  key={att.id}
                  className={`relative rounded-2xl overflow-hidden ${
                    highlightFlag ? 'reply-bubble-glitter' : ''
                  }`}
                >
                  {highlightOverlayNode}
                  {isVoiceMessageAttachment(att) ? (
                    <VoiceNotePlayer
                      attachment={att}
                      isOwn={isOwn}
                      getIdToken={getIdToken}
                    />
                  ) : (
                    <SharedAudioFilePlayer
                      attachment={att}
                      onDownload={() => triggerAttachmentDownload(att)}
                    />
                  )}
                </div>
              ) : (
                <DocumentAttachmentCard
                  key={att.id}
                  attachment={att}
                  renderTitle={(name) => renderHighlightedText(name, searchQuery)}
                  onOpen={() => onPreviewDocument(att)}
                  onDownload={() => triggerAttachmentDownload(att)}
                  highlightOverlay={highlightOverlayNode}
                  isHighlighted={highlightFlag}
                />
              )
            )}
          </div>
        )}
      </div>
    );
  };

  const renderPaymentCard = () => {
    if (!message.payment) return null;
    const p = message.payment;
    const statusKey: 'completed' | 'pending' | 'user_dropped' | 'failed' =
      p.status === 'pending' || p.status === 'user_dropped' || p.status === 'failed'
        ? p.status
        : 'completed';

    const themeMap = {
      completed: {
        wrapper:
          'bg-emerald-500/22 dark:bg-emerald-500/22 border-emerald-500/45 text-emerald-950 dark:text-emerald-50',
        topBadge: 'INSTANT UPI',
        headline: 'PAID INSTANTLY.',
        subline: 'Instant community transfer.',
        paperChip: 'bg-[#B9F63E]',
        paperSubtitle: 'COMMUNITY RECEIPT',
        totalLabel: 'TOTAL PAID',
        settlementTextClass: 'text-emerald-700',
        settlementLabel: 'INSTANT',
        barcodeNote: '*verified community transfer',
        stampBox: 'bg-[#B9F63E]/90 border-[#111827] text-[#111827]',
        stampTitle: 'PAID',
        stampSub: 'TODAY',
        footerTextClass: 'text-[#D8F98E]',
        footerText: 'Recorded in ledger',
        footerIcon: '✓',
      },
      pending: {
        wrapper:
          'bg-amber-400/26 dark:bg-amber-400/22 border-amber-500/50 text-amber-950 dark:text-amber-50',
        topBadge: 'PENDING SYNC',
        headline: 'PAYMENT PENDING.',
        subline: 'Awaiting bank · Auto-turns green.',
        paperChip: 'bg-amber-300',
        paperSubtitle: 'PENDING SETTLEMENT',
        totalLabel: 'PENDING AMOUNT',
        settlementTextClass: 'text-amber-600',
        settlementLabel: 'PENDING',
        barcodeNote: '*auto-verifying with Cashfree',
        stampBox: 'bg-amber-300/95 border-[#92400E] text-[#78350F]',
        stampTitle: 'PENDING',
        stampSub: 'SYNCING',
        footerTextClass: 'text-amber-300',
        footerText: 'Awaiting confirmation',
        footerIcon: '⋯',
      },
      user_dropped: {
        wrapper:
          'bg-blue-500/22 dark:bg-blue-500/22 border-blue-500/45 text-blue-950 dark:text-blue-50',
        topBadge: 'USER DROPPED',
        headline: 'CHECKOUT DROPPED.',
        subline: p.failureReason || 'User exited checkout before payment.',
        paperChip: 'bg-blue-300',
        paperSubtitle: 'DROPPED CHECKOUT',
        totalLabel: 'DROPPED AMOUNT',
        settlementTextClass: 'text-blue-700',
        settlementLabel: 'DROPPED',
        barcodeNote: '*checkout closed before payment',
        stampBox: 'bg-blue-300/90 border-[#1E3A8A] text-[#1E3A8A]',
        stampTitle: 'DROPPED',
        stampSub: 'EXITED',
        footerTextClass: 'text-blue-300',
        footerText: 'Checkout exited early',
        footerIcon: '↺',
      },
      failed: {
        wrapper:
          'bg-red-500/20 dark:bg-red-500/24 border-red-500/40 text-red-950 dark:text-red-50',
        topBadge: 'GATEWAY REJECTED',
        headline: 'PAYMENT FAILED.',
        subline: p.failureReason || 'Details mismatch · Declined.',
        paperChip: 'bg-red-300',
        paperSubtitle: 'FAILED ATTEMPT',
        totalLabel: 'ATTEMPTED',
        settlementTextClass: 'text-red-700',
        settlementLabel: 'DECLINED',
        barcodeNote: '*transaction declined by gateway',
        stampBox: 'bg-red-300/90 border-[#7F1D1D] text-[#7F1D1D]',
        stampTitle: 'FAILED',
        stampSub: 'DECLINED',
        footerTextClass: 'text-red-300',
        footerText: 'Transaction rejected',
        footerIcon: '!',
      },
    } as const;

    const theme = themeMap[statusKey];

    const sawtoothPoints = Array.from({ length: 24 }, (_, idx) => {
      const x1 = idx * 10;
      const xm = x1 + 5;
      const x2 = x1 + 10;
      return `${x1},6 ${xm},0 ${x2},6`;
    }).join(' ');

    const bottomSawtoothPoints = Array.from({ length: 24 }, (_, idx) => {
      const x1 = idx * 10;
      const xm = x1 + 5;
      const x2 = x1 + 10;
      return `${x1},0 ${xm},6 ${x2},0`;
    }).join(' ');

    const barcodeBars = [2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 2, 3, 1, 1, 2, 1, 3, 2, 1, 2];
    const targetLine = p.isAllMembers
      ? `${p.recipientCount || 'All'} × Members`
      : `1 × @${p.recipientName || 'Member'}`;

    return (
      <div
        className={`w-[272px] sm:w-[304px] rounded-2xl border backdrop-blur-md p-3.5 sm:p-4 shadow-sm space-y-2.5 transition-colors duration-300 ${theme.wrapper}`}
      >
        {/* Top micro-brand strip */}
        <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
          <div className="flex items-center gap-1.5 font-bold min-w-0">
            <span className="w-5 h-5 rounded-md bg-[#111111] text-white flex items-center justify-center shrink-0">
              <IndianRupee className="w-3 h-3" />
            </span>
            <span className="truncate">beepboop.pay</span>
          </div>
          <span className="uppercase tracking-wider font-semibold opacity-85 shrink-0 flex items-center gap-1.5">
            {statusKey === 'pending' && (
              <span className="w-1.5 h-1.5 rounded-full bg-amber-600 dark:bg-amber-300 animate-ping" />
            )}
            {theme.topBadge}
          </span>
        </div>

        {/* Bold editorial headline + italic subline */}
        <div className="space-y-0.5">
          <div className="text-[17px] font-black tracking-tight leading-none uppercase">
            {theme.headline}
          </div>
          <div className="font-display italic text-[14px] leading-snug underline decoration-1 underline-offset-2 opacity-90 truncate">
            {theme.subline}
          </div>
        </div>

        {/* Tilted Normal Paper Thermal Receipt */}
        <div className="relative -rotate-[1.1deg] py-0.5 drop-shadow-[0_12px_20px_rgba(0,0,0,0.22)]">
          <svg
            viewBox="0 0 240 6"
            preserveAspectRatio="none"
            className="w-full h-[6px] block"
            aria-hidden="true"
          >
            <polygon points={`0,6 ${sawtoothPoints} 240,6`} fill="#FBFBF9" />
          </svg>

          <div className="bg-[#FBFBF9] text-[#171717] px-3.5 py-2.5 space-y-2">
            {/* Paper receipt inner header */}
            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center gap-1.5">
                <span
                  className={`w-4 h-4 rounded-sm flex items-center justify-center text-[#111111] font-bold transition-colors ${theme.paperChip}`}
                >
                  <IndianRupee className="w-2.5 h-2.5" />
                </span>
                <span className="font-mono text-[11px] font-bold tracking-tight">
                  beepboop.pay
                </span>
              </div>
              <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-neutral-500">
                {theme.paperSubtitle}
              </span>
            </div>

            <div className="border-t border-dashed border-neutral-300" />

            {/* Recipient line item */}
            <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
              <span className="truncate flex items-center gap-1 text-neutral-800">
                {p.isAllMembers && <Users className="w-3 h-3 shrink-0 text-neutral-600" />}
                <span className="truncate">{targetLine}</span>
              </span>
              <span className="font-semibold tabular-nums shrink-0">
                ₹{p.amount.toLocaleString('en-IN')}
              </span>
            </div>

            <div className="border-t border-dashed border-neutral-300" />

            {/* Bold total */}
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono text-[11px] font-extrabold tracking-tight uppercase">
                {theme.totalLabel}
              </span>
              <span className="font-mono text-[15px] font-black tabular-nums tracking-tight">
                ₹{p.amount.toLocaleString('en-IN')}
              </span>
            </div>

            {/* Key-value ledger rows */}
            <div className="space-y-0.5 font-mono text-[10px] text-neutral-600">
              {p.isAllMembers && p.amountPerMember && (
                <div className="flex items-center justify-between gap-2">
                  <span>Per member</span>
                  <span className="font-semibold text-neutral-900 tabular-nums">
                    ₹{p.amountPerMember.toLocaleString('en-IN')}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span>Mode</span>
                <span className="font-bold text-neutral-900 uppercase">
                  {p.paymentMode || 'UPI INSTANT'}
                </span>
              </div>
              {p.cashfreeOrderId && (
                <div className="flex items-center justify-between gap-2">
                  <span>Ref</span>
                  <span className="font-semibold text-neutral-800 truncate max-w-[135px] tabular-nums">
                    {p.cashfreeOrderId}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span>Settlement</span>
                <span className={`font-bold ${theme.settlementTextClass}`}>
                  {theme.settlementLabel}
                </span>
              </div>
              {p.note && (
                <div className="flex items-center justify-between gap-2">
                  <span>Note</span>
                  <span className="font-medium text-neutral-800 truncate max-w-[135px]">
                    {p.note}
                  </span>
                </div>
              )}
            </div>

            <div className="border-t border-dashed border-neutral-300" />

            {/* Barcode + Tilted PAID / PENDING / DROPPED / FAILED Stamp */}
            <div className="relative flex items-end justify-between gap-2 pt-0.5">
              <div className="space-y-1 min-w-0">
                <svg
                  viewBox="0 0 110 20"
                  className="w-28 h-5 block text-[#171717]"
                  aria-hidden="true"
                >
                  {(() => {
                    let cursor = 0;
                    return barcodeBars.map((width, idx) => {
                      const x = cursor;
                      const barW = width * 1.6;
                      cursor += barW + (idx % 2 === 0 ? 1.8 : 1.2);
                      return (
                        <rect
                          key={idx}
                          x={x}
                          y={0}
                          width={barW}
                          height={20}
                          fill="currentColor"
                        />
                      );
                    });
                  })()}
                </svg>
                <div className="font-mono text-[8px] text-neutral-500 truncate">
                  {theme.barcodeNote}
                </div>
              </div>

              <div
                className={`-rotate-6 px-2.5 py-1 rounded-[4px] border-2 text-center shadow-xs shrink-0 select-none transition-colors ${theme.stampBox}`}
              >
                <div className="font-mono text-xs font-black tracking-wider leading-none">
                  {theme.stampTitle}
                </div>
                <div className="font-mono text-[7px] font-bold tracking-widest leading-tight mt-0.5">
                  {theme.stampSub}
                </div>
              </div>
            </div>
          </div>

          <svg
            viewBox="0 0 240 6"
            preserveAspectRatio="none"
            className="w-full h-[6px] block"
            aria-hidden="true"
          >
            <polygon points={`0,0 ${bottomSawtoothPoints} 240,0`} fill="#FBFBF9" />
          </svg>
        </div>

        {/* Bottom dark pill status bar */}
        <div className="w-full px-3.5 py-1.5 rounded-full bg-[#111111] text-[10.5px] font-mono font-semibold flex items-center justify-between text-white/95">
          <span className={`${theme.footerTextClass} flex items-center gap-1.5`}>
            {statusKey === 'pending' && (
              <span className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-pulse" />
            )}
            <span>{theme.footerText}</span>
          </span>
          <span aria-hidden="true" className={theme.footerTextClass}>
            {theme.footerIcon}
          </span>
        </div>
      </div>
    );
  };

  const renderLocationCard = () => {
    if (!message.location) return null;
    const loc = message.location;
    const hasCoords = loc.latitude !== 0 || loc.longitude !== 0;
    const mapsQuery = hasCoords
      ? `${loc.latitude},${loc.longitude}`
      : encodeURIComponent(loc.address || loc.name || 'Location');

    return (
      <div
        role="button"
        tabIndex={0}
        onClick={(e) => {
          e.stopPropagation();
          onViewLocation?.(loc);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            onViewLocation?.(loc);
          }
        }}
        aria-label={`Open ${loc.name || 'Google Maps Location'} in full screen`}
        className="w-[272px] sm:w-[304px] rounded-2xl border border-purple-400/45 dark:border-purple-300/30 bg-purple-500/18 dark:bg-purple-500/22 backdrop-blur-md hover:border-purple-500/75 dark:hover:border-purple-300/55 p-3.5 sm:p-4 text-left shadow-sm space-y-2.5 transition-all cursor-pointer"
      >
        {/* Top micro-brand strip */}
        <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-[#210F3F] dark:text-purple-100">
          <div className="flex items-center gap-1.5 font-bold min-w-0">
            <span className="w-5 h-5 rounded-md bg-[#111111] text-white flex items-center justify-center shrink-0">
              <MapPin className="w-3 h-3 text-rose-400" />
            </span>
            <span className="truncate">beepboop.maps</span>
          </div>
          <span className="uppercase tracking-wider font-semibold opacity-80 shrink-0">
            {loc.purpose ? loc.purpose.toUpperCase() : 'LIVE PIN'}
          </span>
        </div>

        {/* Bold editorial headline + italic subline */}
        <div className="space-y-0.5 text-[#1B0B35] dark:text-white">
          <div className="text-[17px] font-black tracking-tight leading-none uppercase truncate">
            {loc.purpose ? `${loc.purpose.toUpperCase()}.` : 'PINNED SPOT.'}
          </div>
          <div className="font-display italic text-[14px] leading-snug underline decoration-1 underline-offset-2 opacity-90 truncate">
            Live GPS waybill · Tap to navigate.
          </div>
        </div>

        {/* Tilted Crisp Paper Polaroid Map Pass */}
        <div className="relative rotate-[0.9deg] bg-[#FBFBF9] text-[#171717] rounded-xl p-2 shadow-[0_12px_22px_-8px_rgba(0,0,0,0.28)] space-y-2">
          <div className="w-full h-32 rounded-lg overflow-hidden border border-neutral-200 relative bg-neutral-100">
            <iframe
              title="Google Maps Location Preview"
              width="100%"
              height="100%"
              loading="lazy"
              src={`https://maps.google.com/maps?q=${mapsQuery}&z=14&output=embed`}
              className="border-0 w-full h-full pointer-events-none"
            />
            {hasCoords && (
              <div className="absolute top-1.5 left-1.5 bg-[#FBFBF9]/95 text-[#171717] px-1.5 py-0.5 rounded font-mono text-[9px] font-bold tabular-nums shadow-xs">
                {loc.latitude.toFixed(3)}, {loc.longitude.toFixed(3)}
              </div>
            )}
          </div>

          <div className="px-1 pb-0.5 space-y-1.5">
            <div className="min-w-0 space-y-0.5">
              <div className="text-xs font-extrabold text-[#171717] truncate">
                {loc.name || 'Shared Location'}
              </div>
              {loc.address && loc.address !== loc.name && (
                <div className="text-[10.5px] text-neutral-600 truncate">
                  {loc.address}
                </div>
              )}
            </div>

            <div className="border-t border-dashed border-neutral-300" />

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span className="font-mono text-[8.5px] uppercase tracking-wider text-neutral-500">
                GOOGLE MAPS · GPS
              </span>
              <span className="-rotate-3 px-2 py-0.5 rounded-[4px] border-[1.5px] border-[#111827] bg-purple-200/90 text-[#111827] font-mono text-[9px] font-black tracking-wider">
                PINNED
              </span>
            </div>
          </div>
        </div>

        {/* Bottom dark pill CTA */}
        <div className="w-full px-3.5 py-2 rounded-full bg-[#111111] text-[#E9D5FF] text-[11px] font-mono font-semibold flex items-center justify-between shadow-xs">
          <span>Open full-screen map</span>
          <span aria-hidden="true">→</span>
        </div>
      </div>
    );
  };

  const renderUrlPreviewCard = () => {
    if (message.liveLink || !message.content) return null;
    const firstUrl = extractFirstUrl(message.content);
    if (!firstUrl) return null;
    return <RichUrlPreviewCard url={firstUrl} />;
  };

  const renderLiveLinkCard = () => {
    if (!message.liveLink) return null;
    return <RichLiveLinkCard liveLink={message.liveLink} />;
  };

  const renderPollCard = () => {
    if (!message.poll) return null;

    const canManagePoll = Boolean(
      currentMemberId &&
        (message.poll.createdBy === currentMemberId ||
          message.senderId === currentMemberId ||
          canFounderModerate ||
          canAdminModerate)
    );

    return (
      <PollCard
        poll={message.poll}
        messageId={message.id}
        currentMemberId={currentMemberId}
        memberById={memberById}
        searchQuery={searchQuery}
        canManagePoll={canManagePoll}
        onVotePoll={onVotePoll}
        onTogglePollClosed={onTogglePollClosed}
        renderHighlightedText={renderHighlightedText}
      />
    );
  };

  const renderAlienEventCard = () => {
    if (!message.alienEvent) return null;
    const ev = message.alienEvent;
    return (
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[280px] sm:w-[324px] rounded-2xl border border-purple-400/40 bg-white/80 dark:bg-[#23143F]/85 backdrop-blur-xl p-3.5 text-[#210F3F] dark:text-purple-100 shadow-sm space-y-1.5"
      >
        <div className="text-[11px] font-bold">{ev.title}</div>
        {ev.subtitle && <p className="text-xs opacity-80 leading-relaxed">{ev.subtitle}</p>}
      </div>
    );
  };

  const renderGameVsCard = () => {
    if (!message.gameVs) return null;
    const vs = message.gameVs;
    const challenger = memberById[vs.challengerId];
    const opponent = memberById[vs.opponentId];
    const isFinished = vs.status === 'finished';
    const isParticipant =
      currentMemberId === vs.challengerId || currentMemberId === vs.opponentId;
    const winnerId =
      vs.winnerId ||
      (vs.opponentScore > vs.challengerScore ? vs.opponentId : vs.challengerId);
    const winnerMember = memberById[winnerId];
    const winnerName =
      vs.winnerName ||
      winnerMember?.fullName ||
      (winnerId === vs.challengerId ? vs.challengerName : vs.opponentName);
    const myFinished =
      currentMemberId === vs.challengerId
        ? Boolean(vs.challengerFinished)
        : currentMemberId === vs.opponentId
          ? Boolean(vs.opponentFinished)
          : false;

    if (isFinished) {
      return (
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-[276px] sm:w-[312px] rounded-2xl border border-cyan-500/45 dark:border-cyan-400/35 bg-cyan-500/18 dark:bg-cyan-500/20 backdrop-blur-md p-3.5 sm:p-4 text-[#121633] dark:text-white shadow-sm space-y-2.5 text-left"
        >
          {/* Top micro-brand strip */}
          <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
            <div className="flex items-center gap-1.5 font-bold min-w-0">
              <span className="w-5 h-5 rounded-md bg-[#111111] text-amber-300 flex items-center justify-center shrink-0">
                <Trophy className="w-3 h-3" />
              </span>
              <span className="truncate whitespace-nowrap">14m28.arena</span>
            </div>
            <span className="uppercase tracking-wider font-semibold text-emerald-700 dark:text-emerald-300 shrink-0 whitespace-nowrap">
              MATCH RESULT
            </span>
          </div>

          {/* Editorial headline + italic subline */}
          <div className="space-y-0.5">
            <div className="text-[17px] font-black tracking-tight leading-none uppercase truncate">
              VICTORY CLAIMED.
            </div>
            <div className="font-display italic text-[13.5px] leading-snug underline decoration-1 underline-offset-2 opacity-90 truncate">
              {winnerName} takes the Neon World crown.
            </div>
          </div>

          {/* Crisp Arena Score Ticket */}
          <div className="rounded-xl bg-[#13072B] text-white border border-white/10 p-3 shadow-[0_12px_22px_-8px_rgba(0,0,0,0.32)] space-y-2.5">
            <div className="rounded-lg border border-amber-300/40 bg-gradient-to-r from-amber-500/18 via-fuchsia-500/15 to-cyan-500/18 p-2.5 flex items-center gap-2.5">
              <div className="relative shrink-0">
                <div className="w-10 h-10 rounded-full overflow-hidden ring-2 ring-amber-300 bg-purple-700 flex items-center justify-center font-bold text-sm">
                  {winnerMember?.avatarUrl ? (
                    <img
                      src={winnerMember.avatarUrl}
                      alt={winnerName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    getFirstLetter(winnerName)
                  )}
                </div>
                <span className="absolute -top-1.5 -right-1 w-4 h-4 rounded-full bg-amber-400 text-[#1D0F38] flex items-center justify-center shadow-sm">
                  <Crown className="w-2.5 h-2.5 stroke-[2.5]" />
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[9.5px] font-mono uppercase tracking-wider text-amber-300 font-bold">
                  Neon Arena Winner
                </div>
                <div className="text-xs font-black text-white truncate flex items-center gap-1">
                  <span className="truncate">{winnerName}</span>
                  {winnerMember?.verified && (
                    <VerifiedBadge
                      variant={winnerMember.subscriptionVerified ? 'app' : 'verified'}
                      size={13}
                    />
                  )}
                </div>
                <div className="text-[11px] text-cyan-200/90 tabular-nums">
                  Top Score:{' '}
                  <span className="font-extrabold text-white">
                    {Math.max(vs.challengerScore, vs.opponentScore).toLocaleString()} pts
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div
                className={`rounded-lg border px-2.5 py-1.5 ${
                  winnerId === vs.challengerId
                    ? 'border-cyan-400/50 bg-cyan-500/12'
                    : 'border-white/12 bg-white/5'
                }`}
              >
                <div className="text-[10px] font-semibold text-purple-200/85 truncate">
                  {vs.challengerName}
                </div>
                <div className="text-sm font-black tabular-nums text-white mt-0.5">
                  {vs.challengerScore.toLocaleString()}
                </div>
              </div>
              <div
                className={`rounded-lg border px-2.5 py-1.5 ${
                  winnerId === vs.opponentId
                    ? 'border-cyan-400/50 bg-cyan-500/12'
                    : 'border-white/12 bg-white/5'
                }`}
              >
                <div className="text-[10px] font-semibold text-purple-200/85 truncate">
                  {vs.opponentName}
                </div>
                <div className="text-sm font-black tabular-nums text-white mt-0.5">
                  {vs.opponentScore.toLocaleString()}
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-[10.5px] font-medium opacity-80">
            <span>14M28 Neon World Duel</span>
            <span className="font-mono uppercase tracking-wider">Final Score</span>
          </div>
        </div>
      );
    }

    return (
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[276px] sm:w-[312px] rounded-2xl border border-fuchsia-500/40 dark:border-fuchsia-400/35 bg-fuchsia-500/16 dark:bg-fuchsia-500/20 backdrop-blur-md p-3.5 sm:p-4 text-[#1B0B35] dark:text-white shadow-sm space-y-2.5 text-left"
      >
        {/* Top micro-brand strip */}
        <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
          <div className="flex items-center gap-1.5 font-bold min-w-0">
            <span className="w-5 h-5 rounded-md bg-[#111111] text-cyan-300 flex items-center justify-center shrink-0">
              <Swords className="w-3 h-3" />
            </span>
            <span className="truncate whitespace-nowrap">14m28.arena</span>
          </div>
          <span className="inline-flex items-center gap-1 uppercase tracking-wider font-semibold text-fuchsia-700 dark:text-cyan-300 shrink-0 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 dark:bg-cyan-300 animate-pulse" />
            LIVE BATTLE
          </span>
        </div>

        {/* Bold editorial headline + italic subline */}
        <div className="space-y-0.5">
          <div className="text-[17px] font-black tracking-tight leading-none uppercase truncate">
            VS CHALLENGE.
          </div>
          <div className="font-display italic text-[13.5px] leading-snug underline decoration-1 underline-offset-2 opacity-90 truncate">
            14M28 Neon World · Tap Play VS Now.
          </div>
        </div>

        {/* Crisp Dark Arena Matchup Pass */}
        <div className="rounded-xl bg-[#13072B] text-white border border-white/10 p-3 shadow-[0_12px_22px_-8px_rgba(0,0,0,0.32)] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1 flex flex-col items-center text-center gap-1">
              <div className="w-10 h-10 rounded-full overflow-hidden ring-2 ring-fuchsia-400/85 bg-purple-700 flex items-center justify-center text-xs font-bold">
                {challenger?.avatarUrl ? (
                  <img
                    src={challenger.avatarUrl}
                    alt={vs.challengerName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  getFirstLetter(vs.challengerName)
                )}
              </div>
              <span className="text-[11px] font-bold truncate max-w-full">
                {vs.challengerName}
              </span>
              <span className="font-mono text-xs font-black text-cyan-300 tabular-nums">
                {vs.challengerScore.toLocaleString()}
              </span>
            </div>

            <div className="shrink-0 flex flex-col items-center px-1.5">
              <span className="text-sm font-black italic tracking-wider bg-gradient-to-r from-cyan-300 to-fuchsia-300 bg-clip-text text-transparent">
                VS
              </span>
            </div>

            <div className="min-w-0 flex-1 flex flex-col items-center text-center gap-1">
              <div className="w-10 h-10 rounded-full overflow-hidden ring-2 ring-cyan-400/85 bg-purple-700 flex items-center justify-center text-xs font-bold">
                {opponent?.avatarUrl ? (
                  <img
                    src={opponent.avatarUrl}
                    alt={vs.opponentName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  getFirstLetter(vs.opponentName)
                )}
              </div>
              <span className="text-[11px] font-bold truncate max-w-full">
                {vs.opponentName}
              </span>
              <span className="font-mono text-xs font-black text-fuchsia-300 tabular-nums">
                {vs.opponentScore.toLocaleString()}
              </span>
            </div>
          </div>

          {isParticipant && (
            <div className="flex items-center gap-2 pt-0.5">
              {onJoinGameVs && (
                <button
                  type="button"
                  onClick={() => onJoinGameVs(message)}
                  className="flex-1 h-9 px-3 rounded-lg bg-gradient-to-r from-fuchsia-600 to-cyan-500 hover:brightness-110 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-md transition-all cursor-pointer whitespace-nowrap"
                >
                  <Swords className="w-3.5 h-3.5 shrink-0" />
                  <span>{myFinished ? 'Replay / View' : 'Play VS Now'}</span>
                </button>
              )}
              {onResolveGameVs &&
                (vs.challengerScore > 0 ||
                  vs.opponentScore > 0 ||
                  vs.challengerFinished ||
                  vs.opponentFinished) && (
                  <button
                    type="button"
                    onClick={() => onResolveGameVs(message)}
                    className="h-9 px-3 rounded-lg border border-amber-300/45 bg-amber-400/15 hover:bg-amber-400/25 text-amber-200 text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <Trophy className="w-3.5 h-3.5 shrink-0" />
                    <span>Finish</span>
                  </button>
                )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between text-[10.5px] font-medium opacity-80">
          <span className="truncate">{vs.challengerName} challenged {vs.opponentName}</span>
          <span className="font-mono uppercase tracking-wider shrink-0">Neon World</span>
        </div>
      </div>
    );
  };

  const reactionEntries = Object.entries(message.reactions || {}).filter(
    ([emoji, voters]) => Boolean(emoji) && Array.isArray(voters) && voters.length > 0
  );

  const toggleFavoriteEmoji = (emoji: string) => {
    const targetNorm = normalizeEmojiKey(emoji);
    const canonical = getPlushEmojiAsset(emoji)?.emoji || emoji;
    setFavoriteEmojis((prev) => {
      const exists = prev.some((item) => normalizeEmojiKey(item) === targetNorm);
      let next: string[];
      if (exists) {
        if (prev.length <= 2) return prev;
        next = prev.filter((item) => normalizeEmojiKey(item) !== targetNorm);
      } else {
        next = [...prev.slice(-7), canonical];
      }
      writeFavoriteReactions(next);
      return next;
    });
  };

  const renderReactionBar = (align: 'start' | 'end') => {
    if (reactionEntries.length === 0) return null;
    const hasOverflow = reactionEntries.length > 3;
    const visibleReactionEntries = hasOverflow
      ? reactionEntries.slice(0, 3)
      : reactionEntries;
    const inspectedVoters = inspectingReactionEmoji
      ? message.reactions?.[inspectingReactionEmoji] || []
      : [];

    return (
      <div className="relative space-y-1">
        <div
          className={`flex flex-wrap items-center ${
            align === 'end' ? 'justify-end' : 'justify-start'
          } gap-1 pt-0.5`}
        >
          <AnimatePresence initial={false}>
            {visibleReactionEntries.map(([emoji, voters]) => {
              const reacted = Boolean(currentMemberId && voters.includes(currentMemberId));
              const spec = getReactionVisualSpec(emoji);
              const voterNames = voters
                .map((uid) => memberById[uid]?.fullName || 'Member')
                .join(', ');
              return (
                <motion.button
                  key={emoji}
                  type="button"
                  layout
                  initial={{ opacity: 0, scale: 0.72, y: 3 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.72 }}
                  whileHover={{ scale: 1.14, y: -1 }}
                  whileTap={{ scale: 0.92 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 26 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleReaction?.(message.id, emoji);
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setAllReactionsOpen(false);
                    setInspectingReactionEmoji((prev) => (prev === emoji ? null : emoji));
                  }}
                  title={
                    voterNames
                      ? `${spec.label} · ${voterNames}`
                      : `React with ${emoji}`
                  }
                  aria-pressed={reacted}
                  aria-label={`React with ${emoji} (${voters.length})`}
                  className="inline-flex items-center gap-0.5 px-0.5 py-0 bg-transparent border-0 outline-none cursor-pointer tabular-nums select-none"
                >
                  <AnimatedReactionEmoji emoji={emoji} sizeClass="text-[14px]" />
                  <span
                    style={{
                      color: reacted
                        ? uiPalette.reactionActiveText
                        : uiPalette.reactionCountText,
                    }}
                    className={`text-[9.5px] leading-none ${
                      reacted ? 'font-black' : 'font-bold'
                    }`}
                  >
                    {voters.length}
                  </span>
                </motion.button>
              );
            })}
          </AnimatePresence>

          {hasOverflow && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setInspectingReactionEmoji(null);
                setAllReactionsOpen((prev) => !prev);
              }}
              aria-expanded={allReactionsOpen}
              aria-label={`View all ${reactionEntries.length} reactions`}
              title={`View all ${reactionEntries.length} reactions`}
              style={
                allReactionsOpen
                  ? {
                      backgroundColor: uiPalette.accentBg,
                      color: uiPalette.buttonOnAccentText,
                    }
                  : {
                      backgroundColor: uiPalette.actionButtonHoverBg,
                      color: uiPalette.actionButtonText,
                    }
              }
              className="w-[18px] h-[18px] rounded-full inline-flex items-center justify-center transition-colors cursor-pointer backdrop-blur-md"
            >
              <Plus className={`w-2.5 h-2.5 transition-transform duration-150 ${allReactionsOpen ? 'rotate-45' : ''}`} />
            </button>
          )}
        </div>

        <AnimatePresence>
          {allReactionsOpen && hasOverflow && (
            <motion.div
              initial={{ opacity: 0, y: -4, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.96 }}
              transition={{ duration: 0.14 }}
              onClick={(e) => e.stopPropagation()}
              className={`flex ${align === 'end' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                style={{
                  backgroundColor: uiPalette.glassMenuBg,
                  borderColor: uiPalette.glassMenuBorder,
                  color: uiPalette.primaryText,
                }}
                className="w-[248px] px-3 py-2 rounded-2xl border backdrop-blur-xl shadow-xl text-[11px] space-y-2 z-30"
              >
                <div className="flex items-center justify-between gap-2 font-semibold text-purple-800 dark:text-purple-200">
                  <span>All Reactions ({reactionEntries.length})</span>
                  <button
                    type="button"
                    onClick={() => setAllReactionsOpen(false)}
                    aria-label="Close all reactions"
                    className="opacity-70 hover:opacity-100 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="max-h-44 overflow-y-auto space-y-1.5 pr-0.5">
                  {reactionEntries.map(([emoji, voters]) => {
                    const reacted = Boolean(currentMemberId && voters.includes(currentMemberId));
                    const names = voters
                      .map((uid) =>
                        uid === currentMemberId ? 'You' : memberById[uid]?.fullName || 'Member'
                      )
                      .join(', ');
                    return (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => onToggleReaction?.(message.id, emoji)}
                        className={`w-full flex items-center gap-2 px-1.5 py-1 rounded-xl text-left transition-colors cursor-pointer ${
                          reacted
                            ? 'bg-purple-600/15 dark:bg-purple-400/20'
                            : 'hover:bg-purple-500/10'
                        }`}
                      >
                        <AnimatedReactionEmoji emoji={emoji} sizeClass="text-sm" />
                        <span className="text-[11px] font-bold tabular-nums text-purple-800 dark:text-purple-200 shrink-0">
                          {voters.length}
                        </span>
                        <span className="text-[10.5px] text-[#3B1E6E]/80 dark:text-purple-200/80 truncate flex-1">
                          {names}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {inspectingReactionEmoji && inspectedVoters.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -4, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.96 }}
              transition={{ duration: 0.14 }}
              onClick={(e) => e.stopPropagation()}
              className={`flex ${align === 'end' ? 'justify-end' : 'justify-start'}`}
            >
              <div className="max-w-[260px] px-3 py-2 rounded-xl border border-purple-400/40 dark:border-purple-300/25 bg-[#F2ECFE]/95 dark:bg-[#271847]/95 backdrop-blur-lg shadow-lg text-[11px] text-[#210F3F] dark:text-purple-100 space-y-1">
                <div className="flex items-center justify-between gap-3 font-semibold text-purple-800 dark:text-purple-200">
                  <span className="inline-flex items-center gap-1.5">
                    <AnimatedReactionEmoji emoji={inspectingReactionEmoji} sizeClass="text-xs" />
                    <span>Reactions ({inspectedVoters.length})</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setInspectingReactionEmoji(null)}
                    aria-label="Close voter list"
                    className="opacity-70 hover:opacity-100 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
                <div className="truncate font-medium">
                  {inspectedVoters
                    .map((uid) =>
                      uid === currentMemberId ? 'You' : memberById[uid]?.fullName || 'Member'
                    )
                    .join(' · ')}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  };

  const renderEmojiReactionPicker = (align: 'start' | 'end') => {
    return (
      <AnimatePresence>
        {reactionPickerOpen && !isBeingEdited && !message.callLog && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 480, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            role="menu"
            aria-label="Choose an emoji reaction"
            className={`flex flex-col ${
              align === 'end' ? 'items-end' : 'items-start'
            } gap-2 pt-1`}
          >
            {/* Quick Boxless Plush Reaction Bar */}
            <div
              style={{
                backgroundColor: uiPalette.glassMenuBg,
                borderColor: uiPalette.glassMenuBorder,
              }}
              className="inline-flex flex-wrap items-center gap-1 px-2.5 py-1.5 rounded-full border backdrop-blur-xl shadow-[0_12px_30px_-8px_rgba(15,23,42,0.28)]"
            >
              {favoriteEmojis.map((emoji) => {
                const normEmoji = normalizeEmojiKey(emoji);
                const voters =
                  message.reactions?.[emoji] ||
                  message.reactions?.[normEmoji] ||
                  [];
                const reacted = Boolean(currentMemberId && voters.includes(currentMemberId));
                const spec = getReactionVisualSpec(emoji);
                return (
                  <motion.button
                    key={emoji}
                    type="button"
                    whileHover={{ scale: 1.24, y: -2 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={() => {
                      onToggleReaction?.(message.id, emoji);
                      setReactionPickerOpen(false);
                      setExpandedReactionDrawer(false);
                    }}
                    title={spec.label}
                    aria-label={`React with ${emoji} (${spec.label})`}
                    className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-all ${
                      reacted
                        ? 'bg-purple-600/15 dark:bg-purple-400/25 ring-2 ring-purple-600/55 dark:ring-purple-300/55'
                        : 'hover:bg-purple-500/10 dark:hover:bg-white/10'
                    }`}
                  >
                    <AnimatedReactionEmoji emoji={emoji} sizeClass="text-lg" />
                  </motion.button>
                );
              })}

              <span aria-hidden="true" className="w-px h-5 bg-purple-400/35 mx-0.5" />

              <button
                type="button"
                onClick={() => setExpandedReactionDrawer((prev) => !prev)}
                aria-label="More emojis and customize favorites"
                title="Open Reaction Studio"
                style={
                  expandedReactionDrawer
                    ? {
                        backgroundColor: uiPalette.accentBg,
                        color: uiPalette.buttonOnAccentText,
                      }
                    : {
                        backgroundColor: uiPalette.actionButtonHoverBg,
                        color: uiPalette.actionButtonText,
                      }
                }
                className="w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer"
              >
                <Plus className={`w-4 h-4 transition-transform duration-200 ${expandedReactionDrawer ? 'rotate-45' : ''}`} />
              </button>
            </div>

            {/* Clean BeepBoop Plush Emoji Gallery */}
            <AnimatePresence>
              {expandedReactionDrawer && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.95 }}
                  transition={{ duration: 0.16 }}
                  style={{
                    backgroundColor: uiPalette.glassMenuBg,
                    borderColor: uiPalette.glassMenuBorder,
                    color: uiPalette.primaryText,
                  }}
                  className="w-[296px] sm:w-[340px] max-w-[calc(100vw-2.5rem)] rounded-2xl border backdrop-blur-2xl shadow-[0_20px_50px_-12px_rgba(15,23,42,0.42)] p-3.5 space-y-3 z-30"
                >
                  {/* Gallery Header with official BeepBoop reaction icon */}
                  <div className="flex items-center justify-between gap-2 text-[11px] border-b border-purple-400/20 dark:border-purple-300/15 pb-2">
                    <div className="flex items-center gap-2 font-extrabold text-[#210F3F] dark:text-white">
                      <BeepBoopIcon size={18} variant="reaction" />
                      <span>Reaction Studio</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCustomizingFavorites((prev) => !prev)}
                        className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer transition-colors ${
                          customizingFavorites
                            ? 'bg-emerald-600 text-white'
                            : 'text-purple-700 dark:text-purple-200 bg-purple-500/10 hover:bg-purple-500/20'
                        }`}
                      >
                        {customizingFavorites ? 'Done ✓' : 'Customize Bar'}
                      </button>

                      {customizingFavorites && (
                        <button
                          type="button"
                          onClick={() => {
                            setFavoriteEmojis(DEFAULT_QUICK_REACTION_EMOJIS);
                            writeFavoriteReactions(DEFAULT_QUICK_REACTION_EMOJIS);
                          }}
                          className="inline-flex items-center gap-1 text-[10px] font-semibold text-purple-700/80 dark:text-purple-200/80 hover:underline cursor-pointer"
                        >
                          <RotateCcw className="w-2.5 h-2.5" />
                          <span>Reset</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {customizingFavorites && (
                    <p className="text-[10.5px] text-purple-800/85 dark:text-purple-200/85 leading-snug">
                      Tap emojis below to pin or unpin them on your quick bar (up to 8).
                    </p>
                  )}

                  {/* Box-free, Label-free 5-Column Plush Emoji Sections */}
                  <div className="max-h-64 overflow-y-auto overflow-x-hidden space-y-4 px-1">
                    {REACTION_CATEGORIES.map((category) => (
                      <div key={category.label} className="space-y-2">
                        <div className="text-[12px] font-bold tracking-wide text-[#7C3AED] dark:text-purple-300 px-1">
                          {category.label}
                        </div>
                        <div className="grid grid-cols-5 gap-1.5">
                          {category.emojis.map((emoji) => {
                            const normEmoji = normalizeEmojiKey(emoji);
                            const isPinned = favoriteEmojis.some(
                              (fav) => normalizeEmojiKey(fav) === normEmoji
                            );
                            const voters =
                              message.reactions?.[emoji] ||
                              message.reactions?.[normEmoji] ||
                              [];
                            const reacted = Boolean(currentMemberId && voters.includes(currentMemberId));
                            const spec = getReactionVisualSpec(emoji);
                            return (
                              <motion.button
                                key={emoji}
                                type="button"
                                whileHover={{ scale: 1.12, y: -1.5 }}
                                whileTap={{ scale: 0.92 }}
                                onClick={() => {
                                  if (customizingFavorites) {
                                    toggleFavoriteEmoji(emoji);
                                  } else {
                                    onToggleReaction?.(message.id, emoji);
                                    setReactionPickerOpen(false);
                                    setExpandedReactionDrawer(false);
                                  }
                                }}
                                title={spec.label}
                                aria-label={
                                  customizingFavorites
                                    ? `${isPinned ? 'Unpin' : 'Pin'} ${emoji} in favorites`
                                    : `React with ${emoji} (${spec.label})`
                                }
                                className={`relative min-h-[44px] rounded-full flex items-center justify-center cursor-pointer transition-all ${
                                  (customizingFavorites && isPinned) || (!customizingFavorites && reacted)
                                    ? 'bg-purple-600/15 dark:bg-purple-400/25 ring-2 ring-purple-600/60 dark:ring-purple-300/60'
                                    : 'hover:bg-purple-500/10 dark:hover:bg-white/10'
                                }`}
                              >
                                {customizingFavorites && isPinned && (
                                  <span
                                    aria-hidden="true"
                                    className="absolute top-1 right-1 w-2 h-2 rounded-full bg-purple-600 dark:bg-purple-300"
                                  />
                                )}
                                <AnimatedReactionEmoji emoji={emoji} sizeClass="text-xl" />
                              </motion.button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    );
  };

  const hasDownloadableAttachments = Boolean(
    !ephemeralMeta &&
      message.attachments?.some((att) => Boolean(att.dataUrl || typeof att.textContent === 'string'))
  );

  const handleDownloadMessageAttachments = () => {
    if (!message.attachments?.length) return;
    message.attachments.forEach((att, idx) => {
      if (idx === 0) {
        triggerAttachmentDownload(att);
      } else {
        window.setTimeout(() => triggerAttachmentDownload(att), idx * 140);
      }
    });
  };

  const renderSelectCircle = () => {
    if (!selectionMode) return null;
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleSelect?.(message.id);
        }}
        aria-pressed={isSelected}
        aria-label={isSelected ? 'Deselect message' : 'Select message'}
        className={`mt-2 shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all cursor-pointer ${
          isSelected
            ? 'bg-purple-600 border-purple-600 dark:bg-purple-400 dark:border-purple-400 text-white dark:text-[#190F30] scale-105 shadow-xs'
            : 'border-purple-600/60 dark:border-purple-300/60 bg-white/70 dark:bg-[#231542]/70 hover:border-purple-700'
        }`}
      >
        {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
      </button>
    );
  };

  const renderMessageControls = (align: 'start' | 'end') => (
    <div
      style={
        {
          '--composer-hover-bg': uiPalette.actionButtonHoverBg,
        } as React.CSSProperties
      }
      className={`inline-flex flex-wrap items-center ${
        align === 'end' ? 'justify-end' : 'justify-start'
      } gap-0.5 opacity-95 sm:opacity-80 sm:group-hover:opacity-100 transition-opacity`}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setReactionPickerOpen((prev) => !prev);
        }}
        aria-label="React with emoji"
        aria-expanded={reactionPickerOpen}
        title="React with emoji"
        style={
          reactionPickerOpen
            ? {
                backgroundColor: uiPalette.actionButtonActiveBg,
                color: uiPalette.actionButtonText,
              }
            : { color: uiPalette.actionButtonText }
        }
        className="composer-theme-btn p-1.5 rounded-lg transition-colors shrink-0 cursor-pointer"
      >
        <SmilePlus className="w-3.5 h-3.5" />
      </button>

      {hasDownloadableAttachments && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleDownloadMessageAttachments();
          }}
          aria-label="Download attachment"
          title="Download"
          style={{ color: uiPalette.actionButtonText }}
          className="composer-theme-btn p-1.5 rounded-lg transition-colors shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
        </button>
      )}

      {canPin && onTogglePin && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onTogglePin(message);
          }}
          aria-label={message.pinned ? 'Unpin message' : 'Pin message'}
          title={message.pinned ? 'Unpin message' : 'Pin message'}
          style={
            message.pinned
              ? undefined
              : { color: uiPalette.actionButtonText }
          }
          className={`group/pin p-1.5 rounded-lg transition-all duration-150 hover:scale-110 active:scale-95 shrink-0 cursor-pointer ${
            message.pinned
              ? 'text-amber-600 dark:text-amber-300 bg-amber-500/15 hover:bg-amber-500/25 shadow-[0_0_10px_rgba(245,158,11,0.25)]'
              : 'composer-theme-btn'
          }`}
        >
          {message.pinned ? (
            <PinOff className="w-3.5 h-3.5 transition-transform duration-150 group-hover/pin:scale-105" />
          ) : (
            <Pin className="w-3.5 h-3.5 -rotate-12 transition-transform duration-150 group-hover/pin:rotate-0" />
          )}
        </button>
      )}

      {canReplyToThisMessage && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onReplyMessage(message);
          }}
          aria-label="Reply to message"
          title={isOwn ? 'Reply (or swipe left)' : 'Reply (or swipe right)'}
          style={{ color: uiPalette.actionButtonText }}
          className="composer-theme-btn p-1.5 rounded-lg transition-colors shrink-0 cursor-pointer"
        >
          <CornerUpLeft className="w-3.5 h-3.5" />
        </button>
      )}

      {canEditMessage && !isBeingEdited && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onStartEditMessage?.(message);
          }}
          aria-label="Edit message"
          title="Edit message"
          style={{ color: uiPalette.actionButtonText }}
          className="composer-theme-btn p-1.5 rounded-lg transition-colors shrink-0 cursor-pointer"
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
      )}

      {message.content && !isAutoLocationText && !message.payment && !isAutoGameVsText && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void handleCopy();
          }}
          aria-label={copied ? 'Copied' : 'Copy message'}
          title={copied ? 'Copied' : 'Copy'}
          style={{ color: uiPalette.actionButtonText }}
          className="composer-theme-btn p-1.5 rounded-lg transition-colors shrink-0 cursor-pointer"
        >
          {copied ? (
            <Check className="w-3.5 h-3.5 text-emerald-500" />
          ) : (
            <Copy className="w-3.5 h-3.5" />
          )}
        </button>
      )}

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onDeleteMessage(message, canDelete);
        }}
        aria-label="Delete message"
        title={canDelete ? 'Delete message' : 'Delete for me'}
        style={{ color: uiPalette.actionButtonText }}
        className="composer-theme-btn p-1.5 rounded-lg hover:text-red-500 transition-colors shrink-0 cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );

  const renderDmDeliveryTicks = () => {
    if (chatScope !== 'direct' || !isOwn || !dmDeliveryStatus) return null;
    if (dmDeliveryStatus === 'sending') {
      return (
        <span
          title="Sending…"
          aria-label="Sending"
          style={{ color: uiPalette.metaMutedText }}
          className="inline-flex items-center ml-0.5 opacity-80"
        >
          <Clock className="w-3 h-3 animate-pulse" />
        </span>
      );
    }
    if (dmDeliveryStatus === 'sent') {
      return (
        <motion.span
          key="tick-sent"
          initial={{ scale: 0.7, opacity: 0.4 }}
          animate={{ scale: 1, opacity: 0.9 }}
          transition={{ duration: 0.2 }}
          title="Sent"
          aria-label="Sent"
          style={{ color: uiPalette.metaMutedText }}
          className="inline-flex items-center ml-0.5"
        >
          <Check className="w-3.5 h-3.5" />
        </motion.span>
      );
    }
    if (dmDeliveryStatus === 'delivered') {
      return (
        <motion.span
          key="tick-delivered"
          initial={{ scale: 0.78, opacity: 0.6 }}
          animate={{ scale: 1, opacity: 0.92 }}
          transition={{ type: 'spring', stiffness: 420, damping: 24 }}
          title="Delivered"
          aria-label="Delivered"
          style={{ color: uiPalette.metaMutedText }}
          className="inline-flex items-center ml-0.5"
        >
          <CheckCheck className="w-3.5 h-3.5" />
        </motion.span>
      );
    }
    return (
      <motion.span
        key="tick-seen"
        initial={{ scale: 0.65, opacity: 0.5 }}
        animate={{ scale: [0.85, 1.18, 1], opacity: 1 }}
        transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
        title="Seen"
        aria-label="Seen"
        className="inline-flex items-center ml-0.5 text-sky-400 drop-shadow-[0_0_6px_rgba(56,189,248,0.6)]"
      >
        <CheckCheck className="w-3.5 h-3.5 stroke-[2.4]" />
      </motion.span>
    );
  };

  const renderReadByStrip = (align: 'start' | 'end') => {
    if (chatScope === 'direct' || !readByMembers || readByMembers.length === 0 || message.callLog) {
      return null;
    }
    const maxVisible = 6;
    const visibleReaders = readByMembers.slice(0, maxVisible);
    const overflowCount = readByMembers.length - visibleReaders.length;
    const seenLabel = `Read by ${readByMembers.map((m) => m.fullName).join(', ')}`;

    return (
      <div
        title={seenLabel}
        aria-label={seenLabel}
        className={`flex items-center ${
          align === 'end' ? 'justify-end' : 'justify-start'
        } gap-1 pt-0.5`}
      >
        <div className="flex items-center -space-x-1">
          {visibleReaders.map((reader) => (
            <div
              key={reader.id}
              title={reader.fullName}
              className={`w-4 h-4 rounded-full overflow-hidden ring-1 ring-[#EAE2FB] dark:ring-[#1E1336] ${getAvatarColorClass(
                reader.avatarColor
              )} text-[8px] font-bold flex items-center justify-center shrink-0 shadow-2xs`}
            >
              {reader.avatarUrl ? (
                <img
                  src={reader.avatarUrl}
                  alt={reader.fullName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                getFirstLetter(reader.fullName)
              )}
            </div>
          ))}
        </div>
        {overflowCount > 0 && (
          <span
            style={{ color: uiPalette.metaMutedText }}
            className="text-[10px] font-semibold tabular-nums"
          >
            +{overflowCount}
          </span>
        )}
      </div>
    );
  };

  if (message.callLog) {
    const isStarted = message.callLog.event === 'started';
    const dur = message.callLog.durationSec;
    const count = message.callLog.participantCount;
    const isVideoMode = message.callLog.mode === 'video';
    const isDmCall = chatScope === 'direct';

    return (
      <motion.div
        id={`msg-${message.id}`}
        initial={{ opacity: 0, y: 6, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="flex items-center justify-center py-1"
      >
        <div
          style={{
            backgroundColor: uiPalette.glassMenuBg,
            borderColor: uiPalette.glassMenuBorder,
            color: uiPalette.metaMutedText,
          }}
          className="inline-flex flex-wrap items-center justify-center gap-1.5 text-xs tabular-nums px-3.5 py-1.5 rounded-xl border backdrop-blur-xl shadow-xs"
        >
          {isVideoMode ? (
            <Video className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
          ) : isStarted ? (
            <Phone className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          ) : (
            <PhoneOff className="w-3.5 h-3.5 opacity-80 shrink-0" />
          )}
          <span className="font-medium">
            {isDmCall
              ? message.content ||
                (isVideoMode ? 'Personal video call' : 'Personal audio call')
              : isStarted
                ? `${message.callLog.actorName} started a group audio call`
                : 'Group audio call ended'}
          </span>
          {!isStarted && typeof dur === 'number' && dur > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{formatAudioTime(dur)}</span>
            </>
          )}
          {!isDmCall && !isStarted && typeof count === 'number' && count > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>{count} joined</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>{formattedTime}</span>
        </div>
      </motion.div>
    );
  }

  if (isAlienNoticeMessage) {
    const cleanNotice = trimmedMessageText.replace('[ALIEN_MODE_NOTICE]', '').trim();
    return (
      <motion.div
        id={`msg-${message.id}`}
        initial={{ opacity: 0, y: 6, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="flex items-center justify-center py-1"
      >
        <div
          style={{
            backgroundColor: uiPalette.glassMenuBg,
            borderColor: uiPalette.glassMenuBorder,
            color: uiPalette.metaMutedText,
          }}
          className="inline-flex items-center justify-center gap-2 text-xs px-3.5 py-1.5 rounded-xl border backdrop-blur-xl shadow-xs"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.85}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-3.5 h-3.5 text-purple-600 dark:text-purple-300 shrink-0"
            aria-hidden="true"
          >
            <path d="M12 2.5C7.3 2.5 4.2 6.1 4.2 10.6c0 4.8 3.6 9.9 7.8 9.9s7.8-5.1 7.8-9.9C19.8 6.1 16.7 2.5 12 2.5Z" />
            <ellipse cx="8.8" cy="11.5" rx="1.9" ry="1.3" transform="rotate(-18 8.8 11.5)" />
            <ellipse cx="15.2" cy="11.5" rx="1.9" ry="1.3" transform="rotate(18 15.2 11.5)" />
            <path d="M10.2 16.1c.6.45 1.2.65 1.8.65s1.2-.2 1.8-.65" />
          </svg>
          <span className="font-medium">{cleanNotice}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formattedTime}</span>
        </div>
      </motion.div>
    );
  }

  if (isOwn) {
    return (
      <motion.article
        id={`msg-${message.id}`}
        initial={{ opacity: 0, y: 10, x: 10, scale: 0.975 }}
        animate={{ opacity: 1, y: 0, x: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 440, damping: 32, mass: 0.8 }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishSwipe}
        onPointerCancel={finishSwipe}
        style={{
          transform: swipeOffsetX ? `translateX(${swipeOffsetX}px)` : undefined,
        }}
        onClick={(e) => {
          if (selectionMode) {
            handleBubbleTap(e);
          }
        }}
        className={`relative flex items-start ${
          selectionMode ? 'justify-between gap-3' : 'justify-end'
        } w-full group touch-pan-y select-none rounded-2xl transition-colors ${
          swipeOffsetX === 0 ? 'transition-transform duration-200' : ''
        } ${
          isVaporizingMessage ? 'vaporize-exit' : ''
        } ${
          isSelected
            ? 'bg-purple-600/14 dark:bg-purple-400/18 px-2.5 py-1.5 -mx-2.5 ring-1 ring-purple-500/45 dark:ring-purple-300/40'
            : ''
        }`}
      >
        {renderSelectCircle()}

        {swipeOffsetX < -8 && (
          <div
            aria-hidden="true"
            className={`absolute right-1 top-1/2 -translate-y-1/2 translate-x-full pl-2 flex items-center pointer-events-none transition-opacity ${
              swipeReady ? 'opacity-100 scale-110' : 'opacity-65'
            }`}
          >
            <span
              className={`w-8 h-8 rounded-full flex items-center justify-center ${
                swipeReady
                  ? 'bg-purple-600 text-white'
                  : 'bg-purple-400/30 text-purple-800 dark:text-purple-200'
              }`}
            >
              <CornerUpLeft className="w-4 h-4" />
            </span>
          </div>
        )}

        <div className="flex flex-col items-end max-w-[82%] md:max-w-[72%] min-w-0 space-y-1.5 ml-auto">
          <div
            style={{ color: uiPalette.metaMutedText }}
            className="flex flex-wrap items-center justify-end gap-1.5 text-xs tabular-nums"
          >
            {message.pinned && (
              <span
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-500/12 border border-amber-500/25 ${
                  justPinned ? 'pin-impact-badge' : ''
                }`}
              >
                <Pin className="w-2.5 h-2.5 pin-banner-tack" />
                <span>Pinned</span>
              </span>
            )}
            <span className="font-semibold" style={{ color: uiPalette.metaNameText }}>
              {renderHighlightedText(message.senderName || 'You', searchQuery)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{formattedTime}</span>
            {renderDmDeliveryTicks()}
            {ephemeralMeta?.mode === 'message' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[11px] font-semibold text-purple-600 dark:text-purple-300">
                  {ephemeralRemainingSec > 0
                    ? `Vaporizes in ${ephemeralRemainingSec}s`
                    : isVaporizingMessage
                      ? 'Vaporizing…'
                      : `Seen timer ${ephemeralMeta.ttlSec}s`}
                </span>
              </>
            )}
            {message.editedAt && (
              <>
                <span aria-hidden="true">·</span>
                <span>Edited</span>
              </>
            )}
            {isBeingEdited && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-amber-600 dark:text-amber-300">
                  Editing…
                </span>
              </>
            )}
            {replyCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onJumpToLatestReply(message.id)}
                  style={{ color: uiPalette.accentText }}
                  className="font-semibold hover:underline cursor-pointer"
                >
                  {replyCount} {replyCount === 1 ? 'reply' : 'replies'}
                </button>
              </>
            )}
          </div>

          <div
            onClick={handleBubbleTap}
            className="flex flex-col items-end max-w-full space-y-1.5 cursor-pointer"
          >
            {renderAttachments(true)}
            {renderPollCard()}
            {renderGameVsCard()}
            {renderPaymentCard()}
            {renderLocationCard()}
            {renderLiveLinkCard()}
            {renderUrlPreviewCard()}

            {(!hideTextBubble || Boolean(message.replyTo)) && (
              <motion.div
                animate={{ scale: isSelected ? 1.01 : 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                style={{
                  backgroundColor: uiPalette.ownBubbleBg,
                  borderColor: uiPalette.ownBubbleBorder,
                  color: uiPalette.ownBubbleText,
                  boxShadow: uiPalette.ownBubbleShadow,
                }}
                className={`relative overflow-hidden w-fit max-w-full break-words px-4 py-2.5 rounded-2xl text-[15px] leading-relaxed whitespace-pre-wrap border backdrop-blur-xl backdrop-saturate-150 space-y-2 transition-all ${
                  isHighlighted ? 'reply-bubble-glitter' : ''
                } ${justPinned ? 'pin-impact-bubble' : ''} ${
                  isSelected
                    ? 'ring-2 ring-purple-500/70 dark:ring-purple-300/70'
                    : isBeingEdited
                      ? 'ring-2 ring-amber-500/80 dark:ring-amber-300/75'
                      : message.pinned
                        ? 'ring-1 ring-amber-400/45 dark:ring-amber-300/35'
                        : ''
                }`}
              >
                {innerGlitterOverlay}
                {renderReplyQuote()}
                {!hideTextBubble && message.content && (
                  <div className="relative z-10">
                    {renderContentWithLinks(message.content, searchQuery, memberNames, true)}
                  </div>
                )}
              </motion.div>
            )}
          </div>

          {renderEmojiReactionPicker('end')}
          {renderReactionBar('end')}

          {/* Icon-only Action Controls below message */}
          <div className="flex items-center justify-end">
            {renderMessageControls('end')}
          </div>

          {renderReadByStrip('end')}
        </div>
      </motion.article>
    );
  }

  return (
    <motion.article
      id={`msg-${message.id}`}
      initial={{ opacity: 0, y: 10, x: -10, scale: 0.975 }}
      animate={{ opacity: 1, y: 0, x: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 440, damping: 32, mass: 0.8 }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishSwipe}
      onPointerCancel={finishSwipe}
      style={{
        transform: swipeOffsetX ? `translateX(${swipeOffsetX}px)` : undefined,
      }}
      onClick={(e) => {
        if (selectionMode) {
          handleBubbleTap(e);
        }
      }}
      className={`relative flex items-start gap-3 w-full group touch-pan-y select-none rounded-2xl transition-colors ${
        swipeOffsetX === 0 ? 'transition-transform duration-200' : ''
      } ${
        isVaporizingMessage ? 'vaporize-exit' : ''
      } ${
        isSelected
          ? 'bg-purple-600/14 dark:bg-purple-400/18 px-2.5 py-1.5 -mx-2.5 ring-1 ring-purple-500/45 dark:ring-purple-300/40'
          : ''
      }`}
    >
      {renderSelectCircle()}

      {swipeOffsetX > 8 && (
        <div
          aria-hidden="true"
          className={`absolute left-1 top-1/2 -translate-y-1/2 -translate-x-full pr-2 flex items-center pointer-events-none transition-opacity ${
            swipeReady ? 'opacity-100 scale-110' : 'opacity-65'
          }`}
        >
          <span
            className={`w-8 h-8 rounded-full flex items-center justify-center ${
              swipeReady
                ? 'bg-purple-600 text-white'
                : 'bg-purple-400/30 text-purple-800 dark:text-purple-200'
            }`}
          >
            <CornerUpLeft className="w-4 h-4" />
          </span>
        </div>
      )}

      <div className="shrink-0 mt-0.5 bg-transparent flex items-center justify-center">
        {isAssistant ? (
          isMrBot ? (
            <button
              type="button"
              onClick={() => setBotProfileOpen(true)}
              aria-label="View MrBot profile"
              title="View MrBot profile"
              className="rounded-full transition-transform hover:scale-105 cursor-pointer"
            >
              <MrBotAvatar size={34} />
            </button>
          ) : (
            <BeepBoopIcon
              size={28}
              variant="plain"
              className="text-purple-700 dark:text-purple-400"
            />
          )
        ) : (() => {
          const activeSenderNote = senderMember ? getActiveMemberNote(senderMember) : undefined;
          const senderGameBadgeId = senderMember?.gameBadgeId;
          if (activeSenderNote && senderMember) {
            return (
              <NoteOrbitAvatar
                name={senderMember.fullName || message.senderName || 'Member'}
                avatarColor={message.senderAvatarColor}
                avatarUrl={senderAvatarUrl || senderMember.avatarUrl}
                note={activeSenderNote}
                fontStyle={senderMember.customStatusFont}
                textColor={senderMember.customStatusColor}
                size="sm"
                bottomRightBadge={
                  senderGameBadgeId ? (
                    <GameBadgeCrest badgeId={senderGameBadgeId} size="chat" />
                  ) : undefined
                }
                onClick={
                  onSelectMemberCustomStatus
                    ? (e) => {
                        e.stopPropagation();
                        onSelectMemberCustomStatus(senderMember);
                      }
                    : undefined
                }
              />
            );
          }
          return (
            <div className="relative shrink-0">
              <div
                className={`w-8 h-8 rounded-full overflow-hidden ${getAvatarColorClass(
                  message.senderAvatarColor
                )} font-semibold text-xs flex items-center justify-center`}
              >
                {senderAvatarUrl ? (
                  <img
                    src={senderAvatarUrl}
                    alt={message.senderName || 'Member'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  getFirstLetter(message.senderName)
                )}
              </div>
              {senderGameBadgeId && (
                <span className="absolute -bottom-1 -right-1 z-30 pointer-events-none flex items-center justify-center">
                  <GameBadgeCrest badgeId={senderGameBadgeId} size="chat" />
                </span>
              )}
            </div>
          );
        })()}
      </div>

      <div className="flex flex-col items-start flex-1 max-w-[85%] md:max-w-[78%] min-w-0 space-y-1.5">
        <div
          style={{ color: uiPalette.metaMutedText }}
          className="flex flex-wrap items-center gap-1.5 text-xs tabular-nums"
        >
          {isMrBot ? (
            <button
              type="button"
              onClick={() => setBotProfileOpen(true)}
              style={{ color: uiPalette.metaNameText }}
              className="font-semibold hover:opacity-80 transition-opacity cursor-pointer"
            >
              {renderHighlightedText(message.senderName || 'MrBot', searchQuery)}
            </button>
          ) : (
            <span className="font-semibold" style={{ color: uiPalette.metaNameText }}>
              {renderHighlightedText(
                isAssistant
                  ? message.senderName || 'BeepBoop'
                  : message.senderName || 'Member',
                searchQuery
              )}
            </span>
          )}
          {isMrBot ? (
            <VerifiedBadge variant="ai" size={16} />
          ) : isAlienMessage ? (
            <VerifiedBadge variant="alien" size={15} />
          ) : isAssistant ? (
            <VerifiedBadge variant="verified" size={14} />
          ) : (
            (senderMember
              ? Boolean(senderMember.verified || senderMember.isFounder || senderMember.isAdmin)
              : Boolean(message.senderVerified)) && (
              <VerifiedBadge
                variant={senderMember?.subscriptionVerified ? 'app' : 'verified'}
                size={14}
              />
            )
          )}
          <span aria-hidden="true">·</span>
          <span>{formattedTime}</span>
          {ephemeralMeta?.mode === 'message' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[11px] font-semibold text-purple-600 dark:text-purple-300">
                {ephemeralRemainingSec > 0
                  ? `Vaporizes in ${ephemeralRemainingSec}s`
                  : isVaporizingMessage
                    ? 'Vaporizing…'
                    : `Seen timer ${ephemeralMeta.ttlSec}s`}
              </span>
            </>
          )}
          {message.editedAt && (
            <>
              <span aria-hidden="true">·</span>
              <span>Edited</span>
            </>
          )}
          {message.pinned && (
            <>
              <span aria-hidden="true">·</span>
              <span
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-500/12 border border-amber-500/25 ${
                  justPinned ? 'pin-impact-badge' : ''
                }`}
              >
                <Pin className="w-2.5 h-2.5 pin-banner-tack" />
                <span>Pinned</span>
              </span>
            </>
          )}
          {replyCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onJumpToLatestReply(message.id)}
                style={{ color: uiPalette.accentText }}
                className="font-semibold hover:underline cursor-pointer"
              >
                {replyCount} {replyCount === 1 ? 'reply' : 'replies'}
              </button>
            </>
          )}
        </div>

        <div
          onClick={handleBubbleTap}
          className="flex flex-col items-start w-full max-w-full space-y-1.5 cursor-pointer"
        >
          {renderAttachments(false)}
          {renderPollCard()}
          {renderGameVsCard()}
          {renderAlienEventCard()}
          {renderPaymentCard()}
          {renderLocationCard()}
          {renderLiveLinkCard()}
          {renderUrlPreviewCard()}

          {((!hideTextBubble && Boolean(message.content)) ||
            Boolean(message.replyTo) ||
            Boolean(message.chart) ||
            Boolean(message.botProposal) ||
            isAssistant) && (() => {
            const botTheme = isMrBot
              ? getBotBubbleThemeClasses(message.botStyle)
              : null;
            const textSizeFontClass = botTheme?.fontClass
              ? botTheme.fontClass.includes('text-')
                ? botTheme.fontClass
                : `text-sm leading-relaxed ${botTheme.fontClass}`
              : 'text-sm leading-relaxed';
            const proposal = message.botProposal;
            const bubbleStyle = botTheme
              ? botTheme.bubbleInlineStyle
              : {
                  backgroundColor: uiPalette.peerBubbleBg,
                  borderColor: uiPalette.peerBubbleBorder,
                  color: uiPalette.peerBubbleText,
                  boxShadow: uiPalette.peerBubbleShadow,
                };

            return (
              <motion.div
                animate={{ scale: isSelected ? 1.01 : 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                style={bubbleStyle}
                className={`relative overflow-hidden ${
                  message.chart || proposal ? 'w-full' : 'w-fit max-w-full'
                } break-words rounded-2xl px-4 py-2.5 border backdrop-blur-xl backdrop-saturate-150 ${
                  botTheme ? `${botTheme.bubbleClass}` : ''
                } ${textSizeFontClass} whitespace-pre-wrap space-y-2 transition-all ${
                  isHighlighted ? 'reply-bubble-glitter' : ''
                } ${justPinned ? 'pin-impact-bubble' : ''} ${
                  isSelected
                    ? 'ring-2 ring-purple-500/70 dark:ring-purple-300/70'
                    : message.pinned
                      ? 'ring-1 ring-amber-400/45 dark:ring-amber-300/35'
                      : ''
                }`}
              >
                {innerGlitterOverlay}
                {renderReplyQuote()}
                {!hideTextBubble && visibleContent && (
                  <div
                    style={botTheme?.textInlineStyle}
                    className={`relative z-10 ${botTheme?.textClass || ''}`}
                  >
                    {renderContentWithLinks(visibleContent, searchQuery, memberNames, false)}
                  </div>
                )}
                {message.chart && <BotChartCard chart={message.chart} />}
                {proposal && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="relative z-10 mt-2 rounded-xl border border-purple-500/35 dark:border-purple-300/25 bg-white/75 dark:bg-[#1E1238]/85 p-3 space-y-2 text-[#210F3F] dark:text-purple-100 whitespace-normal font-sans text-xs shadow-2xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-bold text-purple-800 dark:text-purple-200">
                        <Sparkles className="w-3.5 h-3.5 text-purple-600 dark:text-purple-300 shrink-0" />
                        <span>@MrBot Upgrade Request</span>
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                          proposal.status === 'approved'
                            ? 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-300'
                            : proposal.status === 'rejected'
                              ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                              : 'bg-amber-500/20 text-amber-800 dark:text-amber-200'
                        }`}
                      >
                        {proposal.status === 'approved'
                          ? 'Approved'
                          : proposal.status === 'rejected'
                            ? 'Declined'
                            : 'Founder Approval'}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="font-semibold text-[13px] text-[#190A33] dark:text-white">
                        {proposal.title}
                      </div>
                      <p className="text-[11.5px] leading-relaxed text-[#382163] dark:text-purple-200/90">
                        {proposal.description}
                      </p>
                      {proposal.guidelineText && (
                        <div className="px-2.5 py-1.5 rounded-lg bg-purple-500/10 border border-purple-400/20 text-[11px] font-medium text-purple-900 dark:text-purple-200">
                          Rule / Behavior: “{proposal.guidelineText}”
                        </div>
                      )}
                    </div>

                    {proposal.status === 'pending' && canFounderModerate && onResolveBotProposal ? (
                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onResolveBotProposal(message, 'rejected')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-red-700 dark:text-red-300 hover:bg-red-500/15 border border-red-400/30 transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Decline</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onResolveBotProposal(message, 'approved')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                      </div>
                    ) : proposal.status === 'pending' ? (
                      <div className="text-[10.5px] text-purple-800/75 dark:text-purple-200/70 italic">
                        Only the Community Founder can approve or decline @MrBot changes.
                      </div>
                    ) : proposal.resolvedByName ? (
                      <div className="text-[10.5px] text-purple-800/75 dark:text-purple-200/70">
                        {proposal.status === 'approved' ? 'Approved' : 'Declined'} by{' '}
                        {proposal.resolvedByName}
                      </div>
                    ) : null}
                  </div>
                )}
              </motion.div>
            );
          })()}
        </div>

        {renderEmojiReactionPicker('start')}
        {renderReactionBar('start')}

        <div className="flex flex-wrap items-center justify-start">
          {renderMessageControls('start')}
        </div>

        {renderReadByStrip('start')}
      </div>

      {isMrBot && botProfileOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#140B27]/65 backdrop-blur-xs"
          onClick={() => setBotProfileOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="MrBot Profile"
            className="w-full max-w-sm rounded-2xl border border-purple-400/40 dark:border-purple-300/25 bg-[#EAE2FB] dark:bg-[#291A48] p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <MrBotAvatar size={52} />
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-base font-semibold text-[#210F3F] dark:text-white truncate">
                      MrBot
                    </h3>
                    <VerifiedBadge variant="ai" size={17} />
                  </div>
                  <p className="text-xs font-medium text-purple-700 dark:text-purple-300">
                    {message.senderRoleTitle || 'Verified AI Assistant'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setBotProfileOpen(false)}
                aria-label="Close MrBot profile"
                className="p-1.5 rounded-lg text-purple-700 dark:text-purple-300 hover:bg-purple-300/45 dark:hover:bg-white/10 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl border border-purple-400/30 dark:border-purple-300/15 bg-[#DFD2F7] dark:bg-[#312056] space-y-2 text-xs text-[#2B174D] dark:text-purple-100 leading-relaxed">
              <p>
                Official BeepBoop AI companion. Chats naturally like a teammate, analyzes live group activity with charts, and runs moderation tools (strictly respecting Community Founder protection).
              </p>
              <div className="pt-1 border-t border-purple-400/25 dark:border-purple-300/15 flex items-center justify-between text-[11px] text-purple-800 dark:text-purple-200/85">
                <span>Command</span>
                <span className="font-mono font-semibold">@MrBot</span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-purple-800 dark:text-purple-200/85">
                <span>Access</span>
                <span className="font-medium">Verified Profiles</span>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </motion.article>
  );
};
