import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Bell,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  MicOff,
  Moon,
  Pencil,
  Phone,
  RefreshCw,
  ScrollText,
  Sun,
  Users,
} from 'lucide-react';
import { getAvatarColorClass, getFirstLetter } from '../data/communityProfiles';
import { AvailabilityStatus, CallParticipant, MemberProfile } from '../types/chat';
import { BeepBoopIcon } from './BeepBoopIcon';
import { VerifiedBadge } from './VerifiedBadge';

const AVAILABILITY_STATUS_CONFIG: Record<
  AvailabilityStatus,
  {
    label: string;
    fullTitle: string;
    iconColorClass: string;
    badgeClass: string;
    avatarRingClass: string;
  }
> = {
  available: {
    label: 'Available',
    fullTitle: 'Available — Full call rings & live alerts',
    iconColorClass: 'text-emerald-500 dark:text-emerald-400',
    badgeClass:
      'text-emerald-800 dark:text-emerald-200 bg-emerald-500/12 border-emerald-500/30',
    avatarRingClass:
      'ring-2 ring-emerald-500/90 shadow-[0_0_12px_rgba(16,185,129,0.34)]',
  },
  focusing: {
    label: 'Focusing',
    fullTitle: 'Focusing — Mutes incoming call ringtone',
    iconColorClass: 'text-amber-500 dark:text-amber-300',
    badgeClass:
      'text-amber-800 dark:text-amber-200 bg-amber-500/12 border-amber-500/35',
    avatarRingClass:
      'ring-2 ring-amber-400/95 shadow-[0_0_12px_rgba(251,191,36,0.38)]',
  },
  dnd: {
    label: 'DND',
    fullTitle: 'Do Not Disturb — Blocks call rings & popups',
    iconColorClass: 'text-rose-500 dark:text-rose-400',
    badgeClass:
      'text-rose-800 dark:text-rose-200 bg-rose-500/12 border-rose-500/35',
    avatarRingClass:
      'ring-2 ring-rose-500/95 shadow-[0_0_12px_rgba(244,63,94,0.38)]',
  },
};

const StatusShapeIcon: React.FC<{
  status: AvailabilityStatus;
  className?: string;
}> = ({ status, className = 'w-2.5 h-2.5' }) => {
  if (status === 'available') {
    // 4-point sparkle diamond
    return (
      <svg
        viewBox="0 0 16 16"
        fill="currentColor"
        aria-hidden="true"
        className={className}
      >
        <path d="M8 1.25c.38 2.9 1.85 4.37 4.75 4.75-2.9.38-4.37 1.85-4.75 4.75-.38-2.9-1.85-4.37-4.75-4.75 2.9-.38 4.37-1.85 4.75-4.75Z" />
        <circle cx="12.8" cy="12.6" r="1.35" />
      </svg>
    );
  }
  if (status === 'focusing') {
    // Crescent moon
    return (
      <svg
        viewBox="0 0 16 16"
        fill="currentColor"
        aria-hidden="true"
        className={className}
      >
        <path d="M10.8 11.45A5.45 5.45 0 0 1 5.35 6c0-1.45.57-2.77 1.49-3.75A5.55 5.55 0 1 0 13.75 9.96a5.42 5.42 0 0 1-2.95 1.49Z" />
      </svg>
    );
  }
  // DND octagonal stop/minus emblem
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M5.4 1.75h5.2l3.65 3.65v5.2l-3.65 3.65H5.4L1.75 10.6V5.4L5.4 1.75Z"
        fill="currentColor"
        fillOpacity="0.22"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M5 8h6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
};

function getMemberStatus(member: MemberProfile): AvailabilityStatus {
  if (member.availabilityStatus === 'focusing' || member.availabilityStatus === 'dnd') {
    return member.availabilityStatus;
  }
  return 'available';
}

interface SidebarProps {
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  theme: 'dark' | 'light';
  activeView:
    | 'chat'
    | 'rules'
    | 'call'
    | 'notifications'
    | 'location'
    | 'location_view'
    | 'payment'
    | 'payment_setup'
    | 'shared_history';
  memberProfile: MemberProfile | null;
  members: MemberProfile[];
  onlineMemberIds: string[];
  callParticipants: CallParticipant[];
  communityCode: string;
  unreadNotificationCount: number;
  onOpenNotifications: () => void;
  onToggleTheme: () => void;
  onOpenRules: () => void;
  onEditProfile: () => void;
  onRegenerateCode: () => void;
  onSelectMember?: (member: MemberProfile) => void;
  onUpdateAvailabilityStatus?: (status: AvailabilityStatus) => void;
  onLogout: () => void;
}

const MOSAIC_CELLS = Array.from({ length: 45 }, (_, i) => i);

const CUBE_SHADES = [
  'bg-purple-800/60 dark:bg-purple-400/45',
  'bg-purple-500/45 dark:bg-purple-700/60',
  'bg-violet-700/55 dark:bg-violet-500/50',
  'bg-purple-300/50 dark:bg-purple-300/30',
  'bg-indigo-600/45 dark:bg-indigo-500/45',
  'bg-purple-900/50 dark:bg-purple-800/65',
];

export const Sidebar: React.FC<SidebarProps> = ({
  isOpenMobile,
  onCloseMobile,
  theme,
  activeView,
  memberProfile,
  members,
  onlineMemberIds,
  callParticipants,
  communityCode,
  unreadNotificationCount,
  onOpenNotifications,
  onToggleTheme,
  onOpenRules,
  onEditProfile,
  onRegenerateCode,
  onSelectMember,
  onUpdateAvailabilityStatus,
  onLogout,
}) => {
  const [copiedCode, setCopiedCode] = useState(false);
  const [revealedCode, setRevealedCode] = useState(false);

  const onlineSet = new Set(onlineMemberIds);
  const inCallSet = new Set(callParticipants.map((p) => p.memberId));
  const isVerifiedProfile = Boolean(memberProfile?.verified);

  const founder = members.find((m) => m.isFounder) || null;
  const otherMembers = members
    .filter((m) => !m.isFounder)
    .sort((a, b) => {
      const aOnline = onlineSet.has(a.id) ? 1 : 0;
      const bOnline = onlineSet.has(b.id) ? 1 : 0;
      if (aOnline !== bOnline) return bOnline - aOnline;
      return a.joinedAt - b.joinedAt;
    });

  const handleCopyCode = async () => {
    if (!isVerifiedProfile || !communityCode) return;
    try {
      await navigator.clipboard.writeText(communityCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const renderMemberCard = (member: MemberProfile, highlightFounder: boolean) => {
    const isOnline = onlineSet.has(member.id);
    const isInCall = inCallSet.has(member.id);
    const isSelf = memberProfile?.id === member.id;
    const isMemberMuted = Boolean(
      member.isMuted &&
        (member.mutedUntil == null || Date.now() < member.mutedUntil)
    );
    const canManageMember = Boolean(
      onSelectMember &&
        memberProfile &&
        !member.isFounder &&
        member.id !== memberProfile.id &&
        (memberProfile.isFounder ||
          (memberProfile.isAdmin && !member.isAdmin) ||
          (memberProfile.verified && isMemberMuted))
    );

    const memberStatus = getMemberStatus(member);
    const statusMeta = AVAILABILITY_STATUS_CONFIG[memberStatus];
    const ringOffsetClass = highlightFounder
      ? 'ring-offset-2 ring-offset-[#DDD0F6] dark:ring-offset-[#312056]'
      : 'ring-offset-2 ring-offset-[#E3D8F9] dark:ring-offset-[#2E1E50]';

    const cardContent = (
      <>
        <div className="relative shrink-0 mt-0.5">
          <div
            title={`Status: ${statusMeta.fullTitle}`}
            className={`w-9 h-9 rounded-full overflow-hidden ${getAvatarColorClass(
              member.avatarColor
            )} ${statusMeta.avatarRingClass} ${ringOffsetClass} font-semibold text-sm flex items-center justify-center transition-all duration-300`}
          >
            {member.avatarUrl ? (
              <img
                src={member.avatarUrl}
                alt={member.fullName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              getFirstLetter(member.fullName)
            )}
          </div>
          {isOnline && (
            <span
              title={isInCall ? 'In voice call' : 'Online'}
              className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#EAE2FB] dark:border-[#251742] ${
                isInCall ? 'bg-purple-400' : 'bg-emerald-500'
              }`}
            />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-[#210F3F] dark:text-white truncate">
              {member.fullName}
              {isSelf ? ' (You)' : ''}
            </span>
            {member.verified && <VerifiedBadge size={14} />}
          </div>
          <div className="text-[11px] text-purple-700 dark:text-purple-300 truncate">
            {member.roleTitle}
          </div>
          {member.bio && (
            <div className="text-[11px] text-[#442874] dark:text-purple-200/80 line-clamp-2">
              {member.bio}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {isInCall && (
              <div className="inline-flex items-center gap-1 text-[10px] font-medium text-purple-700 dark:text-purple-300">
                <Phone className="w-2.5 h-2.5" />
                <span>In Voice Call</span>
              </div>
            )}
            {isMemberMuted && (
              <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                <MicOff className="w-2.5 h-2.5" />
                <span>Muted</span>
              </div>
            )}
          </div>
        </div>
      </>
    );

    const cardClasses = `w-full text-left p-2.5 rounded-xl border flex items-start gap-2.5 transition-colors ${
      highlightFounder
        ? 'border-purple-400/40 dark:border-purple-300/25 bg-[#DDD0F6] dark:bg-[#312056]'
        : 'border-purple-400/25 dark:border-purple-300/15 bg-[#E3D8F9] dark:bg-[#2E1E50]'
    } ${
      canManageMember
        ? 'cursor-pointer hover:border-purple-500/60 hover:bg-[#D8CAF5] dark:hover:bg-[#392563]'
        : ''
    }`;

    if (canManageMember) {
      return (
        <button
          key={member.id}
          type="button"
          onClick={() => {
            onSelectMember?.(member);
            onCloseMobile();
          }}
          className={cardClasses}
        >
          {cardContent}
        </button>
      );
    }

    return (
      <div key={member.id} className={cardClasses}>
        {cardContent}
      </div>
    );
  };

  const sidebarBody = (
    <div className="h-full w-[285px] flex flex-col border-r border-purple-400/30 dark:border-purple-300/15 bg-[#EAE2FB] dark:bg-[#251742] transition-colors duration-300">
      {/* Brand Header with Notification Bell in Top-Right */}
      <div className="px-4 py-3.5 flex items-center justify-between gap-2 border-b border-purple-400/25 dark:border-purple-300/15">
        <div className="flex items-center gap-2 min-w-0">
          <BeepBoopIcon
            size={30}
            variant="plain"
            className="text-purple-700 dark:text-purple-400"
          />
          <div className="min-w-0 leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="font-display text-lg font-semibold tracking-tight text-[#210F3F] dark:text-white whitespace-nowrap truncate">
                BeepBoop
              </span>
            </div>
            <div className="text-[10px] tracking-wide text-purple-700 dark:text-purple-300 whitespace-nowrap truncate">
              Dashboard
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onOpenNotifications();
            onCloseMobile();
          }}
          aria-label={
            unreadNotificationCount > 0
              ? `Notifications (${unreadNotificationCount} unread)`
              : 'Notifications'
          }
          title="Notifications"
          className="relative p-2 rounded-xl text-purple-800 dark:text-purple-200 hover:text-[#210F3F] dark:hover:text-white hover:bg-purple-300/45 dark:hover:bg-purple-500/20 transition-colors cursor-pointer shrink-0"
        >
          <Bell className="w-4 h-4" />
          {unreadNotificationCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-purple-600 dark:bg-purple-400 text-white dark:text-[#1A0E33] text-[10px] font-bold tabular-nums flex items-center justify-center shadow-xs">
              {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
            </span>
          )}
        </button>
      </div>

      {/* Community Invite Code + Live Members */}
      <div className="flex-1 overflow-y-auto px-3 py-3.5 space-y-5">
        {/* Community Code Section (Verified profiles only; cubical pixel-blurred for others) */}
        <section className="p-3 rounded-xl border border-purple-400/35 dark:border-purple-300/20 bg-[#DFD2F7] dark:bg-[#312056] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-purple-800 dark:text-purple-200">
              <KeyRound className="w-3 h-3" />
              <span>Community Code</span>
            </span>
            {memberProfile?.isFounder && (
              <button
                type="button"
                onClick={onRegenerateCode}
                title="Generate new Community Code"
                aria-label="Generate new Community Code"
                className="p-1 rounded-lg text-purple-700 dark:text-purple-300 hover:bg-purple-400/20 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
              </button>
            )}
          </div>

          {isVerifiedProfile && communityCode ? (
            <>
              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0 overflow-hidden rounded-lg border border-purple-500/30 bg-[#D3C1F5] dark:bg-[#241543] px-2.5 py-2">
                  <code
                    className={`block font-mono text-sm font-bold tracking-wider text-[#210F3F] dark:text-white truncate transition-all duration-200 ${
                      revealedCode ? 'select-all' : 'blur-[2.5px] opacity-65 select-none'
                    }`}
                  >
                    {communityCode}
                  </code>

                  {/* Semi-transparent pixelated cubical blur overlay obscuring code by default */}
                  {!revealedCode && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 grid grid-cols-[repeat(15,minmax(0,1fr))] grid-rows-3 gap-[1.5px] p-[2px]"
                    >
                      {MOSAIC_CELLS.map((cell) => {
                        const shade = CUBE_SHADES[(cell * 7 + 3) % CUBE_SHADES.length];
                        const facet =
                          cell % 3 === 0
                            ? 'ring-1 ring-inset ring-white/15 dark:ring-purple-200/15'
                            : '';
                        return (
                          <span
                            key={cell}
                            className={`${shade} ${facet} rounded-[1.5px] backdrop-blur-[2.5px]`}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setRevealedCode((v) => !v)}
                  aria-label={revealedCode ? 'Blur Community Code' : 'Reveal Community Code'}
                  title={revealedCode ? 'Apply cubical blur' : 'Reveal code briefly'}
                  className="p-1.5 rounded-lg border border-purple-500/25 bg-[#D3C1F5]/70 dark:bg-[#271847] text-purple-800 dark:text-purple-200 hover:bg-purple-400/25 transition-colors shrink-0 cursor-pointer"
                >
                  {revealedCode ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-3 h-3" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <p className="text-[11px] text-[#442874] dark:text-purple-200/80 leading-snug">
                Verified profiles only · Group Code held by Founder (rotate anytime with refresh).
              </p>
            </>
          ) : (
            <>
              <div
                aria-label="Community Code hidden for unverified profiles"
                className="relative overflow-hidden rounded-lg border border-purple-500/25 bg-[#D3C1F5] dark:bg-[#271847] px-3 py-2 select-none"
              >
                <span
                  aria-hidden="true"
                  className="block font-mono text-sm font-bold tracking-widest text-[#210F3F]/40 dark:text-purple-100/35 blur-[2.5px]"
                >
                  BB-8K4M-9X2P
                </span>
                {/* Semi-transparent pixelated cubical mosaic censor overlay */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 grid grid-cols-[repeat(15,minmax(0,1fr))] grid-rows-3 gap-[1.5px] p-[2px]"
                >
                  {MOSAIC_CELLS.map((cell) => {
                    const shade = CUBE_SHADES[(cell * 7 + 3) % CUBE_SHADES.length];
                    const facet =
                      cell % 3 === 0
                        ? 'ring-1 ring-inset ring-white/15 dark:ring-purple-200/15'
                        : '';
                    return (
                      <span
                        key={cell}
                        className={`${shade} ${facet} rounded-[1.5px] backdrop-blur-[2.5px]`}
                      />
                    );
                  })}
                </div>
              </div>
              <p className="text-[11px] text-[#442874] dark:text-purple-200/80 leading-snug">
                Only accessible for verified profiles.
              </p>
            </>
          )}
        </section>

        {/* Community Founder (Real Member) */}
        {founder && (
          <section className="space-y-2">
            <div className="px-1.5 text-[11px] font-semibold uppercase tracking-wider text-purple-700/90 dark:text-purple-300/85">
              Community Founder
            </div>
            {renderMemberCard(founder, true)}
          </section>
        )}

        {/* Real Verified Members */}
        <section className="space-y-2">
          <div className="px-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-purple-700/90 dark:text-purple-300/85">
            <span className="inline-flex items-center gap-1.5">
              <Users className="w-3 h-3" />
              <span>Members</span>
            </span>
            <span className="tabular-nums">
              {onlineMemberIds.length}/{members.length} online
            </span>
          </div>

          {otherMembers.length === 0 ? (
            <div className="px-2.5 py-3 rounded-xl border border-purple-400/20 dark:border-purple-300/12 text-xs text-[#442874] dark:text-purple-200/80 leading-relaxed">
              No other members yet. Copy the Community Code above to invite people.
            </div>
          ) : (
            <div className="space-y-1.5">
              {otherMembers.map((m) => renderMemberCard(m, false))}
            </div>
          )}
        </section>
      </div>

      {/* Bottom: Member Profile + Single-Row Icon Controls (Edit, Rules, Theme, Logout) */}
      <div className="p-3 border-t border-purple-400/25 dark:border-purple-300/15 space-y-2.5">
        {memberProfile && (() => {
          const selfStatus = getMemberStatus(memberProfile);
          const selfMeta = AVAILABILITY_STATUS_CONFIG[selfStatus];
          return (
            <div className="p-2.5 rounded-xl border border-purple-400/30 dark:border-purple-300/15 bg-[#DFD2F7] dark:bg-[#312056] min-w-0 space-y-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative shrink-0">
                  <div
                    title={`Status: ${selfMeta.fullTitle}`}
                    className={`w-9 h-9 rounded-full overflow-hidden ${getAvatarColorClass(
                      memberProfile.avatarColor
                    )} ${selfMeta.avatarRingClass} ring-offset-2 ring-offset-[#DFD2F7] dark:ring-offset-[#312056] font-semibold text-sm flex items-center justify-center transition-all duration-300`}
                  >
                    {memberProfile.avatarUrl ? (
                      <img
                        src={memberProfile.avatarUrl}
                        alt={memberProfile.fullName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      getFirstLetter(memberProfile.fullName)
                    )}
                  </div>
                  <span
                    title="Online"
                    className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#DFD2F7] dark:border-[#312056] bg-emerald-500"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-[#210F3F] dark:text-white truncate">
                    {memberProfile.fullName}
                  </div>
                  <div className="text-[10px] text-purple-700 dark:text-purple-300 truncate">
                    {memberProfile.roleTitle}
                  </div>
                  {memberProfile.email && (
                    <div className="text-[10px] text-[#442874]/75 dark:text-purple-200/70 truncate">
                      {memberProfile.email}
                    </div>
                  )}
                </div>
              </div>

              {onUpdateAvailabilityStatus && (
                <div
                  role="group"
                  aria-label="Set your availability status"
                  className="grid grid-cols-3 gap-1 pt-2 border-t border-purple-400/20 dark:border-purple-300/12"
                >
                  {(['available', 'focusing', 'dnd'] as AvailabilityStatus[]).map((statusKey) => {
                    const meta = AVAILABILITY_STATUS_CONFIG[statusKey];
                    const isActive = selfStatus === statusKey;
                    return (
                      <button
                        key={statusKey}
                        type="button"
                        onClick={() => onUpdateAvailabilityStatus(statusKey)}
                        aria-pressed={isActive}
                        aria-label={meta.fullTitle}
                        title={meta.fullTitle}
                        className={`inline-flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-lg text-[10px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                          isActive
                            ? 'bg-purple-700 text-white dark:bg-purple-500 shadow-xs'
                            : 'text-[#442874] dark:text-purple-200 hover:bg-purple-300/50 dark:hover:bg-purple-500/20'
                        }`}
                      >
                        <StatusShapeIcon
                          status={statusKey}
                          className={`w-2.5 h-2.5 shrink-0 ${
                            isActive ? 'text-white' : meta.iconColorClass
                          }`}
                        />
                        <span>{meta.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

        <div className="flex items-center justify-between gap-1.5 px-1">
          <button
            type="button"
            onClick={() => {
              onEditProfile();
              onCloseMobile();
            }}
            title="Edit profile"
            aria-label="Edit profile"
            className="flex-1 h-10 rounded-xl flex items-center justify-center text-purple-800 dark:text-purple-200 hover:text-[#210F3F] dark:hover:text-white hover:bg-purple-300/45 dark:hover:bg-purple-500/20 transition-colors cursor-pointer"
          >
            <Pencil className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenRules();
              onCloseMobile();
            }}
            title="Community Rules & Guidelines"
            aria-label="Community Rules & Guidelines"
            aria-pressed={activeView === 'rules'}
            className={`flex-1 h-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
              activeView === 'rules'
                ? 'bg-purple-700 text-white dark:bg-purple-500 shadow-xs'
                : 'text-purple-800 dark:text-purple-200 hover:text-[#210F3F] dark:hover:text-white hover:bg-purple-300/45 dark:hover:bg-purple-500/20'
            }`}
          >
            <ScrollText className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            title={
              theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'
            }
            aria-label={
              theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'
            }
            className="flex-1 h-10 rounded-xl flex items-center justify-center text-purple-800 dark:text-purple-200 hover:text-[#210F3F] dark:hover:text-white hover:bg-purple-300/45 dark:hover:bg-purple-500/20 transition-colors cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onLogout();
              onCloseMobile();
            }}
            title="Log out"
            aria-label="Log out of account"
            className="flex-1 h-10 rounded-xl flex items-center justify-center text-purple-800 dark:text-purple-200 hover:text-red-500 hover:bg-purple-300/45 dark:hover:bg-purple-500/20 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block h-full shrink-0">{sidebarBody}</aside>

      <AnimatePresence>
        {isOpenMobile && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-[#140B27]/60 backdrop-blur-xs"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 36 }}
              className="relative z-10 h-full"
            >
              {sidebarBody}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
