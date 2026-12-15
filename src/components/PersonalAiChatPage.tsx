import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion } from 'motion/react';
import ReactMarkdown, { Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { AlertCircle, ArrowLeft, Send, Plus, History } from 'lucide-react';
import { BotChartData, BotMessageStyle, MemberProfile, MrBotConfig } from '../types/chat';
import { getBotBubbleThemeClasses } from '../utils/botStyles';
import { VerifiedBadge } from './VerifiedBadge';
import { MrBotAvatar } from './MrBotAvatar';
import { BotChartCard } from './BotChartCard';
import { RichUrlPreviewCard } from './RichMessageMediaCards';
import {
  PersonalAiHistoryModal,
  AiChatMessage,
  AiChatSession,
} from './PersonalAiHistoryModal';
import { PoweredByEcoFooter } from './PoweredByEcoFooter';

function extractPersonalMessageUrls(text: string): string[] {
  if (!text) return [];
  const matches = text.match(/https?:\/\/[^\s<>"')\]]+/gi) || [];
  const unique: string[] = [];
  for (const m of matches) {
    const clean = m.replace(/[),.;!?\]"']+$/g, '');
    if (clean && !unique.includes(clean)) {
      unique.push(clean);
      if (unique.length >= 2) break;
    }
  }
  return unique;
}

interface PersonalAiChatPageProps {
  memberProfile: MemberProfile;
  botConfig?: MrBotConfig;
  getIdToken: () => Promise<string | null>;
  onBackToChat: () => void;
}

const createWelcomeMessage = (fullName: string): AiChatMessage => ({
  id: `welcome-${Date.now()}`,
  role: 'assistant',
  content: `Hello ${fullName}! I am @MrBot, your private 1-on-1 companion in BeepBoop. Ask me anything privately.`,
  createdAt: Date.now(),
});

const createInitialSession = (fullName: string): AiChatSession => {
  const now = Date.now();
  return {
    id: `session-${now}-${Math.random().toString(36).substring(2, 7)}`,
    title: 'New Conversation',
    createdAt: now,
    updatedAt: now,
    messages: [createWelcomeMessage(fullName)],
  };
};

const MARKDOWN_COMPONENTS: Components = {
  p: ({ children }) => (
    <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere] m-0">
      {children}
    </p>
  ),
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="underline break-all [overflow-wrap:anywhere] text-purple-700 dark:text-purple-300 hover:opacity-80"
    >
      {children}
    </a>
  ),
  ul: ({ children }) => (
    <ul className="list-disc pl-4 space-y-1 break-words [overflow-wrap:anywhere] m-0">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="list-decimal pl-4 space-y-1 break-words [overflow-wrap:anywhere] m-0">
      {children}
    </ol>
  ),
  li: ({ children }) => (
    <li className="break-words [overflow-wrap:anywhere]">{children}</li>
  ),
  blockquote: ({ children }) => (
    <blockquote className="border-l-2 border-purple-500 pl-3 italic opacity-90 break-words [overflow-wrap:anywhere] m-0">
      {children}
    </blockquote>
  ),
  pre: ({ children }) => (
    <pre className="w-full max-w-full overflow-x-auto rounded-xl bg-[#1A0E33]/90 text-purple-100 p-3 text-[11px] sm:text-xs font-mono leading-relaxed my-1.5">
      {children}
    </pre>
  ),
  code: ({ className, children, ...props }) => {
    const isBlock = Boolean(className && className.includes('language-'));
    if (isBlock) {
      return (
        <code className={`font-mono text-[11px] sm:text-xs ${className || ''}`} {...props}>
          {children}
        </code>
      );
    }
    return (
      <code
        className="px-1.5 py-0.5 rounded bg-purple-900/12 dark:bg-white/12 font-mono text-[11px] sm:text-xs break-all [overflow-wrap:anywhere]"
        {...props}
      >
        {children}
      </code>
    );
  },
  table: ({ children }) => (
    <div className="w-full max-w-full overflow-x-auto my-1.5 rounded-lg border border-purple-400/25">
      <table className="min-w-full text-left text-xs border-collapse">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="px-2.5 py-1.5 font-semibold border-b border-purple-400/25 bg-purple-500/10">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="px-2.5 py-1.5 border-b border-purple-400/15 break-words [overflow-wrap:anywhere]">
      {children}
    </td>
  ),
};

export const PersonalAiChatPage: React.FC<PersonalAiChatPageProps> = ({
  memberProfile,
  botConfig,
  getIdToken,
  onBackToChat,
}) => {
  const storageSessionsKey = `beepboop_personal_ai_sessions_${memberProfile.id || 'guest'}`;
  const storageActiveKey = `beepboop_personal_ai_active_id_${memberProfile.id || 'guest'}`;

  // Initialize sessions from localStorage or default
  const [sessions, setSessions] = useState<AiChatSession[]>(() => {
    try {
      const raw = localStorage.getItem(storageSessionsKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (err) {
      console.warn('Failed to parse saved MrBot sessions:', err);
    }
    return [createInitialSession(memberProfile.fullName)];
  });

  // Initialize active session ID
  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    try {
      const savedActive = localStorage.getItem(storageActiveKey);
      if (savedActive && sessions.some((s) => s.id === savedActive)) {
        return savedActive;
      }
    } catch (err) {
      console.warn('Failed to read active session ID:', err);
    }
    return sessions[0]?.id || '';
  });

  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Sync sessions to localStorage
  const persistSessions = useCallback(
    (newSessions: AiChatSession[], newActiveId?: string) => {
      setSessions(newSessions);
      try {
        localStorage.setItem(storageSessionsKey, JSON.stringify(newSessions));
        if (newActiveId) {
          setActiveSessionId(newActiveId);
          localStorage.setItem(storageActiveKey, newActiveId);
        }
      } catch (err) {
        console.warn('Failed to persist MrBot sessions:', err);
      }
    },
    [storageSessionsKey, storageActiveKey]
  );

  // Get active session
  const activeSession =
    sessions.find((s) => s.id === activeSessionId) || sessions[0];
  const messages = activeSession ? activeSession.messages : [];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isTyping]);

  // Handler: Start New Chat
  const handleStartNewChat = useCallback(() => {
    const freshSession = createInitialSession(memberProfile.fullName);
    const updatedSessions = [freshSession, ...sessions.filter((s) => s.id !== freshSession.id)];
    persistSessions(updatedSessions, freshSession.id);
    setInput('');
    setTimeout(() => {
      inputRef.current?.focus();
    }, 100);
  }, [memberProfile.fullName, sessions, persistSessions]);

  // Handler: Select Session from History
  const handleSelectSession = useCallback(
    (sessionId: string) => {
      setActiveSessionId(sessionId);
      try {
        localStorage.setItem(storageActiveKey, sessionId);
      } catch (err) {
        console.warn('Failed to update active session:', err);
      }
    },
    [storageActiveKey]
  );

  // Handler: Delete Session from History
  const handleDeleteSession = useCallback(
    (sessionIdToDelete: string) => {
      const remaining = sessions.filter((s) => s.id !== sessionIdToDelete);
      if (remaining.length === 0) {
        const fresh = createInitialSession(memberProfile.fullName);
        persistSessions([fresh], fresh.id);
      } else {
        const nextActiveId =
          activeSessionId === sessionIdToDelete ? remaining[0].id : activeSessionId;
        persistSessions(remaining, nextActiveId);
      }
    },
    [sessions, activeSessionId, memberProfile.fullName, persistSessions]
  );

  // Handler: Clear All Sessions
  const handleClearAllSessions = useCallback(() => {
    const fresh = createInitialSession(memberProfile.fullName);
    persistSessions([fresh], fresh.id);
  }, [memberProfile.fullName, persistSessions]);

  // Handler: Send Message
  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isTyping || !activeSession) return;

    const userMsg: AiChatMessage = {
      id: `usr-${Date.now()}`,
      role: 'user',
      content: trimmed,
      createdAt: Date.now(),
    };

    const nextMessages = [...messages, userMsg];

    // Auto-update session title from first user query if still generic
    let sessionTitle = activeSession.title;
    if (
      sessionTitle === 'New Conversation' ||
      sessionTitle === 'New Chat' ||
      !sessionTitle
    ) {
      sessionTitle =
        trimmed.length > 36 ? `${trimmed.slice(0, 36).trim()}…` : trimmed;
    }

    const updatedSession: AiChatSession = {
      ...activeSession,
      title: sessionTitle,
      updatedAt: Date.now(),
      messages: nextMessages,
    };

    const updatedSessions = sessions.map((s) =>
      s.id === activeSession.id ? updatedSession : s
    );
    persistSessions(updatedSessions);
    setInput('');
    setIsTyping(true);

    try {
      const idToken = await getIdToken();
      if (!idToken) {
        throw new Error('Authentication session expired. Please sign in again.');
      }

      const historyPayload = nextMessages
        .filter((m) => !m.isError)
        .slice(-20)
        .map((m) => ({
          role: m.role,
          content: m.content,
        }));

      const recentCharts = nextMessages
        .filter((m) => Boolean(m.chart))
        .slice(-6)
        .map((m) => ({
          messageId: m.id,
          title: m.chart!.title,
          subtitle: m.chart!.subtitle,
          insight: m.chart!.insight,
          type: m.chart!.type,
          unitLabel: m.chart!.unitLabel,
          colorTheme: m.chart!.colorTheme,
          colors: m.chart!.colors,
          data: m.chart!.data,
        }));

      const res = await fetch('/api/personal-ai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          memberName: memberProfile.fullName,
          messages: historyPayload,
          ...(recentCharts.length > 0 ? { recentCharts } : {}),
          ...(botConfig ? { botConfig } : {}),
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        reply?: string;
        chart?: BotChartData;
        updatedChartTargetId?: string;
        botStyle?: BotMessageStyle;
        error?: string;
      };

      if (!res.ok || !payload.reply) {
        throw new Error(payload.error || 'Unable to get a response from @MrBot right now.');
      }

      const isInPlaceChartUpdate = Boolean(
        payload.updatedChartTargetId &&
          payload.chart &&
          nextMessages.some((m) => m.id === payload.updatedChartTargetId)
      );

      const baseMessages = isInPlaceChartUpdate
        ? nextMessages.map((m) =>
            m.id === payload.updatedChartTargetId
              ? { ...m, chart: payload.chart }
              : m
          )
        : nextMessages;

      const assistantMsg: AiChatMessage = {
        id: `ast-${Date.now()}`,
        role: 'assistant',
        content: payload.reply,
        createdAt: Date.now(),
        ...(!isInPlaceChartUpdate && payload.chart ? { chart: payload.chart } : {}),
        ...(payload.botStyle ? { botStyle: payload.botStyle } : {}),
      };

      const finalSession: AiChatSession = {
        ...updatedSession,
        updatedAt: Date.now(),
        messages: [...baseMessages, assistantMsg],
      };

      const finalSessions = sessions.map((s) =>
        s.id === activeSession.id ? finalSession : s
      );
      persistSessions(finalSessions);
    } catch (err) {
      const assistantErr: AiChatMessage = {
        id: `err-${Date.now()}`,
        role: 'assistant',
        content:
          err instanceof Error && err.message
            ? err.message
            : 'Unable to reach @MrBot right now. Please try again.',
        createdAt: Date.now(),
        isError: true,
      };

      const errorSession: AiChatSession = {
        ...updatedSession,
        updatedAt: Date.now(),
        messages: [...nextMessages, assistantErr],
      };

      const errorSessions = sessions.map((s) =>
        s.id === activeSession.id ? errorSession : s
      );
      persistSessions(errorSessions);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="relative z-10 flex-1 min-w-0 min-h-0 flex flex-col h-full overflow-hidden bg-[#EDE5FC]/70 dark:bg-[#190F30]/65 backdrop-blur-sm">
      {/* Top Header Bar */}
      <div className="px-3.5 sm:px-6 py-3 border-b border-purple-400/25 dark:border-purple-300/15 flex items-center justify-between gap-2.5 bg-[#EAE2FB]/85 dark:bg-[#251742]/85 backdrop-blur-md shrink-0">
        {/* Left Slot: Back Button & @MrBot Profile Info */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToChat}
            aria-label="Back to chat"
            className="p-2 rounded-xl bg-white/70 dark:bg-[#2B1B4E] text-[#210F3F] dark:text-white hover:bg-white dark:hover:bg-[#34225B] transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2.5 min-w-0">
            <MrBotAvatar size={38} className="shadow-md rounded-full" />

            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-xs sm:text-sm text-[#210F3F] dark:text-white truncate">
                  MrBot
                </span>
                <VerifiedBadge variant="ai" size={15} />
              </div>
              <div className="text-[11px] text-purple-700 dark:text-purple-300 truncate tabular-nums">
                {(() => {
                  const hasGreenUnlimited = Boolean(
                    memberProfile.isFounder ||
                      memberProfile.isAdmin ||
                      (memberProfile.verified && !memberProfile.subscriptionVerified)
                  );
                  if (hasGreenUnlimited) {
                    return 'Private 1-on-1 chat · Unlimited chats (No monthly limit)';
                  }
                  const now = new Date();
                  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
                  const monthlyChats = sessions.reduce(
                    (acc, s) =>
                      acc +
                      s.messages.filter(
                        (m) => m.role === 'user' && m.createdAt >= monthStart
                      ).length,
                    0
                  );
                  return `Private 1-on-1 chat · ${monthlyChats.toLocaleString('en-IN')} / 2,000+ monthly chats`;
                })()}
              </div>
            </div>
          </div>
        </div>

        {/* Right Slot: Only New Chat & History controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={handleStartNewChat}
            title="Start a new chat session"
            aria-label="Start a new chat session"
            className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl bg-purple-700 hover:bg-purple-800 dark:bg-purple-600 dark:hover:bg-purple-500 text-white font-medium text-xs flex items-center gap-1.5 transition-all shadow-xs active:scale-95 cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">New Chat</span>
          </button>

          <button
            type="button"
            onClick={() => setIsHistoryOpen(true)}
            title="View chat history & saved conversations"
            aria-label="View chat history"
            className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl bg-white/80 dark:bg-[#2B1B4E] hover:bg-white dark:hover:bg-[#352260] text-[#210F3F] dark:text-purple-100 border border-purple-400/35 dark:border-purple-300/20 font-medium text-xs flex items-center gap-1.5 transition-all shadow-2xs active:scale-95 cursor-pointer shrink-0"
          >
            <History className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
            <span className="hidden sm:inline">History</span>
            {sessions.length > 0 && (
              <span className="px-1.5 py-0.2 text-[10px] rounded-full bg-purple-200 dark:bg-purple-900/60 text-purple-800 dark:text-purple-300 font-bold tabular-nums">
                {sessions.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3.5 sm:p-6 space-y-4">
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          const botTheme = !isUser && !msg.isError ? getBotBubbleThemeClasses(msg.botStyle) : null;
          const fontSizeClass = botTheme?.fontClass
            ? botTheme.fontClass.includes('text-')
              ? botTheme.fontClass
              : `text-xs sm:text-sm leading-relaxed ${botTheme.fontClass}`
            : 'text-xs sm:text-sm leading-relaxed';

          return (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex items-start gap-2.5 min-w-0 w-full ${
                isUser ? 'flex-row-reverse' : ''
              }`}
            >
              {isUser ? (
                <div className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0 bg-purple-600 text-white font-bold text-xs">
                  {memberProfile.fullName.charAt(0).toUpperCase()}
                </div>
              ) : msg.isError ? (
                <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 bg-red-600 text-white shadow-xs">
                  <AlertCircle className="w-4 h-4" />
                </div>
              ) : (
                <MrBotAvatar size={30} className="shadow-xs rounded-full mt-0.5" />
              )}

              <div
                style={!isUser && !msg.isError ? botTheme?.bubbleInlineStyle : undefined}
                className={`min-w-0 max-w-[82%] sm:max-w-xl overflow-hidden break-words [overflow-wrap:anywhere] rounded-2xl px-3.5 sm:px-4 py-2.5 sm:py-3 shadow-xs ${
                  isUser
                    ? 'bg-purple-700 text-white rounded-tr-none whitespace-pre-wrap text-xs sm:text-sm leading-relaxed'
                    : msg.isError
                      ? 'bg-red-500/15 text-red-800 dark:text-red-200 rounded-tl-none border border-red-500/35 text-xs sm:text-sm leading-relaxed'
                      : `rounded-tl-none border ${botTheme?.bubbleClass || 'bg-[#EAE2FB] dark:bg-[#2B1B4E] border-purple-400/25 dark:border-purple-300/15'} text-[#210F3F] dark:text-white ${fontSizeClass}`
                }`}
              >
                {isUser ? (
                  msg.content
                ) : (
                  <div className="min-w-0 w-full break-words [overflow-wrap:anywhere] space-y-2">
                    <div
                      style={botTheme?.textInlineStyle}
                      className={botTheme?.textClass || ''}
                    >
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={MARKDOWN_COMPONENTS}
                      >
                        {msg.content}
                      </ReactMarkdown>
                    </div>
                    {!msg.isError &&
                      extractPersonalMessageUrls(msg.content).map((url) => (
                        <div key={url} className="pt-1 overflow-x-auto">
                          <RichUrlPreviewCard url={url} />
                        </div>
                      ))}
                    {msg.chart && (
                      <div className="mt-2.5 w-full min-w-0 overflow-hidden">
                        <BotChartCard chart={msg.chart} />
                      </div>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}

        {isTyping && (
          <div className="flex items-center gap-2 text-purple-700 dark:text-purple-300 text-xs italic">
            <span className="w-2 h-2 rounded-full bg-purple-500 animate-ping" />
            <span>MrBot is thinking…</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input Form */}
      <div className="px-3 sm:px-4 pt-2.5 pb-1.5 border-t border-purple-400/25 dark:border-purple-300/15 bg-[#EAE2FB]/80 dark:bg-[#251742]/80 backdrop-blur-md shrink-0">
        <form onSubmit={(e) => void handleSend(e)} className="max-w-3xl mx-auto flex items-center gap-2">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Message @MrBot privately..."
            disabled={isTyping}
            className="flex-1 min-w-0 px-4 py-2.5 sm:py-3 rounded-xl border border-purple-400/40 dark:border-purple-300/20 bg-white dark:bg-[#1A0E33] text-xs sm:text-sm text-[#210F3F] dark:text-white placeholder:text-purple-400/50 outline-none focus:border-purple-500 transition-colors shadow-xs disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!input.trim() || isTyping}
            aria-label="Send message to MrBot"
            className="p-2.5 sm:p-3 rounded-xl bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 disabled:opacity-50 transition-colors shadow-sm cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
        <PoweredByEcoFooter className="pt-1 pb-0" />
      </div>

      {/* History Modal */}
      <PersonalAiHistoryModal
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        sessions={sessions}
        activeSessionId={activeSession?.id || ''}
        onSelectSession={handleSelectSession}
        onDeleteSession={handleDeleteSession}
        onClearAllSessions={handleClearAllSessions}
        onNewChat={handleStartNewChat}
      />
    </div>
  );
};

