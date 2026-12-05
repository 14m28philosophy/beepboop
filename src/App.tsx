import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertTriangle,
  ArrowDown,
  AtSign,
  Bell,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Film,
  Info,
  KeyRound,
  Layers,
  Link2,
  Menu,
  MoreVertical,
  Phone,
  Pin,
  PinOff,
  RotateCcw,
  ScrollText,
  Search,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import chatBackdropDark from './assets/images/chat_backdrop_dark_1796303945875.jpg';
import chatBackdropLight from './assets/images/chat_backdrop_light_1796303945889.jpg';
import { CommunityEntryGate } from './components/CommunityEntryGate';
import {
  CommunityPaymentPage,
  PaymentSenderConfirmation,
} from './components/CommunityPaymentPage';
import { CommunityRulesPage } from './components/CommunityRulesPage';
import { Composer } from './components/Composer';
import { DocumentPreviewModal } from './components/DocumentPreviewModal';
import { LocationPickerPage, LocationViewerPage } from './components/LocationPickerPage';
import { MediaPreviewModal } from './components/MediaPreviewModal';
import { MemberActionModal, MemberActionType } from './components/MemberActionModal';
import { MessageItem } from './components/MessageItem';
import { NotificationsModal } from './components/NotificationsModal';
import { NotificationsPage } from './components/NotificationsPage';
import { PaymentSetupPage } from './components/PaymentSetupPage';
import { SharedHistoryPage } from './components/SharedHistoryPage';
import { Sidebar } from './components/Sidebar';
import { BeepBoopIcon } from './components/BeepBoopIcon';
import { ScreenshotPrivacyShield } from './components/ScreenshotPrivacyShield';
import { MrBotAvatar } from './components/MrBotAvatar';
import { VerifiedBadge } from './components/VerifiedBadge';
import {
  IncomingCallOverlay,
  VoiceCallAudioMixer,
  VoiceCallBanner,
  VoiceCallPage,
} from './components/VoiceCallPanel';
import { WelcomeHero } from './components/WelcomeHero';
import { doesTextMentionMember } from './utils/mentions';
import { useFirebase } from './contexts/FirebaseContext';
import { auth } from './firebase';
import { getAvatarColorClass, getFirstLetter } from './data/communityProfiles';
import { CallSignalPayload, useVoiceCall } from './hooks/useVoiceCall';
import {
  applySelfAudioMute,
  checkBannedReason,
  deleteChatMessage,
  deleteNameChangeRequest,
  deleteUnbanRequest,
  fetchOwnMemberAndEmail,
  makeId,
  markNotificationDone,
  performMemberAction,
  pushNotification,
  recordCommunityPayment,
  removeNotification,
  resolveNameChangeRequest,
  resolveUnbanRequest,
  rotateCommunityCode,
  saveAssistantChatMessage,
  saveHiddenMessagesState,
  saveUserChatMessage,
  subscribeCommunityInvite,
  subscribeFounderUnbanRequests,
  subscribeHiddenMessagesState,
  subscribeMembers,
  subscribeMessages,
  subscribeNameRequests,
  subscribeNotifications,
  subscribeOwnMember,
  toggleMessagePin,
  toggleMessageReaction,
  updateChatMessageContent,
  updateMemberAvailabilityStatus,
  updateMemberLastRead,
  verifyStrictPaymentDetailsAndReceivers,
} from './services/communityFirestore';
import {
  AppNotification,
  Attachment,
  AvailabilityStatus,
  BotChartData,
  CallParticipant,
  ChatMessage,
  HiddenMessagesState,
  IncomingCallAlert,
  LiveLinkMetadata,
  LocationMetadata,
  MemberProfile,
  MrBotAction,
  NameChangeRequest,
  PaymentMetadata,
  ReplyReference,
  TypingMember,
  UnbanRequest,
} from './types/chat';
import { playIncomingRingPulse } from './utils/callSounds';

const THEME_STORAGE_KEY = 'beepboop_theme_v2';

function buildReplySnippet(msg: ChatMessage): string {
  if (msg.content.trim()) return msg.content.trim().slice(0, 120);
  const firstAtt = msg.attachments?.[0];
  if (!firstAtt) return 'Message';
  if (firstAtt.kind === 'image') return `Photo · ${firstAtt.name}`;
  if (firstAtt.kind === 'video') return `Video · ${firstAtt.name}`;
  if (firstAtt.kind === 'audio') return 'Voice message';
  return `Document · ${firstAtt.name}`;
}

async function compressImageDataUrl(
  rawDataUrl: string,
  maxDim = 1280,
  quality = 0.8
): Promise<string> {
  if (rawDataUrl.length <= 450_000) return rawDataUrl;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const ratio = Math.min(1, maxDim / Math.max(img.width, img.height));
      const targetW = Math.max(1, Math.round(img.width * ratio));
      const targetH = Math.max(1, Math.round(img.height * ratio));
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, targetW, targetH);
      let out = canvas.toDataURL('image/jpeg', quality);
      if (out.length > 650_000) {
        out = canvas.toDataURL('image/jpeg', 0.6);
      }
      resolve(out.length < rawDataUrl.length ? out : rawDataUrl);
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

async function readVideoDurationSec(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    const done = (duration: number | null) => {
      video.onloadedmetadata = null;
      video.onerror = null;
      URL.revokeObjectURL(objectUrl);
      resolve(duration);
    };
    video.onloadedmetadata = () => {
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : null;
      done(dur);
    };
    video.onerror = () => done(null);
    video.src = objectUrl;
  });
}

function buildClientAnalyticsSnapshot(params: {
  members: MemberProfile[];
  messages: ChatMessage[];
  onlineMemberIds: string[];
  callParticipants: CallParticipant[];
  callStartedAt: number | null;
  nameRequests: NameChangeRequest[];
}) {
  const {
    members,
    messages,
    onlineMemberIds,
    callParticipants,
    callStartedAt,
    nameRequests,
  } = params;

  const onlineSet = new Set(onlineMemberIds);
  const callSet = new Set(callParticipants.map((p) => p.memberId));
  const now = Date.now();
  const isMutedCheck = (m: MemberProfile) =>
    Boolean(m.isMuted && (m.mutedUntil == null || now < m.mutedUntil));

  const founderIdSet = new Set(
    members.filter((m) => m.isFounder).map((m) => m.id)
  );

  const statsMap = new Map<
    string,
    {
      id: string;
      fullName: string;
      roleTitle: string;
      verified: boolean;
      isFounder: boolean;
      isAdmin: boolean;
      isOnline: boolean;
      inCall: boolean;
      isMuted: boolean;
      messageCount: number;
      wordCount: number;
      charCount: number;
      voiceNoteCount: number;
      mediaCount: number;
      documentCount: number;
      replyCount: number;
      lastMessageAt: string | null;
    }
  >();

  for (const m of members) {
    statsMap.set(m.id, {
      id: m.id,
      fullName: m.fullName,
      roleTitle: m.roleTitle,
      verified: Boolean(m.verified),
      isFounder: Boolean(m.isFounder),
      isAdmin: Boolean(m.isAdmin),
      isOnline: onlineSet.has(m.id),
      inCall: callSet.has(m.id),
      isMuted: isMutedCheck(m),
      messageCount: 0,
      wordCount: 0,
      charCount: 0,
      voiceNoteCount: 0,
      mediaCount: 0,
      documentCount: 0,
      replyCount: 0,
      lastMessageAt: null,
    });
  }

  let totalUserMessages = 0;
  let totalAssistantMessages = 0;
  let totalCallLogEvents = 0;
  const dailyMap = new Map<string, number>();

  for (const msg of messages) {
    if (msg.callLog) {
      totalCallLogEvents += 1;
      continue;
    }
    if (msg.role === 'assistant') {
      totalAssistantMessages += 1;
      continue;
    }

    totalUserMessages += 1;
    const dayKey = new Date(msg.createdAt).toISOString().slice(0, 10);
    dailyMap.set(dayKey, (dailyMap.get(dayKey) || 0) + 1);

    const key = msg.senderId || `name:${msg.senderName || 'Member'}`;
    let entry = statsMap.get(key);
    if (!entry) {
      entry = {
        id: msg.senderId || '',
        fullName: msg.senderName || 'Former Member',
        roleTitle: msg.senderRoleTitle || 'Member',
        verified: Boolean(msg.senderVerified),
        isFounder: false,
        isAdmin: false,
        isOnline: false,
        inCall: false,
        isMuted: false,
        messageCount: 0,
        wordCount: 0,
        charCount: 0,
        voiceNoteCount: 0,
        mediaCount: 0,
        documentCount: 0,
        replyCount: 0,
        lastMessageAt: null,
      };
      statsMap.set(key, entry);
    }

    entry.messageCount += 1;
    const text = (msg.content || '').trim();
    if (text) {
      entry.wordCount += text.split(/\s+/).filter(Boolean).length;
      entry.charCount += text.length;
    }
    if (msg.replyTo) entry.replyCount += 1;
    if (Array.isArray(msg.attachments)) {
      for (const att of msg.attachments) {
        if (att.kind === 'audio') entry.voiceNoteCount += 1;
        else if (att.kind === 'image' || att.kind === 'video') entry.mediaCount += 1;
        else entry.documentCount += 1;
      }
    }
    entry.lastMessageAt = new Date(msg.createdAt).toISOString();
  }

  const memberStats = Array.from(statsMap.values()).sort(
    (a, b) =>
      b.messageCount - a.messageCount ||
      b.wordCount - a.wordCount ||
      a.fullName.localeCompare(b.fullName)
  );

  const dailyMessageCounts = Array.from(dailyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-14)
    .map(([date, messageCount]) => ({ date, messageCount }));

  const recentConversation = messages
    .filter((m) => !m.callLog)
    .slice(-60)
    .map((m) => ({
      id: m.id,
      senderId: m.senderId || '',
      senderName:
        m.role === 'assistant' ? m.senderName || 'BeepBoop' : m.senderName || 'Member',
      senderIsFounder: Boolean(
        m.role === 'user' && m.senderId && founderIdSet.has(m.senderId)
      ),
      role: m.role,
      time: new Date(m.createdAt).toISOString(),
      snippet: (m.content || '').trim().slice(0, 320),
      ...(m.replyTo?.id ? { replyToTargetId: m.replyTo.id } : {}),
      attachments: (m.attachments || []).map((a) => `${a.kind}:${a.name}`),
    }));

  const verifiedMembersCount = members.filter(
    (m) => m.verified || m.isFounder || m.isAdmin
  ).length;
  const mutedMembersCount = members.filter(isMutedCheck).length;
  const onlineMemberNames = members
    .filter((m) => onlineSet.has(m.id))
    .map((m) => m.fullName);

  const callLogHistory = messages
    .filter((m) => Boolean(m.callLog))
    .slice(-100)
    .map((m) => ({
      id: m.id,
      senderId: m.senderId || '__system__',
      event: m.callLog!.event,
      actorName: m.callLog!.actorName,
      time: new Date(m.createdAt).toISOString(),
      ...(typeof m.callLog!.durationSec === 'number'
        ? { durationSec: m.callLog!.durationSec }
        : {}),
      ...(typeof m.callLog!.participantCount === 'number'
        ? { participantCount: m.callLog!.participantCount }
        : {}),
    }));

  const pinnedMessagesSummary = messages
    .filter((m) => Boolean(m.pinned))
    .slice(-15)
    .map((m) => ({
      id: m.id,
      senderName: m.senderName || 'Member',
      snippet: (m.content || '').trim().slice(0, 180) || 'Attachment',
      ...(m.pinnedByName ? { pinnedByName: m.pinnedByName } : {}),
    }));

  return {
    generatedAt: new Date().toISOString(),
    appOverview: {
      appName: 'BeepBoop',
      totalMembers: members.length,
      verifiedMembersCount,
      unverifiedMembersCount: Math.max(0, members.length - verifiedMembersCount),
      onlineMembersCount: onlineMemberNames.length,
      onlineMemberNames,
      mutedMembersCount,
      totalUserMessages,
      totalAssistantMessages,
      totalCallLogEvents,
      callActive: callParticipants.length > 0,
      callDurationSec: callStartedAt
        ? Math.max(0, Math.round((Date.now() - callStartedAt) / 1000))
        : 0,
      callParticipantNames: callParticipants.map((p) => p.fullName),
      pendingNameRequestsCount: nameRequests.filter((r) => r.status === 'pending').length,
      pinnedMessagesCount: pinnedMessagesSummary.length,
      appStructureAndFeatures: [
        'Real-time Google Login & permanent Firestore accounts (Founder auto-assigned first with Group Code creation; subsequent users join as Members via the Group Code).',
        'Group Chat View: real-time Firestore messaging, swipe/button reply, tap-to-open reactions & Pin/Unpin menu, @mention counter, edit/delete, voice notes, photo/video/document attachments & fullscreen preview, top-right three-dot menu with real-time keyword search bar, plus @MrBot verified-only assistant.',
        'Voice Call Room Page: WebRTC group audio call room with mute/unmute, speaker view, ping members to join, Founder End Call for Everyone, and seamless switch back to chat.',
        'Sidebar: Online & All Members directory with live availability status badges (Available, Focusing, Do Not Disturb) and Founder-managed Group Code behind cubical blur.',
        'Profile Edit & Locked Name Change: bio updates anytime; changing display name requires submitting a request to the Founder.',
        'Community Rules Page & Notifications Bell Modal: group standards, Founder Name Change Requests inbox, call invites, and moderation alerts.',
      ],
    },
    memberStats,
    dailyMessageCounts,
    recentConversation,
    callLogHistory,
    pinnedMessagesSummary,
  };
}

export default function App() {
  const { firebaseUser, authReady, signOutFirebase, getIdToken } = useFirebase();

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' ? 'light' : 'dark';
  });

  const [restoringSession, setRestoringSession] = useState(true);
  const [memberProfile, setMemberProfile] = useState<MemberProfile | null>(null);
  const [communityCode, setCommunityCode] = useState<string>('');
  const [members, setMembers] = useState<MemberProfile[]>([]);
  const [onlineMemberIds, setOnlineMemberIds] = useState<string[]>([]);
  const [callParticipants, setCallParticipants] = useState<CallParticipant[]>([]);
  const [callStartedAt, setCallStartedAt] = useState<number | null>(null);
  const [incomingCall, setIncomingCall] = useState<IncomingCallAlert | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [nameRequests, setNameRequests] = useState<NameChangeRequest[]>([]);
  const [unbanRequests, setUnbanRequests] = useState<UnbanRequest[]>([]);
  const [hiddenState, setHiddenState] = useState<HiddenMessagesState>({
    hiddenIds: [],
    hiddenBeforeMs: 0,
  });
  const [selectedMessageIds, setSelectedMessageIds] = useState<string[]>([]);
  const [deleteChoiceModal, setDeleteChoiceModal] = useState<{
    messageIds: string[];
    canDeleteForEveryone: boolean;
  } | null>(null);
  const [undoHiddenToast, setUndoHiddenToast] = useState<{
    previousState: HiddenMessagesState;
    nextState: HiddenMessagesState;
    label: string;
    secondsLeft: number;
  } | null>(null);
  const [oversizedVideoModal, setOversizedVideoModal] = useState<{
    fileName: string;
    durationSec: number;
  } | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [mapsQuotaDismissed, setMapsQuotaDismissed] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [selectedMemberForAction, setSelectedMemberForAction] =
    useState<MemberProfile | null>(null);
  const [gateNotice, setGateNotice] = useState<string | null>(null);
  const [muteClockMs, setMuteClockMs] = useState(() => Date.now());

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [unreadReplyIds, setUnreadReplyIds] = useState<string[]>([]);

  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [attachedLocation, setAttachedLocation] = useState<LocationMetadata | null>(null);
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);
  const [botMode, setBotMode] = useState(false);
  const [isModerating, setIsModerating] = useState(false);

  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);
  const [activeView, setActiveView] = useState<
    | 'chat'
    | 'rules'
    | 'call'
    | 'notifications'
    | 'location'
    | 'location_view'
    | 'payment'
    | 'payment_setup'
    | 'shared_history'
  >('chat');
  const [viewingLocation, setViewingLocation] = useState<LocationMetadata | null>(null);
  const [paymentSetupReturnView, setPaymentSetupReturnView] = useState<'chat' | 'payment'>('chat');
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyReadByEveryone, setOnlyReadByEveryone] = useState(false);
  const [pinnedExpanded, setPinnedExpanded] = useState(false);
  const [previewAttachment, setPreviewAttachment] = useState<Attachment | null>(null);
  const [previewMedia, setPreviewMedia] = useState<Attachment | null>(null);

  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [voiceDurationSec, setVoiceDurationSec] = useState(0);
  const [typingMembers, setTypingMembers] = useState<TypingMember[]>([]);
  const [moderationNotice, setModerationNotice] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<{
    text: string;
    icon: 'info' | 'pin' | 'unpin' | 'phone' | 'key';
  } | null>(null);
  const [isScrolledUp, setIsScrolledUp] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const wsReconnectRef = useRef<number | null>(null);
  const headerMenuRef = useRef<HTMLDivElement>(null);
  const mainScrollRef = useRef<HTMLElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const moderationTimerRef = useRef<number | null>(null);
  const infoTimerRef = useRef<number | null>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const typingIdleTimerRef = useRef<number | null>(null);
  const lastTypingSentAtRef = useRef<number>(0);
  const isLocallyTypingRef = useRef<boolean>(false);
  const messagesInitializedRef = useRef<boolean>(false);
  const knownMessageIdsRef = useRef<Set<string>>(new Set());
  const knownMessageContentsRef = useRef<Map<string, string>>(new Map());
  const readUpdateTimerRef = useRef<number | null>(null);
  const lastSentReadAtRef = useRef<number>(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const voiceDiscardRef = useRef<boolean>(false);
  const voiceTimerRef = useRef<number | null>(null);
  const voiceStartedAtRef = useRef<number>(0);
  const replyingToRef = useRef<ChatMessage | null>(null);
  const memberProfileRef = useRef<MemberProfile | null>(null);
  const membersRef = useRef<MemberProfile[]>([]);
  const messagesRef = useRef<ChatMessage[]>([]);
  const onlineMemberIdsRef = useRef<string[]>([]);
  const callParticipantsRef = useRef<CallParticipant[]>([]);
  const callStartedAtRef = useRef<number | null>(null);
  const nameRequestsRef = useRef<NameChangeRequest[]>([]);
  const unbanRequestsRef = useRef<UnbanRequest[]>([]);
  const hiddenStateRef = useRef<HiddenMessagesState>({ hiddenIds: [], hiddenBeforeMs: 0 });
  const undoTimerRef = useRef<number | null>(null);
  const undoPendingRef = useRef<{ uid: string; nextState: HiddenMessagesState } | null>(null);

  const handleCallSignalRef = useRef<
    (fromMemberId: string, signal: CallSignalPayload) => Promise<void>
  >(async () => {});
  const forceLeaveCallRef = useRef<() => void>(() => {});
  const leaveCallRef = useRef<() => void>(() => {});
  const inCallRef = useRef<boolean>(false);
  const firestoreUnsubsRef = useRef<Array<() => void>>([]);

  useEffect(() => {
    replyingToRef.current = replyingTo;
  }, [replyingTo]);

  useEffect(() => {
    memberProfileRef.current = memberProfile;
  }, [memberProfile]);

  useEffect(() => {
    membersRef.current = members;
  }, [members]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    onlineMemberIdsRef.current = onlineMemberIds;
  }, [onlineMemberIds]);

  useEffect(() => {
    callParticipantsRef.current = callParticipants;
  }, [callParticipants]);

  useEffect(() => {
    callStartedAtRef.current = callStartedAt;
  }, [callStartedAt]);

  useEffect(() => {
    nameRequestsRef.current = nameRequests;
  }, [nameRequests]);

  useEffect(() => {
    unbanRequestsRef.current = unbanRequests;
  }, [unbanRequests]);

  useEffect(() => {
    hiddenStateRef.current = hiddenState;
  }, [hiddenState]);

  useEffect(() => {
    const onQuota = () => {
      setMapsQuotaExceeded(true);
      setMapsQuotaDismissed(false);
    };
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  const hiddenIdSet = useMemo(() => new Set(hiddenState.hiddenIds), [hiddenState.hiddenIds]);

  const visibleMessages = useMemo(
    () =>
      messages.filter(
        (m) =>
          !hiddenIdSet.has(m.id) &&
          !(hiddenState.hiddenBeforeMs > 0 && m.createdAt <= hiddenState.hiddenBeforeMs)
      ),
    [hiddenIdSet, hiddenState.hiddenBeforeMs, messages]
  );

  useEffect(() => {
    const visibleIds = new Set(visibleMessages.map((m) => m.id));
    setUnreadReplyIds((prev) => {
      const next = prev.filter((id) => visibleIds.has(id));
      return next.length === prev.length ? prev : next;
    });
    setSelectedMessageIds((prev) => {
      const next = prev.filter((id) => visibleIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [visibleMessages]);

  useEffect(() => {
    if (!headerMenuOpen) return;
    const handleOutside = (ev: MouseEvent) => {
      if (headerMenuRef.current && !headerMenuRef.current.contains(ev.target as Node)) {
        setHeaderMenuOpen(false);
      }
    };
    const handleEscape = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setHeaderMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [headerMenuOpen]);

  useEffect(() => {
    return () => {
      if (moderationTimerRef.current) window.clearTimeout(moderationTimerRef.current);
      if (infoTimerRef.current) window.clearTimeout(infoTimerRef.current);
      if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
      if (typingIdleTimerRef.current) window.clearTimeout(typingIdleTimerRef.current);
      if (voiceTimerRef.current) window.clearInterval(voiceTimerRef.current);
      if (undoTimerRef.current) window.clearInterval(undoTimerRef.current);
      if (undoPendingRef.current) {
        const pending = undoPendingRef.current;
        undoPendingRef.current = null;
        void saveHiddenMessagesState(pending.uid, pending.nextState).catch(() => {});
      }
      if (wsReconnectRef.current) window.clearTimeout(wsReconnectRef.current);
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      wsRef.current?.close();
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [visibleMessages.length, typingMembers.length]);

  const { replyCountByTargetId, latestReplyIdByTargetId } = useMemo(() => {
    const counts: Record<string, number> = {};
    const latest: Record<string, string> = {};
    for (const msg of visibleMessages) {
      if (msg.replyTo?.id) {
        counts[msg.replyTo.id] = (counts[msg.replyTo.id] || 0) + 1;
        latest[msg.replyTo.id] = msg.id;
      }
    }
    return { replyCountByTargetId: counts, latestReplyIdByTargetId: latest };
  }, [visibleMessages]);

  const showModerationNotice = useCallback((notice: string) => {
    setModerationNotice(notice);
    if (moderationTimerRef.current) {
      window.clearTimeout(moderationTimerRef.current);
    }
    moderationTimerRef.current = window.setTimeout(() => {
      setModerationNotice(null);
      moderationTimerRef.current = null;
    }, 6500);
  }, []);

  const showInfoNotice = useCallback(
    (
      notice: string,
      explicitIcon?: 'info' | 'pin' | 'unpin' | 'phone' | 'key'
    ) => {
      const resolvedIcon: 'info' | 'pin' | 'unpin' | 'phone' | 'key' =
        explicitIcon ??
        (/unpinned/i.test(notice)
          ? 'unpin'
          : /pinned/i.test(notice)
            ? 'pin'
            : /community code/i.test(notice)
              ? 'key'
              : /(audio call|voice call|microphone|voice recording|voice message)/i.test(
                    notice
                  )
                ? 'phone'
                : 'info');

      setInfoNotice({ text: notice, icon: resolvedIcon });
      if (infoTimerRef.current) {
        window.clearTimeout(infoTimerRef.current);
      }
      infoTimerRef.current = window.setTimeout(() => {
        setInfoNotice(null);
        infoTimerRef.current = null;
      }, 4500);
    },
    []
  );

  const sendWsMessage = useCallback((payload: unknown): boolean => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      return false;
    }
    ws.send(JSON.stringify(payload));
    return true;
  }, []);

  const resetCommunitySessionState = useCallback(() => {
    leaveCallRef.current();
    wsRef.current?.close();
    wsRef.current = null;
    setMemberProfile(null);
    setCommunityCode('');
    setMembers([]);
    setMessages([]);
    setOnlineMemberIds([]);
    setCallParticipants([]);
    setCallStartedAt(null);
    setIncomingCall(null);
    setTypingMembers([]);
    setUnreadReplyIds([]);
    setNotifications([]);
    setNameRequests([]);
    setUnbanRequests([]);
    setHiddenState({ hiddenIds: [], hiddenBeforeMs: 0 });
    hiddenStateRef.current = { hiddenIds: [], hiddenBeforeMs: 0 };
    if (undoTimerRef.current) {
      window.clearInterval(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    undoPendingRef.current = null;
    setUndoHiddenToast(null);
    setDeleteChoiceModal(null);
    setSelectedMessageIds([]);
    setOversizedVideoModal(null);
    setNotificationsOpen(false);
    setSelectedMemberForAction(null);
    setReplyingTo(null);
    setEditingProfile(false);
    setBotMode(false);
    setAttachments([]);
    setAttachedLocation(null);
    setHeaderMenuOpen(false);
    setSearchQuery('');
    setOnlyReadByEveryone(false);
    setPinnedExpanded(false);
    setActiveView('chat');
    messagesInitializedRef.current = false;
    knownMessageIdsRef.current.clear();
    knownMessageContentsRef.current.clear();
    if (readUpdateTimerRef.current) {
      window.clearTimeout(readUpdateTimerRef.current);
      readUpdateTimerRef.current = null;
    }
    lastSentReadAtRef.current = 0;
  }, []);

  useEffect(() => {
    if (!memberProfile?.isMuted || typeof memberProfile.mutedUntil !== 'number' || memberProfile.mutedUntil <= 0) {
      return;
    }
    setMuteClockMs(Date.now());
    const id = window.setInterval(() => setMuteClockMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [memberProfile?.isMuted, memberProfile?.mutedUntil]);

  const isCurrentlyMuted = useMemo(() => {
    if (!memberProfile?.isMuted) return false;
    if (typeof memberProfile.mutedUntil === 'number' && memberProfile.mutedUntil > 0) {
      return muteClockMs < memberProfile.mutedUntil;
    }
    return true;
  }, [memberProfile?.isMuted, memberProfile?.mutedUntil, muteClockMs]);

  const founderName = useMemo(
    () => members.find((m) => m.isFounder)?.fullName || 'Founder',
    [members]
  );

  const mutedMembersForVoiceCommand = useMemo(
    () =>
      members
        .filter(
          (m) =>
            !m.isFounder &&
            m.isMuted &&
            (m.mutedUntil == null || m.mutedUntil <= 0 || muteClockMs < m.mutedUntil)
        )
        .map((m) => ({ id: m.id, fullName: m.fullName })),
    [members, muteClockMs]
  );

  const canUseBot = Boolean(
    memberProfile?.verified || memberProfile?.isFounder || memberProfile?.isAdmin
  );

  useEffect(() => {
    if ((!canUseBot || attachments.length > 0 || Boolean(attachedLocation)) && botMode) {
      setBotMode(false);
    }
  }, [attachedLocation, attachments.length, botMode, canUseBot]);

  const handleAudioAbuseDetected = useCallback(
    async (info: {
      mutedUntil?: number | null;
      muteLabel?: string;
      reason?: string;
    }) => {
      const me = memberProfileRef.current;
      if (!me || me.isFounder) return;
      try {
        await applySelfAudioMute(me.id, info);
        sendWsMessage({
          type: 'member:refresh',
          member: { ...me, isMuted: true, mutedUntil: info.mutedUntil ?? null },
        });
        showModerationNotice(
          info.reason ||
            'Abusive speech detected during voice call — you were muted for 1 hour.'
        );
      } catch {
        // Ignore duplicate mute errors
      }
    },
    [sendWsMessage, showModerationNotice]
  );

  const handleFounderVoiceUnmute = useCallback(
    async (targetId: string, targetName: string) => {
      const founder = memberProfileRef.current;
      if (!founder || !founder.isFounder) return;
      const target = membersRef.current.find((m) => m.id === targetId);
      if (!target) return;
      try {
        await performMemberAction({
          actor: founder,
          target,
          action: 'unmute',
        });
        sendWsMessage({
          type: 'call:unmute_member',
          targetId,
        });
        showInfoNotice(`${targetName} was unmuted.`);
      } catch {
        // Ignore transient unmute error
      }
    },
    [sendWsMessage, showInfoNotice]
  );

  const handleCallPingNotifications = useCallback((targetMemberId?: string) => {
    const me = memberProfileRef.current;
    if (!me) return;
    if (targetMemberId && targetMemberId !== me.id) {
      void pushNotification({
        memberId: targetMemberId,
        type: 'call',
        title: 'Call Invitation',
        message: `${me.fullName} is calling you to join the live audio call.`,
      }).catch(() => {});
    }
  }, []);

  const voiceCall = useVoiceCall({
    currentMemberId: memberProfile?.id || null,
    getIdToken,
    serverMuted: isCurrentlyMuted,
    isFounder: Boolean(memberProfile?.isFounder),
    founderName,
    mutedMembersForVoiceCommand,
    callParticipants,
    serverCallStartedAt: callStartedAt,
    sendWsMessage,
    onErrorNotice: showInfoNotice,
    onAudioAbuseDetected: handleAudioAbuseDetected,
    onFounderVoiceUnmute: handleFounderVoiceUnmute,
    onPingMember: handleCallPingNotifications,
  });

  useEffect(() => {
    handleCallSignalRef.current = voiceCall.handleCallSignal;
    forceLeaveCallRef.current = voiceCall.forceLeaveOnHostEnd;
    leaveCallRef.current = voiceCall.leaveCall;
    inCallRef.current = voiceCall.inCall;
  }, [
    voiceCall.forceLeaveOnHostEnd,
    voiceCall.handleCallSignal,
    voiceCall.inCall,
    voiceCall.leaveCall,
  ]);

  useEffect(() => {
    const myStatus = memberProfile?.availabilityStatus;
    if (!incomingCall || voiceCall.inCall || callParticipants.length === 0 || myStatus === 'dnd') {
      if (incomingCall && (voiceCall.inCall || callParticipants.length === 0 || myStatus === 'dnd')) {
        setIncomingCall(null);
      }
      return;
    }

    // Focusing mode shows visual call alert silently without intrusive ringtone audio
    if (myStatus === 'focusing') {
      return;
    }

    playIncomingRingPulse();
    let pulses = 1;
    const id = window.setInterval(() => {
      if (pulses >= 8) {
        window.clearInterval(id);
        return;
      }
      pulses += 1;
      playIncomingRingPulse();
    }, 2800);

    return () => window.clearInterval(id);
  }, [callParticipants.length, incomingCall, memberProfile?.availabilityStatus, voiceCall.inCall]);

  const trackIncomingReply = useCallback((incoming: ChatMessage) => {
    const me = memberProfileRef.current;
    if (!me || incoming.senderId === me.id) return;

    const mentionsMe = Boolean(
      me.fullName && doesTextMentionMember(incoming.content, me.fullName)
    );

    if (incoming.replyTo || mentionsMe) {
      setUnreadReplyIds((prev) =>
        prev.includes(incoming.id) ? prev : [...prev, incoming.id]
      );
    }
  }, []);

  // Automatically restore permanent Firestore profile whenever Google Auth is active
  useEffect(() => {
    if (!authReady) {
      setRestoringSession(true);
      return;
    }

    if (!firebaseUser) {
      resetCommunitySessionState();
      setRestoringSession(false);
      return;
    }

    let cancelled = false;
    setRestoringSession(true);

    const loadProfile = async () => {
      try {
        if (!auth.currentUser || auth.currentUser.uid !== firebaseUser.uid) {
          return;
        }
        const banReason = await checkBannedReason(firebaseUser.uid);
        if (cancelled) return;
        if (banReason) {
          resetCommunitySessionState();
          setGateNotice(banReason);
          return;
        }

        if (!auth.currentUser || auth.currentUser.uid !== firebaseUser.uid) {
          return;
        }
        const existing = await fetchOwnMemberAndEmail(firebaseUser.uid);
        if (cancelled) return;
        if (existing) {
          setGateNotice(null);
          setMemberProfile(existing);
        } else {
          setMemberProfile(null);
        }
      } catch {
        if (!cancelled) {
          setMemberProfile(null);
        }
      } finally {
        if (!cancelled) {
          setRestoringSession(false);
        }
      }
    };

    void loadProfile();
    return () => {
      cancelled = true;
    };
  }, [authReady, firebaseUser?.uid, resetCommunitySessionState]);

  // Firestore Real-time Subscriptions for authenticated community members
  useEffect(() => {
    if (!authReady || !firebaseUser || !memberProfile?.id || !auth.currentUser) return;

    const uid = memberProfile.id;
    messagesInitializedRef.current = false;
    knownMessageIdsRef.current.clear();
    knownMessageContentsRef.current.clear();

    const unsubOwn = subscribeOwnMember(uid, (updated) => {
      if (!updated) {
        if (!auth.currentUser || auth.currentUser.uid !== uid) {
          return;
        }
        void (async () => {
          let banMsg = 'Your account was removed from this BeepBoop community.';
          try {
            const foundBan = await checkBannedReason(uid);
            if (foundBan) banMsg = foundBan;
          } catch {
            // Keep default message
          }
          resetCommunitySessionState();
          setGateNotice(banMsg);
        })();
        return;
      }
      setMemberProfile((prev) => ({
        ...updated,
        email: prev?.email ?? firebaseUser.email ?? undefined,
      }));
    });

    const unsubMembers = subscribeMembers((list) => {
      setMembers(list);
    });

    const unsubMessages = subscribeMessages((nextMessages) => {
      setMessages(nextMessages);
      const me = memberProfileRef.current;
      if (!messagesInitializedRef.current) {
        messagesInitializedRef.current = true;
        knownMessageIdsRef.current = new Set(nextMessages.map((m) => m.id));
        const contentMap = new Map<string, string>();
        const seenBoundary = Math.max(me?.lastReadAtMs || 0, me?.joinedAt || 0);
        for (const m of nextMessages) {
          contentMap.set(m.id, m.content);
          if (
            seenBoundary > 0 &&
            m.createdAt > seenBoundary &&
            me &&
            m.senderId !== me.id &&
            doesTextMentionMember(m.content, me.fullName)
          ) {
            trackIncomingReply(m);
          }
        }
        knownMessageContentsRef.current = contentMap;
        return;
      }
      for (const m of nextMessages) {
        if (!knownMessageIdsRef.current.has(m.id)) {
          knownMessageIdsRef.current.add(m.id);
          knownMessageContentsRef.current.set(m.id, m.content);
          trackIncomingReply(m);
        } else {
          const prevContent = knownMessageContentsRef.current.get(m.id) ?? '';
          if (prevContent !== m.content) {
            knownMessageContentsRef.current.set(m.id, m.content);
            if (
              me &&
              m.senderId !== me.id &&
              me.fullName &&
              !doesTextMentionMember(prevContent, me.fullName) &&
              doesTextMentionMember(m.content, me.fullName)
            ) {
              trackIncomingReply(m);
            }
          }
        }
      }
    });

    const unsubNotifications = subscribeNotifications(uid, (list) => {
      setNotifications(list);
    });

    const unsubNameRequests = subscribeNameRequests(
      uid,
      memberProfile.isFounder,
      (list) => {
        setNameRequests(list);
      }
    );

    const unsubHidden = subscribeHiddenMessagesState(uid, (state) => {
      setHiddenState(state);
    });

    const groupUnsubs: Array<() => void> = [
      unsubOwn,
      unsubMembers,
      unsubMessages,
      unsubNotifications,
      unsubNameRequests,
      unsubHidden,
    ];

    if (memberProfile.isFounder) {
      const unsubUnbanRequests = subscribeFounderUnbanRequests((list) => {
        setUnbanRequests(list);
      });
      groupUnsubs.push(unsubUnbanRequests);
    } else {
      setUnbanRequests([]);
    }

    firestoreUnsubsRef.current.push(...groupUnsubs);

    return () => {
      firestoreUnsubsRef.current = firestoreUnsubsRef.current.filter(
        (fn) => !groupUnsubs.includes(fn)
      );
      groupUnsubs.forEach((fn) => fn());
    };
  }, [
    authReady,
    firebaseUser,
    memberProfile?.id,
    memberProfile?.isFounder,
    resetCommunitySessionState,
    trackIncomingReply,
  ]);

  // Subscribe to Community Group Code ONLY for verified profiles (enforced by Firestore Rules)
  useEffect(() => {
    if (!authReady || !firebaseUser || !memberProfile?.id || !auth.currentUser) return;
    const isVerified = Boolean(
      memberProfile.verified || memberProfile.isFounder || memberProfile.isAdmin
    );
    if (!isVerified) {
      setCommunityCode('');
      return;
    }

    const unsubInvite = subscribeCommunityInvite((code) => {
      setCommunityCode(code);
    });
    firestoreUnsubsRef.current.push(unsubInvite);

    return () => {
      firestoreUnsubsRef.current = firestoreUnsubsRef.current.filter(
        (fn) => fn !== unsubInvite
      );
      unsubInvite();
    };
  }, [
    authReady,
    firebaseUser,
    memberProfile?.id,
    memberProfile?.verified,
    memberProfile?.isFounder,
    memberProfile?.isAdmin,
  ]);

  // Keep WebSocket server informed when member's role/name/mute state changes in Firestore
  useEffect(() => {
    if (!memberProfile) return;
    sendWsMessage({ type: 'member:refresh', member: memberProfile });
  }, [
    memberProfile?.id,
    memberProfile?.fullName,
    memberProfile?.roleTitle,
    memberProfile?.verified,
    memberProfile?.isAdmin,
    memberProfile?.isMuted,
    memberProfile?.mutedUntil,
    sendWsMessage,
  ]);

  // Ephemeral WebSocket connection for online presence, typing indicators, and WebRTC voice signaling
  useEffect(() => {
    if (!authReady || !firebaseUser || !memberProfile?.id) {
      wsRef.current?.close();
      wsRef.current = null;
      return;
    }

    let disposed = false;

    const connect = async () => {
      if (disposed) return;
      const idToken = await getIdToken();
      if (!idToken || disposed || !memberProfileRef.current) return;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        const currentMember = memberProfileRef.current;
        if (!currentMember) {
          ws.close();
          return;
        }
        ws.send(
          JSON.stringify({
            type: 'auth',
            token: idToken,
            member: currentMember,
          })
        );
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(String(event.data)) as Record<string, unknown>;
          switch (data.type) {
            case 'sync': {
              if (Array.isArray(data.onlineMemberIds)) {
                setOnlineMemberIds(data.onlineMemberIds as string[]);
              }
              if (Array.isArray(data.callParticipants)) {
                setCallParticipants(data.callParticipants as CallParticipant[]);
              }
              setCallStartedAt(
                typeof data.callStartedAt === 'number' ? data.callStartedAt : null
              );
              if (Array.isArray(data.typingMembers)) {
                setTypingMembers(data.typingMembers as TypingMember[]);
              }
              break;
            }
            case 'presence:update': {
              if (Array.isArray(data.onlineMemberIds)) {
                setOnlineMemberIds(data.onlineMemberIds as string[]);
              }
              break;
            }
            case 'chat:typing': {
              if (Array.isArray(data.typingMembers)) {
                setTypingMembers(data.typingMembers as TypingMember[]);
              }
              break;
            }
            case 'call:participants': {
              if (Array.isArray(data.participants)) {
                const list = data.participants as CallParticipant[];
                setCallParticipants(list);
                if (list.length === 0) {
                  setIncomingCall(null);
                }
              }
              setCallStartedAt(
                typeof data.callStartedAt === 'number' ? data.callStartedAt : null
              );
              break;
            }
            case 'call:ring': {
              const initiatorId =
                typeof data.initiatorId === 'string' ? data.initiatorId : '';
              const initiatorName =
                typeof data.initiatorName === 'string' ? data.initiatorName : 'Member';
              const startedAt =
                typeof data.startedAt === 'number' ? data.startedAt : Date.now();
              if (
                initiatorId &&
                initiatorId !== memberProfileRef.current?.id &&
                !inCallRef.current &&
                memberProfileRef.current?.availabilityStatus !== 'dnd'
              ) {
                setIncomingCall({ initiatorId, initiatorName, startedAt });
              }
              break;
            }
            case 'call:ended': {
              setIncomingCall(null);
              setCallStartedAt(null);
              const reason = typeof data.reason === 'string' ? data.reason : '';
              const endedBy =
                typeof data.endedBy === 'string' ? data.endedBy : 'Founder';
              if (reason === 'host_ended') {
                forceLeaveCallRef.current();
                setActiveView((prev) => (prev === 'call' ? 'chat' : prev));
                showInfoNotice(`${endedBy} ended the group audio call.`);
              }
              break;
            }
            case 'call:signal': {
              const fromMemberId =
                typeof data.fromMemberId === 'string' ? data.fromMemberId : '';
              const signal = data.signal as CallSignalPayload | undefined;
              if (fromMemberId && signal) {
                void handleCallSignalRef.current(fromMemberId, signal);
              }
              break;
            }
            case 'call:record_log': {
              const eventType = data.event === 'ended' ? 'ended' : 'started';
              const logId =
                typeof data.logId === 'string' && data.logId ? data.logId : makeId();
              const actorName =
                typeof data.actorName === 'string' ? data.actorName : 'Member';
              const durationSec =
                typeof data.durationSec === 'number' ? data.durationSec : undefined;
              const participantCount =
                typeof data.participantCount === 'number'
                  ? data.participantCount
                  : undefined;

              void saveAssistantChatMessage({
                id: logId,
                senderId: '__system__',
                senderName: 'BeepBoop',
                senderRoleTitle: 'Community System',
                content:
                  eventType === 'started'
                    ? `${actorName} started a group audio call`
                    : 'Group audio call ended',
                callLog: {
                  event: eventType,
                  actorName,
                  durationSec,
                  participantCount,
                },
              }).catch(() => {});

              if (eventType === 'started') {
                const me = memberProfileRef.current;
                for (const m of membersRef.current) {
                  if (m.id !== me?.id) {
                    void pushNotification({
                      memberId: m.id,
                      type: 'call',
                      title: 'Group Audio Call Started',
                      message: `${actorName} started a group audio call in BeepBoop.`,
                    }).catch(() => {});
                  }
                }
              }
              break;
            }
            case 'call:force_mute': {
              const reason =
                typeof data.reason === 'string'
                  ? data.reason
                  : 'You were muted for call and chat.';
              showModerationNotice(reason);
              break;
            }
            case 'call:force_unmute': {
              showInfoNotice('You have been unmuted for calls and group chat.');
              break;
            }
            default:
              break;
          }
        } catch {
          // Ignore malformed WS payloads
        }
      };

      ws.onclose = (ev) => {
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        if (disposed || ev.code === 4001 || ev.code === 4002) return;
        wsReconnectRef.current = window.setTimeout(() => {
          void connect();
        }, 1800);
      };
    };

    void connect();

    return () => {
      disposed = true;
      if (wsReconnectRef.current) {
        window.clearTimeout(wsReconnectRef.current);
        wsReconnectRef.current = null;
      }
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [authReady, firebaseUser, getIdToken, memberProfile?.id, showInfoNotice, showModerationNotice]);

  const jumpToMessageById = useCallback((messageId: string) => {
    const el = document.getElementById(`msg-${messageId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    setHighlightedMessageId(messageId);
    if (highlightTimerRef.current) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedMessageId((curr) => (curr === messageId ? null : curr));
      highlightTimerRef.current = null;
    }, 3000);

    setUnreadReplyIds((prev) => prev.filter((id) => id !== messageId));
  }, []);

  const handleJumpToNextReply = useCallback(() => {
    if (unreadReplyIds.length === 0) return;
    jumpToMessageById(unreadReplyIds[0]);
  }, [jumpToMessageById, unreadReplyIds]);

  const handleJumpToLatestReply = useCallback(
    (targetMessageId: string) => {
      const replyId = latestReplyIdByTargetId[targetMessageId];
      if (replyId) {
        jumpToMessageById(replyId);
      }
    },
    [jumpToMessageById, latestReplyIdByTargetId]
  );

  useEffect(() => {
    const serverLastRead = memberProfile?.lastReadAtMs || 0;
    if (serverLastRead > lastSentReadAtRef.current) {
      lastSentReadAtRef.current = serverLastRead;
    }
  }, [memberProfile?.lastReadAtMs]);

  useEffect(() => {
    return () => {
      if (readUpdateTimerRef.current) {
        window.clearTimeout(readUpdateTimerRef.current);
        readUpdateTimerRef.current = null;
      }
    };
  }, []);

  const syncReadProgressFromViewport = useCallback(() => {
    const profile = memberProfileRef.current;
    const container = mainScrollRef.current;
    const allMsgs = messagesRef.current;
    if (!profile || !container || allMsgs.length === 0) return;
    if (activeView !== 'chat' || document.visibilityState !== 'visible') return;

    const containerRect = container.getBoundingClientRect();
    let maxVisibleTs = 0;

    const nearBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight <= 64;

    if (nearBottom && !searchQuery.trim() && !onlyReadByEveryone) {
      for (const m of allMsgs) {
        if (!m.callLog && m.createdAt > maxVisibleTs) {
          maxVisibleTs = m.createdAt;
        }
      }
    } else {
      for (const m of allMsgs) {
        if (m.callLog) continue;
        const msgEl = document.getElementById(`msg-${m.id}`);
        if (!msgEl) continue;
        const rect = msgEl.getBoundingClientRect();
        if (rect.top < containerRect.bottom - 8 && rect.bottom > containerRect.top + 8) {
          if (m.createdAt > maxVisibleTs) {
            maxVisibleTs = m.createdAt;
          }
        }
      }
    }

    const baseline = Math.max(lastSentReadAtRef.current, profile.lastReadAtMs || 0);
    if (maxVisibleTs <= baseline) return;

    if (readUpdateTimerRef.current) {
      window.clearTimeout(readUpdateTimerRef.current);
    }
    const targetMemberId = profile.id;
    const targetTs = maxVisibleTs;
    readUpdateTimerRef.current = window.setTimeout(() => {
      readUpdateTimerRef.current = null;
      const latestProfile = memberProfileRef.current;
      if (!latestProfile || latestProfile.id !== targetMemberId) return;
      const currentFloor = Math.max(
        lastSentReadAtRef.current,
        latestProfile.lastReadAtMs || 0
      );
      if (targetTs <= currentFloor) return;
      lastSentReadAtRef.current = targetTs;
      void updateMemberLastRead(targetMemberId, targetTs).catch(() => {
        // Ignore transient write errors; next scroll/message will retry cleanly
      });
    }, 650);
  }, [activeView, onlyReadByEveryone, searchQuery]);

  useEffect(() => {
    if (!memberProfile || activeView !== 'chat') return;
    const rafId = window.requestAnimationFrame(() => {
      syncReadProgressFromViewport();
    });
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        syncReadProgressFromViewport();
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [activeView, memberProfile?.id, messages, syncReadProgressFromViewport]);

  const handleChatScroll = () => {
    const el = mainScrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setIsScrolledUp(distanceFromBottom > 120);
    syncReadProgressFromViewport();
  };

  const handleAddAttachments = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const nextList: Attachment[] = [];

    for (const file of Array.from(files).slice(0, 5)) {
      const isVideo = file.type.startsWith('video/');
      const isImage = file.type.startsWith('image/');
      const isAudio = file.type.startsWith('audio/');
      const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);

      if (isVideo) {
        const durationSec = await readVideoDurationSec(file);
        if (durationSec !== null && durationSec > 300) {
          setOversizedVideoModal({
            fileName: file.name,
            durationSec: Math.round(durationSec),
          });
          continue;
        }
      }

      const maxBinaryBytes = isImage ? 6 * 1024 * 1024 : 580 * 1024;
      if (file.size > maxBinaryBytes) {
        showInfoNotice(
          isImage
            ? `${file.name} is larger than 6 MB.`
            : `${file.name} exceeds the 580 KB attachment limit for Firestore storage.`
        );
        continue;
      }

      if (isImage || isVideo || isAudio || isPdf) {
        const rawDataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.readAsDataURL(file);
        });
        if (!rawDataUrl) continue;

        const finalDataUrl = isImage
          ? await compressImageDataUrl(rawDataUrl)
          : rawDataUrl;

        if (finalDataUrl.length > 780_000) {
          showInfoNotice(`${file.name} is still too large after compression.`);
          continue;
        }

        nextList.push({
          id: makeId(),
          name: file.name,
          mimeType: isPdf
            ? 'application/pdf'
            : isImage && finalDataUrl.startsWith('data:image/jpeg')
              ? 'image/jpeg'
              : file.type || 'application/octet-stream',
          size: file.size,
          dataUrl: finalDataUrl,
          kind: isPdf ? 'text' : isVideo ? 'video' : isAudio ? 'audio' : 'image',
          ...(isAudio ? { attachmentSource: 'file' as const } : {}),
        });
      } else {
        const textContent = await file.text();
        nextList.push({
          id: makeId(),
          name: file.name,
          mimeType: file.type || 'text/plain',
          size: file.size,
          dataUrl: '',
          textContent: textContent.slice(0, 40000),
          kind: 'text',
        });
      }
    }

    if (nextList.length > 0) {
      setBotMode(false);
      setAttachments((prev) => [...prev, ...nextList].slice(0, 6));
    }
  };

  const makeReplyReference = useCallback(
    (target: ChatMessage | null): ReplyReference | undefined => {
      if (!target) return undefined;
      const attachmentKind = target.attachments?.[0]?.kind;
      return {
        id: target.id,
        senderName:
          target.role === 'assistant'
            ? target.senderName || 'BeepBoop'
            : target.senderName || 'Member',
        contentSnippet: buildReplySnippet(target),
        ...(attachmentKind ? { attachmentKind } : {}),
      };
    },
    []
  );

  const stopLocalTypingSignal = useCallback(() => {
    if (typingIdleTimerRef.current) {
      window.clearTimeout(typingIdleTimerRef.current);
      typingIdleTimerRef.current = null;
    }
    if (isLocallyTypingRef.current) {
      isLocallyTypingRef.current = false;
      sendWsMessage({ type: 'chat:typing', isTyping: false });
    }
  }, [sendWsMessage]);

  const runMrBotResponse = useCallback(
    async (params: {
      msgId: string;
      finalContent: string;
      me: MemberProfile;
      msgAttachments?: Attachment[];
      replyRef?: ReplyReference;
    }) => {
      const { msgId, finalContent, me, msgAttachments, replyRef } = params;
      const canInvokeBot = Boolean(me.verified || me.isFounder || me.isAdmin);
      if (!canInvokeBot) return;

      const idToken = await getIdToken();
      if (!idToken) return;

      const outgoingAudio = (msgAttachments || [])
        .filter(
          (att) =>
            att.kind === 'audio' && typeof att.dataUrl === 'string' && att.dataUrl.length > 0
        )
        .map((att) => ({
          name: att.name,
          mimeType: att.mimeType,
          dataUrl: att.dataUrl,
          durationSec: att.durationSec,
        }));

      const replyAudio =
        outgoingAudio.length === 0 && replyRef?.id
          ? (messagesRef.current.find((m) => m.id === replyRef.id)?.attachments || [])
              .filter(
                (att) =>
                  att.kind === 'audio' &&
                  typeof att.dataUrl === 'string' &&
                  att.dataUrl.length > 0
              )
              .map((att) => ({
                name: att.name,
                mimeType: att.mimeType,
                dataUrl: att.dataUrl,
                durationSec: att.durationSec,
              }))
          : [];

      const audioAttachments = outgoingAudio.length > 0 ? outgoingAudio : replyAudio;
      const cleanedPrompt = finalContent
        .replace(/(?:^|\s)@mrbot\b[:,\s-]*/gi, ' ')
        .trim();
      const queryText =
        cleanedPrompt ||
        (audioAttachments.length > 0
          ? ''
          : 'Give a quick overview of BeepBoop community activity right now.');
      const replySnippet =
        finalContent === '@MrBot' && outgoingAudio.length > 0
          ? '@MrBot · Voice message'
          : finalContent.slice(0, 140) ||
            (outgoingAudio.length > 0 ? '@MrBot · Voice message' : '@MrBot');

      const replyTargetMsg = replyRef?.id
        ? messagesRef.current.find((m) => m.id === replyRef.id)
        : undefined;
      const founderIdsSnapshot = new Set(
        membersRef.current.filter((m) => m.isFounder).map((m) => m.id)
      );
      const replyTarget = replyTargetMsg
        ? {
            id: replyTargetMsg.id,
            senderId: replyTargetMsg.senderId || '',
            senderName:
              replyTargetMsg.senderName ||
              (replyTargetMsg.role === 'assistant' ? 'BeepBoop' : 'Member'),
            senderIsFounder: Boolean(
              replyTargetMsg.role === 'user' &&
                replyTargetMsg.senderId &&
                founderIdsSnapshot.has(replyTargetMsg.senderId)
            ),
            role: replyTargetMsg.role,
            snippet: (replyTargetMsg.content || '').trim().slice(0, 320),
          }
        : undefined;

      sendWsMessage({ type: 'chat:bot_typing', isTyping: true });
      try {
        const snapshot = buildClientAnalyticsSnapshot({
          members: membersRef.current,
          messages: messagesRef.current,
          onlineMemberIds: onlineMemberIdsRef.current,
          callParticipants: callParticipantsRef.current,
          callStartedAt: callStartedAtRef.current,
          nameRequests: nameRequestsRef.current,
        });
        const res = await fetch('/api/mrbot', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            queryText,
            ...(audioAttachments.length > 0 ? { audioAttachments } : {}),
            ...(replyTarget ? { replyTarget } : {}),
            requester: {
              id: me.id,
              fullName: me.fullName,
              roleTitle: me.roleTitle,
              isFounder: me.isFounder,
              verified: me.verified,
              isAdmin: me.isAdmin,
            },
            snapshot,
          }),
        });
        if (res.ok) {
          const botResult = (await res.json()) as {
            reply?: string;
            chart?: BotChartData;
            actions?: MrBotAction[];
          };

          if (Array.isArray(botResult.actions) && botResult.actions.length > 0) {
            const activeFounders = new Set(
              membersRef.current.filter((m) => m.isFounder).map((m) => m.id)
            );
            const memberCopyMap = new Map(
              membersRef.current.map((m) => [m.id, { ...m }])
            );
            let actionErrors = 0;

            for (const botAction of botResult.actions) {
              if (botAction.type === 'delete_messages') {
                for (const targetMsgId of botAction.messageIds) {
                  const msgObj = messagesRef.current.find(
                    (m) => m.id === targetMsgId
                  );
                  if (
                    msgObj &&
                    msgObj.role === 'user' &&
                    msgObj.senderId &&
                    activeFounders.has(msgObj.senderId)
                  ) {
                    continue;
                  }
                  if (
                    msgObj &&
                    (msgObj.callLog || msgObj.senderId === '__system__') &&
                    !me.isFounder
                  ) {
                    continue;
                  }
                  if (
                    msgObj &&
                    msgObj.senderId === '__guard__' &&
                    !me.isFounder &&
                    !me.isAdmin
                  ) {
                    continue;
                  }
                  if (
                    msgObj &&
                    msgObj.senderId === '__mrbot__' &&
                    !me.isFounder &&
                    !me.isAdmin &&
                    !me.verified
                  ) {
                    continue;
                  }
                  try {
                    await deleteChatMessage(targetMsgId);
                  } catch {
                    actionErrors += 1;
                  }
                }
              } else if (botAction.type === 'moderate_member') {
                const targetMember = memberCopyMap.get(botAction.targetId);
                if (
                  !targetMember ||
                  targetMember.isFounder ||
                  targetMember.id === me.id
                ) {
                  continue;
                }
                try {
                  await performMemberAction({
                    actor: me,
                    target: targetMember,
                    action: botAction.action,
                    mutedUntil: botAction.mutedUntil,
                    muteLabel: botAction.muteLabel,
                  });
                  if (botAction.action === 'remove_admin') {
                    targetMember.isAdmin = false;
                    targetMember.roleTitle = 'Member';
                  } else if (botAction.action === 'make_admin') {
                    targetMember.isAdmin = true;
                    targetMember.verified = true;
                    targetMember.roleTitle = 'Community Admin';
                  } else if (botAction.action === 'verify') {
                    targetMember.verified = true;
                  } else if (botAction.action === 'unverify') {
                    targetMember.verified = false;
                  }
                  if (botAction.action === 'ban' || botAction.action === 'remove') {
                    sendWsMessage({
                      type: 'member:kicked',
                      targetId: targetMember.id,
                    });
                  } else if (botAction.action === 'mute') {
                    sendWsMessage({
                      type: 'call:mute_member',
                      targetId: targetMember.id,
                      mutedUntil: botAction.mutedUntil,
                      muteLabel: botAction.muteLabel,
                      reason:
                        botAction.reason ||
                        'Muted for call and chat by Community moderation',
                    });
                  }
                } catch {
                  actionErrors += 1;
                }
              }
            }

            if (actionErrors > 0) {
              showInfoNotice(
                'Some @MrBot actions could not be completed due to permissions.'
              );
            }
          }

          if (botResult.reply) {
            await saveAssistantChatMessage({
              id: makeId(),
              senderId: '__mrbot__',
              senderName: 'MrBot',
              senderRoleTitle: 'Verified AI Assistant',
              content: botResult.reply,
              replyTo: {
                id: msgId,
                senderName: me.fullName,
                contentSnippet: replySnippet,
              },
              chart: botResult.chart,
            });
          }
        } else {
          const errPayload = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          if (audioAttachments.length > 0 || errPayload.error) {
            showInfoNotice(
              errPayload.error ||
                'Unable to process your @MrBot request right now.'
            );
          }
        }
      } catch {
        if (audioAttachments.length > 0) {
          showInfoNotice('Unable to send your voice message to @MrBot right now.');
        }
      } finally {
        sendWsMessage({ type: 'chat:bot_typing', isTyping: false });
      }
    },
    [getIdToken, sendWsMessage, showInfoNotice]
  );

  const dispatchChatMessage = useCallback(
    async (
      content: string,
      msgAttachments?: Attachment[],
      replyRef?: ReplyReference,
      invokeBot = false,
      liveLink?: LiveLinkMetadata,
      payment?: PaymentMetadata,
      location?: LocationMetadata
    ): Promise<boolean> => {
      const me = memberProfileRef.current;
      if (!me) return false;

      if (
        me.isMuted &&
        (me.mutedUntil == null || me.mutedUntil <= 0 || Date.now() < me.mutedUntil)
      ) {
        showModerationNotice(
          me.muteLabel
            ? `You are muted (${me.muteLabel}) and cannot send messages.`
            : 'You are currently muted and cannot send messages.'
        );
        return false;
      }

      const trimmed = content.trim().slice(0, 4000);
      const mentionsMrBot = /(?:^|\s)@mrbot\b/i.test(trimmed);
      const canInvokeBot = Boolean(me.verified || me.isFounder || me.isAdmin);
      const isReplyingToMrBot = Boolean(
        replyRef?.id &&
          messagesRef.current.find(
            (m) => m.id === replyRef.id && m.senderId === '__mrbot__'
          )
      );
      const wantsBot =
        invokeBot || mentionsMrBot || (isReplyingToMrBot && canInvokeBot);

      if (wantsBot && !canInvokeBot) {
        showModerationNotice('Only verified profiles can command @MrBot.');
        return false;
      }

      const finalContent =
        invokeBot && !mentionsMrBot
          ? trimmed
            ? `@MrBot ${trimmed}`
            : '@MrBot'
          : trimmed;

      if (!finalContent && (!msgAttachments || msgAttachments.length === 0) && !payment && !location) {
        return false;
      }

      stopLocalTypingSignal();
      setIsModerating(true);

      try {
        const idToken = await getIdToken();

        if (finalContent && idToken) {
          try {
            const modRes = await fetch('/api/moderate', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${idToken}`,
              },
              body: JSON.stringify({ text: finalContent }),
            });
            if (modRes.ok) {
              const modResult = (await modRes.json()) as {
                isAbusive?: boolean;
                language?: string;
              };
              if (modResult.isAbusive) {
                const langLabel =
                  modResult.language && modResult.language !== 'Auto-detected'
                    ? ` (${modResult.language})`
                    : '';
                await saveAssistantChatMessage({
                  id: makeId(),
                  senderId: '__guard__',
                  senderName: 'BeepBoop',
                  senderRoleTitle: 'AI Safety Guard',
                  content: `Abusive language detected${langLabel} — ${me.fullName}'s message was automatically blocked to protect BeepBoop.`,
                });
                await pushNotification({
                  memberId: me.id,
                  type: 'abuse_warning',
                  title: 'Personal Moderation Warning',
                  message: `Your message was automatically blocked for abusive language${langLabel}. Please keep BeepBoop respectful.`,
                });
                showModerationNotice(
                  `Abusive language detected${langLabel} — your message was automatically blocked.`
                );
                return true;
              }
            }
          } catch {
            // Allow if moderation endpoint is temporarily unreachable
          }
        }

        const msgId = makeId();
        await saveUserChatMessage({
          id: msgId,
          sender: me,
          content: finalContent,
          attachments: msgAttachments,
          replyTo: replyRef,
          liveLink,
          payment,
          location,
        });

        if (wantsBot && canInvokeBot && idToken) {
          void runMrBotResponse({
            msgId,
            finalContent,
            me,
            msgAttachments,
            replyRef,
          });
        }

        return true;
      } catch (err) {
        showInfoNotice(
          err instanceof Error ? err.message : 'Unable to send message right now.'
        );
        return false;
      } finally {
        setIsModerating(false);
      }
    },
    [
      getIdToken,
      runMrBotResponse,
      showInfoNotice,
      showModerationNotice,
      stopLocalTypingSignal,
    ]
  );

  const handleInputChange = useCallback(
    (nextVal: string) => {
      setInput(nextVal);
      if (!memberProfileRef.current) return;

      if (!nextVal.trim()) {
        stopLocalTypingSignal();
        return;
      }

      const now = Date.now();
      if (!isLocallyTypingRef.current || now - lastTypingSentAtRef.current > 1800) {
        isLocallyTypingRef.current = true;
        lastTypingSentAtRef.current = now;
        sendWsMessage({ type: 'chat:typing', isTyping: true });
      }

      if (typingIdleTimerRef.current) {
        window.clearTimeout(typingIdleTimerRef.current);
      }
      typingIdleTimerRef.current = window.setTimeout(() => {
        stopLocalTypingSignal();
      }, 2600);
    },
    [sendWsMessage, stopLocalTypingSignal]
  );

  const sendMessage = (locArg?: LocationMetadata) => {
    const resolvedLocation = locArg ?? attachedLocation ?? undefined;
    const text = input.trim();
    if (!text && attachments.length === 0 && !resolvedLocation) return;
    if (!memberProfile || isModerating) return;

    const replyRef = makeReplyReference(replyingTo);
    const outgoingAttachments = attachments.length > 0 ? [...attachments] : undefined;
    const isUsingBot = Boolean(
      canUseBot && botMode && !outgoingAttachments?.length && !resolvedLocation
    );
    const messageContent = text;

    void dispatchChatMessage(
      messageContent,
      outgoingAttachments,
      replyRef,
      isUsingBot,
      undefined,
      undefined,
      resolvedLocation
    ).then((ok) => {
      if (ok) {
        setInput('');
        setAttachments([]);
        setAttachedLocation(null);
        setReplyingTo(null);
      }
    });
  };

  const handleSendPayment = async (
    payment: PaymentMetadata,
    recipients: MemberProfile[],
    confirmation: PaymentSenderConfirmation
  ): Promise<void> => {
    if (!memberProfile || isModerating) return;

    // Enforce strict database & gateway validation before processing any payment
    await verifyStrictPaymentDetailsAndReceivers({
      senderId: memberProfile.id,
      confirmHolderName: confirmation.accountHolderName,
      confirmUpiId: confirmation.upiId,
      confirmBankName: confirmation.bankName,
      recipients,
    });

    await recordCommunityPayment({
      sender: memberProfile,
      payment,
      recipients,
    });

    // Trigger real-time UPI Intent / App Deep Link for actual payment execution
    const recipient = recipients.find((r) => r.id === payment.recipientId);
    const recipientUpi = 'merchant@upi';
    const recipientName = payment.recipientName || recipient?.fullName || 'BeepBoop Member';
    const amount = payment.amountPerMember || payment.amount || 10;
    const note = payment.note || 'BeepBoop Community Payment';
    const upiIntentUrl = `upi://pay?pa=${encodeURIComponent(recipientUpi)}&pn=${encodeURIComponent(recipientName)}&am=${encodeURIComponent(amount)}&cu=INR&tn=${encodeURIComponent(note)}`;

    try {
      const iframe = document.createElement('iframe');
      iframe.style.display = 'none';
      iframe.src = upiIntentUrl;
      document.body.appendChild(iframe);
      setTimeout(() => {
        if (iframe.parentNode) {
          document.body.removeChild(iframe);
        }
      }, 2000);
    } catch {
      window.location.href = upiIntentUrl;
    }

    const replyRef = makeReplyReference(replyingTo);
    const ok = await dispatchChatMessage(
      '',
      undefined,
      replyRef,
      false,
      undefined,
      payment
    );
    if (ok) {
      setReplyingTo(null);
    }
  };

  const handleSendLiveLink = (liveLink: LiveLinkMetadata) => {
    if (!memberProfile || isModerating) return;
    const replyRef = makeReplyReference(replyingTo);
    void dispatchChatMessage(
      `Shared live link: ${liveLink.title} (${liveLink.url})`,
      undefined,
      replyRef,
      false,
      liveLink,
      undefined
    ).then((ok) => {
      if (ok) {
        setReplyingTo(null);
      }
    });
  };

  const cleanupVoiceRecorder = useCallback(() => {
    if (voiceTimerRef.current) {
      window.clearInterval(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
    mediaRecorderRef.current = null;
    setIsRecordingVoice(false);
    setVoiceDurationSec(0);
  }, []);

  const startVoiceRecording = async () => {
    if (
      isRecordingVoice ||
      !memberProfile ||
      (canUseBot && botMode) ||
      replyingToRef.current?.role === 'assistant'
    ) {
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      showInfoNotice('Voice recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;
      voiceChunksRef.current = [];
      voiceDiscardRef.current = false;

      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          voiceChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const shouldDiscard = voiceDiscardRef.current;
        const chunks = [...voiceChunksRef.current];
        const recordedSec = Math.max(
          1,
          Math.round((Date.now() - voiceStartedAtRef.current) / 1000)
        );
        const recMime = recorder.mimeType || 'audio/webm';
        cleanupVoiceRecorder();

        if (shouldDiscard || chunks.length === 0) return;

        const blob = new Blob(chunks, { type: recMime });
        if (blob.size > 580 * 1024) {
          showInfoNotice('Voice message is too long for database storage (limit ~580 KB).');
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result || '');
          if (!dataUrl) return;
          const activeReply = makeReplyReference(replyingToRef.current);
          const voiceAttachment: Attachment = {
            id: makeId(),
            name: `voice-message-${Date.now()}.webm`,
            mimeType: recMime,
            size: blob.size,
            dataUrl,
            durationSec: recordedSec,
            kind: 'audio',
            attachmentSource: 'voice',
          };
          void dispatchChatMessage('', [voiceAttachment], activeReply).then((ok) => {
            if (ok) setReplyingTo(null);
          });
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      voiceStartedAtRef.current = Date.now();
      setVoiceDurationSec(0);
      setIsRecordingVoice(true);

      voiceTimerRef.current = window.setInterval(() => {
        setVoiceDurationSec(
          Math.max(0, Math.floor((Date.now() - voiceStartedAtRef.current) / 1000))
        );
      }, 400);

      recorder.start();
    } catch {
      cleanupVoiceRecorder();
      showInfoNotice('Microphone permission is required to record voice messages.');
    }
  };

  const stopAndSendVoiceRecording = () => {
    const rec = mediaRecorderRef.current;
    if (!rec || rec.state === 'inactive') {
      cleanupVoiceRecorder();
      return;
    }
    voiceDiscardRef.current = false;
    rec.stop();
  };

  const cancelVoiceRecording = () => {
    const rec = mediaRecorderRef.current;
    voiceDiscardRef.current = true;
    if (!rec || rec.state === 'inactive') {
      cleanupVoiceRecorder();
      return;
    }
    rec.stop();
  };

  const canDeleteMessageGlobally = useCallback(
    (msg: ChatMessage, me: MemberProfile): boolean => {
      const isOwnMsg = msg.role === 'user' && (!msg.senderId || msg.senderId === me.id);
      if (isOwnMsg) return true;
      if (msg.role === 'assistant') {
        if (msg.senderId === '__system__') return me.isFounder;
        if (msg.senderId === '__guard__') return Boolean(me.isFounder || me.isAdmin);
        if (msg.senderId === '__mrbot__' || msg.senderName === 'MrBot') {
          return Boolean(me.isFounder || me.isAdmin || me.verified);
        }
        return me.isFounder;
      }
      return me.isFounder;
    },
    []
  );

  const applyHiddenMessagesWithUndo = useCallback(
    (nextState: HiddenMessagesState, label: string) => {
      const me = memberProfileRef.current;
      if (!me) return;
      if (undoPendingRef.current) {
        if (undoTimerRef.current) {
          window.clearInterval(undoTimerRef.current);
          undoTimerRef.current = null;
        }
        const prevPending = undoPendingRef.current;
        undoPendingRef.current = null;
        void saveHiddenMessagesState(prevPending.uid, prevPending.nextState).catch(() => {});
      }

      const previousState: HiddenMessagesState = {
        hiddenIds: [...hiddenStateRef.current.hiddenIds],
        hiddenBeforeMs: hiddenStateRef.current.hiddenBeforeMs,
      };

      setHiddenState(nextState);
      hiddenStateRef.current = nextState;
      setSelectedMessageIds([]);
      undoPendingRef.current = { uid: me.id, nextState };
      setUndoHiddenToast({
        previousState,
        nextState,
        label,
        secondsLeft: 5,
      });

      let remaining = 5;
      undoTimerRef.current = window.setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          if (undoTimerRef.current) {
            window.clearInterval(undoTimerRef.current);
            undoTimerRef.current = null;
          }
          const pending = undoPendingRef.current;
          undoPendingRef.current = null;
          setUndoHiddenToast(null);
          if (pending) {
            void saveHiddenMessagesState(pending.uid, pending.nextState).catch((err) => {
              showInfoNotice(
                err instanceof Error ? err.message : 'Unable to save deleted messages.'
              );
            });
          }
        } else {
          setUndoHiddenToast((curr) =>
            curr ? { ...curr, secondsLeft: remaining } : null
          );
        }
      }, 1000);
    },
    [showInfoNotice]
  );

  const handleUndoHiddenDelete = useCallback(() => {
    if (undoTimerRef.current) {
      window.clearInterval(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    undoPendingRef.current = null;
    setUndoHiddenToast((curr) => {
      if (curr) {
        setHiddenState(curr.previousState);
        hiddenStateRef.current = curr.previousState;
      }
      return null;
    });
  }, []);

  const handleToggleSelectMessage = useCallback((messageId: string) => {
    setSelectedMessageIds((prev) =>
      prev.includes(messageId)
        ? prev.filter((id) => id !== messageId)
        : [...prev, messageId]
    );
  }, []);

  const handleDeleteMessage = useCallback(
    (message: ChatMessage, canDeleteForEveryone: boolean) => {
      setDeleteChoiceModal({
        messageIds: [message.id],
        canDeleteForEveryone,
      });
    },
    []
  );

  const handleDeleteSelectedClick = useCallback(() => {
    const me = memberProfileRef.current;
    if (!me || selectedMessageIds.length === 0) return;
    const selectedMsgs = messagesRef.current.filter((m) =>
      selectedMessageIds.includes(m.id)
    );
    const canAllGlobally =
      selectedMsgs.length > 0 &&
      selectedMsgs.every((m) => canDeleteMessageGlobally(m, me));
    setDeleteChoiceModal({
      messageIds: [...selectedMessageIds],
      canDeleteForEveryone: canAllGlobally,
    });
  }, [canDeleteMessageGlobally, selectedMessageIds]);

  const handleConfirmDeleteForMe = useCallback(() => {
    if (!deleteChoiceModal) return;
    const ids = deleteChoiceModal.messageIds;
    setDeleteChoiceModal(null);
    const mergedIds = Array.from(
      new Set([...hiddenStateRef.current.hiddenIds, ...ids])
    ).slice(-550);
    const nextState: HiddenMessagesState = {
      hiddenIds: mergedIds,
      hiddenBeforeMs: hiddenStateRef.current.hiddenBeforeMs,
    };
    applyHiddenMessagesWithUndo(
      nextState,
      ids.length === 1
        ? 'Message deleted for you'
        : `${ids.length} messages deleted for you`
    );
  }, [applyHiddenMessagesWithUndo, deleteChoiceModal]);

  const handleConfirmDeleteForEveryone = useCallback(() => {
    if (!deleteChoiceModal || !deleteChoiceModal.canDeleteForEveryone) return;
    const ids = deleteChoiceModal.messageIds;
    setDeleteChoiceModal(null);
    setSelectedMessageIds((prev) => prev.filter((id) => !ids.includes(id)));
    void Promise.all(ids.map((id) => deleteChatMessage(id)))
      .then(() => {
        setUnreadReplyIds((prev) => prev.filter((id) => !ids.includes(id)));
      })
      .catch((err) => {
        showInfoNotice(
          err instanceof Error ? err.message : 'Unable to delete message.'
        );
      });
  }, [deleteChoiceModal, showInfoNotice]);

  const handleAllDeleteForMe = useCallback(() => {
    const maxCreatedAt = visibleMessages.reduce(
      (acc, m) => Math.max(acc, m.createdAt || 0),
      hiddenStateRef.current.hiddenBeforeMs
    );
    const zeroTsIds = visibleMessages
      .filter((m) => !m.createdAt || m.createdAt <= 0)
      .map((m) => m.id);
    const nextState: HiddenMessagesState = {
      hiddenIds: zeroTsIds.slice(-550),
      hiddenBeforeMs: maxCreatedAt,
    };
    applyHiddenMessagesWithUndo(nextState, 'All messages cleared for you');
  }, [applyHiddenMessagesWithUndo, visibleMessages]);

  const handleEditMessage = useCallback(
    (messageId: string, nextContent: string) => {
      const me = memberProfileRef.current;
      if (!me) return;
      const trimmed = nextContent.trim().slice(0, 4000);
      const target = messagesRef.current.find((m) => m.id === messageId);
      if (!target) return;

      const isVoiceOnly =
        Boolean(target.attachments?.length) &&
        target.attachments!.every((a) => a.kind === 'audio') &&
        !target.content.trim();
      if (isVoiceOnly) return;

      if (!trimmed && !(target.attachments && target.attachments.length > 0)) {
        return;
      }
      if (trimmed === target.content) return;

      void (async () => {
        try {
          const idToken = await getIdToken();
          if (trimmed && idToken) {
            const modRes = await fetch('/api/moderate', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${idToken}`,
              },
              body: JSON.stringify({ text: trimmed }),
            });
            if (modRes.ok) {
              const modResult = (await modRes.json()) as {
                isAbusive?: boolean;
                language?: string;
              };
              if (modResult.isAbusive) {
                const langLabel =
                  modResult.language && modResult.language !== 'Auto-detected'
                    ? ` (${modResult.language})`
                    : '';
                await deleteChatMessage(messageId);
                await saveAssistantChatMessage({
                  id: makeId(),
                  senderId: '__guard__',
                  senderName: 'BeepBoop',
                  senderRoleTitle: 'AI Safety Guard',
                  content: `Abusive language detected${langLabel} — ${me.fullName}'s edited message was automatically deleted.`,
                });
                await pushNotification({
                  memberId: me.id,
                  type: 'abuse_warning',
                  title: 'Personal Moderation Warning',
                  message: `Your edited message was automatically deleted for abusive language${langLabel}.`,
                });
                showModerationNotice(
                  `Abusive language detected${langLabel} — your edited message was automatically deleted.`
                );
                return;
              }
            }
          }

          await updateChatMessageContent(messageId, trimmed);

          const existingBotReplies = messagesRef.current.filter(
            (m) =>
              m.role === 'assistant' &&
              m.senderId === '__mrbot__' &&
              m.replyTo?.id === messageId
          );
          const repliedToMrBot = Boolean(
            target.replyTo?.id &&
              messagesRef.current.find(
                (m) => m.id === target.replyTo!.id && m.senderId === '__mrbot__'
              )
          );
          const mentionsBotNow = /(?:^|\s)@mrbot\b/i.test(trimmed);
          const canInvokeBot = Boolean(me.verified || me.isFounder || me.isAdmin);

          if (existingBotReplies.length > 0) {
            await Promise.allSettled(
              existingBotReplies.map((replyMsg) => deleteChatMessage(replyMsg.id))
            );
          }

          if (
            canInvokeBot &&
            (existingBotReplies.length > 0 || repliedToMrBot || mentionsBotNow)
          ) {
            void runMrBotResponse({
              msgId: messageId,
              finalContent: trimmed,
              me,
              msgAttachments: target.attachments,
              replyRef: target.replyTo,
            });
          }
        } catch (err) {
          showInfoNotice(
            err instanceof Error ? err.message : 'Unable to edit message.'
          );
        }
      })();
    },
    [getIdToken, runMrBotResponse, showInfoNotice, showModerationNotice]
  );

  const handleUpdateAvailabilityStatus = useCallback(
    async (status: AvailabilityStatus) => {
      const me = memberProfileRef.current;
      if (!me) return;
      setMemberProfile((prev) =>
        prev ? { ...prev, availabilityStatus: status } : prev
      );
      setMembers((prev) =>
        prev.map((m) => (m.id === me.id ? { ...m, availabilityStatus: status } : m))
      );
      try {
        await updateMemberAvailabilityStatus(me.id, status);
      } catch (err) {
        showInfoNotice(
          err instanceof Error ? err.message : 'Unable to update availability status.'
        );
      }
    },
    [showInfoNotice]
  );

  const handleTogglePin = useCallback(
    (msg: ChatMessage) => {
      const me = memberProfileRef.current;
      if (!me || (!me.isFounder && !me.isAdmin)) return;
      const nextPinned = !msg.pinned;
      void toggleMessagePin({
        messageId: msg.id,
        pinned: nextPinned,
        actor: me,
      })
        .then(() => {
          showInfoNotice(
            nextPinned ? 'Message pinned to the top of the chat.' : 'Message unpinned.',
            nextPinned ? 'pin' : 'unpin'
          );
        })
        .catch((err) => {
          showInfoNotice(
            err instanceof Error ? err.message : 'Unable to update pinned message.'
          );
        });
    },
    [showInfoNotice]
  );

  const handleToggleReaction = useCallback(
    (messageId: string, emoji: string) => {
      const me = memberProfileRef.current;
      if (!me) return;
      void toggleMessageReaction({
        messageId,
        emoji,
        memberId: me.id,
      }).catch((err) => {
        showInfoNotice(
          err instanceof Error ? err.message : 'Unable to update reaction.'
        );
      });
    },
    [showInfoNotice]
  );

  const handleRegenerateCode = useCallback(async () => {
    if (!memberProfile?.isFounder) return;
    try {
      const nextCode = await rotateCommunityCode({ founderUid: memberProfile.id });
      setCommunityCode(nextCode);
      showInfoNotice(`New Community Code active: ${nextCode}`);
    } catch (err) {
      showInfoNotice(
        err instanceof Error ? err.message : 'Could not generate a new Community Code.'
      );
    }
  }, [memberProfile?.id, memberProfile?.isFounder, showInfoNotice]);

  const handleLogout = useCallback(async () => {
    stopLocalTypingSignal();
    const activeUnsubs = [...firestoreUnsubsRef.current];
    firestoreUnsubsRef.current = [];
    activeUnsubs.forEach((fn) => fn());
    resetCommunitySessionState();
    setGateNotice(null);
    await signOutFirebase();
  }, [resetCommunitySessionState, signOutFirebase, stopLocalTypingSignal]);

  const handleMarkNotificationDone = useCallback(
    async (notifId: string) => {
      if (!memberProfile) return;
      try {
        await markNotificationDone(memberProfile.id, notifId);
      } catch {
        // Ignore transient update failure
      }
    },
    [memberProfile]
  );

  const handleRemoveNotification = useCallback(
    async (notifId: string) => {
      if (!memberProfile) return;
      try {
        await removeNotification(memberProfile.id, notifId);
      } catch {
        // Ignore transient deletion failure
      }
    },
    [memberProfile]
  );

  const handleResolveNameRequest = useCallback(
    async (requestId: string, decision: 'accept' | 'reject') => {
      const reqItem = nameRequestsRef.current.find((r) => r.id === requestId);
      if (!reqItem) {
        showInfoNotice('Pending request not found.');
        return;
      }
      try {
        await resolveNameChangeRequest({ request: reqItem, decision });
        showInfoNotice(
          decision === 'accept'
            ? 'Name change request accepted.'
            : 'Name change request rejected.'
        );
      } catch (err) {
        showInfoNotice(
          err instanceof Error ? err.message : 'Could not process request.'
        );
      }
    },
    [showInfoNotice]
  );

  const handleDeleteNameRequest = useCallback(
    async (requestId: string) => {
      try {
        await deleteNameChangeRequest(requestId);
        showInfoNotice('Request removed from list.');
      } catch (err) {
        showInfoNotice(
          err instanceof Error ? err.message : 'Could not delete request.'
        );
      }
    },
    [showInfoNotice]
  );

  const handleResolveUnbanRequest = useCallback(
    async (requestId: string, decision: 'accept' | 'reject') => {
      const reqItem = unbanRequestsRef.current.find((r) => r.id === requestId);
      if (!reqItem) {
        showInfoNotice('Unban request not found.');
        return;
      }
      try {
        await resolveUnbanRequest({ request: reqItem, decision });
        showInfoNotice(
          decision === 'accept'
            ? `${reqItem.applicantName} has been unbanned.`
            : 'Unban request rejected.'
        );
      } catch (err) {
        showInfoNotice(
          err instanceof Error ? err.message : 'Could not process unban request.'
        );
      }
    },
    [showInfoNotice]
  );

  const handleDeleteUnbanRequest = useCallback(
    async (requestId: string) => {
      try {
        await deleteUnbanRequest(requestId);
        showInfoNotice('Unban request removed from list.');
      } catch (err) {
        showInfoNotice(
          err instanceof Error ? err.message : 'Could not delete unban request.'
        );
      }
    },
    [showInfoNotice]
  );

  const handleMemberAction = useCallback(
    async (
      targetId: string,
      action: MemberActionType,
      durationText?: string
    ) => {
      if (!memberProfile) return;
      const target = membersRef.current.find((m) => m.id === targetId);
      if (!target) {
        showInfoNotice('Member not found.');
        return;
      }

      try {
        let mutedUntil: number | null | undefined;
        let muteLabel: string | undefined;

        if (action === 'mute') {
          const idToken = await getIdToken();
          if (idToken) {
            try {
              const parseRes = await fetch('/api/parse-mute-duration', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${idToken}`,
                },
                body: JSON.stringify({ durationText: durationText || '' }),
              });
              if (parseRes.ok) {
                const parsed = (await parseRes.json()) as {
                  mutedUntil?: number | null;
                  label?: string;
                };
                mutedUntil = parsed.mutedUntil ?? null;
                muteLabel = parsed.label || 'Until unmuted';
              }
            } catch {
              // Fallback to indefinite mute
            }
          }
        }

        await performMemberAction({
          actor: memberProfile,
          target,
          action,
          mutedUntil,
          muteLabel,
        });

        if (action === 'ban' || action === 'remove') {
          sendWsMessage({ type: 'member:kicked', targetId });
        } else if (action === 'mute') {
          sendWsMessage({
            type: 'call:mute_member',
            targetId,
            mutedUntil,
            muteLabel,
            reason: 'Muted for call and chat by Community moderation',
          });
        }

        const labelMap: Record<MemberActionType, string> = {
          verify: 'Member verified and given Community Code access.',
          unverify: 'Verification removed from member.',
          make_admin: 'Member promoted to Community Admin.',
          remove_admin: 'Admin role removed from member.',
          mute: muteLabel
            ? `Member muted (${muteLabel}).`
            : 'Member muted for call and chat.',
          unmute: 'Member unmuted for call and chat.',
          remove: 'Member removed from the community.',
          ban: 'Member permanently banned and removed.',
        };
        showInfoNotice(labelMap[action]);
      } catch (err) {
        showInfoNotice(
          err instanceof Error ? err.message : 'Could not update member.'
        );
      }
    },
    [getIdToken, memberProfile, sendWsMessage, showInfoNotice]
  );

  const handleStartOrOpenCall = useCallback(() => {
    setIncomingCall(null);
    setActiveView('call');
    if (!voiceCall.inCall && !voiceCall.isConnecting) {
      void voiceCall.joinCall();
    }
  }, [voiceCall]);

  const handleNotificationClick = useCallback(
    (notif: AppNotification) => {
      if (!notif.read) {
        void handleMarkNotificationDone(notif.id);
      }
      if (notif.type === 'name_approved') {
        setNotificationsOpen(false);
        setEditingProfile(true);
      } else if (notif.type === 'call') {
        setNotificationsOpen(false);
        handleStartOrOpenCall();
      }
    },
    [handleMarkNotificationDone, handleStartOrOpenCall]
  );

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const handleEndCall = useCallback(() => {
    voiceCall.leaveCall();
    setActiveView('chat');
  }, [voiceCall]);

  const handleEndCallForEveryone = useCallback(() => {
    voiceCall.endCallForEveryone();
    setActiveView('chat');
  }, [voiceCall]);

  const onlineInvitees = useMemo(() => {
    if (!memberProfile) return [];
    const inCallIds = new Set(callParticipants.map((p) => p.memberId));
    const onlineSet = new Set(onlineMemberIds);
    return members.filter(
      (m) =>
        m.id !== memberProfile.id &&
        onlineSet.has(m.id) &&
        !inCallIds.has(m.id)
    );
  }, [callParticipants, memberProfile, members, onlineMemberIds]);

  const activeOtherTypers = useMemo(() => {
    if (!memberProfile) return [];
    return typingMembers.filter((m) => m.memberId !== memberProfile.id);
  }, [memberProfile, typingMembers]);

  const activeTargetMember = useMemo(() => {
    if (!selectedMemberForAction) return null;
    return members.find((m) => m.id === selectedMemberForAction.id) || null;
  }, [members, selectedMemberForAction]);

  const pinnedMessages = useMemo(
    () =>
      visibleMessages
        .filter((m) => Boolean(m.pinned))
        .sort((a, b) => (b.pinnedAt || b.createdAt) - (a.pinnedAt || a.createdAt)),
    [visibleMessages]
  );

  const trimmedSearchQuery = searchQuery.trim().toLowerCase();

  const otherCommunityMembers = useMemo(
    () => (memberProfile ? members.filter((m) => m.id !== memberProfile.id) : []),
    [memberProfile, members]
  );

  const memberNames = useMemo(
    () => members.map((m) => m.fullName).filter(Boolean),
    [members]
  );

  const minOtherMemberReadAt = useMemo(() => {
    if (otherCommunityMembers.length === 0) return 0;
    let minTs = Infinity;
    for (const m of otherCommunityMembers) {
      const ts = m.lastReadAtMs || 0;
      if (ts <= 0) return 0;
      if (ts < minTs) minTs = ts;
    }
    return Number.isFinite(minTs) ? minTs : 0;
  }, [otherCommunityMembers]);

  const readByEveryoneCount = useMemo(() => {
    if (!memberProfile || minOtherMemberReadAt <= 0) return 0;
    return visibleMessages.filter(
      (m) =>
        m.role === 'user' &&
        m.senderId === memberProfile.id &&
        !m.callLog &&
        m.createdAt <= minOtherMemberReadAt
    ).length;
  }, [memberProfile, minOtherMemberReadAt, visibleMessages]);

  const displayedMessages = useMemo(() => {
    let list = visibleMessages;
    if (onlyReadByEveryone) {
      if (!memberProfile || minOtherMemberReadAt <= 0) {
        list = [];
      } else {
        list = list.filter(
          (m) =>
            m.role === 'user' &&
            m.senderId === memberProfile.id &&
            !m.callLog &&
            m.createdAt <= minOtherMemberReadAt
        );
      }
    }
    if (!trimmedSearchQuery) return list;
    return list.filter((m) => {
      if ((m.content || '').toLowerCase().includes(trimmedSearchQuery)) return true;
      if ((m.senderName || '').toLowerCase().includes(trimmedSearchQuery)) return true;
      if ((m.replyTo?.contentSnippet || '').toLowerCase().includes(trimmedSearchQuery)) {
        return true;
      }
      if (
        Array.isArray(m.attachments) &&
        m.attachments.some((att) => att.name.toLowerCase().includes(trimmedSearchQuery))
      ) {
        return true;
      }
      return false;
    });
  }, [
    memberProfile,
    messages,
    minOtherMemberReadAt,
    onlyReadByEveryone,
    trimmedSearchQuery,
  ]);

  const avatarByMemberId = useMemo(() => {
    const map: Record<string, string> = {};
    for (const m of members) {
      if (m.avatarUrl) {
        map[m.id] = m.avatarUrl;
      }
    }
    if (memberProfile?.id) {
      if (memberProfile.avatarUrl) {
        map[memberProfile.id] = memberProfile.avatarUrl;
      } else {
        delete map[memberProfile.id];
      }
    }
    return map;
  }, [members, memberProfile]);

  const readByByMessageId = useMemo(() => {
    const map: Record<string, MemberProfile[]> = {};
    if (!memberProfile || messages.length === 0) return map;

    const readableMessages = messages.filter((m) => !m.callLog);
    if (readableMessages.length === 0) return map;

    for (const reader of members) {
      if (reader.id === memberProfile.id) continue;
      const lastRead = reader.lastReadAtMs || 0;
      if (lastRead <= 0) continue;

      let furthestMsg: ChatMessage | null = null;
      for (let i = readableMessages.length - 1; i >= 0; i--) {
        const candidate = readableMessages[i];
        if (candidate.createdAt <= lastRead) {
          furthestMsg = candidate;
          break;
        }
      }

      if (furthestMsg && furthestMsg.senderId !== reader.id) {
        if (!map[furthestMsg.id]) {
          map[furthestMsg.id] = [];
        }
        map[furthestMsg.id].push(reader);
      }
    }

    return map;
  }, [memberProfile, members, messages]);

  const appContent = !memberProfile ? (
    restoringSession ? (
      <div className="min-h-screen w-screen flex items-center justify-center bg-gradient-to-br from-[#DFD3F6] via-[#D6C7F3] to-[#C9B4EE] dark:from-[#1A1030] dark:via-[#21143B] dark:to-[#140B26] text-[#210F3F] dark:text-[#F5EEFF]">
        <div className="flex flex-col items-center gap-3">
          <BeepBoopIcon
            size={44}
            variant="emblem"
            className="text-purple-700 dark:text-purple-200 animate-pulse"
          />
          <p className="text-sm font-medium text-purple-800 dark:text-purple-200">
            Restoring your BeepBoop account…
          </p>
        </div>
      </div>
    ) : (
      <div className="min-h-screen w-screen flex flex-col">
        <CommunityEntryGate
          initialProfile={null}
          initialNotice={gateNotice}
          onEntered={(member) => {
            setGateNotice(null);
            setMemberProfile(member);
          }}
        />
      </div>
    )
  ) : (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#DDD0F4] dark:bg-[#1E1336] text-[#210F3F] dark:text-[#F5EEFF] transition-colors duration-300">
      {mapsQuotaExceeded && !mapsQuotaDismissed && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm flex items-center justify-center gap-3 shrink-0">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
          <button
            type="button"
            onClick={() => setMapsQuotaDismissed(true)}
            aria-label="Dismiss Google Maps quota notice"
            className="p-1 rounded-md hover:bg-amber-200/60 text-amber-900 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Sidebar: Shareable Community Code + Live Members */}
        <Sidebar
          isOpenMobile={sidebarMobileOpen}
          onCloseMobile={() => setSidebarMobileOpen(false)}
          theme={theme}
          activeView={activeView}
          memberProfile={memberProfile}
          members={members}
          onlineMemberIds={onlineMemberIds}
          callParticipants={callParticipants}
          communityCode={communityCode}
          unreadNotificationCount={unreadNotificationCount}
          onOpenNotifications={() => {
            setActiveView('notifications');
            setSidebarMobileOpen(false);
          }}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onOpenRules={() => setActiveView('rules')}
          onEditProfile={() => setEditingProfile(true)}
          onRegenerateCode={() => void handleRegenerateCode()}
          onSelectMember={(member) => setSelectedMemberForAction(member)}
          onUpdateAvailabilityStatus={(status) => void handleUpdateAvailabilityStatus(status)}
          onLogout={() => void handleLogout()}
        />

        {/* Main Workspace */}
        <div className="flex-1 min-w-0 h-full flex flex-col relative overflow-hidden chat-pattern-backdrop">
          {/* High-quality theme-responsive architectural silk backdrop + optical scrim */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
          >
            <img
              src={theme === 'dark' ? chatBackdropDark : chatBackdropLight}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center opacity-85 dark:opacity-90 transition-opacity duration-500"
            />
            <div className="absolute inset-0 chat-backdrop-texture bg-gradient-to-b from-[#EDE6FC]/26 via-[#E4DAF9]/16 to-[#D7C7F5]/30 dark:from-[#1B1032]/28 dark:via-[#1E1336]/18 dark:to-[#140B26]/36" />
          </div>

          {/* Always-mounted remote audio mixer so audio keeps playing while chatting */}
          <VoiceCallAudioMixer
            inCall={voiceCall.inCall}
            speakerMuted={voiceCall.speakerMuted}
            remoteStreams={voiceCall.remoteStreams}
          />

          {/* Incoming Group Call Ring Overlay for online members not yet in call */}
          <IncomingCallOverlay
            incomingCall={incomingCall}
            inCall={voiceCall.inCall}
            isConnecting={voiceCall.isConnecting}
            participants={callParticipants}
            avatarByMemberId={avatarByMemberId}
            onJoin={handleStartOrOpenCall}
            onDecline={() => setIncomingCall(null)}
          />

          {activeView === 'call' ? (
            <VoiceCallPage
              inCall={voiceCall.inCall}
              isConnecting={voiceCall.isConnecting}
              isMuted={voiceCall.isMuted}
              serverMuted={isCurrentlyMuted}
              speakerMuted={voiceCall.speakerMuted}
              noiseGuard={voiceCall.noiseGuard}
              isFounder={memberProfile.isFounder}
              callElapsedSec={voiceCall.callElapsedSec}
              currentMemberId={memberProfile.id}
              communityCode={communityCode}
              participants={callParticipants}
              onlineInvitees={onlineInvitees}
              audioLevels={voiceCall.audioLevels}
              avatarByMemberId={avatarByMemberId}
              onJoinCall={() => void voiceCall.joinCall()}
              onLeaveCall={handleEndCall}
              onEndCallForEveryone={handleEndCallForEveryone}
              onBackToChat={() => setActiveView('chat')}
              onRingMember={voiceCall.ringMember}
              onToggleMute={voiceCall.toggleMute}
              onToggleSpeakerMute={voiceCall.toggleSpeakerMute}
              onToggleNoiseGuard={voiceCall.toggleNoiseGuard}
            />
          ) : (
            <>
              <header className="relative z-30 px-4 sm:px-6 py-2.5 border-b border-white/45 dark:border-purple-200/15 bg-white/24 dark:bg-[#190F30]/32 backdrop-blur-2xl backdrop-saturate-150 shadow-[0_4px_24px_-8px_rgba(91,33,182,0.14)] flex items-center justify-between gap-4 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSidebarMobileOpen(true)}
                    aria-label="Open community directory"
                    className="lg:hidden p-2 rounded-xl text-purple-900 dark:text-purple-100 hover:bg-white/35 dark:hover:bg-purple-500/20 cursor-pointer shrink-0 transition-colors"
                  >
                    <Menu className="w-4 h-4" />
                  </button>

                  <div className="flex items-center gap-2.5 min-w-0">
                    <BeepBoopIcon
                      size={34}
                      variant="emblem"
                      className="text-purple-700 dark:text-purple-200"
                    />

                    <div className="flex flex-col leading-tight min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-semibold text-sm text-[#210F3F] dark:text-white whitespace-nowrap shrink-0">
                          BeepBoop
                        </span>
                        <VerifiedBadge size={16} />
                      </div>
                      <span className="text-[11px] font-medium tracking-wide text-[#442874] dark:text-purple-200/90 whitespace-nowrap truncate">
                        Community Chat
                      </span>
                    </div>
                  </div>
                </div>

                {/* Top-Right Three-Dot Menu with Real-Time Search & Chat Options */}
                <div ref={headerMenuRef} className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setHeaderMenuOpen((open) => !open)}
                    aria-expanded={headerMenuOpen}
                    aria-haspopup="menu"
                    aria-label="Chat options and message search"
                    title="Search & chat options"
                    className={`relative inline-flex items-center justify-center w-9 h-9 rounded-xl transition-colors cursor-pointer ${
                      headerMenuOpen || Boolean(trimmedSearchQuery) || onlyReadByEveryone
                        ? 'bg-purple-700 text-white dark:bg-purple-500 shadow-xs'
                        : 'text-purple-900 dark:text-purple-100 hover:bg-white/35 dark:hover:bg-purple-500/25'
                    }`}
                  >
                    <MoreVertical className="w-4 h-4" />
                    {(Boolean(trimmedSearchQuery) || onlyReadByEveryone) && !headerMenuOpen && (
                      <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-amber-400 border border-white dark:border-[#190F30]" />
                    )}
                  </button>

                  <AnimatePresence>
                    {headerMenuOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: -6, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.96 }}
                        transition={{ duration: 0.16 }}
                        role="menu"
                        aria-label="Chat menu"
                        className="absolute right-0 top-11 w-[290px] sm:w-[320px] rounded-2xl border border-purple-400/40 dark:border-purple-300/25 bg-[#F2ECFE] dark:bg-[#271847] shadow-2xl p-3 space-y-2.5 z-50"
                      >
                        {/* Real-Time Keyword Search Bar */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-purple-800 dark:text-purple-200 px-0.5">
                            <span>Search Messages</span>
                            {trimmedSearchQuery && (
                              <span className="tabular-nums text-[10px] font-medium text-purple-700 dark:text-purple-300">
                                {displayedMessages.length} match
                                {displayedMessages.length === 1 ? '' : 'es'}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 px-2.5 py-2 rounded-xl border border-purple-400/35 dark:border-purple-300/25 bg-white/75 dark:bg-[#1B1034]">
                            <Search className="w-3.5 h-3.5 text-purple-700 dark:text-purple-300 shrink-0" />
                            <input
                              type="text"
                              autoFocus
                              value={searchQuery}
                              onChange={(e) => setSearchQuery(e.target.value)}
                              placeholder="Search messages by keyword…"
                              aria-label="Search messages by keyword"
                              className="flex-1 min-w-0 bg-transparent text-xs text-[#210F3F] dark:text-white placeholder:text-purple-700/55 dark:placeholder:text-purple-200/50 outline-none"
                            />
                            {searchQuery && (
                              <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                aria-label="Clear search"
                                className="p-0.5 rounded-md text-purple-700 dark:text-purple-300 hover:bg-purple-300/40 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="h-px bg-purple-400/25 dark:bg-purple-300/15" />

                        <div className="space-y-1">
                          <button
                            type="button"
                            role="menuitemcheckbox"
                            aria-checked={onlyReadByEveryone}
                            onClick={() => {
                              setOnlyReadByEveryone((prev) => !prev);
                              setActiveView('chat');
                              setHeaderMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                              onlyReadByEveryone
                                ? 'bg-emerald-500/20 text-emerald-950 dark:bg-emerald-500/25 dark:text-emerald-100 ring-1 ring-emerald-500/45'
                                : 'text-[#210F3F] dark:text-purple-100 hover:bg-purple-300/45 dark:hover:bg-purple-500/20'
                            }`}
                          >
                            <span className="inline-flex items-center gap-2 min-w-0">
                              <CheckCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-300 shrink-0" />
                              <span className="truncate">Read by Everyone</span>
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold tabular-nums shrink-0 ${
                                onlyReadByEveryone
                                  ? 'bg-emerald-600 text-white dark:bg-emerald-500'
                                  : 'bg-purple-500/15 text-purple-800 dark:text-purple-200'
                              }`}
                            >
                              {readByEveryoneCount}
                            </span>
                          </button>

                          {pinnedMessages.length > 0 && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setActiveView('chat');
                                setPinnedExpanded(true);
                                setHeaderMenuOpen(false);
                                jumpToMessageById(pinnedMessages[0].id);
                              }}
                              className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-[#210F3F] dark:text-purple-100 hover:bg-purple-300/45 dark:hover:bg-purple-500/20 transition-colors cursor-pointer"
                            >
                              <span className="inline-flex items-center gap-2">
                                <Pin className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300" />
                                <span>Pinned Messages</span>
                              </span>
                              <span className="px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-800 dark:text-amber-200 text-[10px] font-semibold tabular-nums">
                                {pinnedMessages.length}
                              </span>
                            </button>
                          )}

                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setHeaderMenuOpen(false);
                              setActiveView('notifications');
                            }}
                            className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-[#210F3F] dark:text-purple-100 hover:bg-purple-300/45 dark:hover:bg-purple-500/20 transition-colors cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-2">
                              <Bell className="w-3.5 h-3.5 text-purple-700 dark:text-purple-300" />
                              <span>Notifications</span>
                            </span>
                            {unreadNotificationCount > 0 && (
                              <span className="px-1.5 py-0.5 rounded-md bg-purple-700 text-white dark:bg-purple-500 text-[10px] font-semibold tabular-nums">
                                {unreadNotificationCount}
                              </span>
                            )}
                          </button>

                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setHeaderMenuOpen(false);
                              handleStartOrOpenCall();
                            }}
                            className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-[#210F3F] dark:text-purple-100 hover:bg-purple-300/45 dark:hover:bg-purple-500/20 transition-colors cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-2">
                              <Phone className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-300" />
                              <span>
                                {voiceCall.inCall
                                  ? 'Open Active Audio Call'
                                  : callParticipants.length > 0
                                    ? 'Join Live Audio Call'
                                    : 'Start Audio Call'}
                              </span>
                            </span>
                          </button>

                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setHeaderMenuOpen(false);
                              setActiveView('shared_history');
                            }}
                            className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-[#210F3F] dark:text-purple-100 hover:bg-purple-300/45 dark:hover:bg-purple-500/20 transition-colors cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-2">
                              <Layers className="w-3.5 h-3.5 text-purple-700 dark:text-purple-300" />
                              <span>Media, Files &amp; History</span>
                            </span>
                          </button>

                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setHeaderMenuOpen(false);
                              setActiveView('rules');
                            }}
                            className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-[#210F3F] dark:text-purple-100 hover:bg-purple-300/45 dark:hover:bg-purple-500/20 transition-colors cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-2">
                              <ScrollText className="w-3.5 h-3.5 text-purple-700 dark:text-purple-300" />
                              <span>Community Rules & Guidelines</span>
                            </span>
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </header>

              {/* Slim single-line call banner with quick mute/speaker controls while chatting */}
              <VoiceCallBanner
                inCall={voiceCall.inCall}
                isConnecting={voiceCall.isConnecting}
                isMuted={voiceCall.isMuted}
                serverMuted={isCurrentlyMuted}
                speakerMuted={voiceCall.speakerMuted}
                callElapsedSec={voiceCall.callElapsedSec}
                participants={callParticipants}
                onOpenCallPage={() => setActiveView('call')}
                onJoinCall={handleStartOrOpenCall}
                onToggleMute={voiceCall.toggleMute}
                onToggleSpeakerMute={voiceCall.toggleSpeakerMute}
                onLeaveCall={handleEndCall}
              />

              {activeView === 'rules' ? (
                <CommunityRulesPage
                  isFounder={memberProfile.isFounder}
                  nameRequests={nameRequests}
                  unbanRequests={unbanRequests}
                  onResolveNameRequest={handleResolveNameRequest}
                  onDeleteNameRequest={handleDeleteNameRequest}
                  onResolveUnbanRequest={handleResolveUnbanRequest}
                  onDeleteUnbanRequest={handleDeleteUnbanRequest}
                  onBackToChat={() => setActiveView('chat')}
                  onEditProfile={() => setEditingProfile(true)}
                />
              ) : activeView === 'notifications' ? (
                <NotificationsPage
                  notifications={notifications}
                  onMarkDone={(id) => void handleMarkNotificationDone(id)}
                  onRemove={(id) => void handleRemoveNotification(id)}
                  onBackToChat={() => setActiveView('chat')}
                />
              ) : activeView === 'location' ? (
                <LocationPickerPage
                  onConfirm={(loc) => {
                    setAttachedLocation(loc);
                    setBotMode(false);
                    setActiveView('chat');
                  }}
                  onBackToChat={() => setActiveView('chat')}
                />
              ) : activeView === 'location_view' && viewingLocation ? (
                <LocationViewerPage
                  location={viewingLocation}
                  onBackToChat={() => {
                    setViewingLocation(null);
                    setActiveView('chat');
                  }}
                />
              ) : activeView === 'payment' ? (
                <CommunityPaymentPage
                  members={members}
                  currentMember={memberProfile}
                  onSendPayment={handleSendPayment}
                  onOpenPaymentSetup={() => {
                    setPaymentSetupReturnView('payment');
                    setActiveView('payment_setup');
                  }}
                  onBackToChat={() => setActiveView('chat')}
                />
              ) : activeView === 'payment_setup' ? (
                <PaymentSetupPage
                  member={memberProfile}
                  onPaymentConfiguredChange={(configured, integrityHash) => {
                    setMemberProfile((prev) =>
                      prev
                        ? {
                            ...prev,
                            paymentConfigured: configured,
                            paymentVerified: configured,
                            paymentIntegrityHash: integrityHash ?? '',
                          }
                        : prev
                    );
                    setMembers((prev) =>
                      prev.map((m) =>
                        m.id === memberProfile.id
                          ? {
                              ...m,
                              paymentConfigured: configured,
                              paymentVerified: configured,
                              paymentIntegrityHash: integrityHash ?? '',
                            }
                          : m
                      )
                    );
                  }}
                  onNavigateToPayment={() => setActiveView('payment')}
                  onBack={() => setActiveView(paymentSetupReturnView)}
                />
              ) : activeView === 'shared_history' ? (
                <SharedHistoryPage
                  messages={visibleMessages}
                  callParticipants={callParticipants}
                  onBackToChat={() => setActiveView('chat')}
                  onJumpToMessage={(msgId) => {
                    setActiveView('chat');
                    window.setTimeout(() => jumpToMessageById(msgId), 80);
                  }}
                  onPreviewMedia={(att) => setPreviewMedia(att)}
                  onPreviewDocument={(att) => setPreviewAttachment(att)}
                  onViewLocation={(loc) => {
                    setViewingLocation(loc);
                    setActiveView('location_view');
                  }}
                />
              ) : (
                <>
                  {/* Multi-Select Action Bar when messages are tapped */}
                  <AnimatePresence>
                    {selectedMessageIds.length > 0 && (
                      <motion.div
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.16 }}
                        className="relative z-30 px-4 sm:px-6 py-2.5 border-b border-purple-500/35 bg-[#EDE4FC]/95 dark:bg-[#2B1B4E]/95 backdrop-blur-md shadow-sm"
                      >
                        <div className="w-full max-w-4xl mx-auto flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <button
                              type="button"
                              onClick={() => setSelectedMessageIds([])}
                              aria-label="Cancel selection"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-[#210F3F] dark:text-purple-100 hover:bg-purple-400/20 transition-colors cursor-pointer shrink-0"
                            >
                              <X className="w-4 h-4" />
                              <span>Cancel</span>
                            </button>
                            <span className="text-xs sm:text-sm font-bold text-[#130728] dark:text-white tabular-nums truncate">
                              {selectedMessageIds.length} selected
                            </span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={handleDeleteSelectedClick}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-700 text-white shadow-xs transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                            <button
                              type="button"
                              onClick={handleAllDeleteForMe}
                              title="Delete all messages from your screen only"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-red-500/45 bg-red-500/12 hover:bg-red-500/22 text-red-700 dark:text-red-200 transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>All Delete</span>
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Active Keyword Search / Read-by-Everyone Filter Indicator */}
                  {(trimmedSearchQuery || onlyReadByEveryone) && (
                    <div className="relative z-20 px-4 sm:px-6 py-2 border-b border-purple-400/25 dark:border-purple-300/15 bg-[#EFE8FD]/85 dark:bg-[#231542]/85 backdrop-blur-md flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2 min-w-0 text-[#210F3F] dark:text-purple-100">
                        {onlyReadByEveryone ? (
                          <CheckCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-300 shrink-0" />
                        ) : (
                          <Search className="w-3.5 h-3.5 text-purple-700 dark:text-purple-300 shrink-0" />
                        )}
                        <span className="truncate">
                          Showing{' '}
                          <strong className="tabular-nums">
                            {displayedMessages.length}
                          </strong>{' '}
                          {onlyReadByEveryone
                            ? `sent message${displayedMessages.length === 1 ? '' : 's'} read by everyone`
                            : `result${displayedMessages.length === 1 ? '' : 's'}`}
                          {trimmedSearchQuery ? (
                            <>
                              {' '}
                              for &ldquo;{searchQuery.trim()}&rdquo;
                            </>
                          ) : null}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setOnlyReadByEveryone(false);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-purple-800 dark:text-purple-200 hover:bg-purple-300/50 dark:hover:bg-purple-500/25 transition-colors shrink-0 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                        <span>{onlyReadByEveryone && !trimmedSearchQuery ? 'Show All' : 'Clear'}</span>
                      </button>
                    </div>
                  )}

                  {/* Pinned Messages Section at Top of Chat View */}
                  {pinnedMessages.length > 0 && (
                    <section
                      aria-label="Pinned Messages"
                      className="relative z-20 px-4 sm:px-6 py-2 border-b border-amber-500/25 bg-[#F4EEFD]/88 dark:bg-[#271847]/88 backdrop-blur-md"
                    >
                      <div className="w-full max-w-4xl mx-auto">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (pinnedMessages.length > 1) {
                                setPinnedExpanded((prev) => !prev);
                              } else {
                                jumpToMessageById(pinnedMessages[0].id);
                              }
                            }}
                            className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer group"
                          >
                            <Pin className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0" />
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300 shrink-0">
                              Pinned Messages
                              {pinnedMessages.length > 1
                                ? ` (${pinnedMessages.length})`
                                : ''}
                            </span>
                            <span className="text-xs text-[#210F3F] dark:text-purple-100 truncate">
                              {pinnedMessages[0].senderName || 'Member'}:{' '}
                              {pinnedMessages[0].content.trim() || 'Attachment'}
                            </span>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            {pinnedMessages.length === 1 &&
                              (memberProfile.isFounder || memberProfile.isAdmin) && (
                                <button
                                  type="button"
                                  onClick={() => handleTogglePin(pinnedMessages[0])}
                                  title="Unpin message"
                                  aria-label="Unpin message"
                                  className="p-1 rounded-lg text-amber-700 dark:text-amber-300 hover:bg-amber-500/15 transition-colors cursor-pointer"
                                >
                                  <PinOff className="w-3.5 h-3.5" />
                                </button>
                              )}
                            {pinnedMessages.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setPinnedExpanded((prev) => !prev)}
                                aria-label={
                                  pinnedExpanded
                                    ? 'Collapse pinned messages'
                                    : 'Expand pinned messages'
                                }
                                className="p-1 rounded-lg text-purple-800 dark:text-purple-200 hover:bg-purple-300/45 dark:hover:bg-purple-500/20 transition-colors cursor-pointer"
                              >
                                {pinnedExpanded ? (
                                  <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>

                        <AnimatePresence>
                          {pinnedExpanded && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              transition={{ duration: 0.16 }}
                              className="overflow-hidden"
                            >
                              <div className="pt-2 space-y-1.5 max-h-44 overflow-y-auto">
                                {pinnedMessages.map((pm) => (
                                  <div
                                    key={pm.id}
                                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border border-purple-400/25 dark:border-purple-300/15 bg-white/55 dark:bg-[#1E1238]/75"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => jumpToMessageById(pm.id)}
                                      className="flex-1 min-w-0 text-left cursor-pointer"
                                    >
                                      <div className="text-[11px] font-semibold text-[#210F3F] dark:text-white truncate">
                                        {pm.senderName || 'Member'}
                                        {pm.pinnedByName
                                          ? ` · Pinned by ${pm.pinnedByName}`
                                          : ''}
                                      </div>
                                      <div className="text-xs text-[#442874] dark:text-purple-200/85 truncate">
                                        {pm.content.trim() || 'Attachment'}
                                      </div>
                                    </button>
                                    {(memberProfile.isFounder ||
                                      memberProfile.isAdmin) && (
                                      <button
                                        type="button"
                                        onClick={() => handleTogglePin(pm)}
                                        aria-label="Unpin message"
                                        title="Unpin message"
                                        className="p-1 rounded-lg text-amber-700 dark:text-amber-300 hover:bg-amber-500/15 transition-colors shrink-0 cursor-pointer"
                                      >
                                        <PinOff className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </section>
                  )}

                  {/* Scrollable Chat Viewport + Floating @ Reply Tracker & Animated Arrow */}
                  <div className="relative z-10 flex-1 min-h-0 flex flex-col">
                    <main
                      ref={mainScrollRef}
                      onScroll={handleChatScroll}
                      className="flex-1 overflow-y-auto overflow-x-hidden"
                    >
                      {visibleMessages.length === 0 && activeOtherTypers.length === 0 ? (
                        <WelcomeHero memberProfile={memberProfile} />
                      ) : displayedMessages.length === 0 && (trimmedSearchQuery || onlyReadByEveryone) ? (
                        <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 py-14 text-center space-y-3">
                          <p className="text-sm font-medium text-[#210F3F] dark:text-purple-100">
                            {onlyReadByEveryone && !trimmedSearchQuery
                              ? otherCommunityMembers.length === 0
                                ? 'No other community members have joined yet to read your messages.'
                                : 'None of your sent messages have been read by everyone yet.'
                              : onlyReadByEveryone && trimmedSearchQuery
                                ? `No sent messages read by everyone match “${searchQuery.trim()}”.`
                                : `No messages match “${searchQuery.trim()}”.`}
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setSearchQuery('');
                              setOnlyReadByEveryone(false);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-purple-700 text-white hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 transition-colors cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>{onlyReadByEveryone && !trimmedSearchQuery ? 'Show all messages' : 'Reset filters'}</span>
                          </button>
                        </div>
                      ) : (
                        <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-5">
                          {displayedMessages.map((msg) => (
                            <MessageItem
                              key={msg.id}
                              message={msg}
                              currentMemberId={memberProfile.id}
                              senderAvatarUrl={
                                msg.senderId ? avatarByMemberId[msg.senderId] : undefined
                              }
                              readByMembers={readByByMessageId[msg.id]}
                              canFounderModerate={memberProfile.isFounder}
                              canAdminModerate={Boolean(
                                memberProfile.isFounder || memberProfile.isAdmin
                              )}
                              canDeleteBotMessages={Boolean(
                                memberProfile.isFounder ||
                                  memberProfile.isAdmin ||
                                  memberProfile.verified
                              )}
                              canPin={Boolean(
                                memberProfile.isFounder || memberProfile.isAdmin
                              )}
                              canUseBot={canUseBot}
                              selectionMode={selectedMessageIds.length > 0}
                              isSelected={selectedMessageIds.includes(msg.id)}
                              replyCount={replyCountByTargetId[msg.id] || 0}
                              isHighlighted={msg.id === highlightedMessageId}
                              searchQuery={trimmedSearchQuery}
                              memberNames={memberNames}
                              onToggleSelect={handleToggleSelectMessage}
                              onTogglePin={handleTogglePin}
                              onToggleReaction={handleToggleReaction}
                              onReplyMessage={(m) => {
                                if (m.role === 'assistant' && isRecordingVoice) {
                                  cancelVoiceRecording();
                                }
                                setReplyingTo(m);
                              }}
                              onJumpToMessage={jumpToMessageById}
                              onJumpToLatestReply={handleJumpToLatestReply}
                              onEditMessage={handleEditMessage}
                              onDeleteMessage={handleDeleteMessage}
                              onPreviewDocument={(att) => setPreviewAttachment(att)}
                              onPreviewMedia={(att) => setPreviewMedia(att)}
                              onViewLocation={(loc) => {
                                setViewingLocation(loc);
                                setActiveView('location_view');
                              }}
                            />
                          ))}

                          {/* Unboxed 3-bubble popping indicator directly beneath typing member's name */}
                          {activeOtherTypers.map((typer) => {
                            const isBotTyper =
                              typer.memberId === '__mrbot__' ||
                              typer.fullName === 'MrBot';
                            const typerAvatarUrl = !isBotTyper
                              ? avatarByMemberId[typer.memberId]
                              : undefined;
                            return (
                              <motion.div
                                key={typer.memberId}
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: 6 }}
                                transition={{ duration: 0.18 }}
                                className="flex items-start gap-3 w-full"
                              >
                                {isBotTyper ? (
                                  <div className="shrink-0 mt-0.5">
                                    <MrBotAvatar size={34} />
                                  </div>
                                ) : (
                                  <div
                                    className={`w-8 h-8 rounded-full overflow-hidden ${getAvatarColorClass(
                                      typer.avatarColor
                                    )} font-semibold text-xs flex items-center justify-center shrink-0 mt-0.5`}
                                  >
                                    {typerAvatarUrl ? (
                                      <img
                                        src={typerAvatarUrl}
                                        alt={typer.fullName}
                                        referrerPolicy="no-referrer"
                                        className="w-full h-full object-cover"
                                      />
                                    ) : (
                                      getFirstLetter(typer.fullName)
                                    )}
                                  </div>
                                )}

                                <div className="min-w-0 space-y-1">
                                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#210F3F] dark:text-white">
                                    <span>{typer.fullName}</span>
                                    {isBotTyper && (
                                      <VerifiedBadge variant="ai" size={15} />
                                    )}
                                  </div>

                                <div
                                  className="flex items-center gap-2.5 pt-0.5"
                                  aria-label={`${typer.fullName} is typing`}
                                >
                                  {[0, 1, 2].map((idx) => (
                                    <span
                                      key={idx}
                                      className="relative flex items-center justify-center w-2.5 h-2.5"
                                    >
                                      <span
                                        style={{ animationDelay: `${idx * 0.24}s` }}
                                        className="typing-bubble-ring absolute inset-0 rounded-full border border-purple-500/75 dark:border-purple-300/80"
                                      />
                                      <span
                                        style={{ animationDelay: `${idx * 0.24}s` }}
                                        className="typing-bubble-dot w-2.5 h-2.5 rounded-full bg-purple-600 dark:bg-purple-300"
                                      />
                                    </span>
                                  ))}
                                </div>
                                </div>
                              </motion.div>
                            );
                          })}

                          <div ref={messagesEndRef} className="h-4" />
                        </div>
                      )}
                    </main>

                    {/* Bottom-Right Floating @ Reply Counter + Circle-Free Animated Scroll-to-Bottom Arrow */}
                    {(unreadReplyIds.length > 0 || isScrolledUp) && (
                      <div className="pointer-events-none absolute bottom-3 right-4 sm:right-6 z-20 flex flex-col items-center gap-2.5">
                        {unreadReplyIds.length > 0 && (
                          <motion.button
                            type="button"
                            initial={{ opacity: 0, scale: 0.85 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.85 }}
                            onClick={handleJumpToNextReply}
                            aria-label={`Jump to unread reply (${unreadReplyIds.length} remaining)`}
                            title={`Jump to next reply (${unreadReplyIds.length})`}
                            className="pointer-events-auto relative w-11 h-11 rounded-full border border-purple-400/45 dark:border-purple-300/30 bg-[#EAE2FB] dark:bg-[#34225B] text-[#210F3F] dark:text-white shadow-lg hover:bg-purple-300/70 dark:hover:bg-[#432C75] flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <AtSign className="w-5 h-5" />
                            <span className="absolute -top-2 -right-1 min-w-[20px] h-5 px-1.5 rounded-full bg-purple-600 dark:bg-purple-400 text-white dark:text-[#190F30] text-[11px] font-bold tabular-nums flex items-center justify-center shadow-sm">
                              {unreadReplyIds.length}
                            </span>
                          </motion.button>
                        )}

                        {isScrolledUp && (
                          <motion.button
                            type="button"
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 6 }}
                            onClick={() =>
                              messagesEndRef.current?.scrollIntoView({
                                behavior: 'smooth',
                                block: 'end',
                              })
                            }
                            aria-label="Scroll to latest messages"
                            title="Scroll to bottom"
                            className="pointer-events-auto p-1.5 text-purple-800 dark:text-purple-200 hover:text-[#210F3F] dark:hover:text-white transition-colors cursor-pointer drop-shadow-[0_2px_8px_rgba(124,58,237,0.45)]"
                          >
                            <motion.div
                              animate={{ y: [0, 5, 0] }}
                              transition={{
                                duration: 1.35,
                                repeat: Infinity,
                                ease: 'easeInOut',
                              }}
                            >
                              <ArrowDown className="w-6 h-6 stroke-[2.4]" />
                            </motion.div>
                          </motion.button>
                        )}
                      </div>
                    )}
                  </div>

                  <AnimatePresence>
                    {infoNotice && (
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 8 }}
                        transition={{ duration: 0.2 }}
                        role="status"
                        className="relative z-20 w-full max-w-4xl mx-auto px-4 sm:px-6 pb-2"
                      >
                        <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-purple-400/40 dark:border-purple-300/25 bg-[#EAE2FB] dark:bg-[#312056] text-[#210F3F] dark:text-purple-100 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            {infoNotice.icon === 'pin' ? (
                              <Pin className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0" />
                            ) : infoNotice.icon === 'unpin' ? (
                              <PinOff className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0" />
                            ) : infoNotice.icon === 'phone' ? (
                              <Phone className="w-3.5 h-3.5 text-purple-700 dark:text-purple-300 shrink-0" />
                            ) : infoNotice.icon === 'key' ? (
                              <KeyRound className="w-3.5 h-3.5 text-purple-700 dark:text-purple-300 shrink-0" />
                            ) : (
                              <Info className="w-3.5 h-3.5 text-purple-700 dark:text-purple-300 shrink-0" />
                            )}
                            <span className="truncate">{infoNotice.text}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setInfoNotice(null)}
                            aria-label="Dismiss notice"
                            className="p-1 rounded-lg hover:bg-purple-400/20 transition-colors cursor-pointer shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <AnimatePresence>
                    {moderationNotice && (
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 8 }}
                        transition={{ duration: 0.2 }}
                        role="alert"
                        className="relative z-20 w-full max-w-4xl mx-auto px-4 sm:px-6 pb-2"
                      >
                        <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-red-500/40 bg-red-500/15 text-red-800 dark:text-red-200 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <BeepBoopIcon
                              size={18}
                              variant="plain"
                              className="text-red-700 dark:text-red-200"
                            />
                            <span className="inline-flex items-center gap-1 font-semibold shrink-0">
                              <span>BeepBoop</span>
                              <VerifiedBadge size={13} />
                            </span>
                            <span aria-hidden="true" className="opacity-60">
                              ·
                            </span>
                            <span className="truncate">{moderationNotice}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setModerationNotice(null)}
                            aria-label="Dismiss moderation alert"
                            className="p-1 rounded-lg hover:bg-red-500/20 transition-colors cursor-pointer shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* 5-Second Undo Toast Popup at Bottom of Chat */}
                  <AnimatePresence>
                    {undoHiddenToast && (
                      <motion.div
                        initial={{ opacity: 0, y: 12, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 12, scale: 0.97 }}
                        transition={{ duration: 0.18 }}
                        role="status"
                        className="relative z-30 w-full max-w-4xl mx-auto px-4 sm:px-6 pb-2"
                      >
                        <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl border border-purple-500/45 bg-[#21133C]/95 dark:bg-[#160B29]/95 text-white shadow-xl backdrop-blur-md">
                          <div className="flex items-center gap-2.5 min-w-0 text-xs sm:text-sm font-medium">
                            <Trash2 className="w-4 h-4 text-purple-300 shrink-0" />
                            <span className="truncate">{undoHiddenToast.label}</span>
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-purple-500/30 text-purple-100 tabular-nums shrink-0">
                              {undoHiddenToast.secondsLeft}s
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={handleUndoHiddenDelete}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-purple-500 hover:bg-purple-400 text-white transition-colors shrink-0 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Undo</span>
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Chatting Box */}
                  <Composer
                    input={input}
                    onInputChange={handleInputChange}
                    attachments={attachments}
                    onAddAttachments={handleAddAttachments}
                    onRemoveAttachment={(id) =>
                      setAttachments((prev) => prev.filter((a) => a.id !== id))
                    }
                    attachedLocation={attachedLocation}
                    onRemoveAttachedLocation={() => setAttachedLocation(null)}
                    onOpenLocationPage={() => {
                      setBotMode(false);
                      setActiveView('location');
                    }}
                    onOpenPaymentPage={() => {
                      setBotMode(false);
                      setActiveView('payment');
                    }}
                    memberNames={memberNames}
                    memberStatusByName={Object.fromEntries(
                      members
                        .filter((m) => m.id !== memberProfile.id && m.availabilityStatus)
                        .map((m) => [m.fullName.trim().toLowerCase(), m.availabilityStatus!])
                    )}
                    replyingTo={replyingTo}
                    onCancelReply={() => setReplyingTo(null)}
                    isModerating={isModerating}
                    isRecordingVoice={isRecordingVoice}
                    voiceDurationSec={voiceDurationSec}
                    onStartVoiceRecording={startVoiceRecording}
                    onStopAndSendVoiceRecording={stopAndSendVoiceRecording}
                    onCancelVoiceRecording={cancelVoiceRecording}
                    inCall={voiceCall.inCall}
                    callActive={callParticipants.length > 0}
                    isConnectingCall={voiceCall.isConnecting}
                    isMuted={isCurrentlyMuted}
                    mutedUntil={memberProfile.mutedUntil ?? null}
                    muteLabel={memberProfile.muteLabel ?? null}
                    muteReason={memberProfile.muteReason ?? null}
                    onCallClick={handleStartOrOpenCall}
                    onSend={sendMessage}
                    onPreviewDocument={(att) => setPreviewAttachment(att)}
                    onPreviewMedia={(att) => setPreviewMedia(att)}
                    canUseBot={canUseBot}
                    botMode={canUseBot && botMode}
                    onToggleBotMode={() =>
                      setBotMode((prev) => {
                        if (attachments.length > 0 || attachedLocation) {
                          return false;
                        }
                        const next = !prev;
                        if (next && isRecordingVoice) {
                          cancelVoiceRecording();
                        }
                        return next;
                      })
                    }
                  />
                </>
              )}
            </>
          )}
        </div>

        {/* Dedicated Document Previewer Modal */}
        <DocumentPreviewModal
          attachment={previewAttachment}
          onClose={() => setPreviewAttachment(null)}
        />

        {/* Fullscreen Zoomable Media Previewer Modal */}
        <MediaPreviewModal
          attachment={previewMedia}
          onClose={() => setPreviewMedia(null)}
        />

        {/* Edit Profile Modal */}
        {editingProfile && (
          <CommunityEntryGate
            initialProfile={memberProfile}
            isModal={true}
            onMemberUpdated={(updatedMember) => {
              setMemberProfile(updatedMember);
              setMembers((prev) =>
                prev.map((m) => (m.id === updatedMember.id ? updatedMember : m))
              );
            }}
            onProfileUpdated={(updatedMember) => {
              setMemberProfile(updatedMember);
              setMembers((prev) =>
                prev.map((m) => (m.id === updatedMember.id ? updatedMember : m))
              );
              setEditingProfile(false);
            }}
            onOpenPaymentSetup={() => {
              setEditingProfile(false);
              setPaymentSetupReturnView('chat');
              setActiveView('payment_setup');
            }}
            onCancel={() => setEditingProfile(false)}
          />
        )}

        {/* Notifications Modal */}
        <NotificationsModal
          isOpen={notificationsOpen}
          notifications={notifications}
          onClose={() => setNotificationsOpen(false)}
          onMarkDone={(id) => void handleMarkNotificationDone(id)}
          onRemoveNotification={(id) => void handleRemoveNotification(id)}
          onNotificationClick={handleNotificationClick}
        />

        {/* Member Moderation & Role Controls Modal */}
        <MemberActionModal
          targetMember={activeTargetMember}
          viewerProfile={memberProfile}
          onClose={() => setSelectedMemberForAction(null)}
          onAction={handleMemberAction}
        />

        {/* Delete Choice Modal: Delete for Me vs Delete for Everyone */}
        <AnimatePresence>
          {deleteChoiceModal && (
            <div
              onClick={() => setDeleteChoiceModal(null)}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#140B27]/70 backdrop-blur-xs"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 8 }}
                transition={{ duration: 0.16 }}
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-label="Delete message options"
                className="w-full max-w-sm rounded-2xl border border-purple-400/40 dark:border-purple-300/25 bg-[#F4EEFD] dark:bg-[#271847] p-5 shadow-2xl space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-red-500/15 text-red-600 dark:text-red-300 flex items-center justify-center shrink-0">
                      <Trash2 className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#130728] dark:text-white">
                        {deleteChoiceModal.messageIds.length === 1
                          ? 'Delete Message?'
                          : `Delete ${deleteChoiceModal.messageIds.length} Messages?`}
                      </h3>
                      <p className="text-xs text-[#442874] dark:text-purple-200/80">
                        Choose how you want to remove this content.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteChoiceModal(null)}
                    aria-label="Cancel delete"
                    className="p-1.5 rounded-lg text-purple-700 dark:text-purple-200 hover:bg-purple-400/20 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={handleConfirmDeleteForMe}
                    className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-purple-400/35 dark:border-purple-300/20 bg-white/80 dark:bg-[#312056] hover:border-purple-500 text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <User className="w-4 h-4 text-purple-700 dark:text-purple-300 shrink-0" />
                      <div>
                        <div className="text-xs font-bold text-[#130728] dark:text-white">
                          Delete for Me
                        </div>
                        <div className="text-[11px] text-[#442874] dark:text-purple-200/75">
                          Removes only from your account (5s Undo available)
                        </div>
                      </div>
                    </div>
                  </button>

                  {deleteChoiceModal.canDeleteForEveryone && (
                    <button
                      type="button"
                      onClick={handleConfirmDeleteForEveryone}
                      className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-red-500/40 bg-red-500/12 hover:bg-red-500/20 text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Users className="w-4 h-4 text-red-600 dark:text-red-300 shrink-0" />
                        <div>
                          <div className="text-xs font-bold text-red-700 dark:text-red-200">
                            Delete for Everyone
                          </div>
                          <div className="text-[11px] text-red-700/80 dark:text-red-200/75">
                            Permanently deletes for all community members
                          </div>
                        </div>
                      </div>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setDeleteChoiceModal(null)}
                    className="w-full py-2 rounded-xl text-xs font-semibold text-purple-800 dark:text-purple-200 hover:bg-purple-400/15 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* 5-Minute Video Duration Limit Confirmation Popup */}
        <AnimatePresence>
          {oversizedVideoModal && (
            <div
              onClick={() => setOversizedVideoModal(null)}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#140B27]/70 backdrop-blur-xs"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 8 }}
                transition={{ duration: 0.16 }}
                onClick={(e) => e.stopPropagation()}
                role="alertdialog"
                aria-modal="true"
                aria-label="Video duration exceeds 5 minute limit"
                className="w-full max-w-md rounded-2xl border border-amber-500/45 bg-[#F4EEFD] dark:bg-[#271847] p-5 shadow-2xl space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                      <Film className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#130728] dark:text-white flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0" />
                        <span>Video Exceeds 5-Minute Limit</span>
                      </h3>
                      <p className="text-xs text-[#442874] dark:text-purple-200/80 truncate mt-0.5">
                        {oversizedVideoModal.fileName} (
                        {Math.floor(oversizedVideoModal.durationSec / 60)}m{' '}
                        {oversizedVideoModal.durationSec % 60}s)
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOversizedVideoModal(null)}
                    aria-label="Close notice"
                    className="p-1.5 rounded-lg text-purple-700 dark:text-purple-200 hover:bg-purple-400/20 cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-3.5 rounded-xl border border-purple-400/30 dark:border-purple-300/20 bg-white/75 dark:bg-[#312056]/80 text-xs text-[#210F3F] dark:text-purple-100 leading-relaxed space-y-1.5">
                  <p>
                    Community chat supports direct video uploads up to{' '}
                    <strong>5 minutes (5:00)</strong> only. Videos longer than 5 minutes are not supported as direct file attachments.
                  </p>
                  <p className="text-[#442874] dark:text-purple-200/85">
                    Please share a <strong>video link</strong> (YouTube, Google Drive, etc.) directly in chat instead.
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setOversizedVideoModal(null)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-purple-700 hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 text-white transition-colors cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>OK, I&apos;ll Share a Link</span>
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );

  return (
    <ScreenshotPrivacyShield
      enabled={Boolean(memberProfile) && activeView === 'chat'}
    >
      {appContent}
    </ScreenshotPrivacyShield>
  );
}
