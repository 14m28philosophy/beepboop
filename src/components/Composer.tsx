import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUp,
  Clock,
  CornerUpLeft,
  Eye,
  FileText,
  Film,
  Image as ImageIcon,
  IndianRupee,
  MapPin,
  Mic,
  MicOff,
  Paperclip,
  Phone,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  Attachment,
  AvailabilityStatus,
  ChatMessage,
  LocationMetadata,
} from '../types/chat';
import { findMemberMentionRanges } from '../utils/mentions';

interface ComposerProps {
  input: string;
  onInputChange: (val: string) => void;
  attachments: Attachment[];
  onAddAttachments: (files: FileList | null) => void;
  onRemoveAttachment: (id: string) => void;
  attachedLocation?: LocationMetadata | null;
  onRemoveAttachedLocation?: () => void;
  onOpenLocationPage?: () => void;
  onOpenPaymentPage?: () => void;
  replyingTo: ChatMessage | null;
  onCancelReply: () => void;
  isModerating: boolean;
  isRecordingVoice: boolean;
  voiceDurationSec: number;
  onStartVoiceRecording: () => void;
  onStopAndSendVoiceRecording: () => void;
  onCancelVoiceRecording: () => void;
  inCall?: boolean;
  callActive?: boolean;
  isConnectingCall?: boolean;
  isMuted?: boolean;
  mutedUntil?: number | null;
  muteLabel?: string | null;
  muteReason?: string | null;
  onCallClick: () => void;
  onSend: (attachedLocation?: LocationMetadata) => void;
  onPreviewDocument: (attachment: Attachment) => void;
  onPreviewMedia: (attachment: Attachment) => void;
  canUseBot?: boolean;
  botMode?: boolean;
  onToggleBotMode?: () => void;
  memberNames?: string[];
  memberStatusByName?: Record<string, AvailabilityStatus>;
}

function formatMuteCountdown(targetMs: number, nowMs: number): string {
  const diffSec = Math.max(0, Math.ceil((targetMs - nowMs) / 1000));
  if (diffSec <= 0) return '0s';
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;

  if (days > 0) return `${days}d ${hours}h ${mins}m ${secs}s`;
  if (hours > 0) return `${hours}h ${mins}m ${secs}s`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function getReplySnippet(msg: ChatMessage): string {
  if (msg.content.trim()) return msg.content.trim();
  const firstAtt = msg.attachments?.[0];
  if (!firstAtt) return 'Message';
  if (firstAtt.kind === 'image') return `Photo · ${firstAtt.name}`;
  if (firstAtt.kind === 'video') return `Video · ${firstAtt.name}`;
  if (firstAtt.kind === 'audio') return 'Voice message';
  return `Document · ${firstAtt.name}`;
}

export const Composer: React.FC<ComposerProps> = ({
  input,
  onInputChange,
  attachments,
  onAddAttachments,
  onRemoveAttachment,
  attachedLocation = null,
  onRemoveAttachedLocation,
  onOpenLocationPage,
  onOpenPaymentPage,
  replyingTo,
  onCancelReply,
  isModerating,
  isRecordingVoice,
  voiceDurationSec,
  onStartVoiceRecording,
  onStopAndSendVoiceRecording,
  onCancelVoiceRecording,
  inCall = false,
  callActive = false,
  isConnectingCall = false,
  isMuted = false,
  mutedUntil = null,
  muteLabel = null,
  muteReason = null,
  onCallClick,
  onSend,
  onPreviewDocument,
  onPreviewMedia,
  canUseBot = false,
  botMode = false,
  onToggleBotMode,
  memberNames = [],
  memberStatusByName = {},
}) => {
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const filesInputRef = useRef<HTMLInputElement>(null);
  const attachMenuRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightBackdropRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const mentionRanges = useMemo(
    () => findMemberMentionRanges(input, memberNames),
    [input, memberNames]
  );

  const mentionedStatusHint = useMemo(() => {
    for (const range of mentionRanges) {
      const status = memberStatusByName[range.matchedName.toLowerCase()];
      if (status === 'dnd') {
        return {
          name: range.matchedName,
          status: 'dnd' as const,
          text: `${range.matchedName} is on Do Not Disturb — alerts are silenced`,
        };
      }
      if (status === 'focusing') {
        return {
          name: range.matchedName,
          status: 'focusing' as const,
          text: `${range.matchedName} is Focusing — replies may be delayed`,
        };
      }
    }
    return null;
  }, [mentionRanges, memberStatusByName]);

  const renderedLiveHighlight = useMemo(() => {
    if (mentionRanges.length === 0) return null;
    const nodes: React.ReactNode[] = [];
    let cursor = 0;
    mentionRanges.forEach((range, idx) => {
      if (range.start > cursor) {
        nodes.push(
          <React.Fragment key={`t_${idx}`}>
            {input.slice(cursor, range.start)}
          </React.Fragment>
        );
      }
      nodes.push(
        <span
          key={`m_${idx}`}
          className="text-[#6D28D9] dark:text-[#C4B5FD] bg-purple-600/20 dark:bg-purple-400/30 rounded-[4px]"
        >
          {input.slice(range.start, range.end)}
        </span>
      );
      cursor = range.end;
    });
    if (cursor < input.length) {
      nodes.push(<React.Fragment key="t_end">{input.slice(cursor)}</React.Fragment>);
    }
    if (input.endsWith('\n')) {
      nodes.push(<React.Fragment key="t_nl"> </React.Fragment>);
    }
    return nodes;
  }, [input, mentionRanges]);

  useEffect(() => {
    if (!attachMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (attachMenuRef.current && !attachMenuRef.current.contains(e.target as Node)) {
        setAttachMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAttachMenuOpen(false);
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [attachMenuOpen]);

  useEffect(() => {
    if (!isMuted || typeof mutedUntil !== 'number') return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isMuted, mutedUntil]);

  const isActiveMute = Boolean(
    isMuted && (mutedUntil == null || nowMs < mutedUntil)
  );

  const hasMediaOrLocation = attachments.length > 0 || Boolean(attachedLocation);
  const showBotToggle = canUseBot && !hasMediaOrLocation;
  const activeBotMode = Boolean(botMode && canUseBot && !hasMediaOrLocation);

  const hasContentToSend =
    input.trim().length > 0 || attachments.length > 0 || Boolean(attachedLocation);
  const isReplyingToAi = replyingTo?.role === 'assistant';
  const disableVoiceComposer = Boolean(activeBotMode || isReplyingToAi);

  const handleTriggerSend = () => {
    if (isModerating || !hasContentToSend) return;
    onSend(attachedLocation || undefined);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleTriggerSend();
    } else if (e.key === 'Escape' && replyingTo) {
      e.preventDefault();
      onCancelReply();
    }
  };

  if (isActiveMute) {
    const countdown =
      typeof mutedUntil === 'number'
        ? formatMuteCountdown(mutedUntil, nowMs)
        : null;

    return (
      <div className="relative z-20 w-full max-w-4xl mx-auto px-4 sm:px-6 pb-4 pt-2">
        <div
          role="status"
          className="rounded-2xl border border-white/55 dark:border-purple-200/20 bg-white/30 dark:bg-[#22143E]/40 backdrop-blur-2xl backdrop-saturate-150 px-4 py-3.5 shadow-[0_8px_32px_-8px_rgba(91,33,182,0.18)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
              <MicOff className="w-4 h-4" />
            </span>
            <div className="min-w-0 space-y-0.5">
              <div className="text-xs sm:text-sm font-semibold text-[#210F3F] dark:text-white">
                Muted for Chat &amp; Voice Calls
              </div>
              <div className="text-xs text-[#442874] dark:text-purple-200/85">
                {countdown
                  ? `Time remaining: ${countdown}${muteLabel ? ` (${muteLabel})` : ''}`
                  : 'Muted until unmuted by the Founder or a verified member.'}
              </div>
              <div className="text-[11px] text-purple-700/80 dark:text-purple-300/75">
                {muteReason ? `${muteReason} · ` : ''}
                You can join calls to listen, while your microphone stays muted.
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {countdown && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-purple-400/35 dark:border-purple-300/20 bg-[#DDD0F6] dark:bg-[#34225B] font-mono text-xs font-bold text-[#210F3F] dark:text-white tabular-nums">
                <Clock className="w-3.5 h-3.5 text-purple-700 dark:text-purple-300" />
                <span>{countdown}</span>
              </span>
            )}
            {(inCall || callActive) && (
              <button
                type="button"
                disabled={isConnectingCall}
                onClick={onCallClick}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>{inCall ? 'In Call' : 'Listen in Call'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={attachMenuRef}
      className="relative z-20 w-full max-w-4xl mx-auto px-4 sm:px-6 pb-4 pt-2"
    >
      {/* Custom BeepBoop Attachment Chooser Popup (Picture / Video / Files) */}
      <AnimatePresence>
        {attachMenuOpen && !activeBotMode && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            role="menu"
            aria-label="Choose attachment type"
            className="absolute left-4 sm:left-6 bottom-16 z-40 w-60 rounded-2xl border border-purple-400/45 dark:border-purple-300/25 bg-[#F2ECFE]/95 dark:bg-[#271847]/95 backdrop-blur-2xl shadow-2xl p-2 space-y-1"
          >
            <div className="flex items-center justify-between px-2.5 py-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-purple-800 dark:text-purple-200">
                Attach Media &amp; Files
              </span>
              <button
                type="button"
                onClick={() => setAttachMenuOpen(false)}
                aria-label="Close attachment menu"
                className="p-0.5 rounded-lg text-purple-700 dark:text-purple-300 hover:bg-purple-300/40 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setAttachMenuOpen(false);
                imageInputRef.current?.click();
              }}
              className="w-full flex items-center gap-3 px-2.5 py-2 rounded-xl hover:bg-purple-500/15 dark:hover:bg-purple-500/25 transition-colors text-left cursor-pointer"
            >
              <span className="w-8 h-8 rounded-xl bg-purple-600/15 dark:bg-purple-400/20 text-purple-700 dark:text-purple-300 flex items-center justify-center shrink-0">
                <ImageIcon className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#210F3F] dark:text-white">
                  Picture
                </div>
                <div className="text-[10px] text-[#442874] dark:text-purple-200/75">
                  Photos, screenshots &amp; images
                </div>
              </div>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setAttachMenuOpen(false);
                videoInputRef.current?.click();
              }}
              className="w-full flex items-center gap-3 px-2.5 py-2 rounded-xl hover:bg-purple-500/15 dark:hover:bg-purple-500/25 transition-colors text-left cursor-pointer"
            >
              <span className="w-8 h-8 rounded-xl bg-violet-600/15 dark:bg-violet-400/20 text-violet-700 dark:text-violet-300 flex items-center justify-center shrink-0">
                <Film className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#210F3F] dark:text-white">
                  Video
                </div>
                <div className="text-[10px] text-[#442874] dark:text-purple-200/75">
                  Short clips &amp; recordings
                </div>
              </div>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setAttachMenuOpen(false);
                filesInputRef.current?.click();
              }}
              className="w-full flex items-center gap-3 px-2.5 py-2 rounded-xl hover:bg-purple-500/15 dark:hover:bg-purple-500/25 transition-colors text-left cursor-pointer"
            >
              <span className="w-8 h-8 rounded-xl bg-emerald-500/15 dark:bg-emerald-400/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#210F3F] dark:text-white">
                  Files
                </div>
                <div className="text-[10px] text-[#442874] dark:text-purple-200/75">
                  Documents, code, audio &amp; text
                </div>
              </div>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          onAddAttachments(e.dataTransfer.files);
        }}
        className={`relative rounded-2xl border transition-all duration-300 backdrop-blur-2xl backdrop-saturate-150 overflow-hidden ${
          isDragging
            ? 'border-purple-400 ring-2 ring-purple-400/35 bg-white/44 dark:bg-[#312058]/52 shadow-[0_10px_34px_-8px_rgba(124,58,237,0.28)]'
            : activeBotMode
              ? 'border-purple-500/60 dark:border-purple-300/45 ring-2 ring-purple-500/20 bg-white/34 dark:bg-[#2B1B4F]/42 shadow-[0_8px_32px_-6px_rgba(124,58,237,0.24)]'
              : 'border-white/55 dark:border-purple-200/20 bg-white/26 dark:bg-[#231542]/36 shadow-[0_8px_32px_-8px_rgba(91,33,182,0.18)]'
        }`}
      >
        {/* Top-right @MrBot Toggle (Smoothly slides into right corner when attaching files/location) */}
        {canUseBot && (
          <div className="absolute top-2.5 right-3.5 z-10 overflow-hidden">
            <AnimatePresence initial={false}>
              {showBotToggle && (
                <motion.button
                  key="mrbot-toggle"
                  type="button"
                  initial={{ x: 28, opacity: 0, scale: 0.78 }}
                  animate={{ x: 0, opacity: 1, scale: 1 }}
                  exit={{ x: 28, opacity: 0, scale: 0.78 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  onClick={() => {
                    onToggleBotMode?.();
                    textareaRef.current?.focus();
                  }}
                  aria-pressed={activeBotMode}
                  title={
                    activeBotMode
                      ? '@MrBot active — messages go directly to @MrBot (click to turn off)'
                      : 'Select @MrBot to send text commands directly to the community AI'
                  }
                  className={`block text-xs tracking-tight transition-colors whitespace-nowrap shrink-0 cursor-pointer bg-transparent border-0 p-0 ${
                    activeBotMode
                      ? 'font-bold text-purple-700 dark:text-purple-300 underline decoration-purple-500/80 underline-offset-4'
                      : 'font-semibold text-purple-800/75 dark:text-purple-200/75 hover:text-purple-950 dark:hover:text-white'
                  }`}
                >
                  @MrBot
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* Reply Preview Strip */}
        {replyingTo && (
          <div
            className={`mx-3.5 mt-3 px-3 py-2 rounded-xl border border-white/50 dark:border-purple-300/20 bg-white/35 dark:bg-[#34235B]/45 backdrop-blur-md flex items-center justify-between gap-3 ${
              showBotToggle ? 'mr-20' : ''
            }`}
          >
            <div className="flex items-start gap-2 min-w-0">
              <CornerUpLeft className="w-3.5 h-3.5 text-purple-700 dark:text-purple-300 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-purple-800 dark:text-purple-200 truncate">
                  Replying to{' '}
                  {replyingTo.role === 'assistant'
                    ? replyingTo.senderName || 'BeepBoop'
                    : replyingTo.senderName || 'You'}
                </div>
                <div className="text-xs text-[#442874] dark:text-purple-200/85 truncate">
                  {getReplySnippet(replyingTo)}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onCancelReply}
              aria-label="Cancel reply"
              className="p-1 rounded-lg text-purple-700 dark:text-purple-300 hover:bg-purple-300/50 dark:hover:bg-purple-500/25 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Attachments Preview */}
        {attachments.length > 0 && (
          <div className="px-3.5 pt-3 flex flex-wrap gap-2">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="relative group flex items-center gap-2 p-1.5 pr-2 rounded-xl border border-white/50 dark:border-purple-300/20 bg-white/38 dark:bg-[#332258]/48 backdrop-blur-md"
              >
                {att.kind === 'image' ? (
                  <button
                    type="button"
                    onClick={() => onPreviewMedia(att)}
                    title={`Preview ${att.name}`}
                    className="w-10 h-10 rounded-lg overflow-hidden cursor-pointer shrink-0"
                  >
                    <img
                      src={att.dataUrl}
                      alt={att.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ) : att.kind === 'video' ? (
                  <button
                    type="button"
                    onClick={() => onPreviewMedia(att)}
                    title={`Preview ${att.name}`}
                    className="w-10 h-10 rounded-lg bg-purple-400/25 dark:bg-purple-500/25 text-purple-800 dark:text-purple-100 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    <Film className="w-4 h-4" />
                  </button>
                ) : att.kind === 'audio' ? (
                  <div className="w-10 h-10 rounded-lg bg-purple-400/25 dark:bg-purple-500/25 text-purple-800 dark:text-purple-100 flex items-center justify-center shrink-0">
                    <Volume2 className="w-4 h-4" />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onPreviewDocument(att)}
                    title={`Preview ${att.name}`}
                    className="w-10 h-10 rounded-lg bg-purple-400/25 dark:bg-purple-500/25 hover:bg-purple-400/40 text-purple-800 dark:text-purple-100 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    <FileText className="w-4 h-4" />
                  </button>
                )}
                <div className="max-w-[140px]">
                  <button
                    type="button"
                    onClick={() => {
                      if (att.kind === 'text') onPreviewDocument(att);
                      else if (att.kind === 'image' || att.kind === 'video') {
                        onPreviewMedia(att);
                      }
                    }}
                    className="text-left group/name cursor-pointer block w-full"
                  >
                    <div className="text-xs font-medium text-[#210F3F] dark:text-purple-100 truncate">
                      {att.name}
                    </div>
                    <div className="text-[10px] text-purple-700 dark:text-purple-300 tabular-nums inline-flex items-center gap-1">
                      <span>{Math.max(1, Math.round(att.size / 1024))} KB</span>
                      {(att.kind === 'text' ||
                        att.kind === 'image' ||
                        att.kind === 'video') && (
                        <>
                          <span aria-hidden="true">·</span>
                          <Eye className="w-2.5 h-2.5" />
                          <span>Preview</span>
                        </>
                      )}
                    </div>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveAttachment(att.id)}
                  aria-label={`Remove ${att.name}`}
                  className="p-1 rounded-full text-purple-600 dark:text-purple-300 hover:text-red-500 hover:bg-purple-300/40 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Attached Location Preview Strip */}
        {attachedLocation && (
          <div className="mx-3.5 mt-2.5 px-3 py-2 rounded-xl border border-red-500/35 dark:border-red-400/25 bg-red-500/10 dark:bg-red-950/25 flex items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-red-500/20 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#210F3F] dark:text-white truncate">
                  {attachedLocation.name || 'Selected Location'}
                </div>
                {attachedLocation.address && (
                  <div className="text-[11px] text-[#442874] dark:text-purple-200/80 truncate">
                    {attachedLocation.address}
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onOpenLocationPage?.()}
                className="text-[11px] font-semibold text-purple-700 dark:text-purple-300 hover:underline cursor-pointer"
              >
                Change
              </button>
              <button
                type="button"
                onClick={() => onRemoveAttachedLocation?.()}
                aria-label="Remove attached location"
                className="p-1 rounded-full text-purple-600 dark:text-purple-300 hover:text-red-500 hover:bg-purple-300/40 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Subtle DND / Focusing Whisper when @mentioning a member */}
        {mentionedStatusHint && (
          <div className="px-4 pt-2 flex items-center gap-1.5 text-[11px] font-medium">
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                mentionedStatusHint.status === 'dnd' ? 'bg-rose-500' : 'bg-amber-400'
              }`}
            />
            <span
              className={
                mentionedStatusHint.status === 'dnd'
                  ? 'text-rose-700 dark:text-rose-300'
                  : 'text-amber-700 dark:text-amber-300'
              }
            >
              {mentionedStatusHint.text}
            </span>
          </div>
        )}

        {/* Textarea or Active Voice Recording Strip */}
        {isRecordingVoice && !disableVoiceComposer ? (
          <div
            className={`px-4 pt-3.5 pb-2.5 flex items-center justify-between gap-3 ${
              showBotToggle ? 'pr-20' : ''
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse shrink-0" />
              <span className="text-sm font-medium text-[#210F3F] dark:text-purple-50 truncate">
                Recording voice message…
              </span>
              <span className="font-mono text-xs font-semibold text-purple-700 dark:text-purple-200 tabular-nums shrink-0">
                {formatDuration(voiceDurationSec)}
              </span>
            </div>

            <button
              type="button"
              onClick={onCancelVoiceRecording}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium text-red-600 dark:text-red-300 hover:bg-red-500/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Discard</span>
            </button>
          </div>
        ) : (
          <div className={`px-4 pt-3 pb-2 ${showBotToggle ? 'pr-20' : ''}`}>
            <div className="relative">
              {mentionRanges.length > 0 && (
                <div
                  ref={highlightBackdropRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap break-words text-[15px] leading-relaxed text-[#210F3F] dark:text-purple-50 select-none"
                >
                  {renderedLiveHighlight}
                </div>
              )}
              <textarea
                ref={textareaRef}
                rows={2}
                value={input}
                onChange={(e) => onInputChange(e.target.value)}
                onScroll={() => {
                  if (highlightBackdropRef.current && textareaRef.current) {
                    highlightBackdropRef.current.scrollTop = textareaRef.current.scrollTop;
                  }
                }}
                onKeyDown={handleKeyDown}
                placeholder={
                  activeBotMode
                    ? 'Ask @MrBot anything (e.g. make a graph of who talked most)…'
                    : 'Type your message'
                }
                className={`relative z-10 block w-full resize-none bg-transparent text-[15px] leading-relaxed placeholder:text-purple-800/60 dark:placeholder:text-purple-200/60 outline-none max-h-48 ${
                  mentionRanges.length > 0
                    ? 'text-transparent caret-[#210F3F] dark:caret-purple-100 selection:bg-purple-500/25'
                    : 'text-[#210F3F] dark:text-purple-50'
                }`}
              />
            </div>
          </div>
        )}

        {/* Bottom Action Row */}
        <div className="px-3.5 pb-3 pt-1 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-hidden py-0.5 min-w-0">
            <input
              ref={imageInputRef}
              type="file"
              multiple
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                onAddAttachments(e.target.files);
                e.target.value = '';
              }}
            />
            <input
              ref={videoInputRef}
              type="file"
              multiple
              accept="video/*"
              className="hidden"
              onChange={(e) => {
                onAddAttachments(e.target.files);
                e.target.value = '';
              }}
            />
            <input
              ref={filesInputRef}
              type="file"
              multiple
              accept="audio/*,.txt,.md,.csv,.json,.js,.ts,.tsx,.py,.html,.css,.pdf,.doc,.docx"
              className="hidden"
              onChange={(e) => {
                onAddAttachments(e.target.files);
                e.target.value = '';
              }}
            />

            <AnimatePresence initial={false}>
              {!activeBotMode && (
                <>
                  <motion.button
                    key="composer-attach"
                    type="button"
                    initial={{ x: -24, opacity: 0, scale: 0.72 }}
                    animate={{
                      x: 0,
                      opacity: 1,
                      scale: 1,
                      transition: { duration: 0.22, delay: 0.12, ease: [0.22, 1, 0.36, 1] },
                    }}
                    exit={{
                      x: -24,
                      opacity: 0,
                      scale: 0.72,
                      transition: { duration: 0.16, delay: 0, ease: [0.4, 0, 1, 1] },
                    }}
                    disabled={isRecordingVoice && !disableVoiceComposer}
                    onClick={() => setAttachMenuOpen((prev) => !prev)}
                    aria-expanded={attachMenuOpen}
                    aria-haspopup="menu"
                    title="Attach picture, video, or files"
                    aria-label="Attach picture, video, or files"
                    className={`p-2 rounded-xl transition-colors shrink-0 cursor-pointer disabled:opacity-40 ${
                      attachMenuOpen
                        ? 'bg-purple-600/20 text-purple-900 dark:bg-purple-400/25 dark:text-white'
                        : 'text-[#2B174D] dark:text-purple-200 hover:text-[#210F3F] dark:hover:text-white hover:bg-purple-300/45 dark:hover:bg-purple-500/20'
                    }`}
                  >
                    <Paperclip className="w-4 h-4" />
                  </motion.button>

                  <motion.button
                    key="composer-call"
                    type="button"
                    initial={{ x: -24, opacity: 0, scale: 0.72 }}
                    animate={{
                      x: 0,
                      opacity: 1,
                      scale: 1,
                      transition: { duration: 0.22, delay: 0.08, ease: [0.22, 1, 0.36, 1] },
                    }}
                    exit={{
                      x: -24,
                      opacity: 0,
                      scale: 0.72,
                      transition: { duration: 0.16, delay: 0.045, ease: [0.4, 0, 1, 1] },
                    }}
                    disabled={isConnectingCall}
                    onClick={onCallClick}
                    aria-label={
                      inCall
                        ? 'Return to active audio call'
                        : callActive
                          ? 'Join active audio call'
                          : 'Start group audio call'
                    }
                    title={
                      inCall
                        ? 'Open Call Room'
                        : callActive
                          ? 'Join live audio call'
                          : 'Start group audio call'
                    }
                    className={`p-2 rounded-xl transition-colors shrink-0 cursor-pointer ${
                      inCall || callActive
                        ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                        : 'text-[#2B174D] dark:text-purple-200 hover:text-[#210F3F] dark:hover:text-white hover:bg-purple-300/45 dark:hover:bg-purple-500/20'
                    }`}
                  >
                    <Phone className="w-4 h-4" />
                  </motion.button>

                  <motion.button
                    key="composer-payment"
                    type="button"
                    initial={{ x: -24, opacity: 0, scale: 0.72 }}
                    animate={{
                      x: 0,
                      opacity: 1,
                      scale: 1,
                      transition: { duration: 0.22, delay: 0.04, ease: [0.22, 1, 0.36, 1] },
                    }}
                    exit={{
                      x: -24,
                      opacity: 0,
                      scale: 0.72,
                      transition: { duration: 0.16, delay: 0.09, ease: [0.4, 0, 1, 1] },
                    }}
                    disabled={isRecordingVoice && !disableVoiceComposer}
                    onClick={() => onOpenPaymentPage?.()}
                    aria-label="Send Community Payment (₹)"
                    title="Community Payment (₹)"
                    className="p-2 rounded-xl text-[#2B174D] dark:text-purple-200 hover:text-[#210F3F] dark:hover:text-white hover:bg-purple-300/45 dark:hover:bg-purple-500/20 disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
                  >
                    <IndianRupee className="w-4 h-4" />
                  </motion.button>

                  <motion.button
                    key="composer-location"
                    type="button"
                    initial={{ x: -24, opacity: 0, scale: 0.72 }}
                    animate={{
                      x: 0,
                      opacity: 1,
                      scale: 1,
                      transition: { duration: 0.22, delay: 0, ease: [0.22, 1, 0.36, 1] },
                    }}
                    exit={{
                      x: -24,
                      opacity: 0,
                      scale: 0.72,
                      transition: { duration: 0.16, delay: 0.135, ease: [0.4, 0, 1, 1] },
                    }}
                    disabled={isRecordingVoice && !disableVoiceComposer}
                    onClick={() => onOpenLocationPage?.()}
                    aria-label="Share Location via Google Maps"
                    title="Share Location via Google Maps"
                    className="p-2 rounded-xl text-[#2B174D] dark:text-purple-200 hover:text-[#210F3F] dark:hover:text-white hover:bg-purple-300/45 dark:hover:bg-purple-500/20 disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
                  >
                    <MapPin className="w-4 h-4" />
                  </motion.button>
                </>
              )}
            </AnimatePresence>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isRecordingVoice && !disableVoiceComposer ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={onStopAndSendVoiceRecording}
                aria-label="Send voice message"
                title="Send voice message"
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl transition-colors cursor-pointer bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:text-white dark:hover:bg-purple-400 shadow-xs"
              >
                <ArrowUp className="w-4 h-4" />
              </motion.button>
            ) : hasContentToSend || disableVoiceComposer ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                disabled={isModerating || !hasContentToSend}
                onClick={handleTriggerSend}
                aria-label={
                  activeBotMode
                    ? 'Send message to @MrBot'
                    : isReplyingToAi
                      ? 'Send reply to AI'
                      : 'Send message'
                }
                title={
                  activeBotMode
                    ? 'Send message to @MrBot'
                    : isReplyingToAi
                      ? 'Send reply to AI'
                      : 'Send message'
                }
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:text-white dark:hover:bg-purple-400 shadow-xs"
              >
                <ArrowUp className="w-4 h-4" />
              </motion.button>
            ) : (
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                disabled={isModerating}
                onClick={onStartVoiceRecording}
                aria-label="Record voice message"
                title="Record voice message"
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl transition-colors disabled:opacity-35 cursor-pointer bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:text-white dark:hover:bg-purple-400 shadow-xs"
              >
                <Mic className="w-4 h-4" />
              </motion.button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
