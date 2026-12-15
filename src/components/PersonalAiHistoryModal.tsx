import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Plus,
  Trash2,
  Clock,
  Search,
  MessageSquare,
  AlertTriangle,
  Check,
} from 'lucide-react';
import { MrBotAvatar } from './MrBotAvatar';
import { BotChartData, BotMessageStyle } from '../types/chat';

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  isError?: boolean;
  chart?: BotChartData;
  botStyle?: BotMessageStyle;
}

export interface AiChatSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: AiChatMessage[];
}

interface PersonalAiHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  sessions: AiChatSession[];
  activeSessionId: string;
  onSelectSession: (id: string) => void;
  onDeleteSession: (id: string) => void;
  onClearAllSessions: () => void;
  onNewChat: () => void;
}

export const PersonalAiHistoryModal: React.FC<PersonalAiHistoryModalProps> = ({
  isOpen,
  onClose,
  sessions,
  activeSessionId,
  onSelectSession,
  onDeleteSession,
  onClearAllSessions,
  onNewChat,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isConfirmingClearAll, setIsConfirmingClearAll] = useState(false);

  // Filter sessions by query
  const filteredSessions = useMemo(() => {
    if (!searchQuery.trim()) return sessions;
    const q = searchQuery.toLowerCase().trim();
    return sessions.filter((s) => {
      if (s.title.toLowerCase().includes(q)) return true;
      return s.messages.some((m) => m.content.toLowerCase().includes(q));
    });
  }, [sessions, searchQuery]);

  const formatTimestamp = (timestamp: number) => {
    const diff = Date.now() - timestamp;
    if (diff < 60 * 1000) return 'Just now';
    if (diff < 60 * 60 * 1000) return `${Math.floor(diff / (60 * 1000))}m ago`;
    if (diff < 24 * 60 * 60 * 1000) {
      const d = new Date(timestamp);
      return `Today, ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    }
    const d = new Date(timestamp);
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="history-modal-title"
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-sm"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 12 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-2xl sm:rounded-3xl bg-[#F6F1FD] dark:bg-[#1C1236] text-[#210F3F] dark:text-purple-100 border border-purple-400/30 dark:border-purple-300/20 shadow-2xl overflow-hidden"
        >
          {/* Top Header */}
          <div className="px-5 py-4 border-b border-purple-300/30 dark:border-purple-400/20 flex items-center justify-between gap-3 bg-white/70 dark:bg-[#251846]/80 backdrop-blur-md">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="shrink-0 flex items-center justify-center">
                <MrBotAvatar size={36} className="shadow-sm rounded-full" />
              </div>
              <div className="min-w-0">
                <h2
                  id="history-modal-title"
                  className="font-bold text-base text-[#210F3F] dark:text-white truncate flex items-center gap-2"
                >
                  MrBot Chat History
                </h2>
                <p className="text-xs text-purple-700 dark:text-purple-300">
                  {sessions.length} {sessions.length === 1 ? 'conversation' : 'conversations'} saved
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onNewChat();
                  onClose();
                }}
                className="px-3 py-1.5 rounded-xl bg-purple-700 hover:bg-purple-800 dark:bg-purple-600 dark:hover:bg-purple-500 text-white font-medium text-xs flex items-center gap-1.5 transition-all shadow-xs active:scale-95 cursor-pointer"
                title="Start a new chat"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Chat</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close history modal"
                className="p-2 rounded-xl text-purple-800 dark:text-purple-200 hover:bg-purple-200/60 dark:hover:bg-purple-800/40 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Search Bar & Clear All Controls */}
          <div className="px-5 py-3 border-b border-purple-300/20 dark:border-purple-400/15 flex items-center gap-3 bg-[#EFE8FC]/60 dark:bg-[#22153E]/60">
            <div className="flex-1 relative flex items-center">
              <Search className="w-4 h-4 text-purple-600/60 dark:text-purple-400/60 absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search past conversations..."
                className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-white dark:bg-[#160B2C] border border-purple-300/40 dark:border-purple-300/20 text-[#210F3F] dark:text-white placeholder:text-purple-400/60 outline-none focus:border-purple-500 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 text-xs text-purple-500 hover:text-purple-700"
                >
                  Clear
                </button>
              )}
            </div>

            {sessions.length > 0 && (
              <div>
                {isConfirmingClearAll ? (
                  <div className="flex items-center gap-1.5 bg-red-100 dark:bg-red-950/60 border border-red-300 dark:border-red-800/60 px-2.5 py-1 rounded-xl text-xs">
                    <span className="text-[11px] text-red-700 dark:text-red-300 font-medium">Delete all?</span>
                    <button
                      type="button"
                      onClick={() => {
                        onClearAllSessions();
                        setIsConfirmingClearAll(false);
                      }}
                      className="px-2 py-0.5 rounded-lg bg-red-600 text-white font-bold text-[10px] hover:bg-red-700 cursor-pointer"
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsConfirmingClearAll(false)}
                      className="px-2 py-0.5 rounded-lg bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-[10px] hover:bg-gray-300 cursor-pointer"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsConfirmingClearAll(true)}
                    className="px-2.5 py-2 rounded-xl text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-100/60 dark:hover:bg-red-950/30 transition-colors flex items-center gap-1 cursor-pointer"
                    title="Clear all chat history"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Clear All</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Conversations List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-2.5 max-h-[60vh]">
            {filteredSessions.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-3">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-purple-200/60 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 flex items-center justify-center">
                  <MessageSquare className="w-6 h-6 opacity-80" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm text-[#210F3F] dark:text-white">
                    {searchQuery ? 'No matching conversations' : 'No chat history yet'}
                  </h3>
                  <p className="text-xs text-purple-700/80 dark:text-purple-300/70 max-w-xs mx-auto mt-1">
                    {searchQuery
                      ? 'Try searching with different keywords.'
                      : 'Ask @MrBot questions privately to build your conversation history.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onNewChat();
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 dark:bg-purple-600 dark:hover:bg-purple-500 text-white font-medium text-xs transition-colors shadow-xs cursor-pointer mt-2"
                >
                  <Plus className="w-4 h-4" />
                  <span>Start New Conversation</span>
                </button>
              </div>
            ) : (
              filteredSessions.map((session) => {
                const isActive = session.id === activeSessionId;
                const isDeleting = confirmDeleteId === session.id;
                const lastMessage = session.messages[session.messages.length - 1];

                return (
                  <motion.div
                    key={session.id}
                    layout
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className={`group relative rounded-2xl p-3.5 transition-all border ${
                      isActive
                        ? 'bg-purple-100/90 dark:bg-[#2C1C52] border-purple-500/60 shadow-sm ring-1 ring-purple-500/25'
                        : 'bg-white/80 dark:bg-[#1E123A] border-purple-300/30 dark:border-purple-400/20 hover:border-purple-400/60 hover:bg-white dark:hover:bg-[#251748]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      {/* Session Details (Clickable) */}
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSession(session.id);
                          onClose();
                        }}
                        className="flex-1 text-left min-w-0 cursor-pointer"
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="font-semibold text-xs sm:text-sm text-[#210F3F] dark:text-white truncate">
                            {session.title || 'Conversation'}
                          </h4>
                          {isActive && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-700 text-white dark:bg-purple-500 shrink-0">
                              Active
                            </span>
                          )}
                        </div>

                        {lastMessage && (
                          <p className="text-xs text-purple-800/80 dark:text-purple-300/80 line-clamp-1 mb-2 font-normal break-words [overflow-wrap:anywhere]">
                            {lastMessage.content}
                          </p>
                        )}

                        <div className="flex items-center gap-3 text-[11px] text-purple-600/90 dark:text-purple-400/90">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatTimestamp(session.updatedAt)}
                          </span>
                          <span>·</span>
                          <span>{session.messages.length} messages</span>
                        </div>
                      </button>

                      {/* Delete Action */}
                      <div className="shrink-0 flex items-center">
                        {isDeleting ? (
                          <div className="flex items-center gap-1 bg-red-100 dark:bg-red-950/70 p-1 rounded-xl border border-red-300 dark:border-red-800">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteSession(session.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold text-[10px] flex items-center gap-1 cursor-pointer"
                              title="Confirm delete"
                            >
                              <Check className="w-3 h-3" />
                              <span>Delete</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-1 rounded-lg bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-[10px] cursor-pointer"
                              title="Cancel delete"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDeleteId(session.id);
                            }}
                            className="p-2 rounded-xl text-purple-600 dark:text-purple-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-100/60 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                            title="Delete this conversation"
                            aria-label={`Delete conversation ${session.title}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })
            )}
          </div>

          {/* Bottom Footer */}
          <div className="px-5 py-3 border-t border-purple-300/30 dark:border-purple-400/20 bg-white/60 dark:bg-[#20133E]/60 flex items-center justify-between text-xs text-purple-700/80 dark:text-purple-300/80">
            <span className="flex items-center gap-1.5">
              <MrBotAvatar size={18} />
              <span>Private 1-on-1 chat with @MrBot</span>
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-xl bg-purple-200/70 hover:bg-purple-200 dark:bg-purple-900/50 dark:hover:bg-purple-900/70 text-purple-900 dark:text-purple-100 font-medium text-xs transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
