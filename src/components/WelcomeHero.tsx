import React from 'react';
import { motion } from 'motion/react';
import { Compass, ShieldCheck } from 'lucide-react';
import { MemberProfile } from '../types/chat';
import { BeepBoopIcon } from './BeepBoopIcon';
import { VerifiedBadge } from './VerifiedBadge';

interface WelcomeHeroProps {
  memberProfile: MemberProfile;
  onStartTour?: () => void;
}

export const WelcomeHero: React.FC<WelcomeHeroProps> = ({
  memberProfile,
  onStartTour,
}) => {
  return (
    <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="relative rounded-2xl overflow-hidden border border-white/55 dark:border-purple-200/20 bg-white/32 dark:bg-[#271947]/42 backdrop-blur-2xl backdrop-saturate-150 text-[#210F3F] dark:text-white shadow-[0_8px_32px_-8px_rgba(91,33,182,0.18)]"
      >
        <div className="relative z-10 p-6 sm:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-3.5 max-w-xl">
            <div className="inline-flex items-center gap-2 text-xs text-purple-700 dark:text-purple-300 font-medium">
              <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>AI Profanity Guard Active</span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#2B174D] dark:text-white text-balance leading-tight">
              Welcome to BeepBoop,{' '}
              <span className="inline-flex items-center gap-1.5 align-baseline">
                <span>{memberProfile.fullName}</span>
                {(memberProfile.isFounder || memberProfile.verified) && (
                  <VerifiedBadge size={20} className="translate-y-[1px]" />
                )}
              </span>
            </h1>

            <p className="text-sm text-[#5B3E8C] dark:text-purple-200/90 leading-relaxed">
              You are connected to BeepBoop Community Chat. Share messages, photos, videos, polls, documents, and voice notes globally — abusive language in any language is automatically blocked.
            </p>

            {onStartTour && (
              <div className="pt-1 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={onStartTour}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-purple-700 hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 text-white shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Compass className="w-4 h-4 shrink-0" />
                  <span>Take Quick Feature Tour</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end shrink-0">
            <BeepBoopIcon size={64} variant="brand" />
          </div>
        </div>
      </motion.section>
    </div>
  );
};
