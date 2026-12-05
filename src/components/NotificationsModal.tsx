import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Bell,
  Check,
  IndianRupee,
  Phone,
  ShieldAlert,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { AppNotification } from '../types/chat';

interface NotificationsModalProps {
  isOpen: boolean;
  notifications: AppNotification[];
  onClose: () => void;
  onMarkDone: (id: string) => void;
  onRemoveNotification: (id: string) => void;
  onNotificationClick: (notif: AppNotification) => void;
}

function formatNotifTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getNotificationIcon(type: AppNotification['type']) {
  switch (type) {
    case 'call':
      return <Phone className="w-4 h-4 text-emerald-600 dark:text-emerald-300" />;
    case 'abuse_warning':
      return <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-300" />;
    case 'name_approved':
      return <UserCheck className="w-4 h-4 text-purple-700 dark:text-purple-200" />;
    case 'name_rejected':
      return <UserX className="w-4 h-4 text-amber-600 dark:text-amber-300" />;
    case 'account_update':
      return <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-300" />;
    case 'payment_received':
      return <IndianRupee className="w-4 h-4 text-emerald-600 dark:text-emerald-300" />;
  }
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  isOpen,
  notifications,
  onClose,
  onMarkDone,
  onRemoveNotification,
  onNotificationClick,
}) => {
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#140B27]/65 backdrop-blur-xs"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="Notifications"
            className="w-full max-w-md max-h-[82vh] flex flex-col rounded-2xl border border-purple-400/35 dark:border-purple-300/20 bg-[#EAE2FB] dark:bg-[#251742] text-[#210F3F] dark:text-[#F5EEFF] shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-purple-400/25 dark:border-purple-300/15 bg-[#DFD2F7] dark:bg-[#312056] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-purple-700 text-white dark:bg-purple-500 flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4" />
                </span>
                <div className="min-w-0 leading-tight">
                  <h2 className="text-sm font-semibold text-[#210F3F] dark:text-white truncate">
                    Notifications
                  </h2>
                  <p className="text-[11px] text-purple-700 dark:text-purple-300 tabular-nums">
                    {unreadCount > 0
                      ? `${unreadCount} unread`
                      : 'All notifications read'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close notifications"
                className="min-h-[36px] min-w-[36px] rounded-xl text-purple-700 dark:text-purple-200 hover:bg-purple-300/45 dark:hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Notification List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {notifications.length === 0 ? (
                <div className="py-12 px-4 text-center space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-purple-400/20 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 flex items-center justify-center mx-auto">
                    <Bell className="w-5 h-5" />
                  </div>
                  <p className="text-sm font-medium text-[#210F3F] dark:text-white">
                    No notifications yet
                  </p>
                  <p className="text-xs text-[#442874] dark:text-purple-200/75">
                    Live calls, moderation warnings, and name-change updates appear here.
                  </p>
                </div>
              ) : (
                notifications.map((notif) => {
                  const isApproved = notif.type === 'name_approved';
                  return (
                    <div
                      key={notif.id}
                      onClick={() => {
                        if (isApproved || notif.type === 'call') {
                          onNotificationClick(notif);
                        }
                      }}
                      className={`relative rounded-2xl border p-3.5 transition-colors ${
                        notif.read
                          ? 'border-purple-400/20 dark:border-purple-300/12 bg-[#E3D8F9]/75 dark:bg-[#2C1C4E]/65'
                          : 'border-purple-500/45 dark:border-purple-300/30 bg-[#DFD2F7] dark:bg-[#312056] shadow-xs'
                      } ${isApproved || notif.type === 'call' ? 'cursor-pointer hover:border-purple-500/70' : ''}`}
                    >
                      {/* Top-right: Prominent Unread Purple Dot + Small Cross Remove */}
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <span className="w-8 h-8 rounded-xl bg-purple-400/20 dark:bg-white/10 flex items-center justify-center shrink-0 mt-0.5">
                            {getNotificationIcon(notif.type)}
                          </span>

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5 text-xs">
                              <span className="font-semibold text-[#210F3F] dark:text-white">
                                {notif.title}
                              </span>
                              <span aria-hidden="true" className="opacity-55">
                                ·
                              </span>
                              <span className="text-[11px] text-purple-700 dark:text-purple-300 tabular-nums">
                                {formatNotifTime(notif.createdAt)}
                              </span>
                            </div>

                            <p className="text-xs leading-relaxed text-[#442874] dark:text-purple-100/90">
                              {notif.message}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {!notif.read && (
                            <span
                              title="Unread notification"
                              className="w-3 h-3 rounded-full bg-purple-600 dark:bg-purple-400 shadow-xs"
                            />
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRemoveNotification(notif.id);
                            }}
                            aria-label="Remove notification"
                            title="Remove"
                            className="p-1 rounded-lg text-purple-700/75 dark:text-purple-300/75 hover:text-red-500 hover:bg-purple-400/20 transition-colors cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Bottom Done button for unread notifications */}
                      {(!notif.read || isApproved) && (
                        <div className="mt-2.5 pt-2 border-t border-purple-400/20 dark:border-purple-300/12 flex items-center justify-end gap-2">
                          {isApproved && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onNotificationClick(notif);
                              }}
                              className="px-3 py-1 rounded-lg text-[11px] font-semibold text-purple-800 dark:text-purple-100 bg-purple-400/25 hover:bg-purple-400/40 transition-colors cursor-pointer"
                            >
                              Open Edit Profile
                            </button>
                          )}

                          {!notif.read && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onMarkDone(notif.id);
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-[11px] font-semibold bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 transition-colors cursor-pointer"
                            >
                              <Check className="w-3 h-3" />
                              <span>Done</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
