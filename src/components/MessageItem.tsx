import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Copy,
  CornerUpLeft,
  Eye,
  FileText,
  Pause,
  Pencil,
  Phone,
  PhoneOff,
  Pin,
  PinOff,
  Play,
  SmilePlus,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { getAvatarColorClass, getFirstLetter } from '../data/communityProfiles';
import { Attachment, ChatMessage } from '../types/chat';
import { BeepBoopIcon } from './BeepBoopIcon';
import { BotChartCard } from './BotChartCard';
import { MrBotAvatar } from './MrBotAvatar';
import { VerifiedBadge } from './VerifiedBadge';

interface MessageItemProps {
  message: ChatMessage;
  currentMemberId: string | null;
  canFounderModerate?: boolean;
  canAdminModerate?: boolean;
  canDeleteBotMessages?: boolean;
  canPin?: boolean;
  isActionMenuOpen?: boolean;
  replyCount?: number;
  isHighlighted?: boolean;
  onToggleActionMenu?: (messageId: string) => void;
  onTogglePin?: (message: ChatMessage) => void;
  onToggleReaction?: (messageId: string, emoji: string) => void;
  onReplyMessage: (message: ChatMessage) => void;
  onJumpToMessage: (messageId: string) => void;
  onJumpToLatestReply: (targetMessageId: string) => void;
  onEditMessage: (id: string, nextContent: string) => void;
  onDeleteMessage: (id: string) => void;
  onPreviewDocument: (attachment: Attachment) => void;
  onPreviewMedia: (attachment: Attachment) => void;
}

const QUICK_REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '🔥', '🙏'] as const;

function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

interface VoiceNotePlayerProps {
  attachment: Attachment;
  isOwn: boolean;
}

const VoiceNotePlayer: React.FC<VoiceNotePlayerProps> = ({ attachment, isOwn }) => {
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

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl border min-w-[220px] sm:min-w-[260px] ${
        isOwn
          ? 'bg-[#D2C1F2] dark:bg-[#4B3082] border-purple-400/40 dark:border-purple-300/25 text-[#210F3F] dark:text-purple-50'
          : 'bg-[#E3D8F9] dark:bg-[#2F1F52] border-purple-400/30 dark:border-purple-300/20 text-[#210F3F] dark:text-purple-50'
      }`}
    >
      <audio
        ref={audioRef}
        src={attachment.dataUrl}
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

      <button
        type="button"
        onClick={togglePlay}
        aria-label={isPlaying ? 'Pause voice message' : 'Play voice message'}
        className="w-9 h-9 rounded-full bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
      >
        {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
      </button>

      <div className="flex-1 min-w-0 space-y-1">
        <div className="h-1.5 w-full rounded-full bg-purple-950/15 dark:bg-purple-200/20 overflow-hidden">
          <div
            style={{ width: `${progress}%` }}
            className="h-full rounded-full bg-purple-700 dark:bg-purple-300 transition-[width] duration-100"
          />
        </div>
        <div className="flex items-center justify-between text-[11px] text-purple-800 dark:text-purple-200 tabular-nums">
          <span className="inline-flex items-center gap-1">
            <Volume2 className="w-3 h-3" />
            <span>Voice message</span>
          </span>
          <span>
            {formatAudioTime(isPlaying || currentTime > 0 ? currentTime : duration)}
          </span>
        </div>
      </div>
    </div>
  );
};

const SWIPE_THRESHOLD = 52;
const MAX_SWIPE = 76;

export const MessageItem: React.FC<MessageItemProps> = ({
  message,
  currentMemberId,
  canFounderModerate = false,
  canAdminModerate = false,
  canDeleteBotMessages = false,
  canPin = false,
  isActionMenuOpen = false,
  replyCount = 0,
  isHighlighted = false,
  onToggleActionMenu,
  onTogglePin,
  onToggleReaction,
  onReplyMessage,
  onJumpToMessage,
  onJumpToLatestReply,
  onEditMessage,
  onDeleteMessage,
  onPreviewDocument,
  onPreviewMedia,
}) => {
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draftContent, setDraftContent] = useState(message.content);
  const [swipeOffsetX, setSwipeOffsetX] = useState(0);
  const [botProfileOpen, setBotProfileOpen] = useState(false);
  const [reactionPickerOpen, setReactionPickerOpen] = useState(false);

  const swipeStartRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    mode: 'none' | 'horizontal' | 'vertical';
  } | null>(null);
  const suppressNextTapRef = useRef(false);

  const isAssistant = message.role === 'assistant';
  const isMrBot =
    isAssistant &&
    (message.senderId === '__mrbot__' || message.senderName === 'MrBot');
  const isOwn =
    message.role === 'user' &&
    (!message.senderId || message.senderId === currentMemberId);
  const isVoiceOnly =
    Boolean(message.attachments?.length) &&
    message.attachments!.every((a) => a.kind === 'audio') &&
    !message.content.trim();
  const isGuardMessage = isAssistant && message.senderId === '__guard__';
  const isSystemMessage = isAssistant && message.senderId === '__system__';
  const canDelete = isOwn
    ? true
    : isAssistant
      ? isSystemMessage
        ? canFounderModerate
        : isGuardMessage
          ? canAdminModerate
          : isMrBot
            ? canDeleteBotMessages
            : canFounderModerate
      : canFounderModerate;

  useEffect(() => {
    if (!isEditing) {
      setDraftContent(message.content);
    }
  }, [isEditing, message.content]);

  useEffect(() => {
    if (isActionMenuOpen) {
      setReactionPickerOpen(false);
    }
  }, [isActionMenuOpen]);

  useEffect(() => {
    if (!reactionPickerOpen) return;
    const handleOutside = () => setReactionPickerOpen(false);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setReactionPickerOpen(false);
    };
    window.addEventListener('click', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('click', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [reactionPickerOpen]);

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

  const canSaveEdit =
    draftContent.trim().length > 0 || Boolean(message.attachments?.length);

  const handleSaveEdit = () => {
    if (!canSaveEdit) return;
    onEditMessage(message.id, draftContent);
    setIsEditing(false);
  };

  const handleCancelEdit = () => {
    setDraftContent(message.content);
    setIsEditing(false);
  };

  // Swipe-to-Reply pointer handlers:
  // - Own messages (isOwn): swipe LEFT (negative X)
  // - Incoming / others' messages (!isOwn): swipe RIGHT (positive X)
  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (isEditing) return;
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
        if (!validDirection) {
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
    if (isEditing || message.callLog) return;
    if (suppressNextTapRef.current) {
      suppressNextTapRef.current = false;
      return;
    }
    const target = e.target as HTMLElement | null;
    if (target && target.closest('button, a, input, textarea, select, video, audio')) {
      return;
    }
    e.stopPropagation();
    setReactionPickerOpen(false);
    onToggleActionMenu?.(message.id);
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
        className={`relative z-10 w-full text-left px-3 py-2 rounded-xl border transition-colors cursor-pointer ${
          isOwn
            ? 'border-purple-400/35 dark:border-purple-200/20 bg-purple-950/10 dark:bg-[#382266] hover:bg-purple-950/15 dark:hover:bg-[#412875]'
            : 'border-purple-400/30 dark:border-purple-300/20 bg-[#D8C8F5] dark:bg-[#382560] hover:bg-[#CEBBEF] dark:hover:bg-[#422D70]'
        }`}
      >
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-purple-800 dark:text-purple-200">
          <CornerUpLeft className="w-3 h-3 shrink-0" />
          <span className="truncate">{quote.senderName}</span>
        </div>
        <div className="text-xs text-[#442874] dark:text-purple-200/85 truncate mt-0.5">
          {quote.contentSnippet}
        </div>
      </button>
    );
  };

  const renderAttachments = (alignEnd: boolean) => {
    if (!message.attachments || message.attachments.length === 0) return null;
    return (
      <div
        className={`flex flex-wrap ${
          alignEnd ? 'justify-end' : 'justify-start'
        } gap-2.5`}
      >
        {message.attachments.map((att) =>
          att.kind === 'audio' ? (
            <div
              key={att.id}
              className={`relative rounded-2xl overflow-hidden ${
                isHighlighted && !message.content ? 'reply-bubble-glitter' : ''
              }`}
            >
              {!message.content && innerGlitterOverlay}
              <VoiceNotePlayer attachment={att} isOwn={isOwn} />
            </div>
          ) : att.kind === 'image' || att.kind === 'video' ? (
            <button
              key={att.id}
              type="button"
              onClick={() => onPreviewMedia(att)}
              title={`Open ${att.name}`}
              aria-label={`Open ${att.name}`}
              className={`relative rounded-xl overflow-hidden border border-purple-400/35 dark:border-purple-300/25 max-w-[230px] cursor-pointer hover:opacity-95 transition-opacity block bg-black/10 ${
                isHighlighted && !message.content ? 'reply-bubble-glitter' : ''
              }`}
            >
              {!message.content && innerGlitterOverlay}
              {att.kind === 'video' ? (
                <video
                  src={att.dataUrl}
                  muted
                  playsInline
                  className="w-full h-36 object-cover bg-black"
                />
              ) : (
                <img
                  src={att.dataUrl}
                  alt={att.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-36 object-cover"
                />
              )}
            </button>
          ) : (
            <button
              key={att.id}
              type="button"
              onClick={() => onPreviewDocument(att)}
              className="group/doc inline-flex items-center gap-2.5 px-3 py-2 rounded-xl border border-purple-400/35 dark:border-purple-300/20 bg-[#EAE2FB] dark:bg-[#2E1E50] hover:border-purple-500 text-left transition-colors cursor-pointer"
            >
              <FileText className="w-4 h-4 text-purple-700 dark:text-purple-300 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-medium text-[#210F3F] dark:text-purple-100 truncate max-w-[170px]">
                  {att.name}
                </div>
                <div className="text-[10px] text-purple-700 dark:text-purple-300 tabular-nums">
                  {Math.max(1, Math.round(att.size / 1024))} KB · Preview
                </div>
              </div>
              <Eye className="w-3.5 h-3.5 text-purple-600 dark:text-purple-300 shrink-0" />
            </button>
          )
        )}
      </div>
    );
  };

  const reactionEntries = Object.entries(message.reactions || {}).filter(
    ([emoji, voters]) => Boolean(emoji) && Array.isArray(voters) && voters.length > 0
  );

  const renderReactionBar = (align: 'start' | 'end') => {
    if (reactionEntries.length === 0) return null;
    return (
      <div
        className={`flex flex-wrap items-center ${
          align === 'end' ? 'justify-end' : 'justify-start'
        } gap-1.5 pt-0.5`}
      >
        {reactionEntries.map(([emoji, voters]) => {
          const reacted = Boolean(currentMemberId && voters.includes(currentMemberId));
          return (
            <button
              key={emoji}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleReaction?.(message.id, emoji);
              }}
              aria-pressed={reacted}
              aria-label={`React with ${emoji} (${voters.length})`}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-xl border text-xs font-medium tabular-nums transition-all cursor-pointer ${
                reacted
                  ? 'border-purple-600/70 dark:border-purple-300/70 bg-purple-600/20 dark:bg-purple-400/25 text-[#210F3F] dark:text-white shadow-xs'
                  : 'border-purple-400/35 dark:border-purple-300/20 bg-[#EAE2FB]/85 dark:bg-[#2F1F52]/85 text-[#210F3F] dark:text-purple-100 hover:border-purple-500/55'
              }`}
            >
              <span>{emoji}</span>
              <span className="text-[11px]">{voters.length}</span>
            </button>
          );
        })}
      </div>
    );
  };

  const renderEmojiReactionPicker = (align: 'start' | 'end') => (
    <AnimatePresence>
      {reactionPickerOpen && !isEditing && !message.callLog && (
        <motion.div
          initial={{ opacity: 0, y: -6, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -4, scale: 0.94 }}
          transition={{ type: 'spring', stiffness: 480, damping: 30 }}
          onClick={(e) => e.stopPropagation()}
          role="menu"
          aria-label="Choose an emoji reaction"
          className={`flex ${
            align === 'end' ? 'justify-end' : 'justify-start'
          } pt-1`}
        >
          <div className="inline-flex flex-wrap items-center gap-1 px-2.5 py-1.5 rounded-2xl border border-purple-400/45 dark:border-purple-300/30 bg-[#F0E9FD] dark:bg-[#312056] shadow-lg">
            {QUICK_REACTION_EMOJIS.map((emoji) => {
              const voters = message.reactions?.[emoji] || [];
              const reacted = Boolean(currentMemberId && voters.includes(currentMemberId));
              return (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    onToggleReaction?.(message.id, emoji);
                    setReactionPickerOpen(false);
                  }}
                  aria-label={`React with ${emoji}`}
                  className={`w-7 h-7 rounded-xl text-sm flex items-center justify-center transition-transform hover:scale-125 cursor-pointer ${
                    reacted
                      ? 'bg-purple-600/25 dark:bg-purple-400/30 ring-1 ring-purple-500/60'
                      : 'hover:bg-purple-300/45 dark:hover:bg-purple-500/25'
                  }`}
                >
                  {emoji}
                </button>
              );
            })}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  const renderAnimatedContextMenu = (align: 'start' | 'end') => (
    <AnimatePresence>
      {isActionMenuOpen && !isEditing && !message.callLog && (
        <motion.div
          initial={{ opacity: 0, y: -8, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.94 }}
          transition={{ type: 'spring', stiffness: 460, damping: 30 }}
          onClick={(e) => e.stopPropagation()}
          role="menu"
          aria-label="Message actions"
          className={`flex flex-col ${
            align === 'end' ? 'items-end' : 'items-start'
          } gap-1.5 pt-1`}
        >
          <div className="inline-flex flex-wrap items-center gap-1 px-2.5 py-1.5 rounded-2xl border border-purple-400/45 dark:border-purple-300/30 bg-[#F0E9FD] dark:bg-[#312056] shadow-lg">
            {canPin && onTogglePin && (
              <button
                type="button"
                onClick={() => {
                  onTogglePin(message);
                  onToggleActionMenu?.(message.id);
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-xl text-xs font-medium text-[#210F3F] dark:text-purple-100 hover:bg-purple-300/50 dark:hover:bg-purple-500/25 transition-colors cursor-pointer"
              >
                {message.pinned ? (
                  <>
                    <PinOff className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300" />
                    <span>Unpin</span>
                  </>
                ) : (
                  <>
                    <Pin className="w-3.5 h-3.5 text-purple-700 dark:text-purple-300" />
                    <span>Pin</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onReplyMessage(message);
                onToggleActionMenu?.(message.id);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-xl text-xs font-medium text-[#210F3F] dark:text-purple-100 hover:bg-purple-300/50 dark:hover:bg-purple-500/25 transition-colors cursor-pointer"
            >
              <CornerUpLeft className="w-3.5 h-3.5" />
              <span>Reply</span>
            </button>

            {isOwn && !isVoiceOnly && (
              <button
                type="button"
                onClick={() => {
                  setDraftContent(message.content);
                  setIsEditing(true);
                  onToggleActionMenu?.(message.id);
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-xl text-xs font-medium text-[#210F3F] dark:text-purple-100 hover:bg-purple-300/50 dark:hover:bg-purple-500/25 transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            )}

            {message.content && (
              <button
                type="button"
                onClick={() => {
                  void handleCopy();
                  onToggleActionMenu?.(message.id);
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-xl text-xs font-medium text-[#210F3F] dark:text-purple-100 hover:bg-purple-300/50 dark:hover:bg-purple-500/25 transition-colors cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </button>
            )}

            {canDelete && (
              <button
                type="button"
                onClick={() => {
                  onDeleteMessage(message.id);
                  onToggleActionMenu?.(message.id);
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-xl text-xs font-medium text-red-600 dark:text-red-300 hover:bg-red-500/15 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  const renderMessageControls = (align: 'start' | 'end') => (
    <div
      className={`inline-flex flex-wrap items-center ${
        align === 'end' ? 'justify-end' : 'justify-start'
      } gap-0.5 opacity-90 sm:opacity-75 sm:group-hover:opacity-100 transition-opacity`}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          if (isActionMenuOpen) {
            onToggleActionMenu?.(message.id);
          }
          setReactionPickerOpen((prev) => !prev);
        }}
        aria-label="React with emoji"
        aria-expanded={reactionPickerOpen}
        title="React with emoji"
        className={`p-1.5 rounded-lg transition-colors shrink-0 cursor-pointer ${
          reactionPickerOpen
            ? 'bg-purple-600/20 text-purple-900 dark:bg-purple-400/25 dark:text-white'
            : 'text-purple-800 dark:text-purple-200 hover:text-[#210F3F] dark:hover:text-white hover:bg-purple-300/45 dark:hover:bg-purple-500/25'
        }`}
      >
        <SmilePlus className="w-3.5 h-3.5" />
      </button>

      {canPin && onTogglePin && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onTogglePin(message);
          }}
          aria-label={message.pinned ? 'Unpin message' : 'Pin message'}
          title={message.pinned ? 'Unpin message' : 'Pin message'}
          className={`p-1.5 rounded-lg transition-colors shrink-0 cursor-pointer ${
            message.pinned
              ? 'text-amber-600 dark:text-amber-300 bg-amber-500/15 hover:bg-amber-500/25'
              : 'text-purple-800 dark:text-purple-200 hover:text-[#210F3F] dark:hover:text-white hover:bg-purple-300/45 dark:hover:bg-purple-500/25'
          }`}
        >
          {message.pinned ? (
            <PinOff className="w-3.5 h-3.5" />
          ) : (
            <Pin className="w-3.5 h-3.5" />
          )}
        </button>
      )}

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onReplyMessage(message);
        }}
        aria-label="Reply to message"
        title={isOwn ? 'Reply (or swipe left)' : 'Reply (or swipe right)'}
        className="p-1.5 rounded-lg text-purple-800 dark:text-purple-200 hover:text-[#210F3F] dark:hover:text-white hover:bg-purple-300/45 dark:hover:bg-purple-500/25 transition-colors shrink-0 cursor-pointer"
      >
        <CornerUpLeft className="w-3.5 h-3.5" />
      </button>

      {isOwn && !isVoiceOnly && !isEditing && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setDraftContent(message.content);
            setIsEditing(true);
          }}
          aria-label="Edit message"
          title="Edit message"
          className="p-1.5 rounded-lg text-purple-800 dark:text-purple-200 hover:text-[#210F3F] dark:hover:text-white hover:bg-purple-300/45 dark:hover:bg-purple-500/25 transition-colors shrink-0 cursor-pointer"
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
      )}

      {message.content && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void handleCopy();
          }}
          aria-label={copied ? 'Copied' : 'Copy message'}
          title={copied ? 'Copied' : 'Copy'}
          className="p-1.5 rounded-lg text-purple-800 dark:text-purple-200 hover:text-[#210F3F] dark:hover:text-white hover:bg-purple-300/45 dark:hover:bg-purple-500/25 transition-colors shrink-0 cursor-pointer"
        >
          {copied ? (
            <Check className="w-3.5 h-3.5 text-emerald-500" />
          ) : (
            <Copy className="w-3.5 h-3.5" />
          )}
        </button>
      )}

      {canDelete && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDeleteMessage(message.id);
          }}
          aria-label="Delete message"
          title="Delete message"
          className="p-1.5 rounded-lg text-purple-700 dark:text-purple-300 hover:text-red-500 hover:bg-purple-300/45 dark:hover:bg-purple-500/25 transition-colors shrink-0 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );

  if (message.callLog) {
    const isStarted = message.callLog.event === 'started';
    const dur = message.callLog.durationSec;
    const count = message.callLog.participantCount;

    return (
      <div
        id={`msg-${message.id}`}
        className="flex items-center justify-center py-1"
      >
        <div className="inline-flex flex-wrap items-center justify-center gap-1.5 text-xs text-purple-800/85 dark:text-purple-200/80 tabular-nums px-3 py-1.5 rounded-xl bg-[#EAE2FB]/65 dark:bg-[#2B1C4B]/70 border border-purple-400/20 dark:border-purple-300/12">
          {isStarted ? (
            <Phone className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : (
            <PhoneOff className="w-3.5 h-3.5 text-purple-700 dark:text-purple-300 shrink-0" />
          )}
          <span className="font-medium">
            {isStarted
              ? `${message.callLog.actorName} started a group audio call`
              : 'Group audio call ended'}
          </span>
          {!isStarted && typeof dur === 'number' && dur > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{formatAudioTime(dur)}</span>
            </>
          )}
          {!isStarted && typeof count === 'number' && count > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                {count} {count === 1 ? 'joined' : 'joined'}
              </span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>{formattedTime}</span>
        </div>
      </div>
    );
  }

  if (isOwn) {
    return (
      <motion.article
        id={`msg-${message.id}`}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishSwipe}
        onPointerCancel={finishSwipe}
        style={{
          transform: swipeOffsetX ? `translateX(${swipeOffsetX}px)` : undefined,
        }}
        className={`relative flex justify-end w-full group touch-pan-y select-none ${
          swipeOffsetX === 0 ? 'transition-transform duration-200' : ''
        }`}
      >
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

        <div className="flex flex-col items-end max-w-[82%] md:max-w-[72%] min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center justify-end gap-1.5 text-xs text-purple-800 dark:text-purple-200 tabular-nums">
            {message.pinned && (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                <Pin className="w-2.5 h-2.5" />
                <span>Pinned</span>
              </span>
            )}
            <span className="font-semibold text-[#210F3F] dark:text-white">
              {message.senderName || 'You'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{formattedTime}</span>
            {message.editedAt && (
              <>
                <span aria-hidden="true">·</span>
                <span>Edited</span>
              </>
            )}
            {replyCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onJumpToLatestReply(message.id)}
                  className="font-semibold text-purple-700 dark:text-purple-300 hover:underline cursor-pointer"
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

            {isEditing ? (
              <div className="p-3 rounded-2xl border border-purple-400/50 dark:border-purple-300/35 bg-[#EAE2FB] dark:bg-[#332258] shadow-xs space-y-2 min-w-[240px] sm:min-w-[320px]">
                {renderReplyQuote()}
                <textarea
                  autoFocus
                  rows={3}
                  value={draftContent}
                  onChange={(e) => setDraftContent(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSaveEdit();
                    } else if (e.key === 'Escape') {
                      e.preventDefault();
                      handleCancelEdit();
                    }
                  }}
                  placeholder="Edit your message…"
                  className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-[#210F3F] dark:text-purple-50 placeholder:text-purple-600/60 outline-none"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium text-purple-800 dark:text-purple-200 hover:bg-purple-300/45 dark:hover:bg-purple-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Cancel</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canSaveEdit}
                    onClick={handleSaveEdit}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Save</span>
                  </button>
                </div>
              </div>
            ) : (
              (message.content || message.replyTo) && (
                <motion.div
                  animate={{ scale: isActionMenuOpen ? 1.015 : 1 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                  className={`relative overflow-hidden w-fit max-w-full break-words px-4 py-2.5 rounded-2xl text-[15px] leading-relaxed whitespace-pre-wrap bg-[#D1BFF3] text-[#210F3F] border border-purple-400/40 dark:bg-[#492F7E] dark:text-[#F5EEFF] dark:border-purple-300/25 shadow-xs space-y-2 transition-all ${
                    isHighlighted ? 'reply-bubble-glitter' : ''
                  } ${
                    isActionMenuOpen
                      ? 'ring-2 ring-purple-600/60 dark:ring-purple-300/60 shadow-md'
                      : ''
                  }`}
                >
                  {innerGlitterOverlay}
                  {renderReplyQuote()}
                  {message.content && (
                    <div className="relative z-10">{message.content}</div>
                  )}
                </motion.div>
              )
            )}
          </div>

          {renderEmojiReactionPicker('end')}
          {renderAnimatedContextMenu('end')}
          {renderReactionBar('end')}

          {/* Icon-only Action Controls below message */}
          <div className="flex items-center justify-end">
            {renderMessageControls('end')}
          </div>
        </div>
      </motion.article>
    );
  }

  return (
    <motion.article
      id={`msg-${message.id}`}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishSwipe}
      onPointerCancel={finishSwipe}
      style={{
        transform: swipeOffsetX ? `translateX(${swipeOffsetX}px)` : undefined,
      }}
      className={`relative flex items-start gap-3 w-full group touch-pan-y select-none ${
        swipeOffsetX === 0 ? 'transition-transform duration-200' : ''
      }`}
    >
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
        ) : (
          <div
            className={`w-8 h-8 rounded-full ${getAvatarColorClass(
              message.senderAvatarColor
            )} font-semibold text-xs flex items-center justify-center`}
          >
            {getFirstLetter(message.senderName)}
          </div>
        )}
      </div>

      <div className="flex flex-col items-start flex-1 max-w-[85%] md:max-w-[78%] min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-purple-800 dark:text-purple-200 tabular-nums">
          {isMrBot ? (
            <button
              type="button"
              onClick={() => setBotProfileOpen(true)}
              className="font-semibold text-[#210F3F] dark:text-white hover:text-purple-700 dark:hover:text-purple-300 transition-colors cursor-pointer"
            >
              {message.senderName || 'MrBot'}
            </button>
          ) : (
            <span className="font-semibold text-[#210F3F] dark:text-white">
              {isAssistant
                ? message.senderName || 'BeepBoop'
                : message.senderName || 'Member'}
            </span>
          )}
          {isMrBot ? (
            <VerifiedBadge variant="ai" size={16} />
          ) : (
            (isAssistant || message.senderVerified) && <VerifiedBadge size={14} />
          )}
          <span aria-hidden="true">·</span>
          <span>{formattedTime}</span>
          {message.editedAt && (
            <>
              <span aria-hidden="true">·</span>
              <span>Edited</span>
            </>
          )}
          {message.pinned && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                <Pin className="w-2.5 h-2.5" />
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
                className="font-semibold text-purple-700 dark:text-purple-300 hover:underline cursor-pointer"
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

          {(message.content || message.replyTo || message.chart || isAssistant) && (
            <motion.div
              animate={{ scale: isActionMenuOpen ? 1.015 : 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
              className={`relative overflow-hidden ${
                message.chart ? 'w-full' : 'w-fit max-w-full'
              } break-words rounded-2xl px-4 py-2.5 border border-purple-400/30 dark:border-purple-300/20 bg-[#EAE2FB] dark:bg-[#2C1C4C] text-sm leading-relaxed text-[#210F3F] dark:text-[#F5EEFF] whitespace-pre-wrap shadow-xs space-y-2 transition-all ${
                isHighlighted ? 'reply-bubble-glitter' : ''
              } ${
                isActionMenuOpen
                  ? 'ring-2 ring-purple-600/60 dark:ring-purple-300/60 shadow-md'
                  : ''
              }`}
            >
              {innerGlitterOverlay}
              {renderReplyQuote()}
              {visibleContent && <div className="relative z-10">{visibleContent}</div>}
              {message.chart && <BotChartCard chart={message.chart} />}
            </motion.div>
          )}
        </div>

        {renderEmojiReactionPicker('start')}
        {renderAnimatedContextMenu('start')}
        {renderReactionBar('start')}

        <div className="flex flex-wrap items-center justify-start">
          {renderMessageControls('start')}
        </div>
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
