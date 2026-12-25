import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUp,
  BarChart3,
  Clock,
  CornerUpLeft,
  Eye,
  FileText,
  Film,
  Image as ImageIcon,
  Images,
  IndianRupee,
  Loader2,
  Lock,
  MapPin,
  Mic,
  MicOff,
  Paperclip,
  Pencil,
  Phone,
  RotateCw,
  Trash2,
  Unlock,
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
import { formatVideoDuration } from '../utils/localVideoVault';
import { getChatThemeComposerPalette } from '../utils/chatThemes';
import { GameWorldIcon } from './GameWorldIcon';

interface ComposerProps {
  input: string;
  onInputChange: (val: string) => void;
  attachments: Attachment[];
  onAddAttachments: (files: FileList | File[] | null) => void | Promise<void>;
  onRemoveAttachment: (id: string) => void;
  attachedLocation?: LocationMetadata | null;
  onRemoveAttachedLocation?: () => void;
  onOpenLocationPage?: () => void;
  onOpenPaymentPage?: () => void;
  onOpenPollModal?: () => void;
  replyingTo: ChatMessage | null;
  onCancelReply: () => void;
  editingMessage?: ChatMessage | null;
  onCancelEdit?: () => void;
  onSaveEdit?: (nextContent: string) => void;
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
  onPreviewMedia: (attachment: Attachment, mediaList?: Attachment[]) => void;
  canUseBot?: boolean;
  botMode?: boolean;
  onToggleBotMode?: () => void;
  memberNames?: string[];
  memberStatusByName?: Record<string, AvailabilityStatus>;
  groupLocked?: boolean;
  groupLockedUntilMs?: number | null;
  groupLockLabel?: string | null;
  groupLockReason?: string | null;
  isFounder?: boolean;
  onFounderUnlockGroup?: () => void;
  onOpenGameWorld?: () => void;
  onOpenGameVs?: () => void;
  chatScope?: 'community' | 'direct';
  activeView?: string;
  chatThemeId?: string;
  themeMode?: 'dark' | 'light';
  oneTimeMedia?: boolean;
  onToggleOneTimeMedia?: () => void;
  alienMode?: boolean;
  onToggleAlienMode?: () => void;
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
  onOpenPollModal,
  replyingTo,
  onCancelReply,
  editingMessage = null,
  onCancelEdit,
  onSaveEdit,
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
  groupLocked = false,
  groupLockedUntilMs = null,
  groupLockLabel = null,
  groupLockReason = null,
  isFounder = false,
  onFounderUnlockGroup,
  onOpenGameWorld,
  onOpenGameVs,
  chatScope = 'community',
  activeView = 'chat',
  chatThemeId = 'default-silk',
  themeMode = 'light',
  oneTimeMedia = false,
  onToggleOneTimeMedia,
  alienMode = false,
  onToggleAlienMode,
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

  const themePalette = useMemo(
    () => getChatThemeComposerPalette(chatThemeId, themeMode),
    [chatThemeId, themeMode]
  );

  const stagedMediaAttachments = useMemo(
    () => attachments.filter((a) => a.kind === 'image' || a.kind === 'video'),
    [attachments]
  );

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
          style={{
            color: themePalette.mentionTextColor,
            backgroundColor: themePalette.mentionBg,
          }}
          className="rounded-[4px]"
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
  }, [input, mentionRanges, themePalette.mentionBg, themePalette.mentionTextColor]);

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

  const hasTimedMute = Boolean(
    isMuted && typeof mutedUntil === 'number' && mutedUntil > 0
  );
  const hasTimedLock = Boolean(
    groupLocked && typeof groupLockedUntilMs === 'number' && groupLockedUntilMs > 0
  );

  useEffect(() => {
    if (!hasTimedMute && !hasTimedLock) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasTimedMute, hasTimedLock]);

  const isActiveGroupLock = Boolean(
    groupLocked &&
      (groupLockedUntilMs == null || groupLockedUntilMs <= 0 || nowMs < groupLockedUntilMs)
  );

  const isActiveMute = Boolean(
    isMuted && (mutedUntil == null || nowMs < mutedUntil)
  );

  const isDirectScope = chatScope === 'direct';
  const effectiveCanUseBot = canUseBot;
  const isEditingMode = Boolean(editingMessage);
  const hasMediaOrLocation = attachments.length > 0 || Boolean(attachedLocation);
  const showBotToggle = effectiveCanUseBot && !hasMediaOrLocation && !isEditingMode;
  const activeBotMode = Boolean(botMode && effectiveCanUseBot && !hasMediaOrLocation && !isEditingMode);

  const uploadingAttachments = attachments.filter(
    (a) => a.uploadStatus === 'uploading'
  );
  const hasUploadingAttachments = uploadingAttachments.length > 0;
  const averageUploadPercent = hasUploadingAttachments
    ? Math.round(
        uploadingAttachments.reduce((acc, a) => acc + (a.uploadProgress ?? 10), 0) /
          uploadingAttachments.length
      )
    : 100;

  const hasContentToSend =
    input.trim().length > 0 || attachments.length > 0 || Boolean(attachedLocation);
  const canResendEdit = Boolean(
    editingMessage &&
      (input.trim().length > 0 || Boolean(editingMessage.attachments?.length))
  );
  const isReplyingToAi = replyingTo?.role === 'assistant';
  const disableVoiceComposer = Boolean(activeBotMode || isReplyingToAi || isEditingMode);

  useEffect(() => {
    if (!editingMessage) return;
    const t = window.setTimeout(() => {
      const el = textareaRef.current;
      if (el) {
        el.focus();
        const len = el.value.length;
        el.setSelectionRange(len, len);
      }
    }, 30);
    return () => window.clearTimeout(t);
  }, [editingMessage?.id]);

  const handleTriggerSend = () => {
    if (isEditingMode) {
      if (isModerating || !canResendEdit || isActiveGroupLock) return;
      onSaveEdit?.(input);
      return;
    }
    if (isModerating || !hasContentToSend || hasUploadingAttachments || isActiveGroupLock) return;
    onSend(attachedLocation || undefined);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleTriggerSend();
    } else if (e.key === 'Escape' && isEditingMode) {
      e.preventDefault();
      onCancelEdit?.();
    } else if (e.key === 'Escape' && replyingTo) {
      e.preventDefault();
      onCancelReply();
    }
  };

  if (isActiveGroupLock) {
    const countdown =
      typeof groupLockedUntilMs === 'number' && groupLockedUntilMs > 0
        ? formatMuteCountdown(groupLockedUntilMs, nowMs)
        : null;

    return (
      <div className="relative z-20 w-full max-w-4xl mx-auto px-4 sm:px-6 pb-4 pt-2">
        <div
          role="status"
          className="rounded-2xl border border-white/55 dark:border-purple-200/20 bg-white/30 dark:bg-[#22143E]/40 backdrop-blur-2xl backdrop-saturate-150 px-4 py-3.5 shadow-[0_8px_32px_-8px_rgba(91,33,182,0.18)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-purple-600/20 dark:bg-purple-500/25 text-purple-800 dark:text-purple-200 flex items-center justify-center shrink-0 mt-0.5">
              <Lock className="w-4 h-4" />
            </span>
            <div className="min-w-0 space-y-0.5">
              <div className="text-xs sm:text-sm font-semibold text-[#210F3F] dark:text-white">
                Community Chat is Currently Closed
              </div>
              <div className="text-xs text-[#442874] dark:text-purple-200/90">
                The community is currently closed. Conversation will resume once it is reopened.
              </div>
              <div className="text-[11px] text-purple-700/80 dark:text-purple-300/75">
                {groupLockReason ? `${groupLockReason} · ` : ''}
                {countdown
                  ? `Reopens automatically in ${countdown}${groupLockLabel ? ` (${groupLockLabel})` : ''}.`
                  : 'Messaging, voice calls, media, location, and payment sharing are paused.'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {countdown && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-purple-400/35 dark:border-purple-300/20 bg-[#DDD0F6] dark:bg-[#34225B] font-mono text-xs font-bold text-[#210F3F] dark:text-white tabular-nums">
                <Clock className="w-3.5 h-3.5 text-purple-700 dark:text-purple-300" />
                <span>{countdown}</span>
              </span>
            )}
            {isFounder && onFounderUnlockGroup && (
              <button
                type="button"
                onClick={onFounderUnlockGroup}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-purple-700 hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 text-white shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>Reopen Chat</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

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
      className="relative z-20 w-full max-w-4xl mx-auto px-4 sm:px-6 pb-1.5 pt-1.5"
    >
      {/* Boxless Floating Line of Attachment Options (Picture / Video / File) */}
      <AnimatePresence>
        {attachMenuOpen && !activeBotMode && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="absolute left-5 sm:left-7 bottom-16 z-40 flex flex-col-reverse gap-3 items-start pointer-events-auto bg-transparent"
            role="menu"
            aria-label="Attachment options"
          >
            {/* Picture */}
            <motion.button
              type="button"
              role="menuitem"
              initial={{ opacity: 0, y: 14, scale: 0.7 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.7 }}
              transition={{ type: 'spring', stiffness: 480, damping: 26, delay: 0 }}
              onClick={() => {
                setAttachMenuOpen(false);
                imageInputRef.current?.click();
              }}
              whileHover={{ scale: 1.06, x: 2 }}
              whileTap={{ scale: 0.94 }}
              className="flex items-center gap-2.5 bg-transparent border-0 p-0 cursor-pointer group"
            >
              <span className="w-9 h-9 rounded-full bg-purple-600 dark:bg-purple-500 text-white flex items-center justify-center shrink-0 shadow-lg shadow-purple-700/30 group-hover:bg-purple-700 transition-colors">
                <ImageIcon className="w-4 h-4" />
              </span>
              <span className="text-xs font-bold text-[#210F3F] dark:text-white drop-shadow-[0_1px_4px_rgba(255,255,255,0.7)] dark:drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)]">
                Picture
              </span>
            </motion.button>

            {/* Video */}
            <motion.button
              type="button"
              role="menuitem"
              initial={{ opacity: 0, y: 14, scale: 0.7 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.7 }}
              transition={{ type: 'spring', stiffness: 480, damping: 26, delay: 0.04 }}
              onClick={() => {
                setAttachMenuOpen(false);
                videoInputRef.current?.click();
              }}
              whileHover={{ scale: 1.06, x: 2 }}
              whileTap={{ scale: 0.94 }}
              className="flex items-center gap-2.5 bg-transparent border-0 p-0 cursor-pointer group"
            >
              <span className="w-9 h-9 rounded-full bg-violet-600 dark:bg-violet-500 text-white flex items-center justify-center shrink-0 shadow-lg shadow-violet-700/30 group-hover:bg-violet-700 transition-colors">
                <Film className="w-4 h-4" />
              </span>
              <span className="text-xs font-bold text-[#210F3F] dark:text-white drop-shadow-[0_1px_4px_rgba(255,255,255,0.7)] dark:drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)]">
                Video
              </span>
            </motion.button>

            {/* File */}
            <motion.button
              type="button"
              role="menuitem"
              initial={{ opacity: 0, y: 14, scale: 0.7 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.7 }}
              transition={{ type: 'spring', stiffness: 480, damping: 26, delay: 0.08 }}
              onClick={() => {
                setAttachMenuOpen(false);
                filesInputRef.current?.click();
              }}
              whileHover={{ scale: 1.06, x: 2 }}
              whileTap={{ scale: 0.94 }}
              className="flex items-center gap-2.5 bg-transparent border-0 p-0 cursor-pointer group"
            >
              <span className="w-9 h-9 rounded-full bg-emerald-600 dark:bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-lg shadow-emerald-700/30 group-hover:bg-emerald-700 transition-colors">
                <FileText className="w-4 h-4" />
              </span>
              <span className="text-xs font-bold text-[#210F3F] dark:text-white drop-shadow-[0_1px_4px_rgba(255,255,255,0.7)] dark:drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)]">
                File
              </span>
            </motion.button>

            {/* Poll (Community Chat only) */}
            {!isDirectScope && onOpenPollModal && (
              <motion.button
                type="button"
                role="menuitem"
                initial={{ opacity: 0, y: 14, scale: 0.7 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.7 }}
                transition={{ type: 'spring', stiffness: 480, damping: 26, delay: 0.12 }}
                onClick={() => {
                  setAttachMenuOpen(false);
                  onOpenPollModal();
                }}
                whileHover={{ scale: 1.06, x: 2 }}
                whileTap={{ scale: 0.94 }}
                className="flex items-center gap-2.5 bg-transparent border-0 p-0 cursor-pointer group"
              >
                <span className="w-9 h-9 rounded-full bg-amber-500 dark:bg-amber-400 text-white dark:text-[#1D0F38] flex items-center justify-center shrink-0 shadow-lg shadow-amber-600/30 group-hover:bg-amber-600 transition-colors">
                  <BarChart3 className="w-4 h-4" />
                </span>
                <span className="text-xs font-bold text-[#210F3F] dark:text-white drop-shadow-[0_1px_4px_rgba(255,255,255,0.7)] dark:drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)]">
                  Poll
                </span>
              </motion.button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative">
        {activeBotMode && (
          <>
            <div aria-hidden="true" className="bot-orbit-border-aura" />
            <div aria-hidden="true" className="bot-orbit-border-ring" />
          </>
        )}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const items = e.dataTransfer.items;
          if (items && items.length > 0) {
            const validFiles: File[] = [];
            for (const item of Array.from(items)) {
              if (item.kind !== 'file') continue;
              const entry =
                typeof item.webkitGetAsEntry === 'function'
                  ? item.webkitGetAsEntry()
                  : null;
              if (entry && entry.isDirectory) continue;
              const file = item.getAsFile();
              if (file) validFiles.push(file);
            }
            if (validFiles.length > 0) {
              void onAddAttachments(validFiles);
            }
            return;
          }
          void onAddAttachments(Array.from(e.dataTransfer.files || []));
        }}
        style={
          {
            backgroundColor: isDragging
              ? themePalette.surfaceDragBg
              : themePalette.surfaceBg,
            borderColor: activeBotMode
              ? 'rgba(168, 85, 247, 0.52)'
              : isDragging
                ? themePalette.accentText
                : themePalette.surfaceBorder,
            boxShadow: activeBotMode
              ? '0 8px 34px -6px rgba(168, 85, 247, 0.36)'
              : themePalette.composerShadow,
            '--composer-placeholder': themePalette.placeholderColor,
            '--composer-hover-bg': themePalette.iconHoverBg,
          } as React.CSSProperties
        }
        className={`relative rounded-2xl border transition-all duration-300 backdrop-blur-xl backdrop-saturate-150 overflow-hidden ${
          isDragging ? 'ring-2 ring-purple-400/35' : ''
        }`}
      >
        {/* Top-right @MrBot Toggle OR View-Once Circle (1) Media Toggle */}
        {(effectiveCanUseBot || (stagedMediaAttachments.length > 0 && !isEditingMode && onToggleOneTimeMedia)) && (
          <div className="absolute top-2.5 right-3.5 z-10 overflow-visible">
            <AnimatePresence initial={false} mode="wait">
              {stagedMediaAttachments.length > 0 && !isEditingMode && onToggleOneTimeMedia ? (
                <motion.button
                  key="view-once-toggle"
                  type="button"
                  initial={{ scale: 0.75, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.75, opacity: 0 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  onClick={() => onToggleOneTimeMedia()}
                  aria-pressed={oneTimeMedia}
                  aria-label={
                    oneTimeMedia
                      ? 'View-Once media ON (click to disable)'
                      : 'Enable View-Once media timer (1x)'
                  }
                  title={
                    oneTimeMedia
                      ? 'View-Once ON — Photo vanishes in 5s, video vanishes after playback'
                      : 'Send selected photo/video as View-Once (1x)'
                  }
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-extrabold tabular-nums transition-all cursor-pointer select-none ${
                    oneTimeMedia
                      ? 'bg-purple-600 dark:bg-purple-500 text-white border border-purple-400 shadow-[0_2px_10px_rgba(124,58,237,0.45)] ring-2 ring-purple-400/35'
                      : 'border-[1.75px] border-dashed border-purple-700/65 dark:border-purple-200/65 text-purple-800 dark:text-purple-100 bg-white/50 dark:bg-[#241642]/60 hover:border-purple-600 hover:bg-purple-500/15'
                  }`}
                >
                  1
                </motion.button>
              ) : showBotToggle ? (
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
                  style={
                    activeBotMode
                      ? undefined
                      : { color: themePalette.secondaryText }
                  }
                  className={`block text-xs tracking-tight transition-colors whitespace-nowrap shrink-0 cursor-pointer bg-transparent border-0 p-0 ${
                    activeBotMode
                      ? 'font-bold text-purple-600 dark:text-purple-300 underline decoration-purple-500/85 underline-offset-4'
                      : 'font-semibold hover:opacity-100 opacity-85'
                  }`}
                >
                  @MrBot
                </motion.button>
              ) : null}
            </AnimatePresence>
          </div>
        )}

        {/* DM Alien Mode Active Banner */}
        {isDirectScope && alienMode && !isEditingMode && (
          <div className="mx-3.5 mt-2.5 px-3 py-1.5 rounded-xl border border-purple-500/30 dark:border-purple-300/25 bg-purple-500/10 dark:bg-purple-500/15 flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-purple-900 dark:text-purple-100 truncate">
              Alien Mode ON · Messages vaporize after peer sees them (5s+ reading timer)
            </span>
            {onToggleAlienMode && (
              <button
                type="button"
                onClick={onToggleAlienMode}
                className="text-[11px] font-bold text-purple-700 dark:text-purple-300 hover:underline shrink-0 cursor-pointer"
              >
                Turn Off
              </button>
            )}
          </div>
        )}

        {/* Editing Message Strip */}
        {editingMessage && (
          <div className="mx-3.5 mt-3 px-3 py-2 rounded-xl border border-amber-400/45 dark:border-amber-300/25 bg-amber-50/75 dark:bg-amber-950/30 backdrop-blur-md flex items-center justify-between gap-3">
            <div className="flex items-start gap-2 min-w-0">
              <Pencil className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-amber-900 dark:text-amber-200 truncate">
                  Editing message
                </div>
                <div className="text-xs text-amber-800/85 dark:text-amber-200/80 truncate">
                  {getReplySnippet(editingMessage)}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onCancelEdit?.()}
              aria-label="Cancel editing message"
              className="p-1 rounded-lg text-amber-800 dark:text-amber-200 hover:bg-amber-200/60 dark:hover:bg-amber-500/20 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Reply Preview Strip */}
        {!isEditingMode && replyingTo && (
          <div
            style={{
              backgroundColor: themePalette.subStripBg,
              borderColor: themePalette.subStripBorder,
            }}
            className={`mx-3.5 mt-3 px-3 py-2 rounded-xl border backdrop-blur-md flex items-center justify-between gap-3 ${
              showBotToggle ? 'mr-20' : ''
            }`}
          >
            <div className="flex items-start gap-2 min-w-0">
              <CornerUpLeft
                className="w-3.5 h-3.5 shrink-0 mt-0.5"
                style={{ color: themePalette.accentText }}
              />
              <div className="min-w-0">
                <div
                  className="text-[11px] font-semibold truncate"
                  style={{ color: themePalette.primaryText }}
                >
                  Replying to{' '}
                  {replyingTo.role === 'assistant'
                    ? replyingTo.senderName || 'BeepBoop'
                    : replyingTo.senderName || 'You'}
                </div>
                <div
                  className="text-xs truncate"
                  style={{ color: themePalette.secondaryText }}
                >
                  {getReplySnippet(replyingTo)}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onCancelReply}
              aria-label="Cancel reply"
              style={{ color: themePalette.iconColor }}
              className="composer-theme-btn p-1 rounded-lg transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Attachments Preview */}
        {attachments.length > 0 && (
          <div className="px-3.5 pt-3 pr-11 space-y-2">
            {stagedMediaAttachments.length > 0 && oneTimeMedia && (
              <div className="text-[11px] font-semibold text-purple-700 dark:text-purple-200 flex items-center gap-1.5">
                <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-purple-600 text-white text-[9px] font-extrabold">
                  1
                </span>
                <span>
                  View-Once active · Photos vanish in 5s, videos vanish after playback
                </span>
              </div>
            )}
            {stagedMediaAttachments.length >= 2 && (
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-purple-800 dark:text-purple-200 px-0.5">
                <span className="inline-flex items-center gap-1.5">
                  <Images className="w-3.5 h-3.5 text-purple-700 dark:text-purple-300" />
                  <span className="tabular-nums">
                    Deck / Slideshow · {stagedMediaAttachments.length}/10 ready (Max 10)
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onPreviewMedia(stagedMediaAttachments[0], stagedMediaAttachments)
                  }
                  className="text-purple-700 dark:text-purple-300 hover:underline cursor-pointer whitespace-nowrap shrink-0"
                >
                  Preview Slideshow
                </button>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
            {attachments.map((att) => {
              const isUploadingVideo =
                att.kind === 'video' && att.uploadStatus === 'uploading';
              const uploadPct = Math.max(
                5,
                Math.min(100, Math.round(att.uploadProgress ?? 10))
              );
              return (
                <div
                  key={att.id}
                  className={`relative group overflow-hidden flex items-center gap-2 p-1.5 pr-2 rounded-xl border backdrop-blur-md transition-colors ${
                    isUploadingVideo
                      ? 'border-purple-500/55 dark:border-purple-300/40 bg-white/55 dark:bg-[#2F1E56]/75 shadow-xs'
                      : 'border-white/50 dark:border-purple-300/20 bg-white/38 dark:bg-[#332258]/48'
                  }`}
                >
                  {att.kind === 'image' ? (
                    <button
                      type="button"
                      onClick={() => onPreviewMedia(att, stagedMediaAttachments)}
                      title={`Preview ${att.name}`}
                      className="w-10 h-10 rounded-lg overflow-hidden cursor-pointer shrink-0"
                    >
                      {att.dataUrl ? (
                        <img
                          src={att.dataUrl}
                          alt={att.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Film className="w-4 h-4" />
                      )}
                    </button>
                  ) : att.kind === 'video' ? (
                    <button
                      type="button"
                      onClick={() => onPreviewMedia(att, stagedMediaAttachments)}
                      title={`Preview ${att.name}`}
                      className="w-10 h-10 rounded-lg overflow-hidden bg-purple-400/25 dark:bg-purple-500/25 text-purple-800 dark:text-purple-100 flex items-center justify-center transition-colors cursor-pointer shrink-0 relative"
                    >
                      {att.posterDataUrl ? (
                        <img
                          src={att.posterDataUrl}
                          alt={att.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Film className="w-4 h-4" />
                      )}
                      {isUploadingVideo && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 bg-[#140B27]/55 flex items-center justify-center"
                        >
                          <Loader2 className="w-4 h-4 text-white animate-spin" />
                        </span>
                      )}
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
                  <div className="max-w-[155px]">
                    <button
                      type="button"
                      onClick={() => {
                        if (att.kind === 'text') onPreviewDocument(att);
                        else if (att.kind === 'image' || att.kind === 'video') {
                          onPreviewMedia(att, stagedMediaAttachments);
                        }
                      }}
                      className="text-left group/name cursor-pointer block w-full"
                    >
                      <div className="text-xs font-medium text-[#210F3F] dark:text-purple-100 truncate">
                        {att.name}
                      </div>
                      {isUploadingVideo ? (
                        <div className="text-[10px] font-semibold text-purple-800 dark:text-purple-200 tabular-nums inline-flex items-center gap-1">
                          <span>Uploading {uploadPct}%</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {att.size >= 1024 * 1024
                              ? `${(att.size / (1024 * 1024)).toFixed(1)} MB`
                              : `${Math.max(1, Math.round(att.size / 1024))} KB`}
                          </span>
                        </div>
                      ) : (
                        <div className="text-[10px] text-purple-700 dark:text-purple-300 tabular-nums inline-flex items-center gap-1">
                          <span>
                            {att.size >= 1024 * 1024
                              ? `${(att.size / (1024 * 1024)).toFixed(1)} MB`
                              : `${Math.max(1, Math.round(att.size / 1024))} KB`}
                          </span>
                          {att.kind === 'video' && att.durationSec ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{formatVideoDuration(att.durationSec)}</span>
                            </>
                          ) : null}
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
                      )}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveAttachment(att.id)}
                    aria-label={isUploadingVideo ? `Cancel upload for ${att.name}` : `Remove ${att.name}`}
                    title={isUploadingVideo ? 'Cancel upload' : 'Remove'}
                    className="p-1 rounded-full text-purple-600 dark:text-purple-300 hover:text-red-500 hover:bg-purple-300/40 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>

                  {isUploadingVideo && (
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[3px] bg-purple-300/40 dark:bg-purple-950/60 overflow-hidden"
                    >
                      <div
                        className="h-full bg-gradient-to-r from-purple-600 via-violet-500 to-fuchsia-500 luxury-shimmer transition-[width] duration-150 ease-out"
                        style={{ width: `${uploadPct}%` }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
            </div>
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
              <span
                className="text-sm font-medium truncate"
                style={{ color: themePalette.primaryText }}
              >
                Recording voice message…
              </span>
              <span
                className="font-mono text-xs font-semibold tabular-nums shrink-0"
                style={{ color: themePalette.accentText }}
              >
                {formatDuration(voiceDurationSec)}
              </span>
            </div>

            <button
              type="button"
              onClick={onCancelVoiceRecording}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium text-red-500 dark:text-red-300 hover:bg-red-500/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
                  style={{ color: themePalette.primaryText }}
                  className="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap break-words text-[15px] leading-relaxed select-none"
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
                  isEditingMode
                    ? 'Edit your message…'
                    : activeBotMode
                      ? 'Ask @MrBot anything (e.g. make a graph of who talked most)…'
                      : isDirectScope
                        ? 'Message privately…'
                        : 'Type your message'
                }
                style={{
                  color: mentionRanges.length > 0 ? 'transparent' : themePalette.primaryText,
                  caretColor: themePalette.primaryText,
                }}
                className="composer-theme-textarea relative z-10 block w-full resize-none bg-transparent text-[15px] leading-relaxed outline-none max-h-48 selection:bg-purple-500/25"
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
              onChange={async (e) => {
                const inputEl = e.currentTarget;
                const picked = inputEl.files ? Array.from(inputEl.files) : [];
                try {
                  await onAddAttachments(picked);
                } finally {
                  inputEl.value = '';
                }
              }}
            />
            <input
              ref={videoInputRef}
              type="file"
              multiple
              accept="video/*"
              className="hidden"
              onChange={async (e) => {
                const inputEl = e.currentTarget;
                const picked = inputEl.files ? Array.from(inputEl.files) : [];
                try {
                  await onAddAttachments(picked);
                } finally {
                  inputEl.value = '';
                }
              }}
            />
            <input
              ref={filesInputRef}
              type="file"
              multiple
              accept="audio/*,.txt,.md,.csv,.json,.js,.ts,.tsx,.py,.html,.css,.pdf,.doc,.docx"
              className="hidden"
              onChange={async (e) => {
                const inputEl = e.currentTarget;
                const picked = inputEl.files ? Array.from(inputEl.files) : [];
                try {
                  await onAddAttachments(picked);
                } finally {
                  inputEl.value = '';
                }
              }}
            />

            <AnimatePresence initial={false}>
              {!activeBotMode && !isEditingMode && (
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
                    title={attachMenuOpen ? 'Close attachments' : 'Attach picture, video, file, or poll'}
                    aria-label={attachMenuOpen ? 'Close attachments' : 'Attach picture, video, file, or poll'}
                    style={
                      attachMenuOpen
                        ? {
                            backgroundColor: themePalette.accentSoftBg,
                            color: themePalette.accentText,
                          }
                        : { color: themePalette.iconColor }
                    }
                    className="composer-theme-btn p-2 rounded-xl transition-all duration-200 shrink-0 cursor-pointer disabled:opacity-40"
                  >
                    <div className="relative w-4 h-4 flex items-center justify-center">
                      <AnimatePresence initial={false} mode="popLayout">
                        {attachMenuOpen ? (
                          <motion.span
                            key="attach-close"
                            initial={{ opacity: 0, rotate: -90, scale: 0.45 }}
                            animate={{ opacity: 1, rotate: 0, scale: 1 }}
                            exit={{ opacity: 0, rotate: 90, scale: 0.45 }}
                            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                            className="inline-flex items-center justify-center"
                          >
                            <X className="w-4 h-4" />
                          </motion.span>
                        ) : (
                          <motion.span
                            key="attach-paperclip"
                            initial={{ opacity: 0, rotate: 90, scale: 0.45 }}
                            animate={{ opacity: 1, rotate: 0, scale: 1 }}
                            exit={{ opacity: 0, rotate: -90, scale: 0.45 }}
                            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                            className="inline-flex items-center justify-center"
                          >
                            <Paperclip className="w-4 h-4" />
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </div>
                  </motion.button>

                  {!isDirectScope && (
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
                      style={
                        inCall || callActive
                          ? undefined
                          : { color: themePalette.iconColor }
                      }
                      className={`p-2 rounded-xl transition-colors shrink-0 cursor-pointer ${
                        inCall || callActive
                          ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                          : 'composer-theme-btn'
                      }`}
                    >
                      <Phone className="w-4 h-4" />
                    </motion.button>
                  )}

                  {!isDirectScope && (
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
                      style={{ color: themePalette.iconColor }}
                      className="composer-theme-btn p-2 rounded-xl disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
                    >
                      <IndianRupee className="w-4 h-4" />
                    </motion.button>
                  )}

                  {/* 14M28 Neon World Gamepad Trigger (Arcade Hub in Group, Game VS Battle in DM) */}
                  <motion.button
                    key="composer-gameworld"
                    type="button"
                    initial={{ x: -24, opacity: 0, scale: 0.72 }}
                    animate={{
                      x: 0,
                      opacity: 1,
                      scale: 1,
                      transition: { duration: 0.22, delay: 0.02, ease: [0.22, 1, 0.36, 1] },
                    }}
                    exit={{
                      x: -24,
                      opacity: 0,
                      scale: 0.72,
                      transition: { duration: 0.16, delay: 0.11, ease: [0.4, 0, 1, 1] },
                    }}
                    disabled={isRecordingVoice && !disableVoiceComposer}
                    onClick={() => (isDirectScope && onOpenGameVs ? onOpenGameVs() : onOpenGameWorld?.())}
                    aria-label={isDirectScope ? 'Challenge in 14M28 Neon World VS' : '14M28 Neon World Arcade Hub'}
                    title={isDirectScope ? 'Challenge in 14M28 Neon World VS' : '14M28 Neon World Arcade Hub'}
                    aria-pressed={!isDirectScope && activeView === 'gameworld'}
                    style={
                      !isDirectScope && activeView === 'gameworld'
                        ? {
                            backgroundColor: themePalette.accentBg,
                            color: themePalette.buttonOnAccentText,
                          }
                        : { color: themePalette.iconColor }
                    }
                    className={`p-2 rounded-xl transition-colors shrink-0 cursor-pointer disabled:opacity-40 ${
                      !isDirectScope && activeView === 'gameworld' ? 'shadow-xs' : 'composer-theme-btn'
                    }`}
                  >
                    <GameWorldIcon className="w-4 h-4" />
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
                    style={{ color: themePalette.iconColor }}
                    className="composer-theme-btn p-2 rounded-xl disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
                  >
                    <MapPin className="w-4 h-4" />
                  </motion.button>

                  {isDirectScope && onToggleAlienMode && (
                    <motion.button
                      key="composer-alien-dm"
                      type="button"
                      initial={{ x: -24, opacity: 0, scale: 0.72 }}
                      animate={{
                        x: 0,
                        opacity: 1,
                        scale: 1,
                        transition: { duration: 0.22, delay: 0.02, ease: [0.22, 1, 0.36, 1] },
                      }}
                      exit={{
                        x: -24,
                        opacity: 0,
                        scale: 0.72,
                        transition: { duration: 0.16, delay: 0.14, ease: [0.4, 0, 1, 1] },
                      }}
                      disabled={isRecordingVoice && !disableVoiceComposer}
                      onClick={() => onToggleAlienMode()}
                      aria-label={alienMode ? 'Turn off Alien Mode' : 'Turn on Alien Mode (disappearing messages)'}
                      aria-pressed={alienMode}
                      title={
                        alienMode
                          ? 'Alien Mode ON — messages vaporize after being seen'
                          : 'Alien Mode — disappearing messages after peer sees them'
                      }
                      style={
                        alienMode
                          ? {
                              backgroundColor: themePalette.accentSoftBg,
                              color: themePalette.accentText,
                            }
                          : { color: themePalette.iconColor }
                      }
                      className="composer-theme-btn p-2 rounded-xl disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
                    >
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={1.85}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="w-4 h-4"
                        aria-hidden="true"
                      >
                        <path d="M12 2.5C7.3 2.5 4.2 6.1 4.2 10.6c0 4.8 3.6 9.9 7.8 9.9s7.8-5.1 7.8-9.9C19.8 6.1 16.7 2.5 12 2.5Z" />
                        <ellipse cx="8.8" cy="11.5" rx="1.9" ry="1.3" transform="rotate(-18 8.8 11.5)" />
                        <ellipse cx="15.2" cy="11.5" rx="1.9" ry="1.3" transform="rotate(18 15.2 11.5)" />
                        <path d="M10.2 16.1c.6.45 1.2.65 1.8.65s1.2-.2 1.8-.65" />
                      </svg>
                    </motion.button>
                  )}
                </>
              )}
            </AnimatePresence>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isEditingMode ? (
              <>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  disabled={isModerating}
                  onClick={() => onCancelEdit?.()}
                  aria-label="Cancel editing message"
                  title="Cancel editing"
                  style={{
                    backgroundColor: themePalette.subStripBg,
                    borderColor: themePalette.subStripBorder,
                    color: themePalette.primaryText,
                  }}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer shrink-0 disabled:opacity-45"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  disabled={isModerating || !canResendEdit}
                  onClick={handleTriggerSend}
                  aria-label="Resend edited message"
                  title="Resend edited message"
                  style={{
                    backgroundColor: themePalette.accentBg,
                    color: themePalette.buttonOnAccentText,
                  }}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-xs font-semibold disabled:opacity-40 transition-colors shadow-xs cursor-pointer shrink-0"
                >
                  {isModerating ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RotateCw className="w-3.5 h-3.5" />
                  )}
                  <span>Resend</span>
                </motion.button>
              </>
            ) : isRecordingVoice && !disableVoiceComposer ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={onStopAndSendVoiceRecording}
                aria-label="Send voice message"
                title="Send voice message"
                style={{
                  backgroundColor: themePalette.accentBg,
                  color: themePalette.buttonOnAccentText,
                }}
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl transition-colors cursor-pointer shadow-xs"
              >
                <ArrowUp className="w-4 h-4" />
              </motion.button>
            ) : hasContentToSend || disableVoiceComposer ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                disabled={isModerating || !hasContentToSend || hasUploadingAttachments}
                onClick={handleTriggerSend}
                aria-label={
                  hasUploadingAttachments
                    ? `Uploading video ${averageUploadPercent}%`
                    : activeBotMode
                      ? 'Send message to @MrBot'
                      : isReplyingToAi
                        ? 'Send reply to AI'
                        : 'Send message'
                }
                title={
                  hasUploadingAttachments
                    ? `Uploading video (${averageUploadPercent}%)…`
                    : activeBotMode
                      ? 'Send message to @MrBot'
                      : isReplyingToAi
                        ? 'Send reply to AI'
                        : 'Send message'
                }
                style={
                  activeBotMode
                    ? undefined
                    : {
                        backgroundColor: themePalette.accentBg,
                        color: themePalette.buttonOnAccentText,
                      }
                }
                className={`inline-flex items-center justify-center h-9 rounded-xl transition-colors disabled:cursor-not-allowed cursor-pointer shadow-xs ${
                  activeBotMode
                    ? 'bg-purple-600 text-white hover:bg-purple-700 dark:bg-purple-500 dark:hover:bg-purple-400'
                    : ''
                } ${
                  hasUploadingAttachments
                    ? 'px-2.5 gap-1.5 opacity-90'
                    : 'w-9 disabled:opacity-40'
                }`}
              >
                {hasUploadingAttachments ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span className="text-[11px] font-bold tabular-nums">
                      {averageUploadPercent}%
                    </span>
                  </>
                ) : (
                  <ArrowUp className="w-4 h-4" />
                )}
              </motion.button>
            ) : (
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                disabled={isModerating}
                onClick={onStartVoiceRecording}
                aria-label="Record voice message"
                title="Record voice message"
                style={{
                  backgroundColor: themePalette.accentBg,
                  color: themePalette.buttonOnAccentText,
                }}
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl transition-colors disabled:opacity-35 cursor-pointer shadow-xs"
              >
                <Mic className="w-4 h-4" />
              </motion.button>
            )}
          </div>
        </div>
      </div>
      </div>
    </div>
  );
};
