import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  Check,
  Crown,
  Lock,
  PieChart,
  ShieldCheck,
  Sparkles,
  Unlock,
  User,
  Users,
  X,
} from 'lucide-react';
import { MemberProfile, PollMetadata, PollOption } from '../types/chat';
import { getFirstLetter } from '../data/communityProfiles';

interface PollVotersModalProps {
  isOpen: boolean;
  onClose: () => void;
  poll: PollMetadata;
  messageId: string;
  memberById?: Record<string, MemberProfile>;
  currentMemberId?: string | null;
  canManagePoll?: boolean;
  onTogglePollClosed?: (messageId: string, closed: boolean) => void;
  onVotePoll?: (messageId: string, optionId: string) => void;
}

export const PollVotersModal: React.FC<PollVotersModalProps> = ({
  isOpen,
  onClose,
  poll,
  messageId,
  memberById = {},
  currentMemberId,
  canManagePoll,
  onTogglePollClosed,
  onVotePoll,
}) => {
  const [selectedOptionId, setSelectedOptionId] = useState<string>('all');

  const totalVotes = useMemo(
    () => poll.options.reduce((sum, opt) => sum + opt.votes.length, 0),
    [poll.options]
  );

  const maxVotes = useMemo(
    () => Math.max(...poll.options.map((opt) => opt.votes.length), 0),
    [poll.options]
  );

  const allVotersMap = useMemo(() => {
    const map = new Map<string, { member: MemberProfile | null; optionLabels: string[] }>();
    poll.options.forEach((opt) => {
      opt.votes.forEach((uid) => {
        const existing = map.get(uid);
        if (existing) {
          existing.optionLabels.push(opt.label);
        } else {
          map.set(uid, {
            member: memberById[uid] || null,
            optionLabels: [opt.label],
          });
        }
      });
    });
    return map;
  }, [poll.options, memberById]);

  const uniqueVoterCount = allVotersMap.size;

  const currentOption = useMemo(
    () => (selectedOptionId === 'all' ? null : poll.options.find((o) => o.id === selectedOptionId) || null),
    [selectedOptionId, poll.options]
  );

  const displayedVoters = useMemo(() => {
    if (selectedOptionId === 'all') {
      return Array.from(allVotersMap.entries()).map(([uid, data]) => ({
        uid,
        member: data.member,
        votedLabels: data.optionLabels,
      }));
    }

    if (!currentOption) return [];

    return currentOption.votes.map((uid) => ({
      uid,
      member: memberById[uid] || null,
      votedLabels: [currentOption.label],
    }));
  }, [selectedOptionId, allVotersMap, currentOption, memberById]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/60 dark:bg-black/75 backdrop-blur-md transition-opacity"
        />

        {/* Modal Window */}
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 14 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-xl max-h-[90vh] flex flex-col rounded-3xl border border-pink-400/40 dark:border-pink-500/30 bg-[#FBF4FA]/95 dark:bg-[#1D0C1D]/95 text-[#2A0E28] dark:text-purple-100 shadow-2xl backdrop-blur-2xl overflow-hidden z-10"
        >
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-pink-300/30 dark:border-pink-900/40 bg-gradient-to-r from-pink-500/10 via-purple-500/10 to-pink-500/10">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold tracking-wider uppercase bg-pink-500/20 text-pink-700 dark:text-pink-300 border border-pink-500/30">
                    <BarChart3 className="w-3 h-3" />
                    <span>Poll Voters Breakdown</span>
                  </span>

                  {poll.closed ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                      <Lock className="w-2.5 h-2.5" />
                      <span>Closed</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      <span>Live Poll</span>
                    </span>
                  )}
                </div>

                <h3 className="text-base sm:text-lg font-extrabold text-[#240821] dark:text-white leading-snug break-words">
                  {poll.question}
                </h3>

                <p className="text-xs text-pink-900/75 dark:text-pink-200/70 font-medium">
                  {totalVotes} {totalVotes === 1 ? 'vote cast' : 'votes cast'} across {uniqueVoterCount}{' '}
                  {uniqueVoterCount === 1 ? 'community member' : 'community members'}
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close voters dialog"
                className="p-1.5 rounded-full text-pink-900 dark:text-pink-200 hover:bg-pink-500/20 transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Option Pills / Tab Navigator */}
            <div className="flex items-center gap-2 mt-4 overflow-x-auto pb-1 scrollbar-thin">
              <button
                type="button"
                onClick={() => setSelectedOptionId('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  selectedOptionId === 'all'
                    ? 'bg-pink-600 dark:bg-pink-500 text-white shadow-sm scale-[1.02]'
                    : 'bg-white/60 dark:bg-white/5 text-pink-900 dark:text-pink-200 hover:bg-white/90 dark:hover:bg-white/10 border border-pink-400/25'
                }`}
              >
                All Voters ({uniqueVoterCount})
              </button>

              {poll.options.map((opt) => {
                const count = opt.votes.length;
                const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                const isSelected = selectedOptionId === opt.id;
                const isLeader = maxVotes > 0 && count === maxVotes;

                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSelectedOptionId(opt.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-pink-600 dark:bg-pink-500 text-white shadow-sm scale-[1.02]'
                        : isLeader
                          ? 'bg-gradient-to-r from-pink-500/20 to-purple-500/25 text-pink-900 dark:text-pink-100 border border-pink-500/40'
                          : 'bg-white/60 dark:bg-white/5 text-pink-900 dark:text-pink-200 hover:bg-white/90 dark:hover:bg-white/10 border border-pink-400/25'
                    }`}
                  >
                    <span className="truncate max-w-[130px]">{opt.label}</span>
                    <span className="font-mono text-[11px] font-bold opacity-80">
                      ({count} · {pct}%)
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Liquid Stats for current option if selected */}
          {currentOption && (
            <div className="px-5 py-3 bg-pink-500/5 dark:bg-pink-900/10 border-b border-pink-300/20 dark:border-pink-900/30 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-semibold text-pink-950 dark:text-pink-100 truncate">
                  Option: <span className="font-bold">{currentOption.label}</span>
                </span>
                {maxVotes > 0 && currentOption.votes.length === maxVotes && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                    <Sparkles className="w-2.5 h-2.5" />
                    <span>Top Choice</span>
                  </span>
                )}
              </div>

              {/* Quick vote / unvote button if poll is still open */}
              {!poll.closed && currentMemberId && onVotePoll && (
                <button
                  type="button"
                  onClick={() => onVotePoll(messageId, currentOption.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                    currentOption.votes.includes(currentMemberId)
                      ? 'bg-pink-600 text-white shadow-xs hover:bg-pink-700'
                      : 'bg-white dark:bg-white/10 text-pink-700 dark:text-pink-200 border border-pink-400/40 hover:bg-pink-50'
                  }`}
                >
                  <Check className="w-3 h-3 stroke-[3]" />
                  <span>
                    {currentOption.votes.includes(currentMemberId) ? 'Voted' : 'Vote this option'}
                  </span>
                </button>
              )}
            </div>
          )}

          {/* Voter List Body */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2">
            {displayedVoters.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-2">
                <div className="w-12 h-12 mx-auto rounded-full bg-pink-500/10 dark:bg-pink-500/20 flex items-center justify-center text-pink-500">
                  <Users className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-pink-900 dark:text-pink-200">
                  No votes yet
                </h4>
                <p className="text-xs text-pink-800/70 dark:text-pink-300/70 max-w-xs mx-auto">
                  Nobody has selected this option so far. Be the first community member to cast your vote!
                </p>
              </div>
            ) : (
              displayedVoters.map(({ uid, member, votedLabels }) => {
                const displayName = member?.fullName || (uid === currentMemberId ? 'You' : 'Community Member');
                const isMe = uid === currentMemberId;
                const isFounder = Boolean(member?.isFounder);
                const isAdmin = Boolean(member?.isAdmin && !isFounder);
                const avatarUrl = member?.avatarUrl;

                return (
                  <div
                    key={uid}
                    className="flex items-center justify-between gap-3 p-2.5 sm:p-3 rounded-2xl bg-white/70 dark:bg-[#281228]/70 border border-pink-300/30 dark:border-pink-900/40 hover:border-pink-400/50 transition-colors shadow-2xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {/* Avatar */}
                      <div className="relative w-10 h-10 rounded-full shrink-0 overflow-hidden border border-pink-400/30 dark:border-pink-500/30 bg-purple-600/20 flex items-center justify-center font-bold text-sm text-purple-900 dark:text-purple-200 shadow-inner">
                        {avatarUrl ? (
                          <img
                            src={avatarUrl}
                            alt={displayName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span>{getFirstLetter(displayName)}</span>
                        )}
                        {isFounder && (
                          <div className="absolute -top-1 -right-1 bg-amber-500 text-white rounded-full p-0.5 shadow-xs">
                            <Crown className="w-2.5 h-2.5" />
                          </div>
                        )}
                      </div>

                      {/* Name & Role */}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs sm:text-sm font-bold text-[#240821] dark:text-white truncate">
                            {displayName}
                          </span>

                          {isMe && (
                            <span className="px-1.5 py-0.2 rounded-md text-[10px] font-bold bg-pink-500/20 text-pink-700 dark:text-pink-300">
                              You
                            </span>
                          )}

                          {isFounder ? (
                            <span className="px-1.5 py-0.2 rounded-md text-[10px] font-bold bg-amber-500/20 text-amber-800 dark:text-amber-200 inline-flex items-center gap-0.5">
                              <Crown className="w-2.5 h-2.5 text-amber-500" />
                              Founder
                            </span>
                          ) : isAdmin ? (
                            <span className="px-1.5 py-0.2 rounded-md text-[10px] font-bold bg-purple-500/20 text-purple-800 dark:text-purple-200 inline-flex items-center gap-0.5">
                              <ShieldCheck className="w-2.5 h-2.5 text-purple-500" />
                              Admin
                            </span>
                          ) : null}
                        </div>

                        {/* Voted options label pills */}
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          {votedLabels.map((lbl, idx) => (
                            <span
                              key={idx}
                              className="text-[10px] text-pink-900/80 dark:text-pink-200/80 font-medium inline-flex items-center gap-1"
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-pink-500 shrink-0" />
                              <span className="truncate max-w-[160px]">{lbl}</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-1 text-[11px] font-bold text-pink-700 dark:text-pink-300">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                      <span className="hidden sm:inline">Recorded</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer with Close / Reopen poll action */}
          <div className="p-3.5 sm:p-4 bg-pink-500/5 dark:bg-pink-950/20 border-t border-pink-300/30 dark:border-pink-900/40 flex items-center justify-between gap-3">
            <span className="text-[11px] text-pink-900/70 dark:text-pink-200/60 font-medium">
              Verified community ledger
            </span>

            <div className="flex items-center gap-2">
              {canManagePoll && onTogglePollClosed && (
                <button
                  type="button"
                  onClick={() => onTogglePollClosed(messageId, !poll.closed)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-white/10 hover:bg-pink-50 dark:hover:bg-white/15 text-pink-900 dark:text-pink-100 border border-pink-400/30 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {poll.closed ? (
                    <>
                      <Unlock className="w-3.5 h-3.5" />
                      <span>Reopen Poll</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      <span>Close Poll</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded-xl text-xs font-bold bg-pink-600 hover:bg-pink-700 text-white shadow-xs transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
