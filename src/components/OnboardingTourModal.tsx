import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Film,
  Phone,
  Search,
  SmilePlus,
  Sparkles,
  X,
  Layers,
  ZoomIn,
  Filter,
  ShieldCheck,
  MessageSquareQuote,
  Users,
  Disc,
  BookOpen,
  CheckCircle2,
} from 'lucide-react';
import { BeepBoopIcon } from './BeepBoopIcon';
import { MrBotAvatar } from './MrBotAvatar';

interface OnboardingTourModalProps {
  isOpen: boolean;
  memberName: string;
  isVerified: boolean;
  isFounder: boolean;
  onClose: () => void;
}

interface TourHighlightItem {
  icon: React.ReactNode;
  text: string;
}

interface TourStep {
  id: string;
  badgeIcon: React.ReactNode;
  kicker: string;
  title: string;
  titleAccent: string;
  cardHeader: string;
  items: TourHighlightItem[];
  bgGradient: string;
  watermark: React.ReactNode;
}

export const OnboardingTourModal: React.FC<OnboardingTourModalProps> = ({
  isOpen,
  memberName,
  isVerified,
  isFounder,
  onClose,
}) => {
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (isOpen) setStepIndex(0);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') {
        setStepIndex((i) => Math.min(steps.length - 1, i + 1));
      }
      if (e.key === 'ArrowLeft') {
        setStepIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const steps: TourStep[] = [
    {
      id: 'welcome',
      badgeIcon: <BeepBoopIcon size={24} variant="plain" className="text-white" />,
      kicker: 'Welcome to BeepBoop',
      title: `Connect live with everyone,`,
      titleAccent: `${memberName || 'Friend'}.`,
      cardHeader: 'Community Core Features',
      items: [
        {
          icon: <MessageSquareQuote className="w-4 h-4 text-purple-200" />,
          text: 'Swipe any message (or tap Reply) to thread directly',
        },
        {
          icon: <Sparkles className="w-4 h-4 text-purple-200" />,
          text: 'Long-press to multi-select, copy, pin, or delete messages',
        },
        {
          icon: <ShieldCheck className="w-4 h-4 text-purple-200" />,
          text: 'Multilingual AI Profanity Guard keeps chat respectful',
        },
      ],
      bgGradient: 'from-[#1A0B2E] via-[#3B1264] to-[#120622]',
      watermark: (
        <BeepBoopIcon
          size={240}
          variant="plain"
          className="text-white/10 transform rotate-12"
        />
      ),
    },
    {
      id: 'polls-reactions',
      badgeIcon: <BarChart3 className="w-5 h-5 text-white" />,
      kicker: 'Interactive Expression',
      title: 'Run real-time polls.',
      titleAccent: 'React with custom emojis.',
      cardHeader: 'Polls & Reactions Experience',
      items: [
        {
          icon: <BarChart3 className="w-4 h-4 text-pink-200" />,
          text: 'Launch single or multi-choice polls directly inside chat',
        },
        {
          icon: <SmilePlus className="w-4 h-4 text-pink-200" />,
          text: 'Personalize reaction bar with your favorite custom stickers',
        },
        {
          icon: <Users className="w-4 h-4 text-pink-200" />,
          text: 'Tap any reaction counter to see exactly who reacted',
        },
      ],
      bgGradient: 'from-[#2B0424] via-[#5F0D47] to-[#1B0318]',
      watermark: (
        <BarChart3 className="w-60 h-60 text-white/10 transform -rotate-12" />
      ),
    },
    {
      id: 'media-slideshow',
      badgeIcon: <Film className="w-5 h-5 text-white" />,
      kicker: 'Rich Multimedia',
      title: 'Share up to 10 photos,',
      titleAccent: '5-min clips & slideshows.',
      cardHeader: 'Instagram-Style Media Deck',
      items: [
        {
          icon: <Layers className="w-4 h-4 text-indigo-200" />,
          text: 'Stacked card deck with 3D peek and flip counter',
        },
        {
          icon: <Film className="w-4 h-4 text-indigo-200" />,
          text: 'High-definition video playback up to 5 minutes length',
        },
        {
          icon: <ZoomIn className="w-4 h-4 text-indigo-200" />,
          text: 'Fullscreen theater slideshow with zoom up to 400%',
        },
      ],
      bgGradient: 'from-[#0B153D] via-[#1D2F7E] to-[#0A0E2B]',
      watermark: (
        <Film className="w-64 h-64 text-white/10 transform rotate-6" />
      ),
    },
    {
      id: 'search-filters',
      badgeIcon: <Search className="w-5 h-5 text-white" />,
      kicker: 'Smart Search',
      title: 'Instant search.',
      titleAccent: 'Find anything in seconds.',
      cardHeader: 'Precision History Filters',
      items: [
        {
          icon: <Search className="w-4 h-4 text-sky-200" />,
          text: 'Press Ctrl+K or tap search in the top community header',
        },
        {
          icon: <Filter className="w-4 h-4 text-sky-200" />,
          text: 'Filter by Media, Files, Web Links, Polls, or Read state',
        },
        {
          icon: <CheckCircle2 className="w-4 h-4 text-sky-200" />,
          text: 'Jump directly to highlighted match locations in chat',
        },
      ],
      bgGradient: 'from-[#042030] via-[#094158] to-[#03141F]',
      watermark: (
        <Search className="w-64 h-64 text-white/10 transform -rotate-6" />
      ),
    },
    {
      id: 'calls-notes',
      badgeIcon: <Phone className="w-5 h-5 text-white" />,
      kicker: 'Voice & Presence',
      title: 'Low-latency voice calls.',
      titleAccent: 'Live rotating orbit notes.',
      cardHeader: 'Audio Rooms & Status Notes',
      items: [
        {
          icon: <Phone className="w-4 h-4 text-emerald-200" />,
          text: 'Tap phone icon in composer to enter live group audio room',
        },
        {
          icon: <Disc className="w-4 h-4 text-emerald-200" />,
          text: 'Set an Orbit Note around your avatar visible to everyone',
        },
        {
          icon: <Sparkles className="w-4 h-4 text-emerald-200" />,
          text: 'Seamless speaker mute, noise guard, and call banner',
        },
      ],
      bgGradient: 'from-[#05261C] via-[#0A4835] to-[#031812]',
      watermark: (
        <Phone className="w-60 h-60 text-white/10 transform rotate-12" />
      ),
    },
    {
      id: 'bot-security',
      badgeIcon: <MrBotAvatar size={24} />,
      kicker: isFounder ? 'Founder Powers' : isVerified ? 'Verified @MrBot Suite' : 'Security & Rules',
      title: isFounder
        ? 'Founder controls,'
        : isVerified
          ? 'Private @MrBot Chat,'
          : 'Security Vault,',
      titleAccent: isFounder
        ? 'PIN vault & commands.'
        : isVerified
          ? 'new chat & history.'
          : '4-digit PIN protection.',
      cardHeader: '@MrBot & Security Vault',
      items: [
        {
          icon: <MrBotAvatar size={18} />,
          text: '1-on-1 private chat with @MrBot featuring New Chat and History delete',
        },
        {
          icon: <ShieldCheck className="w-4 h-4 text-rose-200" />,
          text: '4-digit security PIN vault protecting UPI payment details',
        },
        {
          icon: <BookOpen className="w-4 h-4 text-rose-200" />,
          text: isFounder
            ? 'Lock/unlock community chat anytime with founder privileges'
            : 'Access community rules and guidelines in the sidebar',
        },
      ],
      bgGradient: 'from-[#300813] via-[#5C1024] to-[#20040B]',
      watermark: (
        <MrBotAvatar size={230} className="opacity-15 transform -rotate-12" />
      ),
    },
  ];

  const activeStep = steps[stepIndex] || steps[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === steps.length - 1;

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 16 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="BeepBoop Interactive Feature Tour"
            className={`relative w-full max-w-lg rounded-3xl sm:rounded-4xl p-6 sm:p-8 bg-gradient-to-br ${activeStep.bgGradient} text-white shadow-2xl border border-white/20 overflow-hidden flex flex-col justify-between min-h-[520px] transition-all duration-500`}
          >
            {/* Background Watermark Icon (Custom per slide, subtle 10% opacity) */}
            <div className="absolute -right-8 -bottom-8 pointer-events-none select-none z-0">
              {activeStep.watermark}
            </div>

            {/* Top Navigation Row: Step Badge + Close Button */}
            <div className="relative z-10 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0 shadow-sm">
                  {activeStep.badgeIcon}
                </div>
                <div className="leading-tight">
                  <div className="text-[11px] font-semibold tracking-wider uppercase text-white/75">
                    {activeStep.kicker}
                  </div>
                  <div className="text-xs text-white/90 font-medium">
                    Step {stepIndex + 1} of {steps.length}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close tour"
                className="p-2 rounded-xl bg-white/12 hover:bg-white/25 text-white transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Center Content: Big Headline + Frosted Glass Card */}
            <div className="relative z-10 my-auto py-5 space-y-5">
              {/* Modern Bold Typography (Inspired by ChatGPT Plus promo) */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={`title-${activeStep.id}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-1"
                >
                  <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-tight">
                    {activeStep.title}
                  </h2>
                  <p className="text-xl sm:text-2xl font-bold text-white/80 leading-snug">
                    {activeStep.titleAccent}
                  </p>
                </motion.div>
              </AnimatePresence>

              {/* Floating Frosted Glass Card */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={`card-${activeStep.id}`}
                  initial={{ opacity: 0, y: 12, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.98 }}
                  transition={{ duration: 0.22 }}
                  className="backdrop-blur-xl bg-white/[0.12] dark:bg-black/[0.30] border border-white/20 dark:border-white/15 rounded-2xl p-4 sm:p-5 shadow-2xl space-y-3"
                >
                  <div className="text-xs font-semibold uppercase tracking-wider text-white/70">
                    {activeStep.cardHeader}
                  </div>
                  <ul className="space-y-2.5">
                    {activeStep.items.map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-center gap-3 text-xs sm:text-sm text-white/95"
                      >
                        <div className="w-7 h-7 rounded-xl bg-white/15 flex items-center justify-center shrink-0 text-white shadow-xs">
                          {item.icon}
                        </div>
                        <span className="leading-snug">{item.text}</span>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Bottom Controls: Animated Pill Indicators & Action Buttons */}
            <div className="relative z-10 pt-4 flex items-center justify-between gap-3 border-t border-white/15">
              {/* Step Dots */}
              <div className="flex items-center gap-1.5" aria-label="Tour progress">
                {steps.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStepIndex(idx)}
                    aria-label={`Go to step ${idx + 1}`}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === stepIndex
                        ? 'w-7 bg-white shadow-sm'
                        : 'w-2 bg-white/35 hover:bg-white/60'
                    }`}
                  />
                ))}
              </div>

              {/* Back & Next / Finish CTA Buttons */}
              <div className="flex items-center gap-2 shrink-0">
                {!isFirst && (
                  <button
                    type="button"
                    onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                    className="inline-flex items-center gap-1 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-white/90 bg-white/15 hover:bg-white/25 transition-all cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back</span>
                  </button>
                )}

                {!isLast ? (
                  <button
                    type="button"
                    onClick={() => setStepIndex((i) => Math.min(steps.length - 1, i + 1))}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-white text-slate-900 hover:bg-white/95 transition-all shadow-lg active:scale-95 cursor-pointer"
                  >
                    <span>Next Feature</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-white text-purple-950 hover:bg-white/95 transition-all shadow-lg active:scale-95 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 text-purple-600" />
                    <span>Start Chatting</span>
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
