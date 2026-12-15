import React from 'react';
import { motion } from 'motion/react';
import { Bell, CheckCheck, Trash2, ArrowLeft, AlertCircle, IndianRupee, Phone, Info } from 'lucide-react';
import { AppNotification } from '../types/chat';
import { PoweredByEcoFooter } from './PoweredByEcoFooter';

interface NotificationsPageProps {
  notifications: AppNotification[];
  onMarkDone: (id: string) => void;
  onRemove: (id: string) => void;
  onBackToChat: () => void;
}

export const NotificationsPage: React.FC<NotificationsPageProps> = ({
  notifications,
  onMarkDone,
  onRemove,
  onBackToChat,
}) => {
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="relative z-10 flex-1 min-w-0 h-full flex flex-col bg-[#F3EEFC]/95 dark:bg-[#1C1033]/95 backdrop-blur-sm overflow-y-auto p-4 sm:p-8">
      <div className="max-w-3xl mx-auto w-full flex-1 flex flex-col space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToChat}
              aria-label="Back to chat"
              className="p-2.5 rounded-2xl bg-white/80 dark:bg-[#2B1B4E] text-[#120624] dark:text-white hover:bg-white dark:hover:bg-[#34225B] transition-colors shadow-xs cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold font-sans text-[#120624] dark:text-white tracking-tight flex items-center gap-2.5">
                <Bell className="w-7 h-7 text-purple-700 dark:text-purple-300 shrink-0" />
                <span>Notifications</span>
              </h1>
              <p className="text-xs sm:text-sm font-semibold text-[#3B1E6D] dark:text-purple-200">
                {unreadCount > 0 ? `${unreadCount} unread updates` : 'All caught up'}
              </p>
            </div>
          </div>

          {notifications.length > 0 && (
            <button
              type="button"
              onClick={() => {
                notifications.forEach((n) => {
                  if (!n.read) onMarkDone(n.id);
                });
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 transition-colors shadow-xs cursor-pointer whitespace-nowrap"
            >
              <CheckCheck className="w-4 h-4" />
              <span>Mark all read</span>
            </button>
          )}
        </div>

        {/* Notifications List */}
        {notifications.length === 0 ? (
          <div className="text-center py-16 px-4 rounded-3xl border border-purple-400/20 dark:border-purple-300/12 bg-white/40 dark:bg-[#231542]/50 backdrop-blur-md space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-purple-500/15 text-purple-600 dark:text-purple-300 flex items-center justify-center">
              <Bell className="w-7 h-7" />
            </div>
            <h2 className="text-base font-semibold text-[#210F3F] dark:text-white">
              No notifications yet
            </h2>
            <p className="text-xs text-purple-800/75 dark:text-purple-200/75 max-w-sm mx-auto">
              When community founders, admins, or MrBot send you updates, calls, or moderation notices, they will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map((n) => {
              const timeStr = new Intl.DateTimeFormat(undefined, {
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              }).format(n.createdAt);

              const isCall = n.type === 'call';
              const isWarning = n.type === 'abuse_warning';
              const isPayment = n.type === 'payment_received';

              return (
                <motion.div
                  key={n.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`p-4 rounded-2xl border transition-all ${
                    n.read
                      ? 'border-purple-400/20 dark:border-purple-300/12 bg-white/30 dark:bg-[#231542]/35'
                      : 'border-purple-400/50 dark:border-purple-300/35 bg-white/70 dark:bg-[#2B1B4E]/80 shadow-md ring-1 ring-purple-500/20'
                  } flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                        isCall || isPayment
                          ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                          : isWarning
                            ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                            : 'bg-purple-500/20 text-purple-700 dark:text-purple-300'
                      }`}
                    >
                      {isCall ? (
                        <Phone className="w-5 h-5" />
                      ) : isPayment ? (
                        <IndianRupee className="w-5 h-5" />
                      ) : isWarning ? (
                        <AlertCircle className="w-5 h-5" />
                      ) : (
                        <Info className="w-5 h-5" />
                      )}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-[#210F3F] dark:text-white truncate">
                          {n.title}
                        </h3>
                        {!n.read && (
                          <span className="w-2 h-2 rounded-full bg-purple-600 dark:bg-purple-400 shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-purple-900/85 dark:text-purple-200/85 leading-relaxed">
                        {n.message}
                      </p>
                      <div className="text-[10px] text-purple-700/70 dark:text-purple-300/60 tabular-nums">
                        {timeStr}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                    {!n.read && (
                      <button
                        type="button"
                        onClick={() => onMarkDone(n.id)}
                        title="Mark as read"
                        aria-label="Mark as read"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-purple-600/15 hover:bg-purple-600/25 text-purple-800 dark:text-purple-200 transition-colors cursor-pointer"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        <span>Read</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onRemove(n.id)}
                      title="Delete notification"
                      aria-label="Delete notification"
                      className="p-2 rounded-xl text-purple-700 dark:text-purple-300 hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        <PoweredByEcoFooter className="mt-auto pt-4" />
      </div>
    </div>
  );
};
