import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BarChart3, CheckSquare, Plus, Trash2, X } from 'lucide-react';

interface PollCreatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (pollInput: {
    question: string;
    options: string[];
    allowMultiple: boolean;
  }) => void;
}

const MAX_OPTIONS = 6;
const MIN_OPTIONS = 2;

export const PollCreatorModal: React.FC<PollCreatorModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
}) => {
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState<string[]>(['', '']);
  const [allowMultiple, setAllowMultiple] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuestion('');
    setOptions(['', '']);
    setAllowMultiple(false);
    setError(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const handleOptionChange = (index: number, value: string) => {
    setOptions((prev) => prev.map((opt, idx) => (idx === index ? value : opt)));
    if (error) setError(null);
  };

  const handleAddOption = () => {
    if (options.length >= MAX_OPTIONS) return;
    setOptions((prev) => [...prev, '']);
  };

  const handleRemoveOption = (index: number) => {
    if (options.length <= MIN_OPTIONS) return;
    setOptions((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanQuestion = question.trim().slice(0, 240);
    if (cleanQuestion.length < 2) {
      setError('Please enter a poll question (at least 2 characters).');
      return;
    }

    const cleanOptions = options
      .map((o) => o.trim().slice(0, 100))
      .filter((o) => o.length > 0);

    if (cleanOptions.length < MIN_OPTIONS) {
      setError('Please provide at least 2 poll options.');
      return;
    }

    const uniqueLower = new Set(cleanOptions.map((o) => o.toLowerCase()));
    if (uniqueLower.size !== cleanOptions.length) {
      setError('Each poll option must be unique.');
      return;
    }

    onSubmit({
      question: cleanQuestion,
      options: cleanOptions,
      allowMultiple,
    });
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#140B27]/65 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Create Community Poll"
            className="w-full max-w-md rounded-2xl border border-purple-400/40 dark:border-purple-300/25 bg-[#F4EEFD] dark:bg-[#231542] text-[#210F3F] dark:text-white shadow-2xl overflow-hidden"
          >
            <header className="px-5 py-4 border-b border-purple-400/25 dark:border-purple-300/15 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-purple-600/18 dark:bg-purple-500/25 text-purple-700 dark:text-purple-200 flex items-center justify-center shrink-0">
                  <BarChart3 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold tracking-tight truncate">
                    Create Community Poll
                  </h2>
                  <p className="text-[11px] text-purple-800/75 dark:text-purple-200/75 truncate">
                    Live real-time voting for everyone in chat
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close poll creator"
                className="p-1.5 rounded-xl text-purple-700 dark:text-purple-200 hover:bg-purple-400/20 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </header>

            <form onSubmit={handleCreate} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-[#2B174D] dark:text-purple-100">
                  <label htmlFor="poll-question-input">Question</label>
                  <span className="text-[11px] font-mono text-purple-700/75 dark:text-purple-300/75 tabular-nums">
                    {question.length}/240
                  </span>
                </div>
                <textarea
                  id="poll-question-input"
                  autoFocus
                  rows={2}
                  maxLength={240}
                  value={question}
                  onChange={(e) => {
                    setQuestion(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Ask the community a question…"
                  className="w-full resize-none rounded-xl border border-purple-400/35 dark:border-purple-300/25 bg-white/80 dark:bg-[#190F30] px-3.5 py-2.5 text-sm text-[#210F3F] dark:text-white placeholder:text-purple-700/50 dark:placeholder:text-purple-200/45 outline-none focus:ring-2 focus:ring-purple-500/40"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-[#2B174D] dark:text-purple-100">
                  <span>Options ({options.length}/{MAX_OPTIONS})</span>
                  {options.length < MAX_OPTIONS && (
                    <button
                      type="button"
                      onClick={handleAddOption}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-purple-700 dark:text-purple-300 hover:underline cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Option</span>
                    </button>
                  )}
                </div>

                <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
                  {options.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="w-6 text-center text-xs font-mono font-bold text-purple-700/80 dark:text-purple-300/80 tabular-nums shrink-0">
                        {idx + 1}.
                      </span>
                      <input
                        type="text"
                        maxLength={100}
                        value={opt}
                        onChange={(e) => handleOptionChange(idx, e.target.value)}
                        placeholder={`Option ${idx + 1}`}
                        aria-label={`Poll option ${idx + 1}`}
                        className="flex-1 min-w-0 rounded-xl border border-purple-400/35 dark:border-purple-300/20 bg-white/80 dark:bg-[#190F30] px-3 py-2 text-xs sm:text-sm text-[#210F3F] dark:text-white placeholder:text-purple-700/45 dark:placeholder:text-purple-200/45 outline-none focus:ring-2 focus:ring-purple-500/40"
                      />
                      {options.length > MIN_OPTIONS && (
                        <button
                          type="button"
                          onClick={() => handleRemoveOption(idx)}
                          aria-label={`Remove option ${idx + 1}`}
                          className="p-2 rounded-xl text-purple-700/75 dark:text-purple-300/75 hover:text-red-500 hover:bg-red-500/10 transition-colors shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-1 flex items-center justify-between gap-3 border-t border-purple-400/20 dark:border-purple-300/15">
                <button
                  type="button"
                  role="switch"
                  aria-checked={allowMultiple}
                  onClick={() => setAllowMultiple((v) => !v)}
                  className="flex items-center gap-2.5 text-left cursor-pointer group"
                >
                  <CheckSquare
                    className={`w-4 h-4 shrink-0 transition-colors ${
                      allowMultiple
                        ? 'text-purple-700 dark:text-purple-300'
                        : 'text-purple-700/50 dark:text-purple-300/45'
                    }`}
                  />
                  <div>
                    <div className="text-xs font-semibold text-[#210F3F] dark:text-purple-100">
                      Allow multiple answers
                    </div>
                    <div className="text-[11px] text-purple-800/70 dark:text-purple-200/70">
                      Members can vote for more than one option
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={allowMultiple}
                  aria-label="Toggle allow multiple answers"
                  onClick={() => setAllowMultiple((v) => !v)}
                  className={`relative w-10 h-6 rounded-full transition-colors shrink-0 cursor-pointer ${
                    allowMultiple
                      ? 'bg-purple-600 dark:bg-purple-500'
                      : 'bg-purple-400/40 dark:bg-purple-300/20'
                  }`}
                >
                  <span
                    className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow-xs transition-transform duration-150 ${
                      allowMultiple ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {error && (
                <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-300">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-purple-800 dark:text-purple-200 hover:bg-purple-300/45 dark:hover:bg-purple-500/20 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-purple-700 hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 text-white shadow-sm transition-colors cursor-pointer"
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>Post Poll</span>
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
