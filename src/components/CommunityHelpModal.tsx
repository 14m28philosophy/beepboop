import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronDown, HelpCircle, KeyRound, MessageSquare, Phone, ShieldCheck, Sparkles, X } from 'lucide-react';
import { BeepBoopIcon } from './BeepBoopIcon';
import { VerifiedBadge } from './VerifiedBadge';

interface CommunityHelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface FaqItem {
  question: string;
  answer: string;
  category: 'General' | 'Security & Code' | 'Calls & Chat' | 'AI & Bot';
}

const FAQ_LIST: FaqItem[] = [
  {
    category: 'General',
    question: 'What is BeepBoop Community Chat?',
    answer:
      'BeepBoop is a real-time secure community chat platform featuring instant messaging, media & video sharing, voice notes with transcripts, live polls, instant UPI payments, and WebRTC group audio call rooms.',
  },
  {
    category: 'Security & Code',
    question: 'How does the Community Code work?',
    answer:
      'The Community Code is the private entry key to the group. The Founder generates and holds the code behind a cubical blur shield in the sidebar. Verified members can copy and share it to invite new members securely.',
  },
  {
    category: 'AI & Bot',
    question: 'What can @MrBot do in Community and Personal Chat?',
    answer:
      '@MrBot is the community and personal AI companion for verified members. Mention @MrBot in the group chat for stats, charts, or moderation, or open @MrBot privately from the sidebar for 1-on-1 conversations.',
  },
  {
    category: 'Calls & Chat',
    question: 'How do Voice Calls and Audio Rooms work?',
    answer:
      'You can join live group audio calls anytime by tapping the Phone button. The app includes background audio mixing so you can continue chatting or viewing media while listening in on the call.',
  },
  {
    category: 'Security & Code',
    question: 'How does the AI Profanity Guard work?',
    answer:
      'BeepBoop has an automated AI safety guard that checks text and voice audio in real-time. Abusive language or slurs in any language are automatically blocked or deleted to keep the community respectful.',
  },
  {
    category: 'General',
    question: 'How do I start a private 1-on-1 chat with @MrBot?',
    answer:
      'Private @MrBot chat is available exclusively to verified accounts. Tap the @MrBot icon in the sidebar to open your private 1-on-1 conversation, start new chats, and manage saved history.',
  },
];

export const CommunityHelpModal: React.FC<CommunityHelpModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [expandedIndex, setExpandedIndex] = useState<number | null>(0);

  if (!isOpen) return null;

  const filteredFaqs =
    selectedCategory === 'All'
      ? FAQ_LIST
      : FAQ_LIST.filter((item) => item.category === selectedCategory);

  return (
    <AnimatePresence>
      <div
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-md"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 12 }}
          transition={{ type: 'spring', stiffness: 460, damping: 32 }}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-label="Community Help and FAQ"
          className="w-full max-w-2xl max-h-[85vh] rounded-3xl border border-purple-400/40 dark:border-purple-300/25 bg-[#F2ECFE]/98 dark:bg-[#221340]/98 backdrop-blur-2xl shadow-2xl flex flex-col overflow-hidden text-[#210F3F] dark:text-white"
        >
          {/* Header */}
          <div className="px-6 py-4 border-b border-purple-400/25 dark:border-purple-300/15 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-purple-700 dark:bg-purple-500 text-white flex items-center justify-center shadow-sm shrink-0">
                <HelpCircle className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold tracking-tight flex items-center gap-1.5">
                  <span>BeepBoop Help &amp; FAQ</span>
                  <VerifiedBadge size={16} />
                </h2>
                <p className="text-xs text-purple-700 dark:text-purple-300">
                  Find answers to common questions and guides for BeepBoop.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close help modal"
              className="p-2 rounded-xl text-purple-800 dark:text-purple-200 hover:bg-purple-400/20 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Category Tabs */}
          <div className="px-6 py-3 border-b border-purple-400/20 dark:border-purple-300/12 flex items-center gap-2 overflow-x-auto shrink-0 bg-white/40 dark:bg-[#1B0F33]/50">
            {['All', 'General', 'Security & Code', 'Calls & Chat', 'AI & Bot'].map(
              (cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-purple-700 text-white dark:bg-purple-500 shadow-xs'
                        : 'text-purple-800 dark:text-purple-200 hover:bg-purple-300/45 dark:hover:bg-purple-500/20'
                    }`}
                  >
                    {cat}
                  </button>
                );
              }
            )}
          </div>

          {/* FAQ List Content */}
          <div className="flex-1 overflow-y-auto p-6 space-y-3">
            {filteredFaqs.map((faq, idx) => {
              const isExpanded = expandedIndex === idx;
              return (
                <div
                  key={idx}
                  className="rounded-2xl border border-purple-400/30 dark:border-purple-300/18 bg-white/70 dark:bg-[#2B1B4E]/80 overflow-hidden transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedIndex(isExpanded ? null : idx)}
                    aria-expanded={isExpanded}
                    className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 cursor-pointer group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-2 h-2 rounded-full bg-purple-600 dark:bg-purple-400 shrink-0" />
                      <span className="text-xs sm:text-sm font-semibold text-[#210F3F] dark:text-white group-hover:text-purple-700 dark:group-hover:text-purple-300 transition-colors">
                        {faq.question}
                      </span>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-purple-700 dark:text-purple-300 shrink-0 transition-transform duration-200 ${
                        isExpanded ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.18 }}
                      >
                        <div className="px-4 pb-4 pt-1 text-xs sm:text-sm text-[#442874] dark:text-purple-200/90 leading-relaxed border-t border-purple-400/15 dark:border-purple-300/10">
                          {faq.answer}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>

          {/* Footer */}
          <div className="px-6 py-3.5 border-t border-purple-400/25 dark:border-purple-300/15 flex items-center justify-between gap-3 text-xs text-purple-700 dark:text-purple-300 shrink-0 bg-white/40 dark:bg-[#1B0F33]/50">
            <span>Need more help? Ask @MrBot in chat or contact the Community Founder.</span>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-xl font-semibold bg-purple-700 hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 text-white transition-colors cursor-pointer"
            >
              Got It
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
