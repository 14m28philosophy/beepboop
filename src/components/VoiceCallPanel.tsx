import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  BellRing,
  Check,
  Copy,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Phone,
  PhoneIncoming,
  PhoneOff,
  ShieldCheck,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { getAvatarColorClass, getFirstLetter } from '../data/communityProfiles';
import { CallParticipant, IncomingCallAlert, MemberProfile } from '../types/chat';
import { VerifiedBadge } from './VerifiedBadge';
import { PoweredByEcoFooter } from './PoweredByEcoFooter';

function formatCallTime(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs
      .toString()
      .padStart(2, '0')}`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

const RemoteAudioPlayer: React.FC<{ stream: MediaStream; muted: boolean }> = ({
  stream,
  muted,
}) => {
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;

    const tryPlay = () => {
      if (!audioRef.current) return;
      audioRef.current.muted = muted;
      audioRef.current.volume = muted ? 0 : 1;
      void audioRef.current.play().catch(() => {
        // Retry once user interacts with the page if browser deferred autoplay
      });
    };

    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    tryPlay();

    const handleAddTrack = () => tryPlay();
    const handleUnlock = () => tryPlay();

    stream.addEventListener('addtrack', handleAddTrack);
    window.addEventListener('pointerdown', handleUnlock, { passive: true });
    window.addEventListener('keydown', handleUnlock, { passive: true });

    return () => {
      stream.removeEventListener('addtrack', handleAddTrack);
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, [stream, muted]);

  return <audio ref={audioRef} autoPlay playsInline className="hidden" />;
};

interface VoiceCallAudioMixerProps {
  inCall: boolean;
  speakerMuted: boolean;
  remoteStreams: Array<{ memberId: string; stream: MediaStream }>;
}

export const VoiceCallAudioMixer: React.FC<VoiceCallAudioMixerProps> = ({
  inCall,
  speakerMuted,
  remoteStreams,
}) => {
  if (!inCall || remoteStreams.length === 0) return null;
  return (
    <>
      {remoteStreams.map((item) => (
        <RemoteAudioPlayer
          key={item.memberId}
          stream={item.stream}
          muted={speakerMuted}
        />
      ))}
    </>
  );
};

interface IncomingCallOverlayProps {
  incomingCall: IncomingCallAlert | null;
  inCall: boolean;
  isConnecting: boolean;
  participants: CallParticipant[];
  avatarByMemberId?: Record<string, string>;
  onJoin: () => void;
  onDecline: () => void;
}

export const IncomingCallOverlay: React.FC<IncomingCallOverlayProps> = ({
  incomingCall,
  inCall,
  isConnecting,
  participants,
  avatarByMemberId = {},
  onJoin,
  onDecline,
}) => {
  const show = Boolean(incomingCall && !inCall && participants.length > 0);
  const callerAvatar = incomingCall ? avatarByMemberId[incomingCall.initiatorId] : undefined;

  return (
    <AnimatePresence>
      {show && incomingCall && (
        <motion.div
          initial={{ opacity: 0, y: -36, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -28, scale: 0.94 }}
          transition={{ type: 'spring', stiffness: 410, damping: 28, mass: 0.9 }}
          role="dialog"
          aria-label="Incoming community audio call"
          className="fixed top-3.5 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-24px)] max-w-md overflow-hidden rounded-2xl border border-emerald-400/40 bg-[#211240]/96 text-white shadow-[0_18px_48px_-10px_rgba(16,185,129,0.35),0_12px_32px_-8px_rgba(91,33,182,0.55)] backdrop-blur-xl p-3.5 sm:p-4"
        >
          <motion.div
            aria-hidden="true"
            initial={{ x: '-100%' }}
            animate={{ x: '100%' }}
            transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 1.4, ease: 'easeInOut' }}
            className="pointer-events-none absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-emerald-400/80 to-transparent"
          />

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative shrink-0">
                <motion.span
                  aria-hidden="true"
                  animate={{ scale: [1, 1.42], opacity: [0.65, 0] }}
                  transition={{ duration: 1.5, repeat: Infinity, ease: 'easeOut' }}
                  className="absolute inset-0 rounded-full border-2 border-emerald-400/70"
                />
                <motion.span
                  aria-hidden="true"
                  animate={{ scale: [1, 1.25], opacity: [0.55, 0] }}
                  transition={{ duration: 1.5, delay: 0.45, repeat: Infinity, ease: 'easeOut' }}
                  className="absolute inset-0 rounded-full border border-purple-300/70"
                />
                <div className="relative w-11 h-11 rounded-full overflow-hidden bg-purple-600 text-white font-semibold text-base flex items-center justify-center shadow-sm">
                  {callerAvatar ? (
                    <img
                      src={callerAvatar}
                      alt={incomingCall.initiatorName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    getFirstLetter(incomingCall.initiatorName)
                  )}
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center border border-[#221342]">
                  <PhoneIncoming className="w-2.5 h-2.5" />
                </span>
              </div>

              <div className="min-w-0">
                <div className="text-sm font-semibold text-white truncate">
                  {incomingCall.initiatorName}
                </div>
                <div className="text-xs text-emerald-200/90 truncate tabular-nums">
                  Incoming audio call · {participants.length}{' '}
                  {participants.length === 1 ? 'member' : 'members'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <motion.button
                type="button"
                whileTap={{ scale: 0.93 }}
                onClick={onDecline}
                aria-label="Decline call"
                title="Dismiss"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-red-600/90 hover:bg-red-500 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <PhoneOff className="w-4 h-4" />
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                animate={{ scale: [1, 1.04, 1] }}
                transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
                disabled={isConnecting}
                onClick={onJoin}
                className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-md shadow-emerald-600/30"
              >
                <Phone className="w-4 h-4" />
                <span>{isConnecting ? 'Joining…' : 'Join'}</span>
              </motion.button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface VoiceCallBannerProps {
  inCall: boolean;
  isConnecting: boolean;
  isMuted: boolean;
  serverMuted?: boolean;
  speakerMuted: boolean;
  callElapsedSec: number;
  participants: CallParticipant[];
  onOpenCallPage: () => void;
  onJoinCall: () => void;
  onToggleMute: () => void;
  onToggleSpeakerMute: () => void;
  onLeaveCall: () => void;
}

export const VoiceCallBanner: React.FC<VoiceCallBannerProps> = ({
  inCall,
  isConnecting,
  isMuted,
  serverMuted = false,
  speakerMuted,
  callElapsedSec,
  participants,
  onOpenCallPage,
  onJoinCall,
  onToggleMute,
  onToggleSpeakerMute,
  onLeaveCall,
}) => {
  const effectiveMuted = Boolean(isMuted || serverMuted);
  const showBanner = inCall || participants.length > 0;
  const activeSpeaker = participants.find((p) => p.speaking && !p.muted);

  return (
    <AnimatePresence>
      {showBanner && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.18 }}
          className="relative z-20 px-3 sm:px-6 py-1.5 min-h-[48px] border-b border-purple-400/30 dark:border-purple-300/20 bg-[#DFD2F7]/85 dark:bg-[#2E1D52]/85 backdrop-blur-md flex items-center justify-between gap-2.5 shrink-0"
        >
          {inCall ? (
            <>
              <button
                type="button"
                onClick={onOpenCallPage}
                className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group py-1"
              >
                <span className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <Volume2 className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#210F3F] dark:text-white truncate group-hover:underline tabular-nums">
                    {activeSpeaker
                      ? `${activeSpeaker.fullName} speaking`
                      : 'Call active'}{' '}
                    · {formatCallTime(callElapsedSec)} · {participants.length}{' '}
                    {participants.length === 1 ? 'in call' : 'in call'}
                  </div>
                </div>
              </button>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={effectiveMuted ? 'Unmute mic' : 'Mute mic'}
                  title={effectiveMuted ? 'Muted' : 'Mute mic'}
                  className={`min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                    effectiveMuted
                      ? 'bg-red-500/20 text-red-700 dark:text-red-300'
                      : 'bg-purple-300/50 dark:bg-white/10 text-[#210F3F] dark:text-white hover:bg-purple-300/75 dark:hover:bg-white/15'
                  }`}
                >
                  {effectiveMuted ? (
                    <MicOff className="w-4 h-4" />
                  ) : (
                    <Mic className="w-4 h-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={onToggleSpeakerMute}
                  aria-label={speakerMuted ? 'Unmute speaker' : 'Mute speaker'}
                  title={speakerMuted ? 'Speaker muted' : 'Speaker on'}
                  className={`hidden sm:flex min-h-[38px] min-w-[38px] rounded-xl items-center justify-center transition-colors cursor-pointer ${
                    speakerMuted
                      ? 'bg-amber-500/25 text-amber-800 dark:text-amber-200'
                      : 'bg-purple-300/50 dark:bg-white/10 text-[#210F3F] dark:text-white hover:bg-purple-300/75 dark:hover:bg-white/15'
                  }`}
                >
                  {speakerMuted ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={onOpenCallPage}
                  className="min-h-[38px] px-3 rounded-xl text-xs font-semibold bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Call Room</span>
                </button>

                <button
                  type="button"
                  onClick={onLeaveCall}
                  aria-label="Leave call"
                  title="Leave call"
                  className="min-h-[38px] min-w-[38px] rounded-xl bg-red-600 hover:bg-red-700 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <PhoneOff className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <Phone className="w-3.5 h-3.5" />
                </span>
                <span className="text-xs font-medium text-[#210F3F] dark:text-white truncate tabular-nums">
                  Audio call live · {participants.map((p) => p.fullName).join(', ')}
                  {callElapsedSec > 0 ? ` · ${formatCallTime(callElapsedSec)}` : ''}
                </span>
              </div>

              <button
                type="button"
                disabled={isConnecting}
                onClick={onJoinCall}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>{isConnecting ? 'Joining…' : 'Join Call'}</span>
              </button>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface VoiceCallPageProps {
  inCall: boolean;
  isConnecting: boolean;
  isMuted: boolean;
  serverMuted?: boolean;
  speakerMuted: boolean;
  noiseGuard: boolean;
  isFounder: boolean;
  callElapsedSec: number;
  currentMemberId: string;
  communityCode: string;
  participants: CallParticipant[];
  onlineInvitees: MemberProfile[];
  audioLevels: Record<string, number>;
  avatarByMemberId?: Record<string, string>;
  subscriptionVerifiedByMemberId?: Record<string, boolean>;
  onJoinCall: () => void;
  onLeaveCall: () => void;
  onEndCallForEveryone: () => void;
  onBackToChat: () => void;
  onRingMember: (memberId?: string) => boolean;
  onToggleMute: () => void;
  onToggleSpeakerMute: () => void;
  onToggleNoiseGuard: () => void;
}

const BAR_WEIGHTS = [0.45, 0.85, 1.0, 0.78, 0.5];

export const VoiceCallPage: React.FC<VoiceCallPageProps> = ({
  inCall,
  isConnecting,
  isMuted,
  serverMuted = false,
  speakerMuted,
  noiseGuard,
  isFounder,
  callElapsedSec,
  currentMemberId,
  communityCode,
  participants,
  onlineInvitees,
  audioLevels,
  avatarByMemberId = {},
  subscriptionVerifiedByMemberId = {},
  onJoinCall,
  onLeaveCall,
  onEndCallForEveryone,
  onBackToChat,
  onRingMember,
  onToggleMute,
  onToggleSpeakerMute,
  onToggleNoiseGuard,
}) => {
  const effectiveMuted = Boolean(isMuted || serverMuted);
  const [copiedCode, setCopiedCode] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [endMenuOpen, setEndMenuOpen] = useState(false);
  const [rungIds, setRungIds] = useState<Record<string, boolean>>({});

  const handleCopyCode = async () => {
    if (!communityCode) return;
    try {
      await navigator.clipboard.writeText(communityCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard error
    }
  };

  const handlePing = (memberId?: string) => {
    if (!onRingMember(memberId)) return;
    const key = memberId || '__all__';
    setRungIds((prev) => ({ ...prev, [key]: true }));
    window.setTimeout(() => {
      setRungIds((prev) => ({ ...prev, [key]: false }));
    }, 3000);
  };

  const handleCutButtonClick = () => {
    if (!inCall) {
      onBackToChat();
      return;
    }
    if (isFounder && participants.length > 1) {
      setEndMenuOpen((v) => !v);
      return;
    }
    onLeaveCall();
  };

  const gridClass =
    participants.length <= 1
      ? 'grid-cols-1 max-w-sm'
      : participants.length <= 2
        ? 'grid-cols-1 sm:grid-cols-2 max-w-2xl'
        : participants.length <= 4
          ? 'grid-cols-2 max-w-3xl'
          : 'grid-cols-2 lg:grid-cols-3 max-w-4xl';

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="relative flex-1 min-h-0 flex flex-col justify-between bg-gradient-to-b from-[#1D103B] via-[#160B2E] to-[#110724] text-white"
    >
      {/* Top 3-Zone Bar */}
      <div className="relative z-20 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 border-b border-purple-300/12">
        <button
          type="button"
          onClick={onBackToChat}
          className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/15 text-purple-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Chat</span>
        </button>

        <div className="text-center min-w-0">
          <div className="text-sm font-semibold text-white truncate">
            BeepBoop Audio Call
          </div>
          <div className="inline-flex items-center gap-2 text-xs text-purple-200/80 tabular-nums">
            {(inCall || participants.length > 0) && callElapsedSec > 0 && (
              <>
                <span className="font-mono text-emerald-300">
                  {formatCallTime(callElapsedSec)}
                </span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span className="inline-flex items-center gap-1">
              <Users className="w-3.5 h-3.5" />
              <span>
                {participants.length}{' '}
                {participants.length === 1 ? 'member' : 'members'}
              </span>
            </span>
          </div>
        </div>

        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setInviteOpen((v) => !v)}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/15 text-purple-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span className="hidden sm:inline">Invite</span>
            {onlineInvitees.length > 0 && (
              <span className="text-[11px] font-mono text-emerald-300 tabular-nums">
                {onlineInvitees.length}
              </span>
            )}
          </button>

          <AnimatePresence>
            {inviteOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.97 }}
                transition={{ duration: 0.16 }}
                className="absolute right-0 mt-2 w-72 rounded-2xl border border-purple-300/20 bg-[#221342]/95 backdrop-blur-md shadow-2xl p-3.5 space-y-3 z-30"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">
                    Invite to Audio Call
                  </span>
                  <button
                    type="button"
                    onClick={() => setInviteOpen(false)}
                    aria-label="Close invite menu"
                    className="p-1 rounded-lg text-purple-200/75 hover:text-white hover:bg-white/10 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {inCall && onlineInvitees.length > 0 ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-purple-200/75">
                      <span>Online in community</span>
                      <button
                        type="button"
                        onClick={() => handlePing()}
                        className="font-semibold text-purple-200 hover:text-white cursor-pointer"
                      >
                        {rungIds.__all__ ? 'Rung All' : 'Ring All'}
                      </button>
                    </div>
                    <div className="max-h-44 overflow-y-auto space-y-1.5">
                      {onlineInvitees.map((m) => (
                        <div
                          key={m.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-white/6"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-7 h-7 rounded-full overflow-hidden bg-purple-600 text-white text-xs font-semibold flex items-center justify-center shrink-0">
                              {(m.avatarUrl || avatarByMemberId[m.id]) ? (
                                <img
                                  src={m.avatarUrl || avatarByMemberId[m.id]}
                                  alt={m.fullName}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                getFirstLetter(m.fullName)
                              )}
                            </div>
                            <span className="text-xs font-medium text-white truncate">
                              {m.fullName}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handlePing(m.id)}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-purple-600 hover:bg-purple-500 text-white transition-colors shrink-0 cursor-pointer"
                          >
                            {rungIds[m.id] ? 'Rung' : 'Ring'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-purple-200/70">
                    {inCall
                      ? 'All currently online members are already in this call.'
                      : 'Join the call first to ring online members.'}
                  </p>
                )}

                {communityCode ? (
                  <div className="pt-2 border-t border-purple-300/15 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] text-purple-200/70">
                        Community Code
                      </div>
                      <div className="font-mono text-xs font-semibold text-white truncate">
                        {communityCode}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/15 text-purple-100 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                ) : (
                  <div className="pt-2 border-t border-purple-300/15 text-[11px] text-purple-200/70">
                    Community Code is only accessible for verified profiles.
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Center Acoustic Stage */}
      <div className="relative flex-1 overflow-y-auto px-4 sm:px-6 py-6 flex flex-col items-center justify-center">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(124,58,237,0.16),transparent_65%)]"
        />

        {!inCall && participants.length === 0 ? (
          <div className="relative z-10 text-center space-y-5 max-w-sm">
            <div className="w-24 h-24 rounded-full bg-purple-600/25 border border-purple-300/25 flex items-center justify-center mx-auto">
              <Phone className="w-9 h-9 text-purple-200" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-xl font-semibold text-white">
                {isConnecting ? 'Connecting Audio…' : 'Start Group Audio Call'}
              </h2>
              <p className="text-xs leading-relaxed text-purple-200/75">
                Online members are automatically notified when you start. You can switch back to Chat anytime without hanging up.
              </p>
            </div>
            <button
              type="button"
              disabled={isConnecting}
              onClick={onJoinCall}
              className="min-h-[48px] inline-flex items-center gap-2 px-7 rounded-full text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg transition-colors cursor-pointer"
            >
              <Phone className="w-4 h-4" />
              <span>{isConnecting ? 'Connecting…' : 'Start Audio Call'}</span>
            </button>
          </div>
        ) : (
          <div className="relative z-10 w-full flex flex-col items-center gap-6">
            <div className={`w-full mx-auto grid gap-4 ${gridClass}`}>
              {participants.map((p) => {
                const isSelf = p.memberId === currentMemberId;
                const activeSpeaking = p.speaking && !p.muted;
                const rawLevel = p.muted
                  ? 0
                  : audioLevels[p.memberId] ?? (activeSpeaking ? 0.5 : 0);
                const haloScale = 1 + rawLevel * 0.22;

                return (
                  <motion.div
                    key={p.memberId}
                    layout
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className={`relative rounded-3xl p-5 sm:p-6 flex flex-col items-center justify-center text-center gap-3.5 border transition-colors ${
                      activeSpeaking
                        ? 'bg-[#2C1B54]/95 border-emerald-400/55 shadow-[0_8px_32px_rgba(16,185,129,0.12)]'
                        : 'bg-[#241545]/85 border-purple-300/15'
                    }`}
                  >
                    {p.noiseGuard && (
                      <span
                        title="Noise Guard active"
                        className="absolute top-4 left-4 text-purple-200/60"
                      >
                        <ShieldCheck className="w-4 h-4" />
                      </span>
                    )}

                    <span
                      title={p.muted ? 'Muted' : 'Mic active'}
                      className={`absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center ${
                        p.muted
                          ? 'bg-red-500/20 text-red-300'
                          : activeSpeaking
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-white/8 text-purple-200/80'
                      }`}
                    >
                      {p.muted ? (
                        <MicOff className="w-4 h-4" />
                      ) : (
                        <Mic className="w-4 h-4" />
                      )}
                    </span>

                    {/* Uniform Purple First-Letter Disc with Dynamic Voice Halo */}
                    <div className="relative flex items-center justify-center my-1">
                      <span
                        aria-hidden="true"
                        style={{
                          transform: `scale(${haloScale.toFixed(3)})`,
                          opacity: activeSpeaking ? 0.3 + rawLevel * 0.55 : 0,
                        }}
                        className="absolute inset-0 rounded-full border-2 border-emerald-400 transition-transform duration-100"
                      />
                      <div
                        className={`relative w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden ${getAvatarColorClass(
                          p.avatarColor
                        )} text-3xl font-semibold flex items-center justify-center shadow-lg ${
                          activeSpeaking ? 'ring-2 ring-emerald-400/90' : ''
                        }`}
                      >
                        {avatarByMemberId[p.memberId] ? (
                          <img
                            src={avatarByMemberId[p.memberId]}
                            alt={p.fullName}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          getFirstLetter(p.fullName)
                        )}
                      </div>
                    </div>

                    <div className="space-y-0.5 max-w-full">
                      <div className="flex items-center justify-center gap-1.5">
                        <span className="text-sm sm:text-base font-semibold text-white truncate max-w-[190px]">
                          {p.fullName}
                          {isSelf ? ' (You)' : ''}
                        </span>
                        {(p.isFounder || p.verified) && (
                          <VerifiedBadge
                            variant={subscriptionVerifiedByMemberId[p.memberId] ? 'app' : 'verified'}
                            size={15}
                          />
                        )}
                      </div>
                      <div className="text-xs text-purple-200/75">
                        {p.roleTitle} ·{' '}
                        {p.muted
                          ? 'Muted'
                          : activeSpeaking
                            ? 'Speaking'
                            : 'Listening'}
                      </div>
                    </div>

                    {/* 5-bar Live Acoustic Voice Meter (GPU scaleY) */}
                    <div
                      aria-hidden="true"
                      className="h-4 flex items-end justify-center gap-1 pt-0.5"
                    >
                      {BAR_WEIGHTS.map((weight, idx) => {
                        const barScale = p.muted
                          ? 0.22
                          : 0.22 + Math.min(1, rawLevel * weight * 1.35) * 0.78;
                        return (
                          <span
                            key={idx}
                            style={{
                              transform: `scaleY(${barScale.toFixed(2)})`,
                            }}
                            className={`w-1 h-4 origin-bottom rounded-full transition-transform duration-100 ${
                              activeSpeaking
                                ? 'bg-emerald-400'
                                : 'bg-purple-300/30'
                            }`}
                          />
                        );
                      })}
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {!inCall && participants.length > 0 && (
              <button
                type="button"
                disabled={isConnecting}
                onClick={onJoinCall}
                className="min-h-[48px] inline-flex items-center gap-2 px-7 rounded-full text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg transition-colors cursor-pointer"
              >
                <Phone className="w-4 h-4" />
                <span>{isConnecting ? 'Joining…' : 'Join Audio Call'}</span>
              </button>
            )}

            {/* Quiet Online Members Ring Tray when in call */}
            {inCall && onlineInvitees.length > 0 && (
              <div className="w-full max-w-2xl pt-2 flex flex-col items-center gap-2">
                <div className="text-[11px] text-purple-200/70">
                  Online in community · Tap to ring
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {onlineInvitees.slice(0, 6).map((member) => {
                    const isDnd = member.availabilityStatus === 'dnd';
                    const isFocusing = member.availabilityStatus === 'focusing';
                    return (
                      <button
                        key={member.id}
                        type="button"
                        disabled={isDnd}
                        onClick={() => {
                          if (!isDnd) handlePing(member.id);
                        }}
                        title={
                          isDnd
                            ? `${member.fullName} is on Do Not Disturb`
                            : isFocusing
                              ? `${member.fullName} is Focusing (silent ring)`
                              : `Ring ${member.fullName}`
                        }
                        className={`min-h-[38px] inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs transition-colors ${
                          isDnd
                            ? 'bg-white/5 border-rose-400/20 text-purple-200/55 cursor-not-allowed'
                            : 'bg-white/8 hover:bg-white/14 border-purple-300/15 text-purple-100 cursor-pointer'
                        }`}
                      >
                        <span className="w-6 h-6 rounded-full overflow-hidden bg-purple-600 text-white text-[11px] font-semibold flex items-center justify-center shrink-0">
                          {(member.avatarUrl || avatarByMemberId[member.id]) ? (
                            <img
                              src={member.avatarUrl || avatarByMemberId[member.id]}
                              alt={member.fullName}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            getFirstLetter(member.fullName)
                          )}
                        </span>
                        <span className="truncate max-w-[120px]">
                          {member.fullName}
                        </span>
                        {isDnd ? (
                          <span className="text-[11px] font-semibold text-rose-300">
                            DND
                          </span>
                        ) : (
                          <>
                            <BellRing className="w-3.5 h-3.5 text-purple-300 shrink-0" />
                            <span
                              className={`text-[11px] font-semibold ${
                                isFocusing ? 'text-amber-300' : 'text-emerald-300'
                              }`}
                            >
                              {rungIds[member.id]
                                ? 'Rung'
                                : isFocusing
                                  ? 'Focusing'
                                  : 'Ring'}
                            </span>
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Ergonomic 5-Control Dock */}
      <div className="relative z-20 px-4 sm:px-6 py-4 border-t border-purple-300/12 bg-[#140A2B]/90 backdrop-blur-md">
        <div className="max-w-lg mx-auto flex items-center justify-around gap-2">
          <button
            type="button"
            disabled={!inCall}
            onClick={onToggleSpeakerMute}
            className="min-w-[52px] flex flex-col items-center gap-1.5 group disabled:opacity-40 cursor-pointer"
          >
            <span
              className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-colors ${
                speakerMuted
                  ? 'bg-amber-500/25 text-amber-200'
                  : 'bg-white/10 text-white group-hover:bg-white/18'
              }`}
            >
              {speakerMuted ? (
                <VolumeX className="w-5 h-5" />
              ) : (
                <Volume2 className="w-5 h-5" />
              )}
            </span>
            <span className="text-[11px] font-medium text-purple-100/85 whitespace-nowrap">
              {speakerMuted ? 'Speaker Off' : 'Speaker'}
            </span>
          </button>

          <button
            type="button"
            disabled={!inCall}
            onClick={onToggleNoiseGuard}
            className="min-w-[52px] flex flex-col items-center gap-1.5 group disabled:opacity-40 cursor-pointer"
          >
            <span
              className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-colors ${
                noiseGuard
                  ? 'bg-emerald-500/22 text-emerald-200'
                  : 'bg-white/10 text-purple-200 group-hover:bg-white/18'
              }`}
            >
              <ShieldCheck className="w-5 h-5" />
            </span>
            <span className="text-[11px] font-medium text-purple-100/85 whitespace-nowrap">
              Noise Guard
            </span>
          </button>

          <button
            type="button"
            disabled={!inCall}
            onClick={onToggleMute}
            className="min-w-[52px] flex flex-col items-center gap-1.5 group disabled:opacity-40 cursor-pointer"
          >
            <span
              className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-colors ${
                effectiveMuted
                  ? 'bg-white text-[#1B0F35]'
                  : 'bg-white/10 text-white group-hover:bg-white/18'
              }`}
            >
              {effectiveMuted ? (
                <MicOff className="w-5 h-5" />
              ) : (
                <Mic className="w-5 h-5" />
              )}
            </span>
            <span className="text-[11px] font-medium text-purple-100/85 whitespace-nowrap">
              {serverMuted ? 'Muted' : effectiveMuted ? 'Unmute' : 'Mute'}
            </span>
          </button>

          <button
            type="button"
            onClick={onBackToChat}
            className="min-w-[52px] flex flex-col items-center gap-1.5 group cursor-pointer"
          >
            <span className="w-12 h-12 rounded-2xl bg-white/10 text-white group-hover:bg-white/18 flex items-center justify-center transition-colors">
              <MessageSquare className="w-5 h-5" />
            </span>
            <span className="text-[11px] font-medium text-purple-100/85 whitespace-nowrap">
              Chat
            </span>
          </button>

          <div className="relative">
            <AnimatePresence>
              {endMenuOpen && isFounder && inCall && participants.length > 1 && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.96 }}
                  transition={{ duration: 0.15 }}
                  className="absolute bottom-full right-0 mb-3 w-52 rounded-2xl border border-purple-300/20 bg-[#221342]/95 backdrop-blur-md shadow-2xl p-2 space-y-1 z-30"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setEndMenuOpen(false);
                      onLeaveCall();
                    }}
                    className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-medium text-purple-100 hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    Leave Call (Keep Active)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEndMenuOpen(false);
                      onEndCallForEveryone();
                    }}
                    className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-semibold text-red-200 bg-red-600/35 hover:bg-red-600/55 transition-colors cursor-pointer"
                  >
                    End Call for Everyone
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            <button
              type="button"
              onClick={handleCutButtonClick}
              className="min-w-[52px] flex flex-col items-center gap-1.5 group cursor-pointer"
            >
              <span className="w-12 h-12 rounded-2xl bg-red-600 hover:bg-red-500 text-white flex items-center justify-center shadow-lg transition-colors">
                <PhoneOff className="w-5 h-5" />
              </span>
              <span className="text-[11px] font-medium text-red-200 whitespace-nowrap">
                End
              </span>
            </button>
          </div>
        </div>
        <PoweredByEcoFooter tone="on-dark" className="pt-2 pb-0" />
      </div>
    </motion.div>
  );
};
