import React, { useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import ReactMarkdown, { Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  BadgeCheck,
  Gamepad2,
  HelpCircle,
  KeyRound,
  Loader2,
  MessageSquare,
  Mic,
  Palette,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { MemberProfile } from '../types/chat';
import { BeepBoopIcon } from './BeepBoopIcon';
import { MrBotAvatar } from './MrBotAvatar';
import { VerifiedBadge } from './VerifiedBadge';
import { PoweredByEcoFooter } from './PoweredByEcoFooter';

interface HelpFaqPageProps {
  memberProfile: MemberProfile;
  getIdToken: () => Promise<string | null>;
  onBackToChat: () => void;
}

type HelpCategory = 'all' | 'getting_started' | 'chat_notes' | 'calls_games' | 'bot_safety';

interface HelpSectionItem {
  heading: string;
  body: string;
}

interface HelpPageGuide {
  number: string;
  category: Exclude<HelpCategory, 'all'>;
  categoryLabel: string;
  title: string;
  summary: string;
  sections: HelpSectionItem[];
  tip: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface HelpChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  isError?: boolean;
}

const HELP_PAGES: HelpPageGuide[] = [
  {
    number: '01',
    category: 'getting_started',
    categoryLabel: 'Getting Started & Access',
    title: 'Google Login, Menu Dashboard & Community Code',
    summary:
      'Your BeepBoop account connects directly to Google Sign-In and a Founder-managed Community Code so only approved members can join the room.',
    sections: [
      {
        heading: 'Opening the 3-Line Menu Dashboard',
        body: 'Tap the 3-line Menu button at the top-left of chat to view the 14M28 Neon World strip, Notifications bell, live Online/Offline members, your Profile Card, Availability buttons, and Dark/Light mode.',
      },
      {
        heading: 'Community Code Privacy Shield',
        body: 'The live Group Code stays hidden behind a cubical blur for unverified accounts. Only the Community Founder and members with a Verify Badge can reveal and copy it.',
      },
      {
        heading: 'Locked Names & Founder Appeals',
        body: 'Update your Bio, photo, or live selfie anytime from Edit Profile. To change a locked display name or submit an unban appeal with proof screenshots, send a request for Founder review.',
      },
    ],
    tip: 'Returning members who already verified the Group Code sign straight back into chat automatically.',
    icon: KeyRound,
  },
  {
    number: '02',
    category: 'chat_notes',
    categoryLabel: 'Chat, Media & Themes',
    title: 'Messaging, Search, Rich Media & Device Themes',
    summary:
      'Stay organized in busy group discussions with swipe-to-reply threads, instant filters, multi-format sharing, and personal background themes.',
    sections: [
      {
        heading: 'Swipe-to-Reply, Mentions & Pins',
        body: 'Swipe right on another member’s bubble (or left on your own) to reply directly in context. Tap the 3-dots chat menu to search with Ctrl+K, filter Read by Everyone, or jump to Pinned Messages.',
      },
      {
        heading: 'Photos, Videos, Polls, Location & Voice Notes',
        body: 'Use the bottom composer bar to share up to 10 media items at once (videos up to 5 minutes), create live group polls, pin locations, or record voice notes with automatic transcripts.',
      },
      {
        heading: 'Personal Community Chat Themes',
        body: 'Open Themes from the 3-dots chat menu to pick from custom wallpapers and gradients. Your chosen theme applies strictly on your own device without changing anyone else’s screen.',
      },
    ],
    tip: 'Tap Media, Files & History inside the 3-dots menu whenever you want a clean gallery of shared links, files, or photos.',
    icon: Palette,
  },
  {
    number: '03',
    category: 'chat_notes',
    categoryLabel: 'Statuses & Orbiting Notes',
    title: 'Availability Modes & 24-Hour Rotating Profile Notes',
    summary:
      'Let friends see whether you are free, away, or focused—and express yourself with a live styled Note that orbits around your profile photo.',
    sections: [
      {
        heading: 'AVL, Idle & DND Modes',
        body: 'Switch between AVL (Available), Idle, and DND (Do Not Disturb) in the bottom bar of the Menu dashboard so members know when to ping or call you.',
      },
      {
        heading: 'Creating Custom Styled Notes',
        body: 'Tap Note in the Menu footer to write up to 80 text characters (text only, no emojis). Choose custom text colors—including 4 premium gradient shines—and animated fonts like Neon Pulse and Shimmer Wave.',
      },
      {
        heading: 'Real-Time Sync & Tap-to-View',
        body: 'Saved Note colors, shines, and animations sync immediately across everyone’s Menu and Chat screens. Tap any member’s avatar ring to open their full Note spotlight.',
      },
    ],
    tip: 'Active Notes stay live around your avatar for 24 hours and can be edited or cleared anytime from the Note page.',
    icon: Sparkles,
  },
  {
    number: '04',
    category: 'calls_games',
    categoryLabel: 'Voice Calls & Safety',
    title: 'Live Group Audio Calls, Noise Guard & AI Protection',
    summary:
      'Hop into real-time WebRTC audio rooms across phones and desktops while keeping conversations respectful and clear for every participant.',
    sections: [
      {
        heading: 'Joining Calls & Listening While Chatting',
        body: 'Tap the Phone icon in the chat header to start or join a group call. Once connected, use the slim top call banner to mute your mic, toggle speaker, or keep scrolling chat while listening.',
      },
      {
        heading: 'Noise Guard & Echo Control',
        body: 'Enable Noise Guard inside the call room in loud environments to reduce background static and keep voices crisp across devices.',
      },
      {
        heading: 'Automated Text & Voice Moderation',
        body: 'BeepBoop screens sent messages, edits, and live voice audio in real time across multiple languages and scripts—removing abusive content and muting repeated violations automatically.',
      },
    ],
    tip: 'If the Founder locks group chat during quiet hours, audio calls and composer actions pause until reopened.',
    icon: Mic,
  },
  {
    number: '05',
    category: 'calls_games',
    categoryLabel: 'UPI Payments & 14M28 Games',
    title: 'Private UPI Setup, Transfers & 14M28 Neon World',
    summary:
      'Set up PIN-protected UPI payments for quick group splits, and jump straight into 14M28 Neon World arcade games with live profile badges.',
    sections: [
      {
        heading: 'PIN-Locked UPI & Bank Setup',
        body: 'Configure your UPI ID and bank details in Edit Profile or via the composer Payment icon behind a personal 4-digit PIN. Sensitive details stay private and encrypted on your account.',
      },
      {
        heading: 'Sending Instant Peer-to-Peer Payments',
        body: 'Choose a member from the Payment page, enter the amount, unlock with your PIN, and post a verified payment card straight into the conversation.',
      },
      {
        heading: '14M28 Neon World & Reward Vault Badges',
        body: 'Open 14M28 Neon World from the top Menu strip or the gamepad icon in the chat box—your BeepBoop email signs in automatically. Earned Reward Vault badges appear on your Menu and Chat avatars.',
      },
    ],
    tip: 'You can also manually sync or refresh your active 14M28 Neon World badge crest from the Edit Profile page.',
    icon: Gamepad2,
  },
  {
    number: '06',
    category: 'bot_safety',
    categoryLabel: 'Verify Badge & @MrBot Guide',
    title: 'Verify Badge, @MrBot Modes & Free Help Assistant',
    summary:
      'Understand the difference between Group @MrBot, Private 1-on-1 @MrBot, and the free Helper-Only @MrBot right below on this Help & FAQ page.',
    sections: [
      {
        heading: 'Verify Badge Membership (₹99/mo)',
        body: 'Verified members unlock the green checkmark, Community Code reveal & copy, @MrBot in group chat (with the glowing purple composer border), Private 1-on-1 @MrBot chats, and premium Note styles.',
      },
      {
        heading: 'Group @MrBot vs. Private 1-on-1 @MrBot',
        body: 'Use @MrBot inside community chat for shared replies, charts, and polls, or tap the @MrBot icon in the Menu sidebar for saved private 1-on-1 conversations.',
      },
      {
        heading: 'Free @MrBot Help Desk (Available to Everyone)',
        body: 'Even without a Verify Badge, every member can ask the @MrBot Help Assistant below for BeepBoop how-to steps and troubleshooting. It stays strictly focused on app help without unrelated chitchat.',
      },
    ],
    tip: 'Scroll down to the @MrBot Help Desk below or tap one of the quick question chips whenever you get stuck.',
    icon: BadgeCheck,
  },
];

const CATEGORY_TABS: Array<{ id: HelpCategory; label: string }> = [
  { id: 'all', label: 'All Guides' },
  { id: 'getting_started', label: 'Getting Started' },
  { id: 'chat_notes', label: 'Chat, Notes & Themes' },
  { id: 'calls_games', label: 'Calls, UPI & Games' },
  { id: 'bot_safety', label: 'Verify & @MrBot' },
];

const QUICK_HELP_QUESTIONS = [
  'How do I add a rotating Note?',
  'How do I change my chat theme?',
  'Why is the Community Code blurred?',
  'How do I sync my 14M28 game badge?',
];

const HELP_MARKDOWN_COMPONENTS: Components = {
  p: ({ children }) => (
    <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere] m-0">
      {children}
    </p>
  ),
  ul: ({ children }) => (
    <ul className="list-disc pl-4 space-y-1 break-words [overflow-wrap:anywhere] m-0">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="list-decimal pl-4 space-y-1 break-words [overflow-wrap:anywhere] m-0">
      {children}
    </ol>
  ),
  li: ({ children }) => (
    <li className="break-words [overflow-wrap:anywhere]">{children}</li>
  ),
  code: ({ children }) => (
    <code className="px-1.5 py-0.5 rounded bg-purple-900/12 dark:bg-white/12 font-mono text-[11px] sm:text-xs break-words">
      {children}
    </code>
  ),
};

function createInitialHelpMessage(name: string): HelpChatMessage {
  return {
    id: 'help-welcome',
    role: 'assistant',
    content: `Hi ${name}! I am @MrBot, your BeepBoop Help Assistant. Free for all members—ask me anything about how BeepBoop features work and I will give you clear step-by-step guidance.`,
  };
}

export const HelpFaqPage: React.FC<HelpFaqPageProps> = ({
  memberProfile,
  getIdToken,
  onBackToChat,
}) => {
  const [activeCategory, setActiveCategory] = useState<HelpCategory>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [helpMessages, setHelpMessages] = useState<HelpChatMessage[]>(() => [
    createInitialHelpMessage(memberProfile.fullName),
  ]);
  const [helperInput, setHelperInput] = useState('');
  const [isHelperLoading, setIsHelperLoading] = useState(false);

  const helperSectionRef = useRef<HTMLElement>(null);
  const helperListEndRef = useRef<HTMLDivElement>(null);
  const helperInputRef = useRef<HTMLInputElement>(null);

  const visiblePages = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return HELP_PAGES.filter((page) => {
      if (activeCategory !== 'all' && page.category !== activeCategory) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        page.categoryLabel,
        page.title,
        page.summary,
        page.tip,
        ...page.sections.flatMap((s) => [s.heading, s.body]),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [activeCategory, searchTerm]);

  const scrollToHelper = () => {
    helperSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => helperInputRef.current?.focus(), 320);
  };

  const sendHelpQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || isHelperLoading) return;

    const userMsg: HelpChatMessage = {
      id: `usr-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };

    const nextMessages = [...helpMessages, userMsg];
    setHelpMessages(nextMessages);
    setHelperInput('');
    setIsHelperLoading(true);

    window.setTimeout(() => {
      helperListEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, 60);

    try {
      const token = await getIdToken();
      if (!token) {
        throw new Error('Authentication session expired. Please sign in again.');
      }

      const historyPayload = nextMessages
        .filter((m) => !m.isError && m.id !== 'help-welcome')
        .slice(-12)
        .map((m) => ({
          role: m.role,
          content: m.content,
        }));

      const res = await fetch('/api/help-mrbot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          memberName: memberProfile.fullName,
          messages: historyPayload,
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
      };

      if (!res.ok || !payload.reply) {
        throw new Error(payload.error || 'Unable to get help from @MrBot right now.');
      }

      setHelpMessages((prev) => [
        ...prev,
        {
          id: `ast-${Date.now()}`,
          role: 'assistant',
          content: payload.reply!,
        },
      ]);
    } catch (err) {
      setHelpMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content:
            err instanceof Error && err.message
              ? err.message
              : 'Unable to reach @MrBot Help Assistant right now.',
          isError: true,
        },
      ]);
    } finally {
      setIsHelperLoading(false);
      window.setTimeout(() => {
        helperListEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
      }, 60);
    }
  };

  const handleHelperSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendHelpQuestion(helperInput);
  };

  return (
    <div className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-8 py-6 sm:py-10 bg-[#EDE5FC]/70 dark:bg-[#190F30]/65 backdrop-blur-sm">
      <div className="w-full max-w-4xl mx-auto space-y-7">
        {/* Top Action Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-purple-400/25 dark:border-purple-300/15">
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
            onClick={scrollToHelper}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Ask @MrBot Helper</span>
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Clean Architectural Hero */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-3"
        >
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-purple-800 dark:text-purple-200">
            <span>BeepBoop Handbook</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{HELP_PAGES.length} Guide Pages</span>
            <span aria-hidden="true">·</span>
            <span>Free @MrBot Help Desk for All Members</span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#210F3F] dark:text-white text-balance">
              Help &amp; FAQ Notebook
            </h1>
            <VerifiedBadge size={20} />
          </div>

          <p className="text-sm sm:text-[15px] leading-relaxed text-[#2F1659] dark:text-purple-100 max-w-2xl">
            Step-by-step guides covering every BeepBoop feature—from Themes, Orbiting Notes, and Group Calls to UPI Setup, 14M28 Neon World, and our free helper-only @MrBot assistant below.
          </p>

          {/* Compact Search Bar */}
          <div className="relative max-w-md pt-1">
            <Search className="w-4 h-4 text-purple-700/70 dark:text-purple-300/75 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none mt-0.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search guides (e.g. Note, Theme, UPI, 14M28, Code)..."
              className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-purple-400/35 dark:border-purple-300/20 bg-white/80 dark:bg-[#241643]/85 text-xs sm:text-sm text-[#210F3F] dark:text-white placeholder:text-purple-700/55 dark:placeholder:text-purple-200/50 focus:outline-none focus:ring-2 focus:ring-purple-500/45"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 mt-0.5 p-1 rounded-lg text-purple-700 dark:text-purple-200 hover:bg-purple-500/15 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </motion.section>

        {/* Boxless Clean Text Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter help topics"
          className="flex flex-wrap items-center gap-x-6 gap-y-2.5 pb-1 border-b border-purple-400/20 dark:border-purple-300/12"
        >
          {CATEGORY_TABS.map((tab) => {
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
              </button>
            );
          })}
        </div>

        {/* Ruled Notebook Pages */}
        {visiblePages.length === 0 ? (
          <div className="rounded-2xl border border-purple-400/30 dark:border-purple-300/20 bg-[#EAE2FB] dark:bg-[#291A48] p-8 text-center space-y-3">
            <HelpCircle className="w-8 h-8 text-purple-700 dark:text-purple-300 mx-auto" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#210F3F] dark:text-white">
                No matching guide page found
              </p>
              <p className="text-xs text-[#442874] dark:text-purple-200/80">
                Try clearing your filter or ask the @MrBot Help Assistant directly below.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setActiveCategory('all');
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-purple-400/35 text-[#210F3F] dark:text-white hover:bg-purple-500/15 cursor-pointer"
              >
                Show All Guides
              </button>
              <button
                type="button"
                onClick={scrollToHelper}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 cursor-pointer"
              >
                Ask @MrBot Below
              </button>
            </div>
          </div>
        ) : (
          <section className="space-y-8">
            {visiblePages.map((page, idx) => {
              const WatermarkIcon = page.icon;
              return (
                <motion.article
                  key={page.number}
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
                    {/* Centered Guide Watermark Icon */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0"
                    >
                      <WatermarkIcon className="w-52 h-52 sm:w-64 sm:h-64 text-purple-700/8 dark:text-purple-300/10" />
                    </div>

                    <div className="relative z-10 space-y-5">
                      {/* Centered Underlined Category Heading */}
                      <div className="flex justify-center pt-0.5">
                        <div className="inline-block text-center">
                          <span className="font-display text-lg sm:text-xl font-semibold tracking-tight text-[#210F3F] dark:text-white">
                            {page.categoryLabel}
                          </span>
                          <div className="mt-0.5 h-[3px] border-t border-b border-purple-600/75 dark:border-purple-300/75" />
                        </div>
                      </div>

                      {/* Topic Title with Highlighter Stroke + Overview */}
                      <div className="space-y-2.5">
                        <h2 className="text-[15px] sm:text-base font-semibold text-[#210F3F] dark:text-white leading-[32px]">
                          <span className="notebook-highlighter">{page.title}</span>
                        </h2>

                        <p className="text-[13px] sm:text-sm text-[#2B1554] dark:text-purple-100/95 leading-[32px]">
                          {page.summary}
                        </p>
                      </div>

                      {/* Step-by-step Sub-Sections with Left-Margin Star Markers */}
                      <div className="space-y-4">
                        {page.sections.map((section, sIdx) => (
                          <div key={sIdx} className="relative">
                            <span
                              aria-hidden="true"
                              className="absolute -left-7 sm:-left-11 top-0.5 text-purple-700/80 dark:text-purple-300/80 font-mono text-xs font-bold select-none leading-[32px]"
                            >
                              *
                            </span>

                            <p className="text-[13px] sm:text-sm text-[#2B1554] dark:text-purple-100/95 leading-[32px]">
                              <span className="font-semibold text-[#1B0B36] dark:text-white notebook-highlighter">
                                {section.heading}:
                              </span>{' '}
                              <span>{section.body}</span>
                            </p>
                          </div>
                        ))}
                      </div>

                      {/* Highlighted Quick Tip */}
                      <div className="pt-1">
                        <p className="text-xs sm:text-[13px] text-[#32195C] dark:text-purple-200 leading-[32px]">
                          <span className="font-semibold notebook-highlighter text-[#210F3F] dark:text-white">
                            Quick Tip:
                          </span>{' '}
                          <span className="font-medium">{page.tip}</span>
                        </p>
                      </div>
                    </div>

                    {/* Bottom-Right Corner Notebook Page Number */}
                    <span className="absolute bottom-3 right-5 sm:right-7 z-10 font-mono tabular-nums text-sm sm:text-base font-bold text-purple-800/80 dark:text-purple-200/80 select-none">
                      {page.number}
                    </span>
                  </div>
                </motion.article>
              );
            })}
          </section>
        )}

        {/* Free Helper-Only @MrBot Help Desk (Available to Everyone, No Premium Required) */}
        <section
          ref={helperSectionRef}
          aria-label="MrBot App Help Assistant"
          className="rounded-2xl border border-purple-400/40 dark:border-purple-300/25 bg-[#FBF9FF] dark:bg-[#21143B] shadow-[0_14px_38px_-14px_rgba(76,29,149,0.22)] dark:shadow-[0_16px_42px_-14px_rgba(0,0,0,0.6)] overflow-hidden"
        >
          {/* Help Desk Header */}
          <div className="px-4 sm:px-6 py-4 border-b border-purple-400/25 dark:border-purple-300/15 bg-[#EAE2FB]/80 dark:bg-[#291A48]/85 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <MrBotAvatar size={40} className="rounded-full shadow-sm shrink-0" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm sm:text-base font-bold text-[#210F3F] dark:text-white">
                    @MrBot App Help Assistant
                  </h2>
                  <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    Free for All Members
                  </span>
                </div>
                <p className="text-xs text-[#442874] dark:text-purple-200/85">
                  Helper-only guide for BeepBoop features, settings &amp; troubleshooting—no Verify Badge needed.
                </p>
              </div>
            </div>

            {helpMessages.length > 1 && (
              <button
                type="button"
                onClick={() => setHelpMessages([createInitialHelpMessage(memberProfile.fullName)])}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-purple-400/35 dark:border-purple-300/20 text-[#210F3F] dark:text-purple-100 hover:bg-purple-500/15 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Chat</span>
              </button>
            )}
          </div>

          {/* Quick Starter Prompts */}
          <div className="px-4 sm:px-6 py-3 border-b border-purple-400/20 dark:border-purple-300/12 bg-white/50 dark:bg-[#1B1033]/55 flex flex-wrap items-center gap-2">
            {QUICK_HELP_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={isHelperLoading}
                onClick={() => void sendHelpQuestion(q)}
                className="px-3 py-1.5 rounded-xl text-xs font-medium border border-purple-400/35 dark:border-purple-300/20 bg-white/80 dark:bg-[#2B1B4E]/80 text-[#210F3F] dark:text-purple-100 hover:bg-purple-600 hover:text-white dark:hover:bg-purple-500 hover:border-transparent disabled:opacity-50 transition-colors cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Conversation Transcript */}
          <div className="px-4 sm:px-6 py-4 max-h-[380px] overflow-y-auto space-y-3 bg-[#F6F1FF]/60 dark:bg-[#190F30]/60">
            {helpMessages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <MrBotAvatar size={28} className="rounded-full shrink-0 mt-0.5" />
                  )}

                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed ${
                      isUser
                        ? 'bg-purple-700 text-white dark:bg-purple-500 rounded-br-md'
                        : msg.isError
                          ? 'border border-red-500/35 bg-red-500/10 text-red-800 dark:text-red-200 rounded-bl-md'
                          : 'border border-purple-400/30 dark:border-purple-300/18 bg-white dark:bg-[#291A48] text-[#210F3F] dark:text-purple-100 rounded-bl-md shadow-xs'
                    }`}
                  >
                    {msg.isError ? (
                      <div className="flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{msg.content}</span>
                      </div>
                    ) : isUser ? (
                      <p className="whitespace-pre-wrap break-words m-0">{msg.content}</p>
                    ) : (
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={HELP_MARKDOWN_COMPONENTS}
                      >
                        {msg.content}
                      </ReactMarkdown>
                    )}
                  </div>
                </div>
              );
            })}

            {isHelperLoading && (
              <div className="flex items-center gap-2.5">
                <MrBotAvatar size={28} className="rounded-full shrink-0" />
                <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl border border-purple-400/30 dark:border-purple-300/18 bg-white dark:bg-[#291A48] text-xs text-purple-800 dark:text-purple-200">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>@MrBot is checking the BeepBoop guide…</span>
                </div>
              </div>
            )}

            <div ref={helperListEndRef} />
          </div>

          {/* Input Composer */}
          <form
            onSubmit={handleHelperSubmit}
            className="px-4 sm:px-6 py-3.5 border-t border-purple-400/25 dark:border-purple-300/15 bg-white/85 dark:bg-[#251742]/90 flex items-center gap-2.5"
          >
            <input
              ref={helperInputRef}
              type="text"
              value={helperInput}
              onChange={(e) => setHelperInput(e.target.value)}
              disabled={isHelperLoading}
              maxLength={400}
              placeholder="Ask @MrBot how any BeepBoop feature works (app help only)..."
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-purple-400/35 dark:border-purple-300/25 bg-[#FBF9FF] dark:bg-[#190F30] text-xs sm:text-sm text-[#210F3F] dark:text-white placeholder:text-purple-700/55 dark:placeholder:text-purple-200/50 focus:outline-none focus:ring-2 focus:ring-purple-500/45"
            />
            <button
              type="submit"
              disabled={!helperInput.trim() || isHelperLoading}
              aria-label="Send help question"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Ask</span>
            </button>
          </form>
        </section>

        {/* Quiet Footer Action Strip */}
        <footer className="pt-4 border-t border-purple-400/25 dark:border-purple-300/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-xs font-medium text-[#2F1659] dark:text-purple-100/90">
            Need general non-app AI chats? Verified members can open Private 1-on-1 @MrBot from the Menu.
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
    </div>
  );
};
