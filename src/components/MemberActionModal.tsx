import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Ban,
  Clock,
  MicOff,
  Shield,
  ShieldOff,
  UserMinus,
  Volume2,
  X,
} from 'lucide-react';
import { getAvatarColorClass, getFirstLetter } from '../data/communityProfiles';
import { MemberProfile } from '../types/chat';
import { VerifiedBadge } from './VerifiedBadge';

export type MemberActionType =
  | 'verify'
  | 'unverify'
  | 'make_admin'
  | 'remove_admin'
  | 'mute'
  | 'unmute'
  | 'remove'
  | 'ban';

interface MemberActionModalProps {
  targetMember: MemberProfile | null;
  viewerProfile: MemberProfile | null;
  onClose: () => void;
  onAction: (
    targetId: string,
    action: MemberActionType,
    durationText?: string
  ) => Promise<void>;
}

function formatRemainingTime(targetMs: number, nowMs: number): string {
  const diffSec = Math.max(0, Math.ceil((targetMs - nowMs) / 1000));
  if (diffSec <= 0) return 'Expiring…';
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;

  if (days > 0) {
    return `${days}d ${hours}h ${mins}m ${secs}s`;
  }
  if (hours > 0) {
    return `${hours}h ${mins}m ${secs}s`;
  }
  if (mins > 0) {
    return `${mins}m ${secs}s`;
  }
  return `${secs}s`;
}

export const MemberActionModal: React.FC<MemberActionModalProps> = ({
  targetMember,
  viewerProfile,
  onClose,
  onAction,
}) => {
  const [durationText, setDurationText] = useState('');
  const [confirmBan, setConfirmBan] = useState(false);
  const [submittingAction, setSubmittingAction] = useState<MemberActionType | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setDurationText('');
    setConfirmBan(false);
    setSubmittingAction(null);
  }, [targetMember?.id]);

  useEffect(() => {
    if (!targetMember?.isMuted || typeof targetMember.mutedUntil !== 'number') {
      return;
    }
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [targetMember?.id, targetMember?.isMuted, targetMember?.mutedUntil]);

  if (!targetMember || !viewerProfile) return null;

  const isFounder = viewerProfile.isFounder;
  const isAdmin = Boolean(viewerProfile.isAdmin);
  const isVerifiedViewer = Boolean(viewerProfile.verified);

  const canManageAdminControls =
    !targetMember.isFounder &&
    targetMember.id !== viewerProfile.id &&
    (isFounder || (isAdmin && !targetMember.isAdmin));

  const canUnmuteMember =
    !targetMember.isFounder &&
    targetMember.id !== viewerProfile.id &&
    (isFounder || isAdmin || isVerifiedViewer);

  const isTargetMuted = Boolean(
    targetMember.isMuted &&
      (targetMember.mutedUntil == null || nowMs < targetMember.mutedUntil)
  );

  const runAction = async (action: MemberActionType, duration?: string) => {
    if (submittingAction) return;
    setSubmittingAction(action);
    try {
      await onAction(targetMember.id, action, duration);
      if (action === 'mute') {
        setDurationText('');
      }
      if (action === 'ban' || action === 'remove') {
        onClose();
      }
    } finally {
      setSubmittingAction(null);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-[#140B27]/70 backdrop-blur-xs"
        />

        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={`Manage ${targetMember.fullName}`}
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 10 }}
          transition={{ duration: 0.18 }}
          className="relative z-10 w-full max-w-md rounded-2xl border border-purple-400/35 dark:border-purple-300/20 bg-[#EFE9FC] dark:bg-[#23153F] text-[#210F3F] dark:text-white shadow-2xl overflow-hidden"
        >
          {/* Header with Member Identity */}
          <div className="px-5 py-4 border-b border-purple-400/25 dark:border-purple-300/15 flex items-start justify-between gap-3 bg-[#E5DBFA] dark:bg-[#2B1B4D]">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-11 h-11 rounded-full ${getAvatarColorClass(
                  targetMember.avatarColor
                )} font-semibold text-base flex items-center justify-center shrink-0`}
              >
                {getFirstLetter(targetMember.fullName)}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-sm font-semibold truncate">
                    {targetMember.fullName}
                  </h3>
                  {targetMember.verified && (
                    <VerifiedBadge
                      variant={targetMember.subscriptionVerified ? 'app' : 'verified'}
                      size={15}
                    />
                  )}
                </div>
                <div className="text-xs text-purple-700 dark:text-purple-300 truncate">
                  {targetMember.roleTitle}
                </div>
                {targetMember.bio && (
                  <p className="mt-1 text-[11px] text-[#442874] dark:text-purple-200/80 line-clamp-2">
                    {targetMember.bio}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close member options"
              className="p-1.5 rounded-xl text-purple-700 dark:text-purple-200 hover:bg-purple-400/20 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
            {/* Active Mute Status Banner */}
            {isTargetMuted && (
              <div className="p-3 rounded-xl border border-amber-500/35 bg-amber-500/10 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-200">
                    <MicOff className="w-3.5 h-3.5" />
                    <span>Currently Muted for Call &amp; Chat</span>
                  </span>
                  {typeof targetMember.mutedUntil === 'number' && (
                    <span className="font-mono text-xs font-semibold text-amber-800 dark:text-amber-200 tabular-nums">
                      {formatRemainingTime(targetMember.mutedUntil, nowMs)}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-amber-900/85 dark:text-amber-100/80">
                  {typeof targetMember.mutedUntil === 'number'
                    ? `Duration: ${targetMember.muteLabel || 'Timed mute'}`
                    : 'Muted until unmuted by the Founder or a verified member.'}
                </p>
                {canUnmuteMember && (
                  <button
                    type="button"
                    disabled={submittingAction !== null}
                    onClick={() => void runAction('unmute')}
                    className="mt-1.5 w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>
                      {submittingAction === 'unmute' ? 'Unmuting…' : 'Unmute Member'}
                    </span>
                  </button>
                )}
              </div>
            )}

            {/* Option 1: Mute for Call & Chat, Remove, Verify & Make Admin */}
            {canManageAdminControls && (
              <section className="p-3.5 rounded-xl border border-purple-400/30 dark:border-purple-300/15 bg-[#E6DDF9] dark:bg-[#2B1B4B] space-y-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-purple-800 dark:text-purple-200">
                  Member Controls &amp; Roles
                </div>

                {/* Verify / Make Admin buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={
                      submittingAction !== null ||
                      (targetMember.verified && Boolean(targetMember.isAdmin))
                    }
                    onClick={() =>
                      void runAction(targetMember.verified ? 'unverify' : 'verify')
                    }
                    title={
                      targetMember.verified && targetMember.isAdmin
                        ? 'Remove Admin role first before removing verification'
                        : undefined
                    }
                    className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-purple-400/35 dark:border-purple-300/20 bg-white/60 dark:bg-[#36245E] hover:bg-white/90 dark:hover:bg-[#412C6F] text-[#210F3F] dark:text-white transition-colors disabled:opacity-45 cursor-pointer"
                  >
                    {targetMember.verified ? (
                      <>
                        <ShieldOff className="w-3.5 h-3.5 text-purple-700 dark:text-purple-300" />
                        <span>
                          {submittingAction === 'unverify'
                            ? 'Updating…'
                            : 'Remove Verify'}
                        </span>
                      </>
                    ) : (
                      <>
                        <VerifiedBadge size={14} />
                        <span>
                          {submittingAction === 'verify'
                            ? 'Verifying…'
                            : 'Verify Profile'}
                        </span>
                      </>
                    )}
                  </button>

                  {isFounder && (
                    <button
                      type="button"
                      disabled={submittingAction !== null}
                      onClick={() =>
                        void runAction(
                          targetMember.isAdmin ? 'remove_admin' : 'make_admin'
                        )
                      }
                      className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-purple-400/35 dark:border-purple-300/20 bg-white/60 dark:bg-[#36245E] hover:bg-white/90 dark:hover:bg-[#412C6F] text-[#210F3F] dark:text-white transition-colors disabled:opacity-45 cursor-pointer"
                    >
                      <Shield className="w-3.5 h-3.5 text-purple-700 dark:text-purple-300" />
                      <span>
                        {submittingAction === 'make_admin' ||
                        submittingAction === 'remove_admin'
                          ? 'Updating…'
                          : targetMember.isAdmin
                            ? 'Remove Admin'
                            : 'Make Admin'}
                      </span>
                    </button>
                  )}
                </div>

                {/* Mute for Call & Chat with free-text timing */}
                <div className="pt-2 border-t border-purple-400/20 dark:border-purple-300/12 space-y-2">
                  <label
                    htmlFor="mute-duration-input"
                    className="flex items-center gap-1.5 text-xs font-semibold text-[#210F3F] dark:text-purple-100"
                  >
                    <Clock className="w-3.5 h-3.5 text-purple-700 dark:text-purple-300" />
                    <span>Mute for Call &amp; Chat</span>
                  </label>
                  <input
                    id="mute-duration-input"
                    type="text"
                    value={durationText}
                    onChange={(e) => setDurationText(e.target.value)}
                    placeholder="Type timing (e.g. 1hr, 30 min, 2 days) or leave blank"
                    className="w-full px-3 py-2 rounded-xl border border-purple-400/40 dark:border-purple-300/20 bg-white/75 dark:bg-[#1E1238] text-xs text-[#210F3F] dark:text-white placeholder:text-purple-700/55 dark:placeholder:text-purple-300/55 outline-none focus:border-purple-500"
                  />
                  <p className="text-[11px] text-[#442874] dark:text-purple-200/75 leading-snug">
                    Leave blank to mute until manually unmuted. Muted members can listen on calls, with their mic muted and chat box hidden.
                  </p>
                  <button
                    type="button"
                    disabled={submittingAction !== null}
                    onClick={() => void runAction('mute', durationText)}
                    className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-purple-700 hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 text-white transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <MicOff className="w-3.5 h-3.5" />
                    <span>
                      {submittingAction === 'mute'
                        ? 'Applying Mute…'
                        : durationText.trim()
                          ? `Mute (${durationText.trim()})`
                          : 'Mute Until Unmuted'}
                    </span>
                  </button>
                </div>

                {/* Remove Member without Ban */}
                <div className="pt-2 border-t border-purple-400/20 dark:border-purple-300/12">
                  <button
                    type="button"
                    disabled={submittingAction !== null}
                    onClick={() => void runAction('remove')}
                    className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 text-amber-900 dark:text-amber-200 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <UserMinus className="w-3.5 h-3.5" />
                    <span>
                      {submittingAction === 'remove'
                        ? 'Removing…'
                        : 'Remove from Community'}
                    </span>
                  </button>
                </div>
              </section>
            )}

            {/* Option 2: Permanent Ban & Remove (Founder only) */}
            {isFounder && !targetMember.isFounder && (
              <section className="p-3.5 rounded-xl border border-red-500/35 bg-red-500/10 space-y-2.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-red-700 dark:text-red-300">
                  Permanent Ban &amp; Remove
                </div>
                <p className="text-[11px] text-red-900/80 dark:text-red-200/80 leading-snug">
                  Permanently bans this device from BeepBoop and removes the account immediately.
                </p>
                {!confirmBan ? (
                  <button
                    type="button"
                    disabled={submittingAction !== null}
                    onClick={() => setConfirmBan(true)}
                    className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-700 text-white transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>Permanent Ban &amp; Remove</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={submittingAction !== null}
                      onClick={() => setConfirmBan(false)}
                      className="flex-1 min-h-[38px] px-3 rounded-xl text-xs font-semibold bg-white/60 dark:bg-white/10 hover:bg-white/80 dark:hover:bg-white/15 text-[#210F3F] dark:text-white cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={submittingAction !== null}
                      onClick={() => void runAction('ban')}
                      className="flex-1 min-h-[38px] px-3 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-700 text-white cursor-pointer"
                    >
                      {submittingAction === 'ban' ? 'Banning…' : 'Confirm Ban'}
                    </button>
                  </div>
                )}
              </section>
            )}

            {/* Read-only message for verified viewer when target is not muted */}
            {!canManageAdminControls && !isTargetMuted && (
              <p className="text-xs text-[#442874] dark:text-purple-200/80">
                No moderation actions are available for this member.
              </p>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
