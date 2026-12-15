import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  BadgeCheck,
  Ban,
  Check,
  CheckCircle2,
  Clock,
  FileCheck2,
  KeyRound,
  Mail,
  Mic,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { getAvatarColorClass, getFirstLetter } from '../data/communityProfiles';
import { NameChangeRequest, UnbanRequest } from '../types/chat';
import { BeepBoopIcon } from './BeepBoopIcon';
import { VerifiedBadge } from './VerifiedBadge';
import { PoweredByEcoFooter } from './PoweredByEcoFooter';

interface CommunityRulesPageProps {
  isFounder?: boolean;
  nameRequests?: NameChangeRequest[];
  unbanRequests?: UnbanRequest[];
  onResolveNameRequest?: (
    requestId: string,
    decision: 'accept' | 'reject'
  ) => Promise<void>;
  onDeleteNameRequest?: (requestId: string) => Promise<void>;
  onResolveUnbanRequest?: (
    requestId: string,
    decision: 'accept' | 'reject'
  ) => Promise<void>;
  onDeleteUnbanRequest?: (requestId: string) => Promise<void>;
  onBackToChat: () => void;
  onEditProfile: () => void;
}

type RuleCategory = 'all' | 'safety' | 'identity' | 'voice' | 'requests';

interface RuleClause {
  heading: string;
  body: string;
}

interface CommunityRuleItem {
  number: string;
  category: Exclude<RuleCategory, 'all' | 'requests'>;
  categoryLabel: string;
  title: string;
  summary: string;
  clauses: RuleClause[];
  enforcement: string;
  icon: React.ComponentType<{ className?: string }>;
}

const COMMUNITY_RULES: CommunityRuleItem[] = [
  {
    number: '01',
    category: 'safety',
    categoryLabel: 'Safety & Moderation',
    title: 'Zero Tolerance for Abusive Language',
    summary:
      'Respectful communication keeps every BeepBoop conversation safe and welcoming. Every text message, reply, and edit is actively screened across global languages, native scripts, and Romanized transliterations so hostile language cannot disrupt the community.',
    clauses: [
      {
        heading: 'Real-Time Message Screening',
        body: 'Profanity, personal attacks, slurs, threats, and disguised abusive words are detected automatically when sending or editing a message and blocked or removed before other members see them.',
      },
      {
        heading: 'Constructive Disagreement Only',
        body: 'Debate ideas thoughtfully without targeting people. Repeated moderation alerts, spamming, or attempting to bypass language filters can trigger temporary mutes or Founder account review.',
      },
    ],
    enforcement: 'Automatic server removal & moderation notice',
    icon: ShieldAlert,
  },
  {
    number: '02',
    category: 'identity',
    categoryLabel: 'Access & Identity',
    title: 'Google Login & Founder-Managed Group Code',
    summary:
      'Access to BeepBoop is protected through verified Google authentication and a Founder-controlled invite code. This prevents anonymous spam accounts and ensures only invited members enter the room.',
    clauses: [
      {
        heading: 'Verified-Only Code Visibility',
        body: 'The live Group Code in the sidebar remains blurred and hidden for unverified accounts. Only the Community Founder and verified profiles can reveal, copy, and share the invite code responsibly.',
      },
      {
        heading: 'One-Time Entry Code Verification',
        body: 'New members enter the Community Code once during onboarding. Returning Google accounts sign right back into chat automatically unless removed or banned by moderation.',
      },
    ],
    enforcement: 'Verified-only code access & Google Auth',
    icon: KeyRound,
  },
  {
    number: '03',
    category: 'voice',
    categoryLabel: 'Voice & Live Calls',
    title: 'Clear Audio & Respectful Voice Etiquette',
    summary:
      'Live multi-device voice rooms rely on clear audio and mutual courtesy so everyone on the call can hear and speak comfortably without background static or overlapping voices.',
    clauses: [
      {
        heading: 'Noise Guard & Mic Discipline',
        body: 'Keep Noise Guard active in noisy surroundings, wear headphones where possible to prevent speaker feedback, and tap Mute whenever stepping away or listening silently.',
      },
      {
        heading: 'Voice Moderation & Courtesy',
        body: 'Abusive language or intentional loud disruption during live voice calls is monitored continuously and may result in an automatic timed mute across both chat and calls.',
      },
    ],
    enforcement: 'Echo cancellation, Noise Guard & live mute controls',
    icon: Mic,
  },
  {
    number: '04',
    category: 'identity',
    categoryLabel: 'Identity & Roles',
    title: 'Locked Names & Verified Roles',
    summary:
      'Consistent member identities build trust across long-running threads, payments, and shared media. Display names remain locked after initial setup so members always know who they are speaking with.',
    clauses: [
      {
        heading: 'Founder-Approved Name Edits',
        body: 'You may update your bio, profile photo, and rotating Note anytime from Edit Profile or the sidebar. Changing your display name requires submitting a request for one-time Founder unlock.',
      },
      {
        heading: 'Verified Badges & Clear Roles',
        body: 'The Community Founder, promoted Admins, and approved members carry distinct badges so leadership announcements and official BeepBoop notices are always unmistakable.',
      },
    ],
    enforcement: 'Founder-approved name changes & verified role badges',
    icon: BadgeCheck,
  },
  {
    number: '05',
    category: 'safety',
    categoryLabel: 'Privacy & Media',
    title: 'Responsible Media & Document Sharing',
    summary:
      'BeepBoop supports photos, short videos, voice recordings, text files, live locations, and direct payments. Keep shared attachments purposeful and protect everyone’s privacy inside the room.',
    clauses: [
      {
        heading: 'No Private Credentials or Sensitive Data',
        body: 'Never post passwords, private API tokens, financial PINs, phishing links, or another member’s personal contact details or private screenshots without their explicit permission.',
      },
      {
        heading: 'Safe File Formats & Size Discipline',
        body: 'Only supported image, video, audio, and safe document formats within upload limits are accepted so every shared item previews reliably without harming member devices.',
      },
    ],
    enforcement: 'Validated attachment types & size limits',
    icon: FileCheck2,
  },
  {
    number: '06',
    category: 'voice',
    categoryLabel: 'Community Culture',
    title: 'Constructive Replies & Thread Clarity',
    summary:
      'Good group conversations stay easy to follow even when multiple topics move at once. Use built-in thread, reaction, and pin workflows so important answers never get buried.',
    clauses: [
      {
        heading: 'Direct Swipe-to-Reply Context',
        body: 'Swipe left on your own message or swipe right on another member’s message to link your answer directly to the original thought and track replies without confusion.',
      },
      {
        heading: 'Considerate Notifications & Read Etiquette',
        body: 'Use @mentions only when someone’s attention is genuinely needed, respect DND or Idle members during quiet hours, and keep pinned announcements focused on group-wide updates.',
      },
    ],
    enforcement: 'Contextual replies, pins & unread @ tracking',
    icon: ShieldCheck,
  },
];

const BASE_FILTER_TABS: Array<{ id: RuleCategory; label: string }> = [
  { id: 'all', label: 'All Guidelines' },
  { id: 'safety', label: 'Safety & Privacy' },
  { id: 'identity', label: 'Code & Identity' },
  { id: 'voice', label: 'Voice & Replies' },
];

export const CommunityRulesPage: React.FC<CommunityRulesPageProps> = ({
  isFounder = false,
  nameRequests = [],
  unbanRequests = [],
  onResolveNameRequest,
  onDeleteNameRequest,
  onResolveUnbanRequest,
  onDeleteUnbanRequest,
  onBackToChat,
  onEditProfile,
}) => {
  const [activeCategory, setActiveCategory] = useState<RuleCategory>('all');
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [previewScreenshot, setPreviewScreenshot] = useState<string | null>(null);

  const pendingCount = useMemo(
    () =>
      nameRequests.filter((r) => r.status === 'pending').length +
      unbanRequests.filter((r) => r.status === 'pending').length,
    [nameRequests, unbanRequests]
  );

  const filterTabs = useMemo(() => {
    if (!isFounder) return BASE_FILTER_TABS;
    return [...BASE_FILTER_TABS, { id: 'requests' as const, label: 'Requests' }];
  }, [isFounder]);

  const visibleRules = useMemo(() => {
    if (activeCategory === 'all') return COMMUNITY_RULES;
    if (activeCategory === 'requests') return [];
    return COMMUNITY_RULES.filter((r) => r.category === activeCategory);
  }, [activeCategory]);

  const handleResolve = async (
    requestId: string,
    decision: 'accept' | 'reject'
  ) => {
    if (!onResolveNameRequest || resolvingId) return;
    setResolvingId(requestId);
    try {
      await onResolveNameRequest(requestId, decision);
    } finally {
      setResolvingId(null);
    }
  };

  const handleDelete = async (requestId: string) => {
    if (!onDeleteNameRequest || resolvingId) return;
    setResolvingId(requestId);
    try {
      await onDeleteNameRequest(requestId);
    } finally {
      setResolvingId(null);
    }
  };

  const handleResolveUnban = async (
    requestId: string,
    decision: 'accept' | 'reject'
  ) => {
    if (!onResolveUnbanRequest || resolvingId) return;
    setResolvingId(requestId);
    try {
      await onResolveUnbanRequest(requestId, decision);
    } finally {
      setResolvingId(null);
    }
  };

  const handleDeleteUnban = async (requestId: string) => {
    if (!onDeleteUnbanRequest || resolvingId) return;
    setResolvingId(requestId);
    try {
      await onDeleteUnbanRequest(requestId);
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <div className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-8 py-6 sm:py-10 bg-[#EDE5FC]/70 dark:bg-[#190F30]/65 backdrop-blur-sm">
      <div className="w-full max-w-4xl mx-auto space-y-7">
        {/* Top Action Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-purple-400/25 dark:border-purple-300/15">
          <button
            type="button"
            onClick={onBackToChat}
            aria-label="Back to chat"
            className="p-2.5 rounded-2xl bg-white/70 dark:bg-[#2B1B4E] text-[#210F3F] dark:text-white hover:bg-white dark:hover:bg-[#34225B] transition-colors shadow-xs cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={onEditProfile}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>Update My Profile</span>
          </button>
        </div>

        {/* Clean Architectural Hero */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-2.5"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-purple-800 dark:text-purple-200">
            <span>BeepBoop Charter</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{COMMUNITY_RULES.length} Rule Pages</span>
            <span aria-hidden="true">·</span>
            <span>Active Across Chat &amp; Voice</span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#210F3F] dark:text-white text-balance">
              Community Rules &amp; Conduct
            </h1>
            <VerifiedBadge size={20} />
          </div>

          <p className="text-sm sm:text-[15px] leading-relaxed text-[#2F1659] dark:text-purple-100 max-w-2xl">
            Clear notebook standards designed to keep every text conversation, media share, and multi-device voice call welcoming, authentic, and free from abuse.
          </p>
        </motion.section>

        {/* Boxless Clean Text Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter community guidelines"
          className="flex flex-wrap items-center gap-x-6 gap-y-2.5 pb-1 border-b border-purple-400/20 dark:border-purple-300/12"
        >
          {filterTabs.map((tab) => {
            const active = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveCategory(tab.id)}
                className={`relative inline-flex items-center gap-1.5 py-1.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer bg-transparent ${
                  active
                    ? 'text-[#210F3F] dark:text-white'
                    : 'text-[#442874]/70 dark:text-purple-200/70 hover:text-[#210F3F] dark:hover:text-white'
                }`}
              >
                <span className={active ? 'notebook-highlighter' : undefined}>
                  {tab.label}
                </span>
                {tab.id === 'requests' && pendingCount > 0 && (
                  <span className="text-[11px] font-bold tabular-nums text-purple-700 dark:text-purple-300">
                    ({pendingCount})
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Founder Requests Panel OR 6 Full Ruled Notebook Paper Pages */}
        {activeCategory === 'requests' && isFounder ? (
          <section className="space-y-8">
            {/* Unban Appeal Requests Section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Ban className="w-4 h-4 text-red-600 dark:text-red-300" />
                  <h2 className="text-sm font-semibold text-[#210F3F] dark:text-white">
                    Unban Appeal Requests
                  </h2>
                </div>
                <span className="text-xs font-medium text-purple-800 dark:text-purple-300 tabular-nums">
                  {unbanRequests.length} total
                </span>
              </div>

              {unbanRequests.length === 0 ? (
                <div className="rounded-2xl border border-purple-400/30 dark:border-purple-300/15 bg-[#EAE2FB] dark:bg-[#291A48] p-6 text-center space-y-1.5">
                  <p className="text-sm font-semibold text-[#210F3F] dark:text-white">
                    No Unban Appeals Yet
                  </p>
                  <p className="text-xs text-[#442874] dark:text-purple-200/80">
                    When a banned member submits an unban appeal with their message and proof screenshots, it appears here for you to Accept, Reject, or Delete.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {unbanRequests.map((req) => {
                    const isPending = req.status === 'pending';
                    const isBusy = resolvingId === req.id;
                    const timeStr = new Date(req.createdAt).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    });

                    return (
                      <div
                        key={req.id}
                        className="rounded-2xl border border-purple-400/35 dark:border-purple-300/20 bg-[#EAE2FB] dark:bg-[#291A48] p-5 flex flex-col justify-between gap-4 shadow-xs"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-10 h-10 rounded-full bg-red-600/15 text-red-700 dark:bg-red-500/20 dark:text-red-200 border border-red-500/30 font-semibold text-sm flex items-center justify-center shrink-0">
                                {getFirstLetter(req.applicantName)}
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-[#210F3F] dark:text-white truncate">
                                  {req.applicantName}
                                </div>
                                <div className="flex items-center gap-1 text-[11px] text-purple-800 dark:text-purple-200 truncate">
                                  <Mail className="w-3 h-3 shrink-0" />
                                  <span className="truncate">{req.applicantEmail}</span>
                                </div>
                                <div className="text-[10px] text-purple-700/85 dark:text-purple-300/80 tabular-nums">
                                  Appealed · {timeStr}
                                </div>
                              </div>
                            </div>

                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-semibold capitalize shrink-0 ${
                                req.status === 'pending'
                                  ? 'text-amber-700 dark:text-amber-300'
                                  : req.status === 'accepted'
                                    ? 'text-emerald-700 dark:text-emerald-300'
                                    : 'text-red-700 dark:text-red-300'
                              }`}
                            >
                              {req.status === 'pending' ? (
                                <Clock className="w-3.5 h-3.5" />
                              ) : req.status === 'accepted' ? (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              ) : (
                                <XCircle className="w-3.5 h-3.5" />
                              )}
                              <span>{req.status}</span>
                            </span>
                          </div>

                          {req.banReason && (
                            <div className="px-3 py-2 rounded-xl border border-red-500/25 bg-red-500/8 text-[11px] text-red-800 dark:text-red-200 leading-snug">
                              <strong className="font-semibold">Ban reason:</strong>{' '}
                              {req.banReason}
                            </div>
                          )}

                          <div className="p-3 rounded-xl border border-purple-400/25 dark:border-purple-300/15 bg-white/60 dark:bg-[#1E1238]/75 text-xs text-[#210F3F] dark:text-purple-100 leading-relaxed whitespace-pre-wrap break-words">
                            {req.message}
                          </div>

                          {req.screenshots.length > 0 && (
                            <div className="space-y-1.5">
                              <div className="text-[11px] font-semibold text-purple-800 dark:text-purple-200">
                                Proof Screenshots ({req.screenshots.length})
                              </div>
                              <div className="grid grid-cols-5 gap-2">
                                {req.screenshots.map((src, idx) => (
                                  <button
                                    key={idx}
                                    type="button"
                                    onClick={() => setPreviewScreenshot(src)}
                                    aria-label={`View proof screenshot ${idx + 1} from ${req.applicantName}`}
                                    className="aspect-square rounded-xl overflow-hidden border border-purple-400/40 dark:border-purple-300/25 hover:opacity-90 transition-opacity cursor-pointer"
                                  >
                                    {src ? (
                                      <img
                                        src={src}
                                        alt={`Proof ${idx + 1}`}
                                        className="w-full h-full object-cover"
                                      />
                                    ) : null}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        {isPending ? (
                          <div className="flex items-center justify-end gap-2 pt-2.5 border-t border-purple-400/20 dark:border-purple-300/12">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleResolveUnban(req.id, 'reject')}
                              className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border border-red-500/35 bg-red-500/12 text-red-700 dark:text-red-200 hover:bg-red-500/22 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>Reject</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleResolveUnban(req.id, 'accept')}
                              className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>{isBusy ? 'Unbanning…' : 'Accept & Unban'}</span>
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-purple-400/20 dark:border-purple-300/12">
                            <span className="text-[11px] font-medium text-[#442874]/85 dark:text-purple-200/75">
                              {req.status === 'accepted'
                                ? 'Unbanned & account restored'
                                : 'Appeal rejected — account stays banned'}
                            </span>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDeleteUnban(req.id)}
                              className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border border-red-500/35 bg-red-500/10 text-red-700 dark:text-red-200 hover:bg-red-500/20 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{isBusy ? 'Deleting...' : 'Delete'}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Name Change Requests Section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-purple-700 dark:text-purple-300" />
                  <h2 className="text-sm font-semibold text-[#210F3F] dark:text-white">
                    Name Change Requests
                  </h2>
                </div>
                <span className="text-xs font-medium text-purple-800 dark:text-purple-300 tabular-nums">
                  {nameRequests.length} total
                </span>
              </div>

              {nameRequests.length === 0 ? (
                <div className="rounded-2xl border border-purple-400/30 dark:border-purple-300/15 bg-[#EAE2FB] dark:bg-[#291A48] p-6 text-center space-y-1.5">
                  <p className="text-sm font-semibold text-[#210F3F] dark:text-white">
                    No Name Change Requests Yet
                  </p>
                  <p className="text-xs text-[#442874] dark:text-purple-200/80">
                    When a member requests permission to unlock and edit their name, it will appear here for you to Accept or Reject.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {nameRequests.map((req) => {
                    const isPending = req.status === 'pending';
                    const isBusy = resolvingId === req.id;
                    const timeStr = new Date(req.createdAt).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    });

                    return (
                      <div
                        key={req.id}
                        className="rounded-2xl border border-purple-400/30 dark:border-purple-300/15 bg-[#EAE2FB] dark:bg-[#291A48] p-5 flex flex-col justify-between gap-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`w-10 h-10 rounded-full ${getAvatarColorClass(
                                'purple'
                              )} font-semibold text-sm flex items-center justify-center shrink-0`}
                            >
                              {getFirstLetter(req.currentName)}
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-[#210F3F] dark:text-white truncate">
                                {req.currentName}
                              </div>
                              <div className="text-[11px] text-purple-700 dark:text-purple-300 tabular-nums">
                                Requested · {timeStr}
                              </div>
                            </div>
                          </div>

                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold capitalize shrink-0 ${
                              req.status === 'pending'
                                ? 'text-purple-800 dark:text-purple-200'
                                : req.status === 'accepted'
                                  ? 'text-emerald-700 dark:text-emerald-300'
                                  : 'text-red-700 dark:text-red-300'
                            }`}
                          >
                            {req.status === 'pending' ? (
                              <Clock className="w-3.5 h-3.5" />
                            ) : req.status === 'accepted' ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5" />
                            )}
                            <span>{req.status}</span>
                          </span>
                        </div>

                        <p className="text-xs text-[#442874] dark:text-purple-200/85 leading-relaxed">
                          Requesting one-time permission to unlock and update their profile name.
                        </p>

                        {isPending ? (
                          <div className="flex items-center justify-end gap-2 pt-2.5 border-t border-purple-400/20 dark:border-purple-300/12">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleResolve(req.id, 'reject')}
                              className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border border-red-500/35 bg-red-500/12 text-red-700 dark:text-red-200 hover:bg-red-500/22 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>Reject</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleResolve(req.id, 'accept')}
                              className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Accept</span>
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-purple-400/20 dark:border-purple-300/12">
                            <span className="text-[11px] font-medium text-[#442874]/85 dark:text-purple-200/75">
                              {req.status === 'accepted'
                                ? 'Name edit unlocked'
                                : 'Request declined'}
                            </span>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDelete(req.id)}
                              className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border border-red-500/35 bg-red-500/10 text-red-700 dark:text-red-200 hover:bg-red-500/20 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{isBusy ? 'Deleting...' : 'Delete'}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        ) : (
          <section className="space-y-8">
            {visibleRules.map((rule, idx) => {
              const WatermarkIcon = rule.icon;
              return (
                <motion.article
                  key={rule.number}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.22,
                    delay: idx * 0.04,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="relative overflow-hidden rounded-xl border border-purple-300/60 dark:border-purple-400/25 bg-[#FBF9FF] dark:bg-[#21143B] shadow-[0_14px_38px_-14px_rgba(76,29,149,0.22)] dark:shadow-[0_16px_42px_-14px_rgba(0,0,0,0.6)]"
                >
                  {/* Vertical Double Purple Margin Line */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 bottom-0 left-9 sm:left-14 w-[5px] border-l-[1.5px] border-r-[1.5px] border-purple-500/55 dark:border-purple-400/45 z-20"
                  />

                  {/* Top Notebook Header Band (Above Horizontal Double Purple Line) */}
                  <div className="relative flex items-center justify-end min-h-[54px] sm:min-h-[60px] px-4 sm:px-7 pt-2.5 pb-2 pl-12 sm:pl-20">
                    {/* Top-Right Brand Stamp Box: ONLY Icon (without background) + BeepBoop Name */}
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-purple-500/45 dark:border-purple-300/35">
                      <BeepBoopIcon size={17} variant="brand" />
                      <span className="font-display text-sm sm:text-base font-semibold tracking-tight text-[#210F3F] dark:text-white leading-none">
                        BeepBoop
                      </span>
                    </div>
                  </div>

                  {/* Horizontal Double Purple Margin Line */}
                  <div
                    aria-hidden="true"
                    className="w-full h-[5px] border-t-[1.5px] border-b-[1.5px] border-purple-500/65 dark:border-purple-400/55 relative z-10"
                  />

                  {/* Ruled Notebook Writing Sheet */}
                  <div className="relative notebook-ruled-lines px-4 sm:px-8 pt-4 pb-12 pl-12 sm:pl-20 min-h-[340px]">
                    {/* Centered Rule Category Watermark Icon */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0"
                    >
                      <WatermarkIcon className="w-52 h-52 sm:w-64 sm:h-64 text-purple-700/8 dark:text-purple-300/10" />
                    </div>

                    <div className="relative z-10 space-y-5">
                      {/* Centered Underlined Category Heading at Top of Sheet */}
                      <div className="flex justify-center pt-0.5">
                        <div className="inline-block text-center">
                          <span className="font-display text-lg sm:text-xl font-semibold tracking-tight text-[#210F3F] dark:text-white">
                            {rule.categoryLabel}
                          </span>
                          <div className="mt-0.5 h-[3px] border-t border-b border-purple-600/75 dark:border-purple-300/75" />
                        </div>
                      </div>

                      {/* Rule Title with Highlighter Stroke + Overview */}
                      <div className="space-y-2.5">
                        <h2 className="text-[15px] sm:text-base font-semibold text-[#210F3F] dark:text-white leading-[32px]">
                          <span className="notebook-highlighter">{rule.title}</span>
                        </h2>

                        <p className="text-[13px] sm:text-sm text-[#2B1554] dark:text-purple-100/95 leading-[32px]">
                          {rule.summary}
                        </p>
                      </div>

                      {/* Detailed Sub-Clauses with Margin Markers & Highlighted Subheadings */}
                      <div className="space-y-4">
                        {rule.clauses.map((clause, cIdx) => (
                          <div key={cIdx} className="relative">
                            {/* Left-Margin Star Marker just outside the vertical double margin */}
                            <span
                              aria-hidden="true"
                              className="absolute -left-7 sm:-left-11 top-0.5 text-purple-700/80 dark:text-purple-300/80 font-mono text-xs font-bold select-none leading-[32px]"
                            >
                              *
                            </span>

                            <p className="text-[13px] sm:text-sm text-[#2B1554] dark:text-purple-100/95 leading-[32px]">
                              <span className="font-semibold text-[#1B0B36] dark:text-white notebook-highlighter">
                                {clause.heading}:
                              </span>{' '}
                              <span>{clause.body}</span>
                            </p>
                          </div>
                        ))}
                      </div>

                      {/* Safeguard Line Highlighted */}
                      <div className="pt-1">
                        <p className="text-xs sm:text-[13px] text-[#32195C] dark:text-purple-200 leading-[32px]">
                          <span className="font-semibold notebook-highlighter text-[#210F3F] dark:text-white">
                            Safeguard:
                          </span>{' '}
                          <span className="font-medium">{rule.enforcement}</span>
                        </p>
                      </div>
                    </div>

                    {/* Bottom-Right Corner Rule / Page Number */}
                    <span className="absolute bottom-3 right-5 sm:right-7 z-10 font-mono tabular-nums text-sm sm:text-base font-bold text-purple-800/80 dark:text-purple-200/80 select-none">
                      {rule.number}
                    </span>
                  </div>
                </motion.article>
              );
            })}
          </section>
        )}

        {/* Quiet Footer Action Strip */}
        <footer className="pt-4 border-t border-purple-400/25 dark:border-purple-300/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-xs font-medium text-[#2F1659] dark:text-purple-100/90">
            By participating in BeepBoop text chat or live voice rooms, you agree to uphold these guidelines.
          </p>

          <button
            type="button"
            onClick={onBackToChat}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Return to Conversation</span>
          </button>
        </footer>

        <PoweredByEcoFooter className="pt-2" />
      </div>

      {/* Fullscreen Lightbox Preview for Appeal Proof Screenshots */}
      <AnimatePresence>
        {previewScreenshot && (
          <div
            onClick={() => setPreviewScreenshot(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0E071C]/88 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-3xl max-h-[88vh] rounded-2xl overflow-hidden border border-purple-300/25 bg-[#1B1033] shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setPreviewScreenshot(null)}
                aria-label="Close screenshot preview"
                className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <img
                src={previewScreenshot}
                alt="Appeal proof screenshot"
                className="max-w-full max-h-[85vh] object-contain"
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
