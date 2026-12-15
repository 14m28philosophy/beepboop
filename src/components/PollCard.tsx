import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { BarChart3, Check, Lock, Unlock } from 'lucide-react';
import { MemberProfile, PollMetadata } from '../types/chat';
import { getFirstLetter } from '../data/communityProfiles';
import { PollVotersModal } from './PollVotersModal';

interface PollCardProps {
  poll: PollMetadata;
  messageId: string;
  currentMemberId?: string | null;
  memberById?: Record<string, MemberProfile>;
  searchQuery?: string;
  canManagePoll?: boolean;
  onVotePoll?: (messageId: string, optionId: string) => void;
  onTogglePollClosed?: (messageId: string, closed: boolean) => void;
  renderHighlightedText?: (text: string, query: string) => React.ReactNode;
}

export const PollCard: React.FC<PollCardProps> = ({
  poll,
  messageId,
  currentMemberId,
  memberById = {},
  searchQuery = '',
  canManagePoll,
  onVotePoll,
  onTogglePollClosed,
  renderHighlightedText = (t) => t,
}) => {
  const [showVotersModal, setShowVotersModal] = useState(false);
  const [justVotedOptionId, setJustVotedOptionId] = useState<string | null>(null);

  const totalVotes = useMemo(
    () => poll.options.reduce((sum, opt) => sum + opt.votes.length, 0),
    [poll.options]
  );

  const maxVotes = useMemo(
    () => Math.max(...poll.options.map((opt) => opt.votes.length), 0),
    [poll.options]
  );

  // Collect all unique voter IDs across the poll for the stacked profile row in footer
  const allVoterIds = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    poll.options.forEach((opt) => {
      opt.votes.forEach((uid) => {
        if (!seen.has(uid)) {
          seen.add(uid);
          list.push(uid);
        }
      });
    });
    return list;
  }, [poll.options]);

  const handleOptionClick = (optionId: string) => {
    if (poll.closed || !onVotePoll) return;
    setJustVotedOptionId(optionId);
    window.setTimeout(() => setJustVotedOptionId(null), 600);
    onVotePoll(messageId, optionId);
  };

  return (
    <>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[290px] sm:w-[350px] rounded-3xl border border-pink-400/40 dark:border-pink-500/25 bg-gradient-to-br from-[#FCE4F3]/95 via-[#F6D2ED]/95 to-[#E8B8E1]/90 dark:from-[#32132D]/95 dark:via-[#261023]/95 dark:to-[#1B0A19]/90 text-[#2D0B28] dark:text-purple-100 backdrop-blur-xl p-4 shadow-xl space-y-3.5 text-left transition-all"
      >
        {/* Header: poll tag & options counter (NO green Active badge) */}
        <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-pink-900/80 dark:text-pink-200/80">
          <span className="inline-flex items-center gap-1.5 font-bold tracking-tight">
            <BarChart3 className="w-3.5 h-3.5 text-pink-700 dark:text-pink-400 shrink-0" />
            <span>beepboop.poll</span>
          </span>

          <div className="flex items-center gap-1.5 shrink-0">
            {poll.closed && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-500/30">
                <Lock className="w-2.5 h-2.5" />
                <span>Closed</span>
              </span>
            )}
            <span className="uppercase tracking-wider font-semibold tabular-nums">
              {poll.options.length} OPTIONS
            </span>
          </div>
        </div>

        {/* Question Title & Subtext */}
        <div>
          <h4 className="text-sm sm:text-base font-extrabold leading-snug text-[#240821] dark:text-white break-words tracking-tight">
            {renderHighlightedText(poll.question, searchQuery)}
          </h4>
          <p className="text-[11px] text-pink-800/80 dark:text-pink-200/75 italic mt-0.5 font-normal">
            Choose preferred option
          </p>
        </div>

        {/* Poll Options List with Liquid Fill Animation & clean option buttons (no avatars inside) */}
        <div className="space-y-2.5">
          {poll.options.map((opt) => {
            const count = opt.votes.length;
            const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
            const votedByMe = Boolean(currentMemberId && opt.votes.includes(currentMemberId));
            const isLeader = maxVotes > 0 && count === maxVotes;
            const isJustClicked = justVotedOptionId === opt.id;

            return (
              <div
                key={opt.id}
                className={`relative w-full rounded-2xl border transition-all overflow-hidden ${
                  poll.closed
                    ? 'border-pink-300/30 dark:border-pink-900/30 bg-white/40 dark:bg-[#200A1D]/50'
                    : votedByMe
                      ? 'border-pink-500/80 dark:border-pink-400/80 bg-white/95 dark:bg-[#381533] shadow-md ring-2 ring-pink-500/20'
                      : 'border-pink-300/40 dark:border-pink-900/40 bg-white/70 dark:bg-[#250C22]/80 hover:border-pink-400/60'
                }`}
              >
                {/* Clickable Option Button - Sleek & Clean (No profile pictures inside) */}
                <button
                  type="button"
                  disabled={poll.closed}
                  onClick={() => handleOptionClick(opt.id)}
                  className={`w-full p-3 text-left transition-transform relative z-10 flex items-center justify-between gap-3 ${
                    poll.closed ? 'cursor-default' : 'cursor-pointer active:scale-[0.99]'
                  }`}
                >
                  {/* Left: Radio/Check Indicator + Option Text */}
                  <span className="inline-flex items-center gap-2.5 min-w-0 font-medium text-[#240821] dark:text-purple-50">
                    {/* Check / Radio Indicator with Ripple Effect on click */}
                    <span className="relative inline-flex items-center justify-center shrink-0">
                      {isJustClicked && (
                        <span className="absolute inset-0 rounded-full bg-pink-500/50 vote-ripple-ring pointer-events-none" />
                      )}
                      <span
                        className={`w-4 h-4 rounded-full border flex items-center justify-center transition-all ${
                          votedByMe
                            ? 'bg-pink-600 border-pink-600 dark:bg-pink-500 dark:border-pink-500 text-white shadow-2xs scale-105'
                            : 'border-pink-400/70 dark:border-pink-500/50 bg-white/60 dark:bg-black/30'
                        }`}
                      >
                        {votedByMe && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                      </span>
                    </span>

                    <span className="truncate font-semibold text-xs leading-tight">
                      {renderHighlightedText(opt.label, searchQuery)}
                    </span>
                  </span>

                  {/* Right: Percentage Pill */}
                  <span className="shrink-0 font-mono text-xs font-bold text-pink-900 dark:text-pink-200 tabular-nums">
                    {pct}%
                  </span>
                </button>

                {/* Smooth Liquid Wave / Progress Fill Animation */}
                <motion.div
                  aria-hidden="true"
                  initial={false}
                  animate={{ width: `${pct}%` }}
                  transition={{
                    type: 'spring',
                    damping: 22,
                    stiffness: 100,
                    mass: 0.8,
                  }}
                  className={`pointer-events-none absolute inset-y-0 left-0 overflow-hidden ${
                    isLeader && pct > 0
                      ? 'liquid-leader-fill'
                      : votedByMe
                        ? 'bg-pink-400/25 dark:bg-pink-500/25 border-r border-pink-400/40'
                        : 'bg-pink-300/18 dark:bg-pink-600/15'
                  }`}
                >
                  {/* Soft shimmering wave crest for the highest voted option */}
                  {isLeader && pct > 0 && (
                    <div className="absolute top-0 bottom-0 right-0 w-2.5 bg-gradient-to-r from-transparent via-white/35 to-white/50 dark:to-white/40 liquid-crest blur-[0.3px]" />
                  )}
                </motion.div>
              </div>
            );
          })}
        </div>

        {/* Footer: Profile pictures stacked right next to votes count, directly in front of Close Poll */}
        <div className="pt-2 flex items-center justify-between gap-2 text-[11px] text-pink-900/80 dark:text-pink-200/80 border-t border-pink-400/25 dark:border-pink-500/20">
          {/* Stacked Profiles + Vote Counter (Clicking opens detailed modal) */}
          <button
            type="button"
            onClick={() => setShowVotersModal(true)}
            className="inline-flex items-center gap-2 font-medium text-pink-900 dark:text-pink-200 hover:opacity-90 cursor-pointer group transition-opacity"
            title="Click to view which members selected which option"
          >
            {allVoterIds.length > 0 ? (
              <div className="flex items-center -space-x-1.5 shrink-0">
                {allVoterIds.slice(0, 5).map((uid) => {
                  const profile = memberById[uid];
                  const displayName = profile?.fullName || 'Member';
                  return (
                    <div
                      key={uid}
                      className="w-5 h-5 rounded-full ring-2 ring-[#FCE4F3] dark:ring-[#230C20] overflow-hidden bg-purple-600/30 flex items-center justify-center text-[9px] font-bold text-purple-900 dark:text-purple-200 shrink-0 shadow-2xs"
                    >
                      {profile?.avatarUrl ? (
                        <img
                          src={profile.avatarUrl}
                          alt={displayName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span>{getFirstLetter(displayName)}</span>
                      )}
                    </div>
                  );
                })}

                {allVoterIds.length > 5 && (
                  <div className="w-5 h-5 rounded-full ring-2 ring-[#FCE4F3] dark:ring-[#230C20] bg-pink-600 text-white flex items-center justify-center text-[8px] font-bold shrink-0 shadow-2xs">
                    +{allVoterIds.length - 5}
                  </div>
                )}
              </div>
            ) : null}

            <span className="tabular-nums font-semibold group-hover:underline">
              {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
            </span>
          </button>

          {/* Close Poll / Reopen Button (directly opposite to stacked profiles & vote counter) */}
          {canManagePoll && onTogglePollClosed && (
            <button
              type="button"
              onClick={() => onTogglePollClosed(messageId, !poll.closed)}
              className="inline-flex items-center gap-1 font-semibold text-pink-900 dark:text-pink-200 hover:underline cursor-pointer shrink-0 transition-colors"
            >
              {poll.closed ? (
                <>
                  <Unlock className="w-3 h-3" />
                  <span>Reopen</span>
                </>
              ) : (
                <>
                  <Lock className="w-3 h-3" />
                  <span>Close Poll</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Separate Page / Modal showing which users selected which options */}
      <PollVotersModal
        isOpen={showVotersModal}
        onClose={() => setShowVotersModal(false)}
        poll={poll}
        messageId={messageId}
        memberById={memberById}
        currentMemberId={currentMemberId}
        canManagePoll={canManagePoll}
        onTogglePollClosed={onTogglePollClosed}
        onVotePoll={onVotePoll}
      />
    </>
  );
};
