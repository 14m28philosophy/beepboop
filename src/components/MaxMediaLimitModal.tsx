import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertCircle, Images, X } from 'lucide-react';

interface MaxMediaLimitModalProps {
  isOpen: boolean;
  attemptedCount?: number;
  onClose: () => void;
}

export const MaxMediaLimitModal: React.FC<MaxMediaLimitModalProps> = ({
  isOpen,
  attemptedCount,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 12 }}
          transition={{ type: 'spring', stiffness: 460, damping: 32 }}
          onClick={(e) => e.stopPropagation()}
          role="alertdialog"
          aria-modal="true"
          aria-label="Maximum 10 media items limit"
          className="w-full max-w-md rounded-3xl border border-purple-400/40 dark:border-purple-300/25 bg-[#F4EEFD]/98 dark:bg-[#251545]/98 backdrop-blur-2xl p-6 shadow-2xl space-y-4 text-[#210F3F] dark:text-white"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                <Images className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold tracking-tight text-[#170B2F] dark:text-white flex items-center gap-1.5">
                  <span>Maximum 10 Media Items</span>
                  <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                </h3>
                <p className="text-xs text-[#442874] dark:text-purple-200/80 mt-0.5">
                  {attemptedCount && attemptedCount > 10
                    ? `You attempted to select ${attemptedCount} items.`
                    : 'Limit of 10 photos or videos per message.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close notice"
              className="p-1.5 rounded-xl text-purple-700 dark:text-purple-200 hover:bg-purple-300/40 dark:hover:bg-purple-500/20 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Explanation Box */}
          <div className="p-3.5 rounded-2xl border border-purple-400/30 dark:border-purple-300/20 bg-white/70 dark:bg-[#1D0F35]/75 text-xs text-[#210F3F] dark:text-purple-100 leading-relaxed space-y-2">
            <p className="font-semibold text-purple-900 dark:text-purple-200">
              Ek bar mein 10 se zyada picture ya video share nahi kar sakte:
            </p>
            <p className="text-[#442874] dark:text-purple-200/85">
              To keep BeepBoop fast and ensure smooth slideshow playback, you can select up to <strong>10 photos or videos</strong> per message.
            </p>
            <p className="text-[11px] text-purple-700 dark:text-purple-300/80">
              Only the first 10 selected media files will be attached. Any additional items have been excluded.
            </p>
          </div>

          {/* Action Button */}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-bold bg-purple-700 hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 text-white shadow-xs transition-colors cursor-pointer text-center"
            >
              OK, Got It
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
