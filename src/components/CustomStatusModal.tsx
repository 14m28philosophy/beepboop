import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MessageSquarePlus, X } from 'lucide-react';
import { MemberProfile } from '../types/chat';
import { getAvatarColorClass, getFirstLetter } from '../data/communityProfiles';
import { formatOrbitText, parseStatusTokens } from '../utils/statusTokenParser';

interface CustomStatusModalProps {
  isOpen: boolean;
  initialStatus: string;
  member?: MemberProfile | null;
  onClose: () => void;
  onSave: (customMessage: string) => void;
}

export const CustomStatusModal: React.FC<CustomStatusModalProps> = ({
  isOpen,
  initialStatus,
  member,
  onClose,
  onSave,
}) => {
  const [text, setText] = useState(initialStatus);

  useEffect(() => {
    if (isOpen) {
      setText(initialStatus || '');
    }
  }, [isOpen, initialStatus]);

  if (!isOpen) return null;

  const previewText = text.trim() || 'Your Note';
  const orbitFormatted = formatOrbitText(previewText, 22);
  const statusTokens = parseStatusTokens(orbitFormatted);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(text.trim());
    onClose();
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#080414]/80 backdrop-blur-md select-none"
        onClick={onClose}
      >
        <motion.form
          onSubmit={handleSubmit}
          initial={{ opacity: 0, scale: 0.94, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 12 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md rounded-3xl border border-purple-500/40 bg-[#1D103B] p-6 shadow-2xl space-y-4 text-white"
        >
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquarePlus className="w-4 h-4 text-purple-300" />
              <h3 className="text-sm font-bold">Add Note</h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Add Note"
              className="p-1 rounded-xl text-purple-300 hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Live Orbiting Avatar Preview */}
          <div className="flex flex-col items-center justify-center p-4 rounded-2xl bg-[#130B24] border border-purple-500/25">
            <span className="text-[10px] font-mono uppercase tracking-wider text-purple-300/60 mb-2">
              Live Note Ring Preview
            </span>
            <div className="relative w-28 h-28 flex items-center justify-center">
              <div className="absolute inset-0 animate-[spin_22s_linear_infinite] pointer-events-none">
                <svg viewBox="0 0 110 110" className="w-full h-full overflow-visible">
                  <defs>
                    <linearGradient id="modalHoloGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#FFFFFF" />
                      <stop offset="8%" stopColor="#E2E8F0" />
                      <stop offset="16%" stopColor="#F472B6" />
                      <stop offset="28%" stopColor="#C084FC" />
                      <stop offset="42%" stopColor="#818CF8" />
                      <stop offset="55%" stopColor="#38BDF8" />
                      <stop offset="68%" stopColor="#34D399" />
                      <stop offset="80%" stopColor="#FACC15" />
                      <stop offset="92%" stopColor="#FB923C" />
                      <stop offset="100%" stopColor="#FFFFFF" />
                    </linearGradient>
                    <path
                      id="modalOrbitPath"
                      d="M 55, 55 m -42, 0 a 42,42 0 1,1 84,0 a 42,42 0 1,1 -84,0"
                    />
                  </defs>
                  <text className="text-[6.8px] font-mono font-black tracking-wider uppercase">
                    <textPath
                      href="#modalOrbitPath"
                      startOffset="0%"
                      className="drop-shadow-[0_0_4px_rgba(192,132,252,0.85)]"
                    >
                      {statusTokens.map((tok, i) => (
                        <tspan
                          key={i}
                          fill={tok.type === 'emoji' ? '#ffffff' : 'url(#modalHoloGrad)'}
                          style={
                            tok.type === 'emoji'
                              ? {
                                  fill: 'initial',
                                  stroke: 'none',
                                  fontFamily:
                                    '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif',
                                }
                              : undefined
                          }
                        >
                          {tok.value}
                        </tspan>
                      ))}
                    </textPath>
                  </text>
                </svg>
              </div>

              <div
                className={`w-14 h-14 rounded-full overflow-hidden ${getAvatarColorClass(
                  member?.avatarColor || 'purple'
                )} ring-2 ring-purple-400/80 shadow-[0_0_15px_rgba(168,85,247,0.4)] font-bold text-lg flex items-center justify-center text-white`}
              >
                {member?.avatarUrl ? (
                  <img
                    src={member.avatarUrl}
                    alt={member.fullName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  getFirstLetter(member?.fullName || 'You')
                )}
              </div>
            </div>
          </div>

          {/* Simple Keyboard Input */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-purple-200/80">
              <span>Note (Active until you remove it)</span>
              <div className="flex items-center gap-2">
                {text.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setText('')}
                    className="text-[10px] font-semibold text-purple-300 hover:text-white underline underline-offset-2 cursor-pointer"
                  >
                    Clear Note
                  </button>
                )}
                <span className="font-mono tabular-nums">{text.length}/60</span>
              </div>
            </div>
            <input
              type="text"
              autoFocus
              maxLength={60}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Type your note here..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-purple-500/40 bg-[#120D1F] text-xs text-white placeholder:text-purple-300/40 outline-none focus:border-purple-400 transition-colors"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-purple-500/20">
            {initialStatus.trim() ? (
              <button
                type="button"
                onClick={() => {
                  onSave('');
                  onClose();
                }}
                className="px-3 py-2 rounded-xl text-xs font-semibold text-rose-300 hover:bg-rose-500/15 cursor-pointer transition-colors"
              >
                Remove Note
              </button>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-purple-200 hover:bg-white/10 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl text-xs font-bold bg-purple-600 hover:bg-purple-500 text-white cursor-pointer shadow-sm"
              >
                Save Note
              </button>
            </div>
          </div>
        </motion.form>
      </div>
    </AnimatePresence>
  );
};
