import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  FileCheck2,
  KeyRound,
  Mic,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { getAvatarColorClass, getFirstLetter } from '../data/communityProfiles';
import { NameChangeRequest } from '../types/chat';
import { BeepBoopIcon } from './BeepBoopIcon';
import { VerifiedBadge } from './VerifiedBadge';

interface CommunityRulesPageProps {
  isFounder?: boolean;
  nameRequests?: NameChangeRequest[];
  onResolveNameRequest?: (
    requestId: string,
    decision: 'accept' | 'reject'
  ) => Promise<void>;
  onBackToChat: () => void;
  onEditProfile: () => void;
}

type RuleCategory = 'all' | 'safety' | 'identity' | 'voice' | 'requests';

interface CommunityRuleItem {
  number: string;
  category: Exclude<RuleCategory, 'all' | 'requests'>;
  categoryLabel: string;
  title: string;
  summary: string;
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
      'Every text message and edit is screened in real time across global languages, scripts, and Romanized transliterations. Profanity, slurs, or harassment are deleted automatically before disrupting the group.',
    enforcement: 'Automatic server removal & notice',
    icon: ShieldAlert,
  },
  {
    number: '02',
    category: 'identity',
    categoryLabel: 'Access & Identity',
    title: 'Google Login & Founder-Managed Group Code',
    summary:
      'Only verified profiles can view or copy the Group Code. New members enter this code once when joining, while returning Google accounts enter directly without needing a code again.',
    enforcement: 'Verified-only code access & Google Auth',
    icon: KeyRound,
  },
  {
    number: '03',
    category: 'voice',
    categoryLabel: 'Voice & Live Calls',
    title: 'Clear Audio & Respectful Voice Etiquette',
    summary:
      'Keep Noise Guard active in busy environments, mute your microphone when stepping away, and avoid talking over multiple members during live multi-device audio calls.',
    enforcement: 'Echo cancellation & live mute controls',
    icon: Mic,
  },
  {
    number: '04',
    category: 'identity',
    categoryLabel: 'Access & Identity',
    title: 'Locked Names & Verified Roles',
    summary:
      'Profile names remain locked after setup and require Founder approval before a one-time edit. Official BeepBoop notices and the Community Founder carry verified badges.',
    enforcement: 'Founder-approved name changes',
    icon: BadgeCheck,
  },
  {
    number: '05',
    category: 'safety',
    categoryLabel: 'Privacy & Media',
    title: 'Responsible Media & Document Sharing',
    summary:
      'Share images, videos, voice notes, and text documents constructively. Never upload private passwords, credentials, malicious scripts, or personal information without consent.',
    enforcement: 'Validated attachment types & size limits',
    icon: FileCheck2,
  },
  {
    number: '06',
    category: 'voice',
    categoryLabel: 'Community Culture',
    title: 'Constructive Replies & Thread Clarity',
    summary:
      'Swipe left on your own message or swipe right on someone else’s message to reply directly in context so active group conversations stay organized and easy to follow.',
    enforcement: 'Contextual replies & unread @ tracking',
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
  onResolveNameRequest,
  onBackToChat,
  onEditProfile,
}) => {
  const [activeCategory, setActiveCategory] = useState<RuleCategory>('all');
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  const pendingCount = useMemo(
    () => nameRequests.filter((r) => r.status === 'pending').length,
    [nameRequests]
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

  return (
    <div className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-8 py-6 sm:py-10 bg-[#EDE5FC]/70 dark:bg-[#190F30]/65 backdrop-blur-sm">
      <div className="w-full max-w-5xl mx-auto space-y-8">
        {/* Top Action Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-purple-400/25 dark:border-purple-300/15">
          <button
            type="button"
            onClick={onBackToChat}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border border-purple-400/35 dark:border-purple-300/20 bg-[#EAE2FB] dark:bg-[#291A48] text-[#210F3F] dark:text-purple-100 hover:bg-[#DFD2F7] dark:hover:bg-[#332258] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Chat</span>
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
          className="grid grid-cols-1 lg:grid-cols-[1fr_auto] items-end gap-6 pb-2"
        >
          <div className="space-y-3 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-purple-800 dark:text-purple-200">
              <span>BeepBoop Charter</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{COMMUNITY_RULES.length} Core Standards</span>
              <span aria-hidden="true">·</span>
              <span>Active Across Chat &amp; Voice</span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#210F3F] dark:text-white text-balance">
                Community Rules &amp; Conduct
              </h1>
              <VerifiedBadge size={20} />
            </div>

            <p className="text-sm sm:text-[15px] leading-relaxed text-[#2F1659] dark:text-purple-100">
              Clear standards designed to keep every text conversation, media share, and multi-device voice call welcoming, authentic, and free from abuse.
            </p>
          </div>

          <div className="hidden lg:flex items-center gap-3 px-4 py-3 rounded-2xl border border-purple-400/35 dark:border-purple-300/20 bg-[#EAE2FB]/90 dark:bg-[#291A48]/90 backdrop-blur-md shadow-xs">
            <BeepBoopIcon
              size={38}
              variant="emblem"
              className="text-purple-700 dark:text-purple-200"
            />
            <div className="leading-tight">
              <div className="text-xs font-semibold text-[#210F3F] dark:text-white">
                Protected Room
              </div>
              <div className="text-[11px] font-medium text-purple-800 dark:text-purple-200">
                Code-gated &amp; moderated
              </div>
            </div>
          </div>
        </motion.section>

        {/* Interactive Category Filter Segmented Bar */}
        <div
          role="tablist"
          aria-label="Filter community guidelines"
          className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl border border-purple-400/25 dark:border-purple-300/15 bg-[#E3D8F9] dark:bg-[#251742] w-fit"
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
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-purple-700 text-white dark:bg-purple-500 shadow-xs'
                    : 'text-[#442874] dark:text-purple-200 hover:text-[#210F3F] dark:hover:text-white'
                }`}
              >
                <span>{tab.label}</span>
                {tab.id === 'requests' && pendingCount > 0 && (
                  <span
                    className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold tabular-nums flex items-center justify-center ${
                      active
                        ? 'bg-white text-purple-700'
                        : 'bg-purple-700 text-white dark:bg-purple-400 dark:text-[#180E2E]'
                    }`}
                  >
                    {pendingCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Founder Requests Panel OR Editorial Rules Grid */}
        {activeCategory === 'requests' && isFounder ? (
          <section className="space-y-4">
            {nameRequests.length === 0 ? (
              <div className="rounded-2xl border border-purple-400/30 dark:border-purple-300/15 bg-[#EAE2FB] dark:bg-[#291A48] p-8 text-center space-y-2">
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
                          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full capitalize shrink-0 ${
                            req.status === 'pending'
                              ? 'bg-purple-500/20 text-purple-800 dark:text-purple-200'
                              : req.status === 'accepted'
                                ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                                : 'bg-red-500/20 text-red-700 dark:text-red-300'
                          }`}
                        >
                          {req.status}
                        </span>
                      </div>

                      <p className="text-xs text-[#442874] dark:text-purple-200/85 leading-relaxed">
                        Requesting one-time permission to unlock and update their profile name.
                      </p>

                      {isPending && (
                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-purple-400/20 dark:border-purple-300/12">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleResolve(req.id, 'reject')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold border border-red-500/35 bg-red-500/12 text-red-700 dark:text-red-200 hover:bg-red-500/22 disabled:opacity-50 transition-colors cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleResolve(req.id, 'accept')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 disabled:opacity-50 transition-colors cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Accept</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {visibleRules.map((rule, idx) => {
              const Icon = rule.icon;
              return (
                <motion.article
                  key={rule.number}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.2,
                    delay: idx * 0.03,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="rounded-2xl border border-purple-400/35 dark:border-purple-300/20 bg-[#EAE2FB]/92 dark:bg-[#291A48]/92 backdrop-blur-md shadow-xs p-6 flex flex-col justify-between gap-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-2 text-xs font-semibold text-purple-800 dark:text-purple-200">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{rule.categoryLabel}</span>
                      </div>
                      <span className="font-mono tabular-nums text-lg font-semibold text-purple-800/75 dark:text-purple-200/70">
                        {rule.number}
                      </span>
                    </div>

                    <h2 className="text-base sm:text-lg font-semibold tracking-tight text-[#210F3F] dark:text-white">
                      {rule.title}
                    </h2>

                    <p className="text-xs sm:text-sm text-[#32195C] dark:text-purple-100/95 leading-relaxed">
                      {rule.summary}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-purple-400/25 dark:border-purple-300/15 flex items-center justify-between gap-2 text-[11px] text-purple-900/90 dark:text-purple-200/90">
                    <span>Safeguard</span>
                    <span className="font-semibold text-[#210F3F] dark:text-white text-right">
                      {rule.enforcement}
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
      </div>
    </div>
  );
};

