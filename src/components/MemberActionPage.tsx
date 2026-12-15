import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Ban,
  Clock,
  MicOff,
  Shield,
  ShieldOff,
  UserMinus,
  Volume2,
} from 'lucide-react';
import { getAvatarColorClass, getFirstLetter } from '../data/communityProfiles';
import { MemberProfile } from '../types/chat';
import { VerifiedBadge } from './VerifiedBadge';
import { MemberActionType } from './MemberActionModal';
import { PoweredByEcoFooter } from './PoweredByEcoFooter';

interface MemberActionPageProps {
  targetMember: MemberProfile;
  viewerProfile: MemberProfile;
  onBack: () => void;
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

  if (days > 0) return `${days}d ${hours}h ${mins}m ${secs}s`;
  if (hours > 0) return `${hours}h ${mins}m ${secs}s`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export const MemberActionPage: React.FC<MemberActionPageProps> = ({
  targetMember,
  viewerProfile,
  onBack,
  onAction,
}) => {
  const [durationText, setDurationText] = useState('');
  const [confirmBan, setConfirmBan] = useState(false);
  const [submittingAction, setSubmittingAction] = useState<MemberActionType | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!targetMember?.isMuted || typeof targetMember.mutedUntil !== 'number') {
      return;
    }
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [targetMember?.id, targetMember?.isMuted, targetMember?.mutedUntil]);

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
      if (action === 'mute') setDurationText('');
      if (action === 'ban' || action === 'remove') {
        onBack();
      }
    } finally {
      setSubmittingAction(null);
    }
  };

  return (
    <div className="relative z-10 flex-1 min-w-0 h-full flex flex-col bg-[#0C0816] dark:bg-[#0A0612] overflow-y-auto px-4 py-6 sm:p-8">
      <div className="max-w-3xl mx-auto w-full space-y-6">
        {/* Top Back Navigation */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-purple-500/30 bg-[#1E1338] text-xs font-bold text-purple-100 hover:bg-purple-500/20 transition-colors cursor-pointer shadow-sm"
          >
            <ArrowLeft className="w-4 h-4 text-purple-300" />
            <span>Back to Chat</span>
          </button>
        </div>

        {/* Official Compliance Header Card */}
        <div className="bg-[#160B2D] border border-purple-500/35 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-purple-500/25 pb-6">
            <div className="flex items-center gap-4 min-w-0">
              <div
                className={`w-14 h-14 rounded-2xl ${getAvatarColorClass(
                  targetMember.avatarColor
                )} font-bold text-xl flex items-center justify-center shrink-0 shadow-md`}
              >
                {targetMember.avatarUrl ? (
                  <img
                    src={targetMember.avatarUrl}
                    alt={targetMember.fullName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover rounded-2xl"
                  />
                ) : (
                  getFirstLetter(targetMember.fullName)
                )}
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <h1 className="text-lg sm:text-xl font-black text-white truncate">
                    {targetMember.fullName}
                  </h1>
                  {targetMember.verified && (
                    <VerifiedBadge
                      variant={targetMember.subscriptionVerified ? 'app' : 'verified'}
                      size={17}
                    />
                  )}
                </div>
                <div className="text-xs font-mono font-semibold text-purple-300 uppercase tracking-wide">
                  Role: {targetMember.roleTitle}
                </div>
                {targetMember.bio && (
                  <p className="text-xs text-purple-200/80 line-clamp-2">
                    {targetMember.bio}
                  </p>
                )}
              </div>
            </div>

            <div className="px-3 py-1.5 rounded-xl border border-purple-500/30 bg-purple-950/50 font-mono text-xs text-purple-200 shrink-0">
              UID: {targetMember.id.slice(0, 12)}…
            </div>
          </div>

          {/* Active Mute Status Banner */}
          {isTargetMuted && (
            <div className="p-4 rounded-2xl border border-amber-500/40 bg-amber-500/15 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-bold text-amber-200">
                  <MicOff className="w-4 h-4 text-amber-400" />
                  <span>Currently Muted for Audio Calls &amp; Chat</span>
                </span>
                {typeof targetMember.mutedUntil === 'number' && (
                  <span className="font-mono text-xs font-bold text-amber-300 tabular-nums">
                    {formatRemainingTime(targetMember.mutedUntil, nowMs)}
                  </span>
                )}
              </div>
              <p className="text-xs text-amber-100/90 leading-relaxed">
                {typeof targetMember.mutedUntil === 'number'
                  ? `Duration: ${targetMember.muteLabel || 'Timed mute'}`
                  : 'Muted until manually unmuted by Founder or verified admin.'}
              </p>
              {canUnmuteMember && (
                <button
                  type="button"
                  disabled={submittingAction !== null}
                  onClick={() => void runAction('unmute')}
                  className="mt-2 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer shadow-md"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>
                    {submittingAction === 'unmute' ? 'Unmuting Member…' : 'Unmute Member'}
                  </span>
                </button>
              )}
            </div>
          )}

          {/* Member Controls & Roles */}
          {canManageAdminControls && (
            <div className="space-y-4 pt-2">
              <div className="text-xs font-extrabold font-mono uppercase tracking-widest text-purple-300">
                Administrative Control Panel
              </div>

              {/* Verify & Make Admin */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={
                    submittingAction !== null ||
                    (targetMember.verified && Boolean(targetMember.isAdmin))
                  }
                  onClick={() =>
                    void runAction(targetMember.verified ? 'unverify' : 'verify')
                  }
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-bold border border-purple-500/40 bg-[#21133F] hover:bg-[#2A1852] text-white transition-colors disabled:opacity-45 cursor-pointer shadow-sm"
                >
                  {targetMember.verified ? (
                    <>
                      <ShieldOff className="w-4 h-4 text-purple-300" />
                      <span>
                        {submittingAction === 'unverify' ? 'Updating…' : 'Revoke Verified Badge'}
                      </span>
                    </>
                  ) : (
                    <>
                      <VerifiedBadge size={16} />
                      <span>
                        {submittingAction === 'verify' ? 'Verifying…' : 'Grant Verified Badge'}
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
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-bold border border-purple-500/40 bg-[#21133F] hover:bg-[#2A1852] text-white transition-colors disabled:opacity-45 cursor-pointer shadow-sm"
                  >
                    <Shield className="w-4 h-4 text-purple-300" />
                    <span>
                      {submittingAction === 'make_admin' ||
                      submittingAction === 'remove_admin'
                        ? 'Updating Role…'
                        : targetMember.isAdmin
                          ? 'Demote Admin Role'
                          : 'Promote to Admin'}
                    </span>
                  </button>
                )}
              </div>

              {/* Timed Mute for Call & Chat */}
              <div className="p-4 rounded-2xl border border-purple-500/30 bg-[#21133F] space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Clock className="w-4 h-4 text-purple-300" />
                  <span>Mute Member (Audio Calls &amp; Chat)</span>
                </div>
                <input
                  type="text"
                  value={durationText}
                  onChange={(e) => setDurationText(e.target.value)}
                  placeholder="Type duration (e.g. 1hr, 30 min, 2 days) or leave blank"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-purple-500/40 bg-[#160B2D] text-xs font-medium text-white placeholder:text-purple-300/40 outline-none focus:border-purple-400"
                />
                <p className="text-[11px] text-purple-200/75 leading-relaxed">
                  Muted members remain in calls to listen while their microphone stays muted and chat input is locked.
                </p>
                <button
                  type="button"
                  disabled={submittingAction !== null}
                  onClick={() => void runAction('mute', durationText)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-purple-700 hover:bg-purple-600 text-white transition-colors cursor-pointer shadow-sm"
                >
                  <MicOff className="w-4 h-4" />
                  <span>
                    {submittingAction === 'mute'
                      ? 'Applying Mute Mandate…'
                      : durationText.trim()
                        ? `Apply Mute (${durationText.trim()})`
                        : 'Mute Indefinitely'}
                  </span>
                </button>
              </div>

              {/* Remove without Ban */}
              <button
                type="button"
                disabled={submittingAction !== null}
                onClick={() => void runAction('remove')}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-bold border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 transition-colors cursor-pointer shadow-sm"
              >
                <UserMinus className="w-4 h-4" />
                <span>
                  {submittingAction === 'remove'
                    ? 'Removing Member…'
                    : 'Remove Member from Community'}
                </span>
              </button>
            </div>
          )}

          {/* Permanent Ban & Remove (Founder Only) */}
          {isFounder && !targetMember.isFounder && (
            <div className="p-5 rounded-2xl border border-red-500/40 bg-red-500/10 space-y-3">
              <div className="text-xs font-extrabold font-mono uppercase tracking-widest text-red-300">
                Permanent Device Ban &amp; Revocation
              </div>
              <p className="text-xs text-red-200/85 leading-relaxed">
                Permanently blocks this account and device from accessing the community workspace. This action requires Founder credentials.
              </p>
              {!confirmBan ? (
                <button
                  type="button"
                  disabled={submittingAction !== null}
                  onClick={() => setConfirmBan(true)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer shadow-md"
                >
                  <Ban className="w-4 h-4" />
                  <span>Initiate Permanent Ban</span>
                </button>
              ) : (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={submittingAction !== null}
                    onClick={() => setConfirmBan(false)}
                    className="flex-1 px-4 py-3 rounded-xl text-xs font-bold bg-[#21133F] hover:bg-[#2A1852] text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={submittingAction !== null}
                    onClick={() => void runAction('ban')}
                    className="flex-1 px-4 py-3 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white cursor-pointer shadow-md"
                  >
                    {submittingAction === 'ban' ? 'Executing Ban…' : 'Confirm Permanent Ban'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <PoweredByEcoFooter tone="on-dark" className="pt-4" />
      </div>
    </div>
  );
};
