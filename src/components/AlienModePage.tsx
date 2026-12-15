import React from 'react';
import { ArrowLeft } from 'lucide-react';
import type { AlienTabId, MemberProfile } from '../types/chat';
import { AlienAvatar } from './AlienAvatar';
import { VerifiedBadge } from './VerifiedBadge';
import { PoweredByEcoFooter } from './PoweredByEcoFooter';

interface AlienModePageProps {
  member: MemberProfile;
  members: MemberProfile[];
  initialTab?: AlienTabId;
  onBackToChat: () => void;
}

export const AlienModePage: React.FC<AlienModePageProps> = ({
  onBackToChat,
}) => {
  return (
    <div className="relative z-10 flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden bg-[#ECE4FA]/92 dark:bg-[#190F2E]/94 text-[#210F3F] dark:text-purple-50">
      <header className="sticky top-0 z-30 px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3 border-b border-purple-400/25 dark:border-purple-300/15 bg-white/75 dark:bg-[#22143E]/88 backdrop-blur-md shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToChat}
            aria-label="Back to Community Chat"
            className="min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-xl text-[#210F3F] dark:text-purple-100 hover:bg-purple-500/12 transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <AlienAvatar size={28} />

          <div className="flex items-center gap-1.5 min-w-0">
            <h1 className="text-sm sm:text-base font-bold tracking-tight text-[#1A0B36] dark:text-white truncate">
              Alien Mode
            </h1>
            <VerifiedBadge variant="alien" size={15} />
          </div>
        </div>
      </header>

      <main className="flex-1 min-h-0 flex flex-col items-center justify-center px-6 py-10 text-center">
        <div className="flex flex-col items-center justify-center gap-4 max-w-sm">
          <AlienAvatar size={56} />
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1A0B36] dark:text-white">
            Coming Soon
          </h2>
        </div>
      </main>

      <div className="px-4 pb-3 shrink-0">
        <PoweredByEcoFooter />
      </div>
    </div>
  );
};
