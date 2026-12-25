import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Bell,
  Bookmark,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  MessageCircle,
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
import { NoteOrbitAvatar } from './NoteOrbitAvatar';
import { MrBotAvatar } from './MrBotAvatar';
import { GameBadgeCrest } from './GameBadgeCrest';
import { getActiveMemberNote } from '../utils/statusTokenParser';

const MusicNoteIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    aria-hidden="true"
  >
    <path d="M12.35 2.75c-.5 0-.9.38-.92.88l-.3 10.22a4.35 4.35 0 0 0-2.48-.53c-2.28.25-3.95 2.02-3.73 3.95.22 1.93 2.24 3.29 4.52 3.04 2.13-.24 3.74-1.82 3.82-3.68l.25-8.46c1.94.75 3.36 2.15 3.6 4.18.08.64.89.78 1.2.21.74-1.36.93-3.44-.04-5.22-.86-1.57-2.41-2.66-3.88-3.64-.5-.33-.89-.65-1.16-.91a.92.92 0 0 0-.88-.04Z" />
  </svg>
);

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
    label: 'AVL',
    fullTitle: 'Available — Full call rings & live alerts',
    iconColorClass: 'text-emerald-500 dark:text-emerald-400',
    badgeClass:
      'text-emerald-800 dark:text-emerald-200 bg-emerald-500/12 border-emerald-500/30',
    avatarRingClass:
      'ring-2 ring-emerald-500/90 shadow-[0_0_12px_rgba(16,185,129,0.34)]',
  },
  focusing: {
    label: 'Idle',
    fullTitle: 'Focusing / Idle — Mutes incoming call ringtone',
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
  custom: {
    label: 'Note',
    fullTitle: 'Note — Rotating message around your profile picture',
    iconColorClass: 'text-purple-500 dark:text-purple-400',
    badgeClass:
      'text-purple-800 dark:text-purple-200 bg-purple-500/12 border-purple-500/35',
    avatarRingClass:
      'ring-2 ring-purple-400/95 shadow-[0_0_12px_rgba(168,85,247,0.38)]',
  },
};

const StatusShapeIcon: React.FC<{
  status: AvailabilityStatus;
  className?: string;
}> = ({ status, className = 'w-2.5 h-2.5' }) => {
  if (status === 'available') {
    return (
      <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className={className}>
        <path d="M8 1.25c.38 2.9 1.85 4.37 4.75 4.75-2.9.38-4.37 1.85-4.75 4.75-.38-2.9-1.85-4.37-4.75-4.75 2.9-.38 4.37-1.85 4.75-4.75Z" />
        <circle cx="12.8" cy="12.6" r="1.35" />
      </svg>
    );
  }
  if (status === 'focusing') {
    return (
      <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className={className}>
        <path d="M10.8 11.45A5.45 5.45 0 0 1 5.35 6c0-1.45.57-2.77 1.49-3.75A5.55 5.55 0 1 0 13.75 9.96a5.42 5.42 0 0 1-2.95 1.49Z" />
      </svg>
    );
  }
  if (status === 'custom') {
    return (
      <svg
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={className}
      >
        <path d="M2.5 3.5h11a1.5 1.5 0 0 1 1.5 1.5v5.5a1.5 1.5 0 0 1-1.5 1.5H6.2l-3.7 2.5V5a1.5 1.5 0 0 1 1.5-1.5z" />
        <path d="M5.5 6.5h5" />
        <path d="M5.5 9h3" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <path
        d="M5.4 1.75h5.2l3.65 3.65v5.2l-3.65 3.65H5.4L1.75 10.6V5.4L5.4 1.75Z"
        fill="currentColor"
        fillOpacity="0.22"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M5 8h6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
};

function getMemberStatus(member: MemberProfile): AvailabilityStatus {
  if (member.availabilityStatus === 'custom') {
    return getActiveMemberNote(member) ? 'custom' : 'available';
  }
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
    | 'edit_profile'
    | 'shared_history'
    | 'member_action'
    | 'personal_ai'
    | 'verify_badge'
    | 'notepad'
    | 'gameworld'
    | 'themes'
    | 'music'
    | 'help_faq';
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
  onUpdateAvailabilityStatus?: (status: AvailabilityStatus, customMessage?: string) => void;
  onOpenCustomStatusModal?: () => void;
  onOpenNotepad?: () => void;
  onSelectMemberCustomStatus?: (member: MemberProfile) => void;
  onLogout: () => void;
  onOpenPersonalAi?: () => void;
  onOpenVerifyBadge?: () => void;
  onOpenGameWorld?: () => void;
  onOpenMusicStation?: () => void;
  activeChatScope?: 'community' | { type: 'dm'; peerId: string };
  onOpenDirectChat?: (member: MemberProfile) => void;
  onOpenCommunityChat?: () => void;
  dmUnreadByPeerId?: Record<string, number>;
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
  onOpenCustomStatusModal,
  onOpenNotepad,
  onSelectMemberCustomStatus,
  onLogout,
  onOpenPersonalAi,
  onOpenVerifyBadge,
  onOpenGameWorld,
  onOpenMusicStation,
  activeChatScope = 'community',
  onOpenDirectChat,
  onOpenCommunityChat,
  dmUnreadByPeerId = {},
}) => {
  const [copiedCode, setCopiedCode] = useState(false);
  const [revealedCode, setRevealedCode] = useState(false);
  const [emailExpanded, setEmailExpanded] = useState(false);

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
      // Ignore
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
    const activeNote = getActiveMemberNote(member);
    const dmUnread = dmUnreadByPeerId[member.id] || 0;
    const isActiveDm =
      activeView === 'chat' &&
      activeChatScope !== 'community' &&
      activeChatScope.peerId === member.id;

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

    const handleCardClick = () => {
      if (canManageMember && onSelectMember) {
        onSelectMember(member);
        onCloseMobile();
      }
    };

    const cardContent = (
      <>
        {activeNote ? (
          <NoteOrbitAvatar
            name={member.fullName}
            avatarColor={member.avatarColor}
            avatarUrl={member.avatarUrl}
            note={activeNote}
            fontStyle={member.customStatusFont}
            textColor={member.customStatusColor}
            size="md"
            isOnline={isOnline}
            isInCall={isInCall}
            dotBorderClass="border-[#EAE2FB] dark:border-[#251742]"
            topRightBadge={
              member.gameBadgeId ? (
                <GameBadgeCrest badgeId={member.gameBadgeId} size="menu" />
              ) : undefined
            }
            onClick={
              onSelectMemberCustomStatus
                ? (e) => {
                    e.stopPropagation();
                    onSelectMemberCustomStatus(member);
                  }
                : undefined
            }
          />
        ) : (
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
            {member.gameBadgeId && (
              <span className="absolute -top-1 -right-1 z-30 pointer-events-none flex items-center justify-center">
                <GameBadgeCrest badgeId={member.gameBadgeId} size="menu" />
              </span>
            )}
            {isOnline && (
              <span
                title={isInCall ? 'In voice call' : 'Online'}
                className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#EAE2FB] dark:border-[#251742] ${
                  isInCall ? 'bg-purple-400' : 'bg-emerald-500'
                }`}
              />
            )}
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-[#210F3F] dark:text-white truncate">
              {member.fullName}
              {isSelf ? ' (You)' : ''}
            </span>
            {member.verified && (
              <VerifiedBadge
                variant={member.subscriptionVerified ? 'app' : 'verified'}
                size={14}
              />
            )}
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

        {!isSelf && onOpenDirectChat && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenDirectChat(member);
              onCloseMobile();
            }}
            onKeyDown={(e) => e.stopPropagation()}
            title={`Personal chat with ${member.fullName}`}
            aria-label={`Personal chat with ${member.fullName}`}
            aria-pressed={isActiveDm}
            className={`relative shrink-0 self-center p-1.5 bg-transparent border-0 flex items-center justify-center transition-transform duration-150 cursor-pointer hover:scale-110 active:scale-95 ${
              isActiveDm
                ? 'text-purple-700 dark:text-purple-200'
                : 'text-purple-700/80 dark:text-purple-200/85 hover:text-purple-900 dark:hover:text-white'
            }`}
          >
            <MessageCircle className="w-4 h-4" />
            {dmUnread > 0 && !isActiveDm && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-cyan-500 text-[#0B1120] text-[9px] font-extrabold tabular-nums flex items-center justify-center">
                {dmUnread > 9 ? '9+' : dmUnread}
              </span>
            )}
          </button>
        )}
      </>
    );

    const cardClasses = `w-full text-left p-2.5 rounded-xl border flex items-start gap-2.5 transition-colors ${
      isActiveDm
        ? 'ring-1 ring-purple-600/55 dark:ring-purple-300/50 border-purple-500/60 dark:border-purple-300/45'
        : ''
    } ${
      canManageMember ? 'cursor-pointer hover:border-purple-500/60 hover:bg-[#D8CAF5] dark:hover:bg-[#392563]' : ''
    } ${
      highlightFounder
        ? 'border-purple-400/40 dark:border-purple-300/25 bg-[#DDD0F6] dark:bg-[#312056]'
        : 'border-purple-400/25 dark:border-purple-300/15 bg-[#E3D8F9] dark:bg-[#2E1E50]'
    }`;

    return (
      <div
        key={member.id}
        onClick={handleCardClick}
        role={canManageMember ? 'button' : undefined}
        tabIndex={canManageMember ? 0 : undefined}
        className={cardClasses}
      >
        {cardContent}
      </div>
    );
  };

  const sidebarBody = (
    <div className="h-full w-[285px] flex flex-col border-r border-purple-400/30 dark:border-purple-300/15 bg-[#EAE2FB] dark:bg-[#251742] transition-colors duration-300">
      {/* Brand Header */}
      <div className="px-4 py-3.5 flex items-center justify-between gap-2 border-b border-purple-400/25 dark:border-purple-300/15">
        <div className="flex items-center gap-2 min-w-0">
          <BeepBoopIcon size={30} variant="brand" />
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

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="p-2 rounded-xl text-purple-800 dark:text-purple-200 hover:text-[#210F3F] dark:hover:text-white hover:bg-purple-300/45 dark:hover:bg-purple-500/20 transition-colors cursor-pointer shrink-0"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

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
      </div>

      {/* 14M28 Neon World Uploaded Strip Banner with Shiny Gaming Effect */}
      {onOpenGameWorld && (
        <button
          type="button"
          onClick={() => {
            onOpenGameWorld();
            onCloseMobile();
          }}
          title="14M28 Neon World"
          aria-label="Open 14M28 Neon World"
          aria-pressed={activeView === 'gameworld'}
          className={`neon-menu-strip shrink-0 w-full p-0 rounded-none border-y border-x-0 transition-all duration-200 block cursor-pointer group active:scale-[0.99] ${
            activeView === 'gameworld'
              ? 'border-cyan-300/90 brightness-110 shadow-[0_0_24px_rgba(34,211,238,0.45),0_0_16px_rgba(232,121,249,0.5)]'
              : 'border-fuchsia-400/50 hover:border-cyan-300/80 hover:brightness-110'
          }`}
        >
          <img
            src="/assets/aistudio/Screenshot_20261212-210053_Chrome_d2cd35aa.png"
            alt="14M28 Neon World"
            draggable={false}
            className="w-full h-10 sm:h-[42px] object-cover object-left block select-none transition-transform duration-300 group-hover:scale-[1.015]"
          />
          <span aria-hidden="true" className="neon-banner-glint" />
          <span aria-hidden="true" className="neon-banner-shine" />
          <span aria-hidden="true" className="neon-arcade-trim-top" />
          <span aria-hidden="true" className="neon-arcade-trim-bottom" />
        </button>
      )}

      {/* Community Invite Code + Live Members */}
      <div className="flex-1 min-h-0 relative flex flex-col">
        <div className="flex-1 overflow-y-auto smooth-chat-scroll px-3 py-3.5 pb-16 space-y-4">

        {activeChatScope !== 'community' && onOpenCommunityChat && (
          <button
            type="button"
            onClick={() => {
              onOpenCommunityChat();
              onCloseMobile();
            }}
            className="w-full px-3 py-2 rounded-xl border border-purple-500/35 dark:border-purple-300/25 bg-purple-600/12 dark:bg-purple-500/20 hover:bg-purple-600/20 text-xs font-semibold text-[#210F3F] dark:text-purple-100 flex items-center justify-between gap-2 transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Users className="w-3.5 h-3.5 text-purple-700 dark:text-purple-300" />
              <span>Return to Community Chat</span>
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700 dark:text-purple-300">
              Group
            </span>
          </button>
        )}

        {/* Community Code Section */}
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
                  {!revealedCode && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 grid grid-cols-[repeat(15,minmax(0,1fr))] grid-rows-3 gap-[1.5px] p-[2px]"
                    >
                      {MOSAIC_CELLS.map((cell) => {
                        const shade = CUBE_SHADES[(cell * 7 + 3) % CUBE_SHADES.length];
                        return (
                          <span
                            key={cell}
                            className={`${shade} rounded-[1.5px]`}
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
                  {revealedCode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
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
                Verified profiles only · Group Code held by Founder.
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
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 grid grid-cols-[repeat(15,minmax(0,1fr))] grid-rows-3 gap-[1.5px] p-[2px]"
                >
                  {MOSAIC_CELLS.map((cell) => {
                    const shade = CUBE_SHADES[(cell * 7 + 3) % CUBE_SHADES.length];
                    return (
                      <span key={cell} className={`${shade} rounded-[1.5px]`} />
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

        {/* Founder */}
        {founder && (
          <section className="space-y-2">
            <div className="px-1.5 text-[11px] font-semibold uppercase tracking-wider text-purple-700/90 dark:text-purple-300/85">
              Community Founder
            </div>
            {renderMemberCard(founder, true)}
          </section>
        )}

        {/* Members */}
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

        {/* Personal Chatbot (@MrBot) floating trigger at bottom-right of members list (boxless) */}
        <button
          type="button"
          onClick={() => {
            if (memberProfile?.verified && onOpenPersonalAi) {
              onOpenPersonalAi();
            } else {
              onOpenVerifyBadge?.();
            }
            onCloseMobile();
          }}
          title={
            memberProfile?.isFounder ||
            memberProfile?.isAdmin ||
            (memberProfile?.verified && !memberProfile?.subscriptionVerified)
              ? 'Personal Chatbot (@MrBot) · Unlimited Chats'
              : memberProfile?.verified
                ? 'Personal Chatbot (@MrBot) · 2,000+ monthly chats'
                : 'Unlock Personal Chatbot with Verify Badge (₹99/mo)'
          }
          aria-label="Personal Chatbot with @MrBot"
          aria-pressed={activeView === 'personal_ai'}
          className={`absolute bottom-2.5 right-2.5 z-20 transition-transform duration-200 hover:scale-115 active:scale-95 cursor-pointer select-none ${
            activeView === 'personal_ai'
              ? 'scale-115 filter drop-shadow-[0_0_8px_rgba(168,85,247,0.85)]'
              : 'hover:drop-shadow-[0_0_6px_rgba(168,85,247,0.5)]'
          }`}
        >
          <MrBotAvatar size={28} />
        </button>
      </div>

      {/* Bottom Footer: User Profile Card with Top-Right Pencil Icon + Expandable Email */}
      <div className="p-3 border-t border-purple-400/25 dark:border-purple-300/15 space-y-2.5">
        {memberProfile && (() => {
          const selfStatus = getMemberStatus(memberProfile);
          const selfMeta = AVAILABILITY_STATUS_CONFIG[selfStatus];
          const selfActiveNote = getActiveMemberNote(memberProfile);
          return (
            <div className="relative p-3 rounded-xl border border-purple-400/30 dark:border-purple-300/15 bg-[#DFD2F7] dark:bg-[#312056] min-w-0 space-y-2.5">
              {/* Top-Right Pencil Icon for Editing Profile */}
              <button
                type="button"
                onClick={() => {
                  onEditProfile();
                  onCloseMobile();
                }}
                title="Edit profile"
                aria-label="Edit profile"
                className="absolute top-2.5 right-2.5 p-1.5 rounded-lg text-purple-800 dark:text-purple-200 hover:bg-purple-400/25 transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>

              <div className="flex items-center gap-2.5 min-w-0 pr-7">
                {selfActiveNote ? (
                  <NoteOrbitAvatar
                    name={memberProfile.fullName}
                    avatarColor={memberProfile.avatarColor}
                    avatarUrl={memberProfile.avatarUrl}
                    note={selfActiveNote}
                    fontStyle={memberProfile.customStatusFont}
                    textColor={memberProfile.customStatusColor}
                    size="md"
                    isOnline
                    dotBorderClass="border-[#DFD2F7] dark:border-[#312056]"
                    topRightBadge={
                      memberProfile.gameBadgeId ? (
                        <GameBadgeCrest badgeId={memberProfile.gameBadgeId} size="menu" />
                      ) : undefined
                    }
                    onClick={
                      onSelectMemberCustomStatus
                        ? (e) => {
                            e.stopPropagation();
                            onSelectMemberCustomStatus(memberProfile);
                          }
                        : undefined
                    }
                  />
                ) : (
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
                    {memberProfile.gameBadgeId && (
                      <span className="absolute -top-1 -right-1 z-30 pointer-events-none flex items-center justify-center">
                        <GameBadgeCrest badgeId={memberProfile.gameBadgeId} size="menu" />
                      </span>
                    )}
                    <span
                      title="Online"
                      className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#DFD2F7] dark:border-[#312056] bg-emerald-500"
                    />
                  </div>
                )}

                <div
                  onClick={() => setEmailExpanded((prev) => !prev)}
                  role="button"
                  tabIndex={0}
                  className="min-w-0 flex-1 cursor-pointer"
                  title="Click to reveal email"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-[#210F3F] dark:text-white truncate">
                      {memberProfile.fullName}
                    </span>
                    {memberProfile.verified && (
                      <VerifiedBadge
                        variant={memberProfile.subscriptionVerified ? 'app' : 'verified'}
                        size={13}
                      />
                    )}
                  </div>
                  <div className="text-[10px] text-purple-700 dark:text-purple-300 truncate font-medium">
                    {memberProfile.roleTitle}
                  </div>
                  {emailExpanded && memberProfile.email && (
                    <div className="text-[10px] font-mono text-[#442874] dark:text-purple-200/90 truncate pt-0.5 select-all">
                      {memberProfile.email}
                    </div>
                  )}
                </div>
              </div>

              {/* Status Short Forms (AVL, Idle, DND, Custom) */}
              {onUpdateAvailabilityStatus && (
                <div
                  role="group"
                  aria-label="Set your availability status"
                  className="grid grid-cols-4 gap-1 pt-2 border-t border-purple-400/20 dark:border-purple-300/12"
                >
                  {(['available', 'focusing', 'dnd', 'custom'] as AvailabilityStatus[]).map((statusKey) => {
                    const meta = AVAILABILITY_STATUS_CONFIG[statusKey];
                    const isActive = selfStatus === statusKey;
                    return (
                      <button
                        key={statusKey}
                        type="button"
                        onClick={() => {
                          if (statusKey === 'custom') {
                            onCloseMobile();
                            if (onOpenNotepad) {
                              onOpenNotepad();
                            } else if (onOpenCustomStatusModal) {
                              onOpenCustomStatusModal();
                            }
                          } else {
                            onUpdateAvailabilityStatus(statusKey);
                          }
                        }}
                        aria-pressed={isActive}
                        aria-label={meta.fullTitle}
                        title={meta.fullTitle}
                        className={`inline-flex items-center justify-center gap-1 px-1 py-1.5 rounded-lg text-[10px] font-medium transition-all cursor-pointer whitespace-nowrap ${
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

        {/* Bottom Function Icon Row */}
        <div className="flex items-center justify-between gap-1.5 px-1">
          <button
            type="button"
            onClick={() => {
              onOpenVerifyBadge?.();
              onCloseMobile();
            }}
            title="Online E-Card & Verify Badge (₹99/month)"
            aria-label="Online E-Card & Verify Badge"
            aria-pressed={activeView === 'verify_badge'}
            className={`flex-1 h-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
              activeView === 'verify_badge'
                ? 'bg-purple-700 text-white dark:bg-purple-500 shadow-xs ring-2 ring-purple-400/50'
                : 'text-purple-800 dark:text-purple-200 hover:text-[#210F3F] dark:hover:text-white hover:bg-purple-300/45 dark:hover:bg-purple-500/20'
            }`}
          >
            <VerifiedBadge variant="app" size={20} />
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
            onClick={() => {
              onOpenMusicStation?.();
              onCloseMobile();
            }}
            title="beepboop Music Station"
            aria-label="Open beepboop Music Station"
            aria-pressed={activeView === 'music'}
            className={`flex-1 h-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
              activeView === 'music'
                ? 'bg-purple-700 text-white dark:bg-purple-500 shadow-xs'
                : 'text-purple-800 dark:text-purple-200 hover:text-[#210F3F] dark:hover:text-white hover:bg-purple-300/45 dark:hover:bg-purple-500/20'
            }`}
          >
            <MusicNoteIcon className="w-[18px] h-[18px]" />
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
      {activeView !== 'notepad' && (
        <aside className="hidden lg:block h-full shrink-0">{sidebarBody}</aside>
      )}

      <AnimatePresence>
        {isOpenMobile && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-[#140B27]/58"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 h-full will-change-transform"
            >
              {sidebarBody}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
