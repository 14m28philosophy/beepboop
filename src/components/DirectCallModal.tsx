import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  SwitchCamera,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { DirectCallStatus } from '../hooks/useDirectCall';
import type { AvailabilityStatus, DirectCallMode, MemberProfile } from '../types/chat';
import { getAvatarColorClass, getFirstLetter } from '../data/communityProfiles';
import { VerifiedBadge } from './VerifiedBadge';

interface DirectCallModalProps {
  callStatus: DirectCallStatus;
  callMode: DirectCallMode;
  peerMember: MemberProfile | null;
  currentAvailability?: AvailabilityStatus;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  isMicMuted: boolean;
  isCameraEnabled: boolean;
  isSpeakerMuted: boolean;
  peerMicMuted: boolean;
  peerCameraEnabled: boolean;
  facingMode: 'user' | 'environment';
  canFlipCamera: boolean;
  callDurationSec: number;
  callError: string | null;
  onClearError: () => void;
  onAccept: () => void;
  onDecline: () => void;
  onEnd: () => void;
  onToggleMic: () => void;
  onToggleCamera: () => void;
  onFlipCamera: () => void;
  onToggleSpeaker: () => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const DirectCallModal: React.FC<DirectCallModalProps> = ({
  callStatus,
  callMode,
  peerMember,
  currentAvailability = 'available',
  localStream,
  remoteStream,
  isMicMuted,
  isCameraEnabled,
  isSpeakerMuted,
  peerMicMuted,
  peerCameraEnabled,
  facingMode,
  canFlipCamera,
  callDurationSec,
  callError,
  onClearError,
  onAccept,
  onDecline,
  onEnd,
  onToggleMic,
  onToggleCamera,
  onFlipCamera,
  onToggleSpeaker,
}) => {
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
    if (remoteAudioRef.current && remoteStream) {
      remoteAudioRef.current.srcObject = remoteStream;
      remoteAudioRef.current.muted = isSpeakerMuted;
    }
  }, [remoteStream, isSpeakerMuted]);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  // Subtle Web Audio ring chime for incoming call (silenced if Focusing)
  useEffect(() => {
    if (callStatus !== 'incoming' || currentAvailability === 'focusing') return;
    let ctx: AudioContext | null = null;
    let intervalId: number | null = null;

    const ringOnce = () => {
      try {
        if (!ctx) {
          const Ctor =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          ctx = new Ctor();
        }
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.16);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.09, now + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.55);
      } catch {
        // Autoplay restriction before gesture
      }
    };

    ringOnce();
    intervalId = window.setInterval(ringOnce, 2200);
    return () => {
      if (intervalId !== null) window.clearInterval(intervalId);
      if (ctx) ctx.close().catch(() => {});
    };
  }, [callStatus, currentAvailability]);

  const peerName = peerMember?.fullName || 'Member';
  const showVideoStage = callMode === 'video' && callStatus !== 'incoming';

  return (
    <>
      {/* Hidden audio element ensures audio plays cleanly in audio-only or speaker-muted toggles */}
      {remoteStream && (
        <audio ref={remoteAudioRef} autoPlay playsInline muted={isSpeakerMuted} className="hidden" />
      )}

      {/* Non-blocking call error toast */}
      <AnimatePresence>
        {callError && callStatus === 'idle' && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[75] px-4 py-2.5 rounded-2xl border border-rose-400/45 bg-[#24123D]/95 backdrop-blur-xl text-white text-xs font-medium shadow-2xl flex items-center gap-3"
          >
            <span>{callError}</span>
            <button
              type="button"
              onClick={onClearError}
              className="text-rose-300 hover:text-white font-bold cursor-pointer"
            >
              Dismiss
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {callStatus !== 'idle' && peerMember && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#0D061C]/82 backdrop-blur-2xl"
          >
            {callStatus === 'incoming' ? (
              <motion.div
                initial={{ scale: 0.92, y: 12 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.92, y: 12 }}
                className="w-full max-w-sm rounded-3xl border border-purple-300/25 bg-[#1B0F36]/95 p-6 text-center text-white shadow-2xl space-y-5"
              >
                <div className="flex flex-col items-center gap-3">
                  <div className="relative">
                    <div className="w-20 h-20 rounded-full overflow-hidden ring-4 ring-emerald-400/70 animate-pulse flex items-center justify-center text-2xl font-bold bg-purple-700">
                      {peerMember.avatarUrl ? (
                        <img
                          src={peerMember.avatarUrl}
                          alt={peerName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        getFirstLetter(peerName)
                      )}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-center gap-1.5">
                      <h2 className="text-lg font-bold truncate">{peerName}</h2>
                      {peerMember.verified && (
                        <VerifiedBadge
                          variant={peerMember.subscriptionVerified ? 'app' : 'verified'}
                          size={16}
                        />
                      )}
                    </div>
                    <p className="text-xs font-medium text-purple-200/85">
                      Incoming Personal {callMode === 'video' ? 'Video' : 'Audio'} Call…
                      {currentAvailability === 'focusing' ? ' (Silent · Focusing)' : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-center gap-5 pt-2">
                  <button
                    type="button"
                    onClick={onDecline}
                    aria-label="Decline call"
                    className="w-14 h-14 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow-lg transition-transform hover:scale-105 cursor-pointer"
                  >
                    <PhoneOff className="w-6 h-6" />
                  </button>
                  <button
                    type="button"
                    onClick={onAccept}
                    aria-label="Accept call"
                    className="w-14 h-14 rounded-full bg-emerald-500 hover:bg-emerald-400 text-[#052E16] flex items-center justify-center shadow-lg transition-transform hover:scale-105 cursor-pointer"
                  >
                    {callMode === 'video' ? (
                      <Video className="w-6 h-6" />
                    ) : (
                      <Phone className="w-6 h-6" />
                    )}
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                initial={{ scale: 0.96, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.96, opacity: 0 }}
                className="relative w-full max-w-3xl h-[82vh] max-h-[680px] rounded-3xl overflow-hidden border border-white/20 bg-[#140A29]/95 shadow-[0_24px_80px_rgba(0,0,0,0.6)] flex flex-col justify-between text-white"
              >
                {/* Remote Video Layer */}
                {showVideoStage && remoteStream && peerCameraEnabled ? (
                  <video
                    ref={remoteVideoRef}
                    autoPlay
                    playsInline
                    muted={isSpeakerMuted}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-gradient-to-b from-[#231247] to-[#110824] p-6">
                    <div
                      className={`w-24 h-24 rounded-full overflow-hidden ring-4 ${
                        callStatus === 'active'
                          ? 'ring-emerald-400/75'
                          : 'ring-purple-400/60 animate-pulse'
                      } ${getAvatarColorClass(peerMember.avatarColor)} flex items-center justify-center text-3xl font-bold`}
                    >
                      {peerMember.avatarUrl ? (
                        <img
                          src={peerMember.avatarUrl}
                          alt={peerName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        getFirstLetter(peerName)
                      )}
                    </div>
                    <div className="text-center space-y-1">
                      <div className="flex items-center justify-center gap-1.5">
                        <span className="text-xl font-bold">{peerName}</span>
                        {peerMember.verified && (
                          <VerifiedBadge
                            variant={peerMember.subscriptionVerified ? 'app' : 'verified'}
                            size={16}
                          />
                        )}
                      </div>
                      <p className="text-xs text-purple-200/80 font-mono">
                        {callStatus === 'outgoing'
                          ? 'Calling…'
                          : callStatus === 'connecting'
                            ? 'Connecting encrypted media…'
                            : callMode === 'video' && !peerCameraEnabled
                              ? `Camera off · ${formatDuration(callDurationSec)}`
                              : `In call · ${formatDuration(callDurationSec)}`}
                      </p>
                    </div>
                  </div>
                )}

                {/* Top Status Header */}
                <div className="relative z-10 px-5 py-4 flex items-center justify-between gap-3 bg-gradient-to-b from-black/60 to-transparent">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold truncate">{peerName}</span>
                      {peerMicMuted && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/25 border border-rose-400/40 text-[10px] font-semibold text-rose-200">
                          <MicOff className="w-2.5 h-2.5" />
                          Muted
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono text-purple-100/80 tabular-nums">
                      {callStatus === 'active'
                        ? formatDuration(callDurationSec)
                        : callStatus === 'outgoing'
                          ? 'Ringing…'
                          : 'Connecting…'}
                    </div>
                  </div>
                </div>

                {/* Local Video PiP */}
                {showVideoStage && localStream && isCameraEnabled && (
                  <div className="absolute right-4 bottom-24 z-20 w-28 sm:w-36 aspect-[3/4] rounded-2xl overflow-hidden border border-white/35 bg-black/50 shadow-2xl">
                    <video
                      ref={localVideoRef}
                      autoPlay
                      playsInline
                      muted
                      className={`w-full h-full object-cover ${
                        facingMode === 'user' ? '-scale-x-100' : ''
                      }`}
                    />
                  </div>
                )}

                {/* Bottom Glass Controls Bar */}
                <div className="relative z-20 pb-6 pt-4 px-4 bg-gradient-to-t from-black/70 to-transparent flex items-center justify-center">
                  <div className="inline-flex items-center gap-2.5 sm:gap-3 px-4 py-2.5 rounded-full border border-white/25 bg-black/45 backdrop-blur-xl shadow-2xl">
                    <button
                      type="button"
                      onClick={onToggleMic}
                      aria-label={isMicMuted ? 'Unmute microphone' : 'Mute microphone'}
                      title={isMicMuted ? 'Unmute' : 'Mute'}
                      className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                        isMicMuted
                          ? 'bg-rose-500/85 text-white'
                          : 'bg-white/15 hover:bg-white/25 text-white'
                      }`}
                    >
                      {isMicMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                    </button>

                    {callMode === 'video' && (
                      <button
                        type="button"
                        onClick={onToggleCamera}
                        aria-label={isCameraEnabled ? 'Turn camera off' : 'Turn camera on'}
                        title={isCameraEnabled ? 'Turn camera off' : 'Turn camera on'}
                        className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                          !isCameraEnabled
                            ? 'bg-rose-500/85 text-white'
                            : 'bg-white/15 hover:bg-white/25 text-white'
                        }`}
                      >
                        {isCameraEnabled ? (
                          <Video className="w-5 h-5" />
                        ) : (
                          <VideoOff className="w-5 h-5" />
                        )}
                      </button>
                    )}

                    {callMode === 'video' && canFlipCamera && (
                      <button
                        type="button"
                        onClick={onFlipCamera}
                        aria-label={
                          facingMode === 'user'
                            ? 'Switch to back camera'
                            : 'Switch to front camera'
                        }
                        title={
                          facingMode === 'user'
                            ? 'Switch to back camera'
                            : 'Switch to front camera'
                        }
                        className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <SwitchCamera className="w-5 h-5" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={onToggleSpeaker}
                      aria-label={isSpeakerMuted ? 'Unmute speaker' : 'Mute speaker'}
                      title={isSpeakerMuted ? 'Unmute speaker' : 'Mute speaker'}
                      className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                        isSpeakerMuted
                          ? 'bg-amber-500/85 text-black'
                          : 'bg-white/15 hover:bg-white/25 text-white'
                      }`}
                    >
                      {isSpeakerMuted ? (
                        <VolumeX className="w-5 h-5" />
                      ) : (
                        <Volume2 className="w-5 h-5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={onEnd}
                      aria-label="End call"
                      title="End call"
                      className="w-12 h-11 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow-lg transition-colors cursor-pointer"
                    >
                      <PhoneOff className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
