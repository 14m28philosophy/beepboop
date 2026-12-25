import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import {
  AlertTriangle,
  ArrowDown,
  AtSign,
  Ban,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Film,
  HelpCircle,
  Info,
  KeyRound,
  Layers,
  Link2,
  Menu,
  MessageCircle,
  MoreVertical,
  Palette,
  Phone,
  Pin,
  PinOff,
  RotateCcw,
  ScrollText,
  Search,
  ShieldCheck,
  Swords,
  Trash2,
  User,
  Users,
  Video,
  X,
} from 'lucide-react';
import chatBackdropDark from './assets/images/chat_backdrop_dark_1796303945875.jpg';
import chatBackdropLight from './assets/images/chat_backdrop_light_1796303945889.jpg';
import { CommunityEntryGate } from './components/CommunityEntryGate';
import { HelpFaqPage } from './components/HelpFaqPage';
import {
  CommunityPaymentPage,
  PaymentSenderConfirmation,
} from './components/CommunityPaymentPage';
import { CommunityRulesPage } from './components/CommunityRulesPage';
import { Composer } from './components/Composer';
import { DocumentPreviewModal } from './components/DocumentPreviewModal';
import { EditProfilePage } from './components/EditProfilePage';
import { LocationPickerPage, LocationViewerPage } from './components/LocationPickerPage';
import { MaxMediaLimitModal } from './components/MaxMediaLimitModal';
import { EphemeralMediaSession, MediaPreviewModal } from './components/MediaPreviewModal';
import { MemberActionPage } from './components/MemberActionPage';
import { MemberActionType } from './components/MemberActionModal';
import { CustomStatusLightbox } from './components/CustomStatusLightbox';
import { DirectCallModal } from './components/DirectCallModal';
import { GameVsModal } from './components/GameVsModal';
import { GameWorldModal } from './components/GameWorldModal';
import { NoteOrbitAvatar } from './components/NoteOrbitAvatar';
import { ChatThemeBackdrop } from './components/ChatThemeBackdrop';
import { ThemeGalleryPage } from './components/ThemeGalleryPage';
import {
  getChatThemeComposerPalette,
  loadSavedChatThemeId,
  saveChatThemeId,
} from './utils/chatThemes';
import { NotepadPage } from './components/NotepadPage';
import { MusicStationPage } from './components/MusicStationPage';
import { PersonalAiChatPage } from './components/PersonalAiChatPage';
import { VerifyBadgePage } from './components/VerifyBadgePage';
import { getActiveMemberNote } from './utils/statusTokenParser';
import { MessageItem } from './components/MessageItem';
import { NotificationsModal } from './components/NotificationsModal';
import { NotificationsPage } from './components/NotificationsPage';
import { OnboardingTourModal } from './components/OnboardingTourModal';
import { PaymentSetupPage } from './components/PaymentSetupPage';
import { PollCreatorModal } from './components/PollCreatorModal';
import { SharedHistoryPage } from './components/SharedHistoryPage';
import { Sidebar } from './components/Sidebar';
import { BeepBoopIcon } from './components/BeepBoopIcon';
import { BeepBoopLoader } from './components/BeepBoopLoader';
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
import { PoweredByEcoFooter } from './components/PoweredByEcoFooter';
import { queueBackgroundVoiceTranscription } from './utils/voiceTranscription';
import { doesTextMentionMember } from './utils/mentions';
import { useFirebase } from './contexts/FirebaseContext';
import {
  auth,
  extractFriendlyFirestoreMessage,
  isTransientFirestoreError,
} from './firebase';
import { getAvatarColorClass, getFirstLetter } from './data/communityProfiles';
import { resolveGameBadgeId } from './data/gameBadges';
import { CallSignalPayload, useVoiceCall } from './hooks/useVoiceCall';
import { useDirectCall } from './hooks/useDirectCall';
import {
  DEFAULT_MRBOT_CONFIG,
  applySelfAudioMute,
  checkBannedReason,
  clearDirectChatHistory,
  deleteChatMessage,
  deleteDirectMessage,
  deleteNameChangeRequest,
  deleteUnbanRequest,
  editDirectMessageContent,
  ensureDirectChatThread,
  fetchOwnMemberAndEmail,
  getDirectChatThreadId,
  makeId,
  markCommunityEphemeralViewed,
  markDirectChatSeen,
  markDirectEphemeralViewed,
  markNotificationDone,
  performMemberAction,
  pushNotification,
  recordCommunityPayment,
  removeNotification,
  resolveBotProposalOnMessage,
  resolveNameChangeRequest,
  resolveUnbanRequest,
  rotateCommunityCode,
  saveAssistantChatMessage,
  saveDirectCallLogMessage,
  saveHiddenMessagesState,
  saveUserChatMessage,
  sendDirectMessage,
  setCommunityChatState as persistCommunityChatState,
  setDirectChatBlocked,
  setDirectChatTheme,
  subscribeBotConfig,
  subscribeCommunityChatState,
  subscribeCommunityInvite,
  subscribeDirectChatMessages,
  subscribeDirectChatThread,
  subscribeFounderUnbanRequests,
  subscribeHiddenMessagesState,
  subscribeMembers,
  subscribeMessages,
  subscribeNameRequests,
  subscribeNotifications,
  subscribeOwnMember,
  subscribeUserDirectChats,
  syncPaidVerificationSubscription,
  toggleCommunityPollClosed,
  toggleDirectMessagePin,
  toggleDirectMessageReaction,
  toggleDirectPollClosed,
  toggleMessagePin,
  toggleMessageReaction,
  updateChatMessageChart,
  updateChatMessageContent,
  updateDirectGameVsScore,
  updateMemberAvailabilityStatus,
  updateMemberGameBadge,
  updateMemberGameCoins,
  updateMemberLastRead,
  updateMemberLastSeen,
  updatePendingPaymentMessageStatus,
  verifyStrictPaymentDetailsAndReceivers,
  voteCommunityPoll,
  voteDirectPoll,
} from './services/communityFirestore';
import {
  AppNotification,
  Attachment,
  AvailabilityStatus,
  BotChartData,
  BotMessageStyle,
  BotProposalData,
  CallParticipant,
  ChatMessage,
  CommunityChatState,
  DirectChatThread,
  DirectMessageDeliveryStatus,
  EphemeralMessageMetadata,
  GameVsBattleData,
  HiddenMessagesState,
  IncomingCallAlert,
  LiveLinkMetadata,
  LocationMetadata,
  MemberProfile,
  MrBotAction,
  MrBotConfig,
  NameChangeRequest,
  PaymentMetadata,
  PollMetadata,
  ReplyReference,
  TypingMember,
  UnbanRequest,
} from './types/chat';
import { playIncomingRingPulse } from './utils/callSounds';
import {
  extractVideoPosterAndDuration,
  getVideoManifestStorageKey,
  normalizeVaultEmail,
  saveVideoToLocalVault,
  uploadVideoToServer,
} from './utils/localVideoVault';

declare global {
  interface Window {
    Cashfree?: (opts: { mode: 'sandbox' | 'production' }) => {
      checkout: (opts: {
        paymentSessionId: string;
        redirectTarget?: '_modal' | '_self' | '_blank' | '_top';
      }) => Promise<{ error?: { message?: string }; paymentDetails?: unknown }>;
      subscriptionsCheckout?: (opts: {
        subsSessionId: string;
        redirectTarget?: '_modal' | '_self' | '_blank' | '_top';
      }) => Promise<{ error?: { message?: string }; subscriptionDetails?: unknown }>;
    };
  }
}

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

function buildClientAnalyticsSnapshot(params: {
  members: MemberProfile[];
  messages: ChatMessage[];
  onlineMemberIds: string[];
  callParticipants: CallParticipant[];
  callStartedAt: number | null;
  nameRequests: NameChangeRequest[];
  communityChatState?: CommunityChatState | null;
}) {
  const {
    members,
    messages,
    onlineMemberIds,
    callParticipants,
    callStartedAt,
    nameRequests,
    communityChatState,
  } = params;

  const onlineSet = new Set(onlineMemberIds);
  const callSet = new Set(callParticipants.map((p) => p.memberId));
  const now = Date.now();
  const groupLocked = Boolean(
    communityChatState?.isLocked &&
      (!communityChatState.lockedUntilMs ||
        communityChatState.lockedUntilMs <= 0 ||
        now < communityChatState.lockedUntilMs)
  );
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

  const recentCharts = messages
    .filter((m) => m.role === 'assistant' && m.senderId === '__mrbot__' && Boolean(m.chart))
    .slice(-8)
    .map((m) => ({
      messageId: m.id,
      title: m.chart!.title,
      ...(m.chart!.subtitle ? { subtitle: m.chart!.subtitle } : {}),
      ...(m.chart!.insight ? { insight: m.chart!.insight } : {}),
      type: m.chart!.type,
      ...(m.chart!.unitLabel ? { unitLabel: m.chart!.unitLabel } : {}),
      ...(m.chart!.colorTheme ? { colorTheme: m.chart!.colorTheme } : {}),
      ...(m.chart!.colors ? { colors: m.chart!.colors } : {}),
      data: m.chart!.data,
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
      groupLocked,
      groupLockLabel: groupLocked
        ? communityChatState?.lockLabel || 'Until reopened by Founder'
        : 'Open',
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
    ...(recentCharts.length > 0 ? { recentCharts } : {}),
  };
}

function getCalendarDayKey(timestampMs: number): string {
  const d = new Date(timestampMs);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function formatChatDayLabel(timestampMs: number): string {
  const target = new Date(timestampMs);
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetStart = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate()
  ).getTime();
  const diffDays = Math.round((todayStart - targetStart) / 86_400_000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return target.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(target.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
  });
}

function formatLastSeenLabel(lastSeenMs?: number): string {
  if (!lastSeenMs || lastSeenMs <= 0) return 'Offline';
  const diffMs = Math.max(0, Date.now() - lastSeenMs);
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'Last seen just now';
  if (mins < 60) return `Last seen ${mins}m ago`;
  const target = new Date(lastSeenMs);
  const now = new Date();
  const timeStr = target.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  const sameDay =
    target.getFullYear() === now.getFullYear() &&
    target.getMonth() === now.getMonth() &&
    target.getDate() === now.getDate();
  if (sameDay) return `Last seen today at ${timeStr}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    target.getFullYear() === yesterday.getFullYear() &&
    target.getMonth() === yesterday.getMonth() &&
    target.getDate() === yesterday.getDate();
  if (isYesterday) return `Last seen yesterday at ${timeStr}`;
  return `Last seen ${target.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })}`;
}

export default function App() {
  const { firebaseUser, authReady, signOutFirebase, getIdToken } = useFirebase();

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' ? 'light' : 'dark';
  });
  const [chatThemeId, setChatThemeId] = useState<string>(() => loadSavedChatThemeId());
  const [activeChatScope, setActiveChatScope] = useState<
    'community' | { type: 'dm'; peerId: string }
  >('community');
  const [userDirectThreads, setUserDirectThreads] = useState<DirectChatThread[]>([]);
  const [activeDirectThread, setActiveDirectThread] = useState<DirectChatThread | null>(null);
  const [directMessages, setDirectMessages] = useState<ChatMessage[]>([]);
  const [dmThemeOverrides, setDmThemeOverrides] = useState<Record<string, string>>({});
  const [lastSeenByMember, setLastSeenByMember] = useState<Record<string, number>>({});
  const [dmTypingByThread, setDmTypingByThread] = useState<
    Record<string, { fullName: string; memberId: string; updatedAt: number }>
  >({});
  const [dmDeliveredIds, setDmDeliveredIds] = useState<Record<string, true>>({});
  const [dmLiveSeenAtByThread, setDmLiveSeenAtByThread] = useState<Record<string, number>>({});
  const [dmUnreadByPeerId, setDmUnreadByPeerId] = useState<Record<string, number>>({});
  const [activeGameVsMessageId, setActiveGameVsMessageId] = useState<string | null>(null);

  const [restoringSession, setRestoringSession] = useState(true);
  const [memberProfile, setMemberProfile] = useState<MemberProfile | null>(null);
  const [communityCode, setCommunityCode] = useState<string>('');
  const [members, setMembers] = useState<MemberProfile[]>([]);
  const [onlineMemberIds, setOnlineMemberIds] = useState<string[]>([]);
  const [callParticipants, setCallParticipants] = useState<CallParticipant[]>([]);
  const [callStartedAt, setCallStartedAt] = useState<number | null>(null);
  const [incomingCall, setIncomingCall] = useState<IncomingCallAlert | null>(null);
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
  const [communityChatState, setCommunityChatState] =
    useState<CommunityChatState | null>(null);
  const [groupLockClockMs, setGroupLockClockMs] = useState(() => Date.now());

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [unreadReplyIds, setUnreadReplyIds] = useState<string[]>([]);

  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [attachedLocation, setAttachedLocation] = useState<LocationMetadata | null>(null);
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
  const [botConfig, setBotConfig] = useState<MrBotConfig>(() => ({
    ...DEFAULT_MRBOT_CONFIG,
  }));
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);
  const [botMode, setBotMode] = useState(false);
  const [isModerating, setIsModerating] = useState(false);

  const [inspectingCustomMember, setInspectingCustomMember] = useState<MemberProfile | null>(null);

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
    | 'edit_profile'
    | 'shared_history'
    | 'member_action'
    | 'personal_ai'
    | 'verify_badge'
    | 'notepad'
    | 'gameworld'
    | 'themes'
    | 'music'
    | 'help_faq'
  >(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      return sp.has('verify_sub_id') ? 'verify_badge' : 'chat';
    } catch {
      return 'chat';
    }
  });
  const [viewingLocation, setViewingLocation] = useState<LocationMetadata | null>(null);
  const [oneTimeMedia, setOneTimeMedia] = useState(false);
  const [dmAlienMode, setDmAlienMode] = useState(false);
  const [ephemeralNowMs, setEphemeralNowMs] = useState(() => Date.now());
  const [locallyExpiredEphemeralIds, setLocallyExpiredEphemeralIds] = useState<
    Record<string, true>
  >({});
  const [paymentSetupReturnView, setPaymentSetupReturnView] = useState<
    'chat' | 'payment' | 'edit_profile' | 'verify_badge'
  >('chat');
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFilter, setSearchFilter] = useState<
    'all' | 'media' | 'files' | 'links' | 'polls'
  >('all');
  const [activeSearchMatchIdx, setActiveSearchMatchIdx] = useState(0);
  const [onlyReadByEveryone, setOnlyReadByEveryone] = useState(false);
  const [pinnedExpanded, setPinnedExpanded] = useState(false);
  const [previewAttachment, setPreviewAttachment] = useState<Attachment | null>(null);
  const [previewMediaState, setPreviewMediaState] = useState<{
    items: Attachment[];
    index: number;
  } | null>(null);
  const [previewEphemeralSession, setPreviewEphemeralSession] =
    useState<EphemeralMediaSession | null>(null);
  const [pollModalOpen, setPollModalOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [maxMediaExceededModal, setMaxMediaExceededModal] = useState<{
    count: number;
  } | null>(null);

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
  const searchInputRef = useRef<HTMLInputElement>(null);
  const mainScrollRef = useRef<HTMLElement>(null);
  const videoUploadAbortRefs = useRef<Map<string, AbortController>>(new Map());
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
  const voiceSpeechRecRef = useRef<{ stop?: () => void; abort?: () => void } | null>(null);
  const voiceSpeechHintRef = useRef<string>('');
  const replyingToRef = useRef<ChatMessage | null>(null);
  const editingMessageRef = useRef<ChatMessage | null>(null);
  const preEditDraftRef = useRef<string>('');
  const botConfigRef = useRef<MrBotConfig>(botConfig);
  const memberProfileRef = useRef<MemberProfile | null>(null);
  const lastSyncedBadgeIdRef = useRef<string | null>(null);
  const lastSyncedGameCoinsRef = useRef<number | null>(null);
  const membersRef = useRef<MemberProfile[]>([]);
  const messagesRef = useRef<ChatMessage[]>([]);
  const onlineMemberIdsRef = useRef<string[]>([]);
  const callParticipantsRef = useRef<CallParticipant[]>([]);
  const callStartedAtRef = useRef<number | null>(null);
  const nameRequestsRef = useRef<NameChangeRequest[]>([]);
  const unbanRequestsRef = useRef<UnbanRequest[]>([]);
  const hiddenStateRef = useRef<HiddenMessagesState>({ hiddenIds: [], hiddenBeforeMs: 0 });
  const communityChatStateRef = useRef<CommunityChatState | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const undoPendingRef = useRef<{ uid: string; nextState: HiddenMessagesState } | null>(null);

  const handleCallSignalRef = useRef<
    (fromMemberId: string, signal: CallSignalPayload) => Promise<void>
  >(async () => {});
  const handleDirectCallWsRef = useRef<
    (data: Record<string, unknown>) => Promise<void>
  >(async () => {});
  const forceLeaveCallRef = useRef<() => void>(() => {});
  const leaveCallRef = useRef<() => void>(() => {});
  const inCallRef = useRef<boolean>(false);
  const activeChatScopeRef = useRef<'community' | { type: 'dm'; peerId: string }>('community');
  const activeViewRef = useRef<string>('chat');
  const directMessagesRef = useRef<ChatMessage[]>([]);
  const activeDirectThreadRef = useRef<DirectChatThread | null>(null);
  const dmReadUpdateTimerRef = useRef<number | null>(null);
  const lastSentDmReadByThreadRef = useRef<Record<string, number>>({});
  const firestoreUnsubsRef = useRef<Array<() => void>>([]);
  const themeMountedRef = useRef(false);
  const scrollSyncRafRef = useRef<number | null>(null);
  const scrollSyncTimerRef = useRef<number | null>(null);
  const lastScrollSyncAtRef = useRef<number>(0);
  const autoViewedAlienIdsRef = useRef<Set<string>>(new Set());
  const autoDeletedAlienIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    activeChatScopeRef.current = activeChatScope;
  }, [activeChatScope]);

  useEffect(() => {
    if (oneTimeMedia && !attachments.some((a) => a.kind === 'image' || a.kind === 'video')) {
      setOneTimeMedia(false);
    }
  }, [attachments, oneTimeMedia]);

  useEffect(() => {
    activeViewRef.current = activeView;
  }, [activeView]);

  useEffect(() => {
    directMessagesRef.current = directMessages;
  }, [directMessages]);

  useEffect(() => {
    activeDirectThreadRef.current = activeDirectThread;
  }, [activeDirectThread]);

  useEffect(() => {
    replyingToRef.current = replyingTo;
  }, [replyingTo]);

  useEffect(() => {
    editingMessageRef.current = editingMessage;
  }, [editingMessage]);

  useEffect(() => {
    botConfigRef.current = botConfig;
  }, [botConfig]);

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
    communityChatStateRef.current = communityChatState;
  }, [communityChatState]);

  useEffect(() => {
    const onQuota = () => {
      setMapsQuotaExceeded(true);
      setMapsQuotaDismissed(false);
    };
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (themeMountedRef.current) {
      root.classList.add('theme-switching');
    } else {
      themeMountedRef.current = true;
    }
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(THEME_STORAGE_KEY, theme);
    if (!root.classList.contains('theme-switching')) return;
    void root.offsetHeight;
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        root.classList.remove('theme-switching');
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
      root.classList.remove('theme-switching');
    };
  }, [theme]);

  const hiddenIdSet = useMemo(() => new Set(hiddenState.hiddenIds), [hiddenState.hiddenIds]);

  const activeDirectPeer = useMemo(() => {
    if (activeChatScope === 'community') return null;
    return members.find((m) => m.id === activeChatScope.peerId) || null;
  }, [activeChatScope, members]);

  const isDmScope = activeChatScope !== 'community' && Boolean(activeDirectPeer);

  const activeDirectThreadId = useMemo(() => {
    if (!memberProfile?.id || activeChatScope === 'community') return null;
    return getDirectChatThreadId(memberProfile.id, activeChatScope.peerId);
  }, [activeChatScope, memberProfile?.id]);

  const effectiveDirectThread = useMemo(() => {
    if (!activeDirectThreadId) return null;
    return (
      activeDirectThread ||
      userDirectThreads.find((t) => t.id === activeDirectThreadId) ||
      null
    );
  }, [activeDirectThread, activeDirectThreadId, userDirectThreads]);

  const activeChatThemeId = useMemo(() => {
    if (isDmScope && activeDirectThreadId && memberProfile?.id) {
      const threadTheme = effectiveDirectThread?.themeBy?.[memberProfile.id];
      if (threadTheme) return threadTheme;
      const localOverride = dmThemeOverrides[activeDirectThreadId];
      if (localOverride) return localOverride;
    }
    return chatThemeId;
  }, [
    activeDirectThreadId,
    chatThemeId,
    dmThemeOverrides,
    effectiveDirectThread,
    isDmScope,
    memberProfile?.id,
  ]);

  const composerPalette = useMemo(
    () => getChatThemeComposerPalette(activeChatThemeId, theme),
    [activeChatThemeId, theme]
  );

  const handleSelectChatTheme = useCallback(
    (nextThemeId: string) => {
      const me = memberProfileRef.current;
      const scope = activeChatScopeRef.current;
      if (scope !== 'community' && me?.id) {
        const threadId = getDirectChatThreadId(me.id, scope.peerId);
        setDmThemeOverrides((prev) => ({ ...prev, [threadId]: nextThemeId }));
        void setDirectChatTheme(threadId, me.id, scope.peerId, nextThemeId).catch(() => {});
        return;
      }
      setChatThemeId(nextThemeId);
      saveChatThemeId(nextThemeId);
    },
    []
  );

  const isPeerBlocked = useMemo(() => {
    if (!isDmScope || !memberProfile?.id || !effectiveDirectThread) return false;
    return Boolean(effectiveDirectThread.blockedBy?.[memberProfile.id]);
  }, [effectiveDirectThread, isDmScope, memberProfile?.id]);

  const isBlockedByPeer = useMemo(() => {
    if (!isDmScope || !activeDirectPeer?.id || !effectiveDirectThread) return false;
    return Boolean(effectiveDirectThread.blockedBy?.[activeDirectPeer.id]);
  }, [activeDirectPeer?.id, effectiveDirectThread, isDmScope]);

  const isDmBlocked = isPeerBlocked || isBlockedByPeer;

  const visibleMessages = useMemo(() => {
    const rawPool = isDmScope
      ? (() => {
          const clearedBefore =
            (memberProfile?.id && effectiveDirectThread?.clearedBeforeBy?.[memberProfile.id]) ||
            0;
          return directMessages.filter(
            (m) =>
              !hiddenIdSet.has(m.id) &&
              !(clearedBefore > 0 && m.createdAt > 0 && m.createdAt <= clearedBefore)
          );
        })()
      : messages.filter(
          (m) =>
            !hiddenIdSet.has(m.id) &&
            !(hiddenState.hiddenBeforeMs > 0 && m.createdAt <= hiddenState.hiddenBeforeMs)
        );

    return rawPool.map((m) => {
      if (m.ephemeral && locallyExpiredEphemeralIds[m.id]) {
        return {
          ...m,
          ephemeral: {
            ...m.ephemeral,
            openedByPeer: true,
            expiresAtMs: Math.min(m.ephemeral.expiresAtMs || 1, Date.now() - 100),
          },
        };
      }
      return m;
    });
  }, [
    directMessages,
    effectiveDirectThread,
    hiddenIdSet,
    hiddenState.hiddenBeforeMs,
    isDmScope,
    locallyExpiredEphemeralIds,
    memberProfile?.id,
    messages,
  ]);

  useEffect(() => {
    const communityIds = new Set(
      messages
        .filter(
          (m) =>
            !hiddenIdSet.has(m.id) &&
            !(hiddenState.hiddenBeforeMs > 0 && m.createdAt <= hiddenState.hiddenBeforeMs)
        )
        .map((m) => m.id)
    );
    setUnreadReplyIds((prev) => {
      const next = prev.filter((id) => communityIds.has(id));
      return next.length === prev.length ? prev : next;
    });
    const visibleIds = new Set(visibleMessages.map((m) => m.id));
    setSelectedMessageIds((prev) => {
      const next = prev.filter((id) => visibleIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [hiddenIdSet, hiddenState.hiddenBeforeMs, messages, visibleMessages]);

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

  const pendingSyncInFlightRef = useRef<Set<string>>(new Set());

  const pendingOutgoingPayments = useMemo(() => {
    if (!memberProfile?.id) return [];
    return messages.filter(
      (m) =>
        m.role === 'user' &&
        m.senderId === memberProfile.id &&
        m.payment?.status === 'pending' &&
        Boolean(m.payment?.cashfreeOrderId)
    );
  }, [memberProfile?.id, messages]);

  useEffect(() => {
    if (!memberProfile?.id || pendingOutgoingPayments.length === 0) return;
    let cancelled = false;

    const pollPendingPayments = async () => {
      const me = memberProfileRef.current;
      if (!me || cancelled) return;
      const token = await getIdToken();
      if (!token || cancelled) return;

      for (const msg of pendingOutgoingPayments) {
        if (cancelled) break;
        const p = msg.payment;
        const orderId = p?.cashfreeOrderId;
        if (!p || !orderId || pendingSyncInFlightRef.current.has(msg.id)) continue;

        pendingSyncInFlightRef.current.add(msg.id);
        try {
          const res = await fetch('/api/payments/cashfree/verify-order', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              orderId,
              isBackgroundPoll: true,
              createdAtMs: msg.createdAt,
            }),
          });
          const data = (await res.json().catch(() => ({}))) as {
            ok?: boolean;
            paid?: boolean;
            pending?: boolean;
            gatewayStatus?: 'SUCCESS' | 'PENDING' | 'USER_DROPPED' | 'FAILED';
            cfPaymentId?: string;
            paymentGroup?: string;
            error?: string;
          };

          if (cancelled) break;

          if (res.ok && data.paid && data.gatewayStatus === 'SUCCESS') {
            const won = await updatePendingPaymentMessageStatus({
              messageId: msg.id,
              status: 'completed',
              gatewayStatus: 'SUCCESS',
              cfPaymentId: data.cfPaymentId,
              paymentMode: data.paymentGroup,
            });
            if (won) {
              const resolvedRecipients = p.isAllMembers
                ? membersRef.current.filter(
                    (m) => m.id !== me.id && m.paymentConfigured
                  )
                : membersRef.current.filter((m) => m.id === p.recipientId);
              await recordCommunityPayment({
                sender: me,
                payment: {
                  ...p,
                  status: 'completed',
                  gatewayStatus: 'SUCCESS',
                  ...(data.cfPaymentId ? { cfPaymentId: data.cfPaymentId } : {}),
                  ...(data.paymentGroup ? { paymentMode: data.paymentGroup } : {}),
                },
                recipients: resolvedRecipients,
                paymentIdOverride: `cf_${orderId}`,
              });
              showInfoNotice(
                `Payment of ₹${p.amount.toLocaleString('en-IN')} succeeded and converted to green!`
              );
            }
          } else if (
            !res.ok &&
            (data.gatewayStatus === 'FAILED' || data.gatewayStatus === 'USER_DROPPED')
          ) {
            const nextStatus =
              data.gatewayStatus === 'USER_DROPPED' ? 'user_dropped' : 'failed';
            await updatePendingPaymentMessageStatus({
              messageId: msg.id,
              status: nextStatus,
              gatewayStatus: data.gatewayStatus,
              cfPaymentId: data.cfPaymentId,
              paymentMode: data.paymentGroup,
              failureReason: data.error,
            });
          }
        } catch {
          // Retry automatically on next poll tick
        } finally {
          pendingSyncInFlightRef.current.delete(msg.id);
        }
      }
    };

    void pollPendingPayments();
    const timer = window.setInterval(() => {
      void pollPendingPayments();
    }, 4500);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [getIdToken, memberProfile?.id, pendingOutgoingPayments, showInfoNotice]);

  // Background Cashfree ₹99/month Verify Badge lifecycle sync & automatic expiry removal
  const subSyncInFlightRef = useRef(false);
  useEffect(() => {
    const subId = memberProfile?.subscriptionId;
    const isSubTracked = Boolean(
      memberProfile &&
        (memberProfile.subscriptionVerified ||
          memberProfile.subscriptionStatus === 'ACTIVE' ||
          memberProfile.subscriptionStatus === 'CANCELLED')
    );
    if (!memberProfile?.id || !isSubTracked) return;

    let cancelled = false;
    const syncMemberSubscription = async () => {
      const me = memberProfileRef.current;
      const cu = auth.currentUser;
      if (!me || !cu || cu.uid !== me.id || !cu.emailVerified || cancelled || subSyncInFlightRef.current) return;

      // 1. Local expiry check when cancelled mid-cycle and paid month has finished
      if (
        me.subscriptionStatus === 'CANCELLED' &&
        me.subscriptionVerified &&
        me.subscriptionNextChargeAtMs &&
        Date.now() >= me.subscriptionNextChargeAtMs &&
        me.subscriptionId
      ) {
        subSyncInFlightRef.current = true;
        try {
          const updated = await syncPaidVerificationSubscription({
            member: me,
            subscriptionId: me.subscriptionId,
            subscriptionStatus: 'EXPIRED',
            isVerifiedActive: false,
            nextChargeAtMs: 0,
            lastChargedAtMs: 0,
            failureReason:
              'Your paid verification month has ended after cancelling autopay. Verify Badge has been removed automatically.',
          });
          if (!cancelled) {
            setMemberProfile(updated);
            setMembers((prev) =>
              prev.map((m) => (m.id === updated.id ? updated : m))
            );
            showInfoNotice(
              'Your cancelled ₹99/month paid period ended — Verify Badge removed automatically.'
            );
          }
        } catch {
          // Ignore transient network errors
        } finally {
          subSyncInFlightRef.current = false;
        }
        return;
      }

      if (!subId) return;
      subSyncInFlightRef.current = true;
      try {
        const token = await getIdToken();
        if (!token || cancelled) return;
        const res = await fetch('/api/subscriptions/cashfree/verify', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ subscriptionId: subId }),
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json().catch(() => ({}))) as {
          subscriptionStatus?: MemberProfile['subscriptionStatus'];
          isVerifiedActive?: boolean;
          shouldRevokeBadge?: boolean;
          nextChargeAtMs?: number;
          lastChargedAtMs?: number;
          failureReason?: string;
        };

        if (!cancelled && data.shouldRevokeBadge) {
          const latestMe = memberProfileRef.current;
          if (!latestMe) return;
          const updated = await syncPaidVerificationSubscription({
            member: latestMe,
            subscriptionId: subId,
            subscriptionStatus: data.subscriptionStatus || 'EXPIRED',
            isVerifiedActive: false,
            nextChargeAtMs: 0,
            lastChargedAtMs: 0,
            failureReason: data.failureReason,
          });
          if (!cancelled) {
            setMemberProfile(updated);
            setMembers((prev) =>
              prev.map((m) => (m.id === updated.id ? updated : m))
            );
            showInfoNotice(
              data.failureReason ||
                'Monthly ₹99 autopay was not renewed — Verify Badge removed automatically.'
            );
          }
        }
      } catch {
        // Retry automatically on next tick
      } finally {
        subSyncInFlightRef.current = false;
      }
    };

    void syncMemberSubscription();
    const timer = window.setInterval(() => {
      void syncMemberSubscription();
    }, 60_000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [
    getIdToken,
    memberProfile?.id,
    memberProfile?.subscriptionId,
    memberProfile?.subscriptionNextChargeAtMs,
    memberProfile?.subscriptionStatus,
    memberProfile?.subscriptionVerified,
    showInfoNotice,
  ]);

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
    setCommunityChatState(null);
    communityChatStateRef.current = null;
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
    setEditingMessage(null);
    preEditDraftRef.current = '';
    setBotConfig({ ...DEFAULT_MRBOT_CONFIG });
    setBotMode(false);
    videoUploadAbortRefs.current.forEach((ctrl) => ctrl.abort());
    videoUploadAbortRefs.current.clear();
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
    setActiveChatScope('community');
    setUserDirectThreads([]);
    setActiveDirectThread(null);
    setDirectMessages([]);
    setDmThemeOverrides({});
    setLastSeenByMember({});
    setDmTypingByThread({});
    setDmDeliveredIds({});
    setDmLiveSeenAtByThread({});
    setDmUnreadByPeerId({});
    setActiveGameVsMessageId(null);
    if (dmReadUpdateTimerRef.current) {
      window.clearTimeout(dmReadUpdateTimerRef.current);
      dmReadUpdateTimerRef.current = null;
    }
    lastSentDmReadByThreadRef.current = {};
    if (readUpdateTimerRef.current) {
      window.clearTimeout(readUpdateTimerRef.current);
      readUpdateTimerRef.current = null;
    }
    lastSentReadAtRef.current = 0;
    lastSyncedBadgeIdRef.current = null;
    lastSyncedGameCoinsRef.current = null;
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

  useEffect(() => {
    if (
      !communityChatState?.isLocked ||
      typeof communityChatState.lockedUntilMs !== 'number' ||
      communityChatState.lockedUntilMs <= 0
    ) {
      return;
    }
    setGroupLockClockMs(Date.now());
    const id = window.setInterval(() => setGroupLockClockMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [communityChatState?.isLocked, communityChatState?.lockedUntilMs]);

  const isGroupChatLocked = useMemo(() => {
    if (!communityChatState?.isLocked) return false;
    if (
      typeof communityChatState.lockedUntilMs === 'number' &&
      communityChatState.lockedUntilMs > 0
    ) {
      return groupLockClockMs < communityChatState.lockedUntilMs;
    }
    return true;
  }, [
    communityChatState?.isLocked,
    communityChatState?.lockedUntilMs,
    groupLockClockMs,
  ]);

  const isGroupChatLockedNow = useCallback((): boolean => {
    const state = communityChatStateRef.current;
    if (!state?.isLocked) return false;
    if (typeof state.lockedUntilMs === 'number' && state.lockedUntilMs > 0) {
      return Date.now() < state.lockedUntilMs;
    }
    return true;
  }, []);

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

  useEffect(() => {
    if (activeView === 'personal_ai' && memberProfile && !memberProfile.verified) {
      setActiveView('chat');
    }
  }, [activeView, memberProfile]);

  // Silently transcribe and cache recent voice messages in the background
  useEffect(() => {
    if (!memberProfile?.id || messages.length === 0) return;
    const recentVoiceAttachments = messages
      .slice(-15)
      .reverse()
      .flatMap((m) => m.attachments || [])
      .filter(
        (att) =>
          att.kind === 'audio' &&
          (att.attachmentSource === 'voice' || /^voice-message-/i.test(att.name || '')) &&
          Boolean(att.dataUrl)
      );
    if (recentVoiceAttachments.length > 0) {
      queueBackgroundVoiceTranscription(recentVoiceAttachments, getIdToken);
    }
  }, [getIdToken, memberProfile?.id, messages]);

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

  const memberById = useMemo(() => {
    const map: Record<string, MemberProfile> = {};
    for (const m of members) {
      map[m.id] = m;
    }
    if (memberProfile?.id) {
      map[memberProfile.id] = memberProfile;
    }
    return map;
  }, [members, memberProfile]);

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

  const subscriptionVerifiedByMemberId = useMemo(() => {
    const map: Record<string, boolean> = {};
    for (const m of members) {
      if (m.subscriptionVerified) {
        map[m.id] = true;
      }
    }
    if (memberProfile?.id) {
      map[memberProfile.id] = Boolean(memberProfile.subscriptionVerified);
    }
    return map;
  }, [members, memberProfile]);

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

  const directCall = useDirectCall({
    currentMember: memberProfile,
    memberById,
    sendWsMessage,
    onCallEnded: ({ peerId, peerName, mode, durationSec, wasConnected }) => {
      const me = memberProfileRef.current;
      if (!me?.id || !peerId) return;
      const threadId = getDirectChatThreadId(me.id, peerId);
      const mins = Math.floor(durationSec / 60);
      const secs = durationSec % 60;
      const durationLabel = `${mins}:${secs.toString().padStart(2, '0')}`;
      const callLabel = mode === 'video' ? 'video call' : 'audio call';
      const content = wasConnected
        ? `${me.fullName} & ${peerName} · ${callLabel} ended (${durationLabel})`
        : `${me.fullName} called (${callLabel})`;
      void saveDirectCallLogMessage({
        threadId,
        myUid: me.id,
        peerUid: peerId,
        id: makeId(),
        content,
        callLog: {
          event: 'ended',
          actorId: me.id,
          actorName: me.fullName,
          mode,
          ...(wasConnected ? { durationSec } : {}),
        },
      }).catch(() => {});
    },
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
    handleDirectCallWsRef.current = directCall.handleDirectCallWsMessage;
  }, [directCall.handleDirectCallWsMessage]);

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

  const trackIncomingReply = useCallback(
    (incoming: ChatMessage, sourceMessages?: ChatMessage[]) => {
      const me = memberProfileRef.current;
      if (!me || incoming.senderId === me.id) return;

      const mentionsMe = Boolean(
        me.fullName && doesTextMentionMember(incoming.content, me.fullName)
      );
      const pool = sourceMessages || messagesRef.current;
      const replyTargetId = incoming.replyTo?.id;
      const replyTargetMsg = replyTargetId
        ? pool.find((m) => m.id === replyTargetId)
        : undefined;
      const isReplyToMe = Boolean(
        replyTargetId &&
          (replyTargetMsg
            ? replyTargetMsg.senderId === me.id
            : incoming.replyTo?.senderName?.trim().toLowerCase() ===
              me.fullName?.trim().toLowerCase())
      );

      if (!isReplyToMe && !mentionsMe) return;

      // Telegram-style: when actively viewing Community Chat at the bottom, mark seen immediately
      const container = mainScrollRef.current;
      const isViewingCommunityAtBottom =
        activeViewRef.current === 'chat' &&
        activeChatScopeRef.current === 'community' &&
        document.visibilityState === 'visible' &&
        Boolean(container) &&
        container!.scrollHeight - container!.scrollTop - container!.clientHeight <= 120;

      if (isViewingCommunityAtBottom) return;

      setUnreadReplyIds((prev) =>
        prev.includes(incoming.id) ? prev : [...prev, incoming.id]
      );
    },
    []
  );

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

    if (memberProfileRef.current && memberProfileRef.current.id !== firebaseUser.uid) {
      resetCommunitySessionState();
    }

    let cancelled = false;
    let retryTimer: number | null = null;
    setRestoringSession(true);

    const loadProfile = async (attempt = 0) => {
      let scheduledRetry = false;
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
      } catch (err) {
        if (cancelled) return;
        if (isTransientFirestoreError(err) && attempt < 2) {
          scheduledRetry = true;
          retryTimer = window.setTimeout(() => {
            if (!cancelled) {
              void loadProfile(attempt + 1);
            }
          }, 1200 * (attempt + 1));
          return;
        }
        if (isTransientFirestoreError(err)) {
          setGateNotice(
            extractFriendlyFirestoreMessage(
              err,
              'Could not reach the server right now. Check your internet connection and try again.'
            )
          );
        }
        setMemberProfile((prev) => prev ?? null);
      } finally {
        if (!cancelled && !scheduledRetry) {
          setRestoringSession(false);
        }
      }
    };

    void loadProfile();
    return () => {
      cancelled = true;
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
      }
    };
  }, [authReady, firebaseUser?.uid, resetCommunitySessionState]);

  // Firestore Real-time Subscriptions for authenticated community members
  useEffect(() => {
    if (
      !authReady ||
      !firebaseUser ||
      !memberProfile?.id ||
      !auth.currentUser ||
      firebaseUser.uid !== memberProfile.id ||
      auth.currentUser.uid !== memberProfile.id
    ) {
      return;
    }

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
            m.senderId !== me.id
          ) {
            trackIncomingReply(m, nextMessages);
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

    const unsubChatState = subscribeCommunityChatState((state) => {
      setCommunityChatState(state);
    });

    const unsubBotConfig = subscribeBotConfig((cfg) => {
      setBotConfig(cfg);
    });

    const unsubDirectThreads = subscribeUserDirectChats(uid, (threads) => {
      setUserDirectThreads(threads);
    });

    const groupUnsubs: Array<() => void> = [
      unsubOwn,
      unsubMembers,
      unsubMessages,
      unsubNotifications,
      unsubNameRequests,
      unsubHidden,
      unsubChatState,
      unsubBotConfig,
      unsubDirectThreads,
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

  // Subscribe to active 1-on-1 DM thread document and messages
  useEffect(() => {
    if (
      !authReady ||
      !firebaseUser ||
      !memberProfile?.id ||
      !activeDirectThreadId ||
      !auth.currentUser
    ) {
      setActiveDirectThread(null);
      setDirectMessages([]);
      return;
    }

    const unsubThread = subscribeDirectChatThread(activeDirectThreadId, (thread) => {
      setActiveDirectThread(thread);
    });
    const unsubDmMsgs = subscribeDirectChatMessages(activeDirectThreadId, (list) => {
      setDirectMessages(list);
    });

    return () => {
      unsubThread();
      unsubDmMsgs();
    };
  }, [authReady, firebaseUser, memberProfile?.id, activeDirectThreadId]);

  // Persist last-seen timestamp on sign-in & when leaving/hiding the tab
  useEffect(() => {
    if (!memberProfile?.id) return;
    const uid = memberProfile.id;
    let lastUpdated = 0;
    const markSeenNow = () => {
      const now = Date.now();
      if (now - lastUpdated < 25_000) return;
      lastUpdated = now;
      void updateMemberLastSeen(uid, now).catch(() => {});
    };
    markSeenNow();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        markSeenNow();
      }
    };
    const onPageHide = () => {
      markSeenNow();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [memberProfile?.id]);

  // Clear DM unread badge counter when actively viewing a DM peer
  useEffect(() => {
    if (!memberProfile?.id) return;
    const activePeerId =
      activeView === 'chat' && activeChatScope !== 'community' ? activeChatScope.peerId : null;
    if (!activePeerId) return;
    setDmUnreadByPeerId((prev) => {
      if (!prev[activePeerId]) return prev;
      const next = { ...prev };
      delete next[activePeerId];
      return next;
    });
  }, [activeChatScope, activeView, memberProfile?.id]);

  // Auto-expire stale DM typing indicators after 3.5s
  useEffect(() => {
    const entries = Object.entries(dmTypingByThread);
    if (entries.length === 0) return;
    const timer = window.setInterval(() => {
      const cutoff = Date.now() - 3600;
      setDmTypingByThread((prev) => {
        let changed = false;
        const next: Record<string, { fullName: string; memberId: string; updatedAt: number }> = {};
        for (const [k, v] of Object.entries(prev)) {
          if (v.updatedAt >= cutoff) {
            next[k] = v;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 1500);
    return () => window.clearInterval(timer);
  }, [dmTypingByThread]);

  // Mark DM messages seen in real time when active DM chat is visible
  useEffect(() => {
    const me = memberProfile;
    if (!me?.id || !isDmScope || !activeDirectPeer || !activeDirectThreadId) return;
    if (activeView !== 'chat') return;

    const triggerSeenSync = () => {
      if (document.visibilityState !== 'visible') return;
      const peerMsgs = directMessages.filter(
        (m) => m.senderId === activeDirectPeer.id && !m.callLog && m.createdAt > 0
      );
      if (peerMsgs.length === 0) return;
      const latestPeerTs = peerMsgs.reduce((acc, m) => Math.max(acc, m.createdAt), 0);
      if (!latestPeerTs) return;
      const alreadyRead = Math.max(
        effectiveDirectThread?.lastReadAtMsBy?.[me.id] || 0,
        lastSentDmReadByThreadRef.current[activeDirectThreadId] || 0
      );
      if (latestPeerTs <= alreadyRead) return;

      lastSentDmReadByThreadRef.current[activeDirectThreadId] = latestPeerTs;
      if (dmReadUpdateTimerRef.current) {
        window.clearTimeout(dmReadUpdateTimerRef.current);
      }
      const targetThreadId = activeDirectThreadId;
      const targetPeerId = activeDirectPeer.id;
      const targetMeId = me.id;
      dmReadUpdateTimerRef.current = window.setTimeout(() => {
        dmReadUpdateTimerRef.current = null;
        void markDirectChatSeen(targetThreadId, targetMeId, targetPeerId, latestPeerTs).catch(() => {});
        sendWsMessage({
          type: 'dm:seen',
          toMemberId: targetPeerId,
          threadId: targetThreadId,
          lastReadAtMs: latestPeerTs,
        });
      }, 250);
    };

    triggerSeenSync();
    window.addEventListener('focus', triggerSeenSync);
    document.addEventListener('visibilitychange', triggerSeenSync);
    return () => {
      window.removeEventListener('focus', triggerSeenSync);
      document.removeEventListener('visibilitychange', triggerSeenSync);
    };
  }, [
    activeDirectPeer,
    activeDirectThreadId,
    activeView,
    directMessages,
    effectiveDirectThread?.lastReadAtMsBy,
    isDmScope,
    memberProfile,
    sendWsMessage,
  ]);

  // DM Alien Mode: auto-mark peer's unread Alien messages as seen to start reading TTL
  useEffect(() => {
    const me = memberProfile;
    if (!me?.id || !isDmScope || !activeDirectPeer || !activeDirectThreadId) return;
    if (activeView !== 'chat') return;

    const triggerAlienSeen = () => {
      if (document.visibilityState !== 'visible') return;
      for (const m of directMessages) {
        if (
          m.senderId === activeDirectPeer.id &&
          m.ephemeral?.mode === 'message' &&
          !m.ephemeral.openedByPeer &&
          !autoViewedAlienIdsRef.current.has(m.id)
        ) {
          autoViewedAlienIdsRef.current.add(m.id);
          void markDirectEphemeralViewed({
            threadId: activeDirectThreadId,
            messageId: m.id,
            myUid: me.id,
          }).then((res) => {
            if (!res) {
              autoViewedAlienIdsRef.current.delete(m.id);
            }
          });
        }
      }
    };

    triggerAlienSeen();
    window.addEventListener('focus', triggerAlienSeen);
    document.addEventListener('visibilitychange', triggerAlienSeen);
    return () => {
      window.removeEventListener('focus', triggerAlienSeen);
      document.removeEventListener('visibilitychange', triggerAlienSeen);
    };
  }, [activeDirectPeer, activeDirectThreadId, activeView, directMessages, isDmScope, memberProfile]);

  // Shared ticker only while any visible message has an active ephemeral countdown
  useEffect(() => {
    const hasActiveCountdown = visibleMessages.some((m) =>
      Boolean(m.ephemeral?.expiresAtMs && !locallyExpiredEphemeralIds[m.id])
    );
    if (!hasActiveCountdown) return;
    setEphemeralNowMs(Date.now());
    const id = window.setInterval(() => {
      setEphemeralNowMs(Date.now());
    }, 500);
    return () => window.clearInterval(id);
  }, [locallyExpiredEphemeralIds, visibleMessages]);

  // DM Alien Mode: once an ephemeral text message passes expiresAtMs + 750ms vaporize animation, auto-delete
  useEffect(() => {
    const me = memberProfile;
    if (!me?.id || !isDmScope || !activeDirectThreadId) return;
    for (const m of directMessages) {
      const exp = m.ephemeral?.expiresAtMs;
      if (
        m.ephemeral?.mode === 'message' &&
        typeof exp === 'number' &&
        exp > 0 &&
        ephemeralNowMs >= exp + 750 &&
        !autoDeletedAlienIdsRef.current.has(m.id)
      ) {
        autoDeletedAlienIdsRef.current.add(m.id);
        void deleteDirectMessage(activeDirectThreadId, m.id).catch(() => {
          autoDeletedAlienIdsRef.current.delete(m.id);
        });
      }
    }
  }, [activeDirectThreadId, directMessages, ephemeralNowMs, isDmScope, memberProfile]);

  // Subscribe to Community Group Code ONLY for verified profiles (enforced by Firestore Rules)
  useEffect(() => {
    if (
      !authReady ||
      !firebaseUser ||
      !memberProfile?.id ||
      !auth.currentUser ||
      firebaseUser.uid !== memberProfile.id ||
      auth.currentUser.uid !== memberProfile.id
    ) {
      setCommunityCode('');
      return;
    }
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

  // Keep WebSocket server synced with Founder's authoritative group lock state
  useEffect(() => {
    if (!memberProfile?.isFounder || !communityChatState) return;
    sendWsMessage({
      type: 'group:lock_sync',
      isLocked: communityChatState.isLocked,
      lockedUntilMs: communityChatState.lockedUntilMs,
      lockLabel: communityChatState.lockLabel,
      lockReason: communityChatState.lockReason,
    });
  }, [
    memberProfile?.isFounder,
    communityChatState?.isLocked,
    communityChatState?.lockedUntilMs,
    communityChatState?.lockLabel,
    communityChatState?.lockReason,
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
              if (data.lastSeenByMember && typeof data.lastSeenByMember === 'object') {
                setLastSeenByMember((prev) => ({
                  ...prev,
                  ...(data.lastSeenByMember as Record<string, number>),
                }));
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
              if (data.lastSeenByMember && typeof data.lastSeenByMember === 'object') {
                setLastSeenByMember((prev) => ({
                  ...prev,
                  ...(data.lastSeenByMember as Record<string, number>),
                }));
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
            case 'group:lock': {
              const locked = Boolean(data.isLocked);
              const lockedUntilMs =
                locked && typeof data.lockedUntilMs === 'number' && Number.isFinite(data.lockedUntilMs)
                  ? Math.max(0, Math.round(data.lockedUntilMs))
                  : 0;
              setCommunityChatState((prev) => ({
                isLocked: locked,
                lockedUntilMs,
                lockLabel:
                  typeof data.lockLabel === 'string'
                    ? data.lockLabel
                    : prev?.lockLabel || '',
                lockReason:
                  typeof data.lockReason === 'string'
                    ? data.lockReason
                    : prev?.lockReason || '',
                lockedById: prev?.lockedById || '',
                lockedByName:
                  typeof data.lockedByName === 'string'
                    ? data.lockedByName
                    : prev?.lockedByName || 'Founder',
                updatedAt: Date.now(),
              }));
              break;
            }
            case 'call:blocked_group_locked': {
              forceLeaveCallRef.current();
              setIncomingCall(null);
              setActiveView((prev) => (prev === 'call' ? 'chat' : prev));
              const msg =
                typeof data.message === 'string'
                  ? data.message
                  : 'The community is currently closed. Voice calls are disabled until reopened.';
              showInfoNotice(msg);
              break;
            }
            case 'dm:typing': {
              const threadId = typeof data.threadId === 'string' ? data.threadId : '';
              const fromMemberId = typeof data.fromMemberId === 'string' ? data.fromMemberId : '';
              const fullName = typeof data.fullName === 'string' ? data.fullName : 'Member';
              const isTyping = Boolean(data.isTyping);
              if (threadId && fromMemberId) {
                setDmTypingByThread((prev) => {
                  const next = { ...prev };
                  if (isTyping) {
                    next[threadId] = { fullName, memberId: fromMemberId, updatedAt: Date.now() };
                  } else {
                    delete next[threadId];
                  }
                  return next;
                });
              }
              break;
            }
            case 'dm:message:notify': {
              const fromMemberId = typeof data.fromMemberId === 'string' ? data.fromMemberId : '';
              const threadId = typeof data.threadId === 'string' ? data.threadId : '';
              const messageId = typeof data.messageId === 'string' ? data.messageId : '';
              if (fromMemberId && threadId) {
                ws.send(
                  JSON.stringify({
                    type: 'dm:delivered',
                    toMemberId: fromMemberId,
                    threadId,
                    messageId: messageId || undefined,
                  })
                );
                const scope = activeChatScopeRef.current;
                const viewingThisDm =
                  activeViewRef.current === 'chat' &&
                  scope !== 'community' &&
                  scope.peerId === fromMemberId &&
                  document.visibilityState === 'visible';
                if (!viewingThisDm) {
                  setDmUnreadByPeerId((prev) => ({
                    ...prev,
                    [fromMemberId]: (prev[fromMemberId] || 0) + 1,
                  }));
                }
              }
              break;
            }
            case 'dm:delivered': {
              const messageId = typeof data.messageId === 'string' ? data.messageId : '';
              if (messageId) {
                setDmDeliveredIds((prev) => (prev[messageId] ? prev : { ...prev, [messageId]: true }));
              }
              break;
            }
            case 'dm:seen': {
              const threadId = typeof data.threadId === 'string' ? data.threadId : '';
              const seenTs = typeof data.lastReadAtMs === 'number' ? data.lastReadAtMs : Date.now();
              if (threadId) {
                setDmLiveSeenAtByThread((prev) => ({
                  ...prev,
                  [threadId]: Math.max(prev[threadId] || 0, seenTs),
                }));
              }
              break;
            }
            case 'dm:gamevs:sync': {
              const matchId = typeof data.matchId === 'string' ? data.matchId : '';
              const fromMemberId = typeof data.fromMemberId === 'string' ? data.fromMemberId : '';
              const score = typeof data.score === 'number' ? data.score : 0;
              const coinsDelta = typeof data.coinsDelta === 'number' ? data.coinsDelta : 0;
              const finished = Boolean(data.finished);
              if (matchId && fromMemberId) {
                setDirectMessages((prev) =>
                  prev.map((m) => {
                    if (!m.gameVs || m.gameVs.matchId !== matchId) return m;
                    const g = m.gameVs;
                    const isChallenger = fromMemberId === g.challengerId;
                    const isOpponent = fromMemberId === g.opponentId;
                    if (!isChallenger && !isOpponent) return m;
                    return {
                      ...m,
                      gameVs: {
                        ...g,
                        challengerScore: isChallenger
                          ? Math.max(g.challengerScore, score)
                          : g.challengerScore,
                        opponentScore: isOpponent
                          ? Math.max(g.opponentScore, score)
                          : g.opponentScore,
                        challengerCoinsDelta: isChallenger
                          ? Math.max(g.challengerCoinsDelta || 0, coinsDelta)
                          : g.challengerCoinsDelta,
                        opponentCoinsDelta: isOpponent
                          ? Math.max(g.opponentCoinsDelta || 0, coinsDelta)
                          : g.opponentCoinsDelta,
                        challengerFinished: isChallenger
                          ? Boolean(g.challengerFinished || finished)
                          : g.challengerFinished,
                        opponentFinished: isOpponent
                          ? Boolean(g.opponentFinished || finished)
                          : g.opponentFinished,
                      },
                    };
                  })
                );
              }
              break;
            }
            case 'dm:call:invite':
            case 'dm:call:accept':
            case 'dm:call:decline':
            case 'dm:call:end':
            case 'dm:call:state':
            case 'dm:call:signal':
            case 'dm:call:peer_status': {
              void handleDirectCallWsRef.current(data);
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
    if (activeChatScopeRef.current !== 'community') return;
    const profile = memberProfileRef.current;
    const container = mainScrollRef.current;
    const allMsgs = messagesRef.current;
    if (!profile || !container || allMsgs.length === 0) return;
    if (activeView !== 'chat' || document.visibilityState !== 'visible') return;

    const containerRect = container.getBoundingClientRect();
    let maxVisibleTs = 0;

    const nearBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight <= 64;

    const seenInViewportIds = new Set<string>();
    if (nearBottom && !searchQuery.trim() && !onlyReadByEveryone) {
      for (const m of allMsgs) {
        seenInViewportIds.add(m.id);
        if (!m.callLog && m.createdAt > maxVisibleTs) {
          maxVisibleTs = m.createdAt;
        }
      }
    } else {
      for (const m of allMsgs) {
        const msgEl = document.getElementById(`msg-${m.id}`);
        if (!msgEl) continue;
        const rect = msgEl.getBoundingClientRect();
        if (rect.top < containerRect.bottom - 12 && rect.bottom > containerRect.top + 12) {
          seenInViewportIds.add(m.id);
          if (!m.callLog && m.createdAt > maxVisibleTs) {
            maxVisibleTs = m.createdAt;
          }
        }
      }
    }

    if (seenInViewportIds.size > 0) {
      setUnreadReplyIds((prev) => {
        if (prev.length === 0) return prev;
        const next = prev.filter((id) => !seenInViewportIds.has(id));
        return next.length === prev.length ? prev : next;
      });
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
  }, [activeChatScope, activeView, memberProfile?.id, messages, syncReadProgressFromViewport]);

  const handleChatScroll = useCallback(() => {
    const el = mainScrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const scrolledUp = distanceFromBottom > 120;
    setIsScrolledUp((prev) => (prev === scrolledUp ? prev : scrolledUp));

    const now = performance.now();
    if (now - lastScrollSyncAtRef.current >= 140) {
      lastScrollSyncAtRef.current = now;
      if (scrollSyncRafRef.current !== null) {
        window.cancelAnimationFrame(scrollSyncRafRef.current);
      }
      scrollSyncRafRef.current = window.requestAnimationFrame(() => {
        scrollSyncRafRef.current = null;
        syncReadProgressFromViewport();
      });
    }

    if (scrollSyncTimerRef.current !== null) {
      window.clearTimeout(scrollSyncTimerRef.current);
    }
    scrollSyncTimerRef.current = window.setTimeout(() => {
      scrollSyncTimerRef.current = null;
      lastScrollSyncAtRef.current = performance.now();
      syncReadProgressFromViewport();
    }, 160);
  }, [syncReadProgressFromViewport]);

  const handleAddAttachments = async (files: FileList | File[] | null) => {
    if (!files || files.length === 0) return;
    const isDm = activeChatScopeRef.current !== 'community';
    if (!isDm && isGroupChatLockedNow()) {
      showInfoNotice(
        'The community is currently closed. File and media sharing is disabled until reopened.'
      );
      return;
    }
    if (isDm && isDmBlocked) {
      showInfoNotice('This conversation is blocked. Unblock to share files.');
      return;
    }

    const incomingFiles = Array.from(files);
    const currentAttachmentCount = attachments.length;

    // Enforce 10-picture/video max limit per message as requested
    if (incomingFiles.length > 10 || currentAttachmentCount + incomingFiles.length > 10) {
      setMaxMediaExceededModal({ count: incomingFiles.length });
    }

    const availableSlots = Math.max(0, 10 - currentAttachmentCount);
    if (availableSlots <= 0) return;

    const filesToProcess = incomingFiles.slice(0, availableSlots);
    const nextList: Attachment[] = [];

    for (const file of filesToProcess) {
      try {
        const isVideo = file.type.startsWith('video/');
        const isImage = file.type.startsWith('image/');
        const isAudio = file.type.startsWith('audio/');
        const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);

        if (isVideo) {
          const maxVideoBytes = 120 * 1024 * 1024;
          if (file.size > maxVideoBytes) {
            showInfoNotice(`${file.name} exceeds the 120 MB video size limit.`);
            continue;
          }

          const videoId = makeId();
          const ownerEmail = normalizeVaultEmail(
            memberProfileRef.current?.email || auth.currentUser?.email
          );
          const abortController = new AbortController();
          videoUploadAbortRefs.current.set(videoId, abortController);

          const instantVideoAttachment: Attachment = {
            id: videoId,
            name: file.name,
            mimeType: file.type || 'video/mp4',
            size: file.size,
            dataUrl: '',
            localVideoId: videoId,
            ownerEmail,
            localStorageKey: getVideoManifestStorageKey(ownerEmail),
            kind: 'video',
            uploadStatus: 'uploading',
            uploadProgress: 8,
          };

          setBotMode(false);
          setAttachments((prev) => [...prev, instantVideoAttachment].slice(0, 10));

          void (async () => {
            try {
              let resolvedDurationSec: number | undefined;
              let resolvedPosterDataUrl: string | undefined;

              const metadataPromise = extractVideoPosterAndDuration(file).then(
                ({ durationSec, posterDataUrl }) => {
                  if (abortController.signal.aborted) return;
                  if (durationSec !== null && durationSec > 300) {
                    abortController.abort();
                    videoUploadAbortRefs.current.delete(videoId);
                    setAttachments((prev) => prev.filter((a) => a.id !== videoId));
                    setOversizedVideoModal({
                      fileName: file.name,
                      durationSec: Math.round(durationSec),
                    });
                    return;
                  }
                  resolvedDurationSec =
                    durationSec !== null && Number.isFinite(durationSec)
                      ? Math.max(1, Math.round(durationSec))
                      : undefined;
                  resolvedPosterDataUrl = posterDataUrl;
                  setAttachments((prev) =>
                    prev.map((a) =>
                      a.id === videoId
                        ? {
                            ...a,
                            ...(resolvedDurationSec !== undefined
                              ? { durationSec: resolvedDurationSec }
                              : {}),
                            ...(resolvedPosterDataUrl
                              ? { posterDataUrl: resolvedPosterDataUrl }
                              : {}),
                          }
                        : a
                    )
                  );
                }
              );

              const uploadPromise = (async () => {
                const idToken = await getIdToken();
                if (!idToken || abortController.signal.aborted) return '';
                const uploadedUrl = await uploadVideoToServer({
                  videoId,
                  file,
                  idToken,
                  signal: abortController.signal,
                  onProgress: (pct) => {
                    if (abortController.signal.aborted) return;
                    setAttachments((prev) =>
                      prev.map((a) =>
                        a.id === videoId
                          ? { ...a, uploadProgress: Math.max(a.uploadProgress || 8, pct) }
                          : a
                      )
                    );
                  },
                });
                return uploadedUrl || '';
              })();

              const vaultPromise = saveVideoToLocalVault({
                id: videoId,
                email: ownerEmail,
                file,
              });

              const [streamUrl] = await Promise.all([
                uploadPromise,
                metadataPromise,
                vaultPromise,
              ]);

              if (abortController.signal.aborted) return;

              // Persist duration & poster in manifest if extracted after initial vault write
              if (resolvedDurationSec !== undefined || resolvedPosterDataUrl) {
                void saveVideoToLocalVault({
                  id: videoId,
                  email: ownerEmail,
                  file,
                  durationSec: resolvedDurationSec,
                  posterDataUrl: resolvedPosterDataUrl,
                });
              }

              setAttachments((prev) =>
                prev.map((a) =>
                  a.id === videoId
                    ? {
                        ...a,
                        dataUrl: streamUrl || a.dataUrl,
                        uploadStatus: 'ready',
                        uploadProgress: 100,
                      }
                    : a
                )
              );
            } catch {
              if (!abortController.signal.aborted) {
                setAttachments((prev) =>
                  prev.map((a) =>
                    a.id === videoId
                      ? { ...a, uploadStatus: 'ready', uploadProgress: 100 }
                      : a
                  )
                );
              }
            } finally {
              videoUploadAbortRefs.current.delete(videoId);
            }
          })();

          continue;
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

        if (isImage || isAudio || isPdf) {
          const rawDataUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => resolve('');
            reader.onabort = () => resolve('');
            reader.readAsDataURL(file);
          });
          if (!rawDataUrl) {
            showInfoNotice(`Could not read "${file.name}". Please pick the file again.`);
            continue;
          }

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
            kind: isPdf ? 'text' : isAudio ? 'audio' : 'image',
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
      } catch {
        showInfoNotice(
          `"${file.name || 'Selected file'}" could not be accessed. Please re-select the file.`
        );
      }
    }

    if (nextList.length > 0) {
      setBotMode(false);
      setAttachments((prev) => [...prev, ...nextList].slice(0, 10));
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
      const scope = activeChatScopeRef.current;
      const me = memberProfileRef.current;
      if (scope !== 'community' && me?.id) {
        sendWsMessage({
          type: 'dm:typing',
          toMemberId: scope.peerId,
          threadId: getDirectChatThreadId(me.id, scope.peerId),
          isTyping: false,
        });
      } else {
        sendWsMessage({ type: 'chat:typing', isTyping: false });
      }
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
          communityChatState: communityChatStateRef.current,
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
            botConfig: botConfigRef.current,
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
            updatedChartTargetId?: string;
            actions?: MrBotAction[];
            botStyle?: BotMessageStyle;
            botProposal?: BotProposalData;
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
              } else if (botAction.type === 'set_group_lock') {
                if (!me.isFounder) {
                  continue;
                }
                const lockedUntilMs =
                  botAction.locked &&
                  botAction.isTimed &&
                  typeof botAction.lockedUntil === 'number' &&
                  botAction.lockedUntil > 0
                    ? Math.round(botAction.lockedUntil)
                    : 0;
                const nextLabel = botAction.locked
                  ? botAction.durationLabel || 'Until reopened by Founder'
                  : 'Open';
                const nextReason = botAction.locked ? botAction.reason || '' : '';
                try {
                  await persistCommunityChatState({
                    isLocked: botAction.locked,
                    lockedUntilMs,
                    lockLabel: nextLabel,
                    lockReason: nextReason,
                    actor: me,
                  });
                  sendWsMessage({
                    type: 'group:lock_sync',
                    isLocked: botAction.locked,
                    lockedUntilMs,
                    lockLabel: nextLabel,
                    lockReason: nextReason,
                  });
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

          let updatedExistingChart = false;
          if (botResult.updatedChartTargetId && botResult.chart) {
            const targetChartMsg = messagesRef.current.find(
              (m) =>
                m.id === botResult.updatedChartTargetId &&
                m.role === 'assistant' &&
                m.senderId === '__mrbot__'
            );
            if (targetChartMsg) {
              try {
                updatedExistingChart = await updateChatMessageChart(
                  targetChartMsg.id,
                  botResult.chart
                );
              } catch {
                updatedExistingChart = false;
              }
            }
          }

          if (botResult.reply || botResult.botProposal || botResult.chart) {
            await saveAssistantChatMessage({
              id: makeId(),
              senderId: '__mrbot__',
              senderName: 'MrBot',
              senderRoleTitle: 'Verified AI Assistant',
              content:
                botResult.reply ||
                (updatedExistingChart
                  ? 'Chart updated!'
                  : 'Founder ji, maine ek upgrade request submit kiya hai — aap approve ya decline kar sakte ho.'),
              replyTo: {
                id: msgId,
                senderName: me.fullName,
                contentSnippet: replySnippet,
              },
              chart: updatedExistingChart ? undefined : botResult.chart,
              botStyle: botResult.botStyle,
              botProposal: botResult.botProposal,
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
      location?: LocationMetadata,
      poll?: PollMetadata,
      ephemeral?: EphemeralMessageMetadata
    ): Promise<boolean> => {
      const me = memberProfileRef.current;
      if (!me) return false;
      const scope = activeChatScopeRef.current;
      const isDm = scope !== 'community';

      if (isDm) {
        const thread = activeDirectThreadRef.current;
        const peerUid = scope.peerId;
        if (thread?.blockedBy?.[me.id]) {
          showInfoNotice('You blocked this user. Unblock them to send messages.');
          return false;
        }
        if (thread?.blockedBy?.[peerUid]) {
          showInfoNotice('You cannot send messages because you have been blocked by this user.');
          return false;
        }
      } else {
        if (isGroupChatLockedNow()) {
          showModerationNotice(
            'The community is currently closed. Conversation will resume once it is reopened.'
          );
          return false;
        }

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
      }

      const trimmed = content.trim().slice(0, 4000);
      const mentionsMrBot = !isDm && /(?:^|\s)@mrbot\b/i.test(trimmed);
      const canInvokeBot = !isDm && Boolean(me.verified || me.isFounder || me.isAdmin);
      const isReplyingToMrBot = Boolean(
        !isDm &&
          replyRef?.id &&
          messagesRef.current.find(
            (m) => m.id === replyRef.id && m.senderId === '__mrbot__'
          )
      );
      const wantsBot =
        !isDm && (invokeBot || mentionsMrBot || (isReplyingToMrBot && canInvokeBot));

      if (!isDm && wantsBot && !canInvokeBot) {
        showModerationNotice('Only verified profiles can command @MrBot.');
        return false;
      }

      const finalContent =
        !isDm && invokeBot && !mentionsMrBot
          ? trimmed
            ? `@MrBot ${trimmed}`
            : '@MrBot'
          : trimmed;

      if (
        !finalContent &&
        (!msgAttachments || msgAttachments.length === 0) &&
        !payment &&
        !location &&
        !poll
      ) {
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
                if (!isDm) {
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
                }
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
        if (isDm) {
          const threadId = getDirectChatThreadId(me.id, scope.peerId);
          await sendDirectMessage({
            threadId,
            myUid: me.id,
            peerUid: scope.peerId,
            id: msgId,
            sender: me,
            content: finalContent,
            attachments: msgAttachments,
            replyTo: replyRef,
            liveLink,
            location,
            poll,
            ephemeral,
          });
          sendWsMessage({
            type: 'dm:message:notify',
            toMemberId: scope.peerId,
            threadId,
            messageId: msgId,
          });
        } else {
          await saveUserChatMessage({
            id: msgId,
            sender: me,
            content: finalContent,
            attachments: msgAttachments,
            replyTo: replyRef,
            liveLink,
            payment,
            location,
            poll,
            ephemeral,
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
        }

        return true;
      } catch (err) {
        showInfoNotice(extractFriendlyFirestoreMessage(err));
        return false;
      } finally {
        setIsModerating(false);
      }
    },
    [
      getIdToken,
      isGroupChatLockedNow,
      runMrBotResponse,
      sendWsMessage,
      showInfoNotice,
      showModerationNotice,
      stopLocalTypingSignal,
    ]
  );

  const handleInputChange = useCallback(
    (nextVal: string) => {
      setInput(nextVal);
      const me = memberProfileRef.current;
      if (!me) return;

      if (!nextVal.trim()) {
        stopLocalTypingSignal();
        return;
      }

      const now = Date.now();
      if (!isLocallyTypingRef.current || now - lastTypingSentAtRef.current > 1800) {
        isLocallyTypingRef.current = true;
        lastTypingSentAtRef.current = now;
        const scope = activeChatScopeRef.current;
        if (scope !== 'community') {
          sendWsMessage({
            type: 'dm:typing',
            toMemberId: scope.peerId,
            threadId: getDirectChatThreadId(me.id, scope.peerId),
            isTyping: true,
          });
        } else {
          sendWsMessage({ type: 'chat:typing', isTyping: true });
        }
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
    if (attachments.some((a) => a.uploadStatus === 'uploading')) {
      showInfoNotice('Video is still uploading — it will be ready in a moment.');
      return;
    }

    const replyRef = makeReplyReference(replyingTo);
    const outgoingAttachments = attachments.length > 0 ? [...attachments] : undefined;
    const isUsingBot = Boolean(
      canUseBot && botMode && !outgoingAttachments?.length && !resolvedLocation
    );
    const messageContent = text;

    const mediaAttachments = (outgoingAttachments || []).filter(
      (a) => a.kind === 'image' || a.kind === 'video'
    );
    let outgoingEphemeral: EphemeralMessageMetadata | undefined;
    if (oneTimeMedia && mediaAttachments.length > 0) {
      const hasVideo = mediaAttachments.some((a) => a.kind === 'video');
      const maxVideoDur = hasVideo
        ? Math.max(
            5,
            ...mediaAttachments
              .filter((a) => a.kind === 'video')
              .map((a) => Math.ceil(a.durationSec || 5))
          )
        : 0;
      outgoingEphemeral = {
        mode: hasVideo ? 'video' : 'picture',
        ttlSec: hasVideo ? Math.min(360, maxVideoDur + 10) : 5,
        ...(hasVideo ? { videoDurationSec: maxVideoDur } : {}),
        openedByPeer: false,
      };
    } else if (
      isDmScope &&
      dmAlienMode &&
      !resolvedLocation &&
      (messageContent.length > 0 || Boolean(outgoingAttachments?.length))
    ) {
      const readingTtl = Math.max(6, Math.min(180, Math.ceil(messageContent.length / 14) + 5));
      outgoingEphemeral = {
        mode: 'message',
        ttlSec: readingTtl,
        openedByPeer: false,
      };
    }

    void dispatchChatMessage(
      messageContent,
      outgoingAttachments,
      replyRef,
      isUsingBot,
      undefined,
      undefined,
      resolvedLocation,
      undefined,
      outgoingEphemeral
    ).then((ok) => {
      if (ok) {
        setInput('');
        setAttachments([]);
        setAttachedLocation(null);
        setReplyingTo(null);
        setOneTimeMedia(false);
      }
    });
  };

  const handleToggleDmAlienMode = useCallback(async () => {
    const me = memberProfileRef.current;
    if (!me || activeChatScopeRef.current === 'community') return;
    const next = !dmAlienMode;
    setDmAlienMode(next);
    const noticeText = next
      ? `[ALIEN_MODE_NOTICE] ${me.fullName} turned ON Alien Mode — seen messages will vaporize`
      : `[ALIEN_MODE_NOTICE] ${me.fullName} turned OFF Alien Mode`;
    await dispatchChatMessage(noticeText);
  }, [dispatchChatMessage, dmAlienMode]);

  const handleOpenEphemeralMedia = useCallback(
    (msg: ChatMessage, mediaAttachments: Attachment[]) => {
      const me = memberProfileRef.current;
      if (!me?.id || !msg.ephemeral || mediaAttachments.length === 0) return;
      if (msg.senderId === me.id) return;
      if (locallyExpiredEphemeralIds[msg.id]) return;
      if (
        msg.ephemeral.expiresAtMs &&
        msg.ephemeral.expiresAtMs > 0 &&
        Date.now() >= msg.ephemeral.expiresAtMs
      ) {
        setLocallyExpiredEphemeralIds((prev) => ({ ...prev, [msg.id]: true }));
        return;
      }

      const mode: 'picture' | 'video' =
        msg.ephemeral.mode === 'video' || mediaAttachments.some((a) => a.kind === 'video')
          ? 'video'
          : 'picture';
      const initialSession: EphemeralMediaSession = {
        messageId: msg.id,
        mode,
        ttlSec: msg.ephemeral.ttlSec || 5,
        videoDurationSec: msg.ephemeral.videoDurationSec,
        expiresAtMs: msg.ephemeral.expiresAtMs,
      };
      setPreviewEphemeralSession(initialSession);
      setPreviewMediaState({ items: mediaAttachments, index: 0 });

      if (!msg.ephemeral.openedByPeer) {
        const scope = activeChatScopeRef.current;
        const promise =
          scope !== 'community'
            ? markDirectEphemeralViewed({
                threadId: getDirectChatThreadId(me.id, scope.peerId),
                messageId: msg.id,
                myUid: me.id,
              })
            : markCommunityEphemeralViewed({
                messageId: msg.id,
                myUid: me.id,
              });

        void promise.then((res) => {
          if (res?.expiresAtMs) {
            setPreviewEphemeralSession((curr) =>
              curr && curr.messageId === msg.id ? { ...curr, expiresAtMs: res.expiresAtMs } : curr
            );
          }
        });
      }
    },
    [locallyExpiredEphemeralIds]
  );

  const handleSendPayment = async (
    payment: PaymentMetadata,
    recipients: MemberProfile[],
    confirmation: PaymentSenderConfirmation
  ): Promise<void> => {
    if (!memberProfile || isModerating) return;
    if (isGroupChatLockedNow()) {
      throw new Error(
        'The community is currently closed. Payments are disabled until reopened.'
      );
    }

    let createdOrderId = '';
    try {
      // 1. Enforce strict database & receiver validation before initializing gateway order
      await verifyStrictPaymentDetailsAndReceivers({
        senderId: memberProfile.id,
        confirmHolderName: confirmation.accountHolderName,
        confirmUpiId: confirmation.upiId,
        confirmBankName: confirmation.bankName,
        recipients,
      });

      const idToken = await getIdToken();
      if (!idToken) {
        throw new Error('Authentication expired. Please sign in again to process payment.');
      }

      // 2. Create real-time Cashfree Payment Gateway order on server
      const createRes = await fetch('/api/payments/cashfree/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          amount: payment.amount,
          note: payment.note || '',
          recipientName: payment.recipientName || 'Community Member',
          customerName: confirmation.accountHolderName || memberProfile.fullName,
          customerEmail: memberProfile.email || auth.currentUser?.email || '',
        }),
      });

      const createData = (await createRes.json().catch(() => ({}))) as {
        ok?: boolean;
        orderId?: string;
        paymentSessionId?: string;
        mode?: 'sandbox' | 'production';
        gatewayUnconfigured?: boolean;
        error?: string;
      };

      if (!createRes.ok || !createData.paymentSessionId || !createData.orderId) {
        throw new Error(
          createData.error || 'Unable to initialize Cashfree Payment Gateway.'
        );
      }

      createdOrderId = createData.orderId;

      if (typeof window.Cashfree !== 'function') {
        throw new Error(
          'Cashfree Checkout SDK failed to load. Please refresh the page and try again.'
        );
      }

      // 3. Launch official Cashfree v3 inline modal checkout inside iframe
      const cashfree = window.Cashfree({
        mode: createData.mode === 'production' ? 'production' : 'sandbox',
      });
      const checkoutResult = await cashfree.checkout({
        paymentSessionId: createData.paymentSessionId,
        redirectTarget: '_modal',
      });

      // 4. Verify authoritative Cashfree status (SUCCESS | PENDING | USER_DROPPED | FAILED)
      const verifyRes = await fetch('/api/payments/cashfree/verify-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          orderId: createdOrderId,
          expectPendingOnActive: !checkoutResult?.error,
        }),
      });

      const verifyData = (await verifyRes.json().catch(() => ({}))) as {
        ok?: boolean;
        paid?: boolean;
        pending?: boolean;
        gatewayStatus?: 'SUCCESS' | 'PENDING' | 'USER_DROPPED' | 'FAILED';
        mappedStatus?: 'completed' | 'pending' | 'user_dropped' | 'failed';
        orderStatus?: string;
        orderId?: string;
        cfPaymentId?: string;
        paymentGroup?: string;
        message?: string;
        error?: string;
      };

      const resolvedOrderId = verifyData.orderId || createdOrderId;
      const gatewayStatus =
        verifyData.gatewayStatus ||
        (verifyData.paid
          ? 'SUCCESS'
          : verifyData.pending
            ? 'PENDING'
            : 'FAILED');

      if (verifyRes.ok && gatewayStatus === 'SUCCESS' && verifyData.paid) {
        const completedPayment: PaymentMetadata = {
          ...payment,
          status: 'completed',
          gatewayStatus: 'SUCCESS',
          cashfreeOrderId: resolvedOrderId,
          ...(verifyData.cfPaymentId ? { cfPaymentId: verifyData.cfPaymentId } : {}),
          paymentMode: verifyData.paymentGroup || 'Cashfree PG',
        };

        await recordCommunityPayment({
          sender: memberProfile,
          payment: completedPayment,
          recipients,
          paymentIdOverride: resolvedOrderId ? `cf_${resolvedOrderId}` : undefined,
        });

        const replyRef = makeReplyReference(replyingTo);
        const ok = await dispatchChatMessage(
          '',
          undefined,
          replyRef,
          false,
          undefined,
          completedPayment
        );
        if (ok) {
          setReplyingTo(null);
        }
        return;
      }

      if (verifyRes.ok && gatewayStatus === 'PENDING') {
        const pendingPayment: PaymentMetadata = {
          ...payment,
          status: 'pending',
          gatewayStatus: 'PENDING',
          cashfreeOrderId: resolvedOrderId,
          ...(verifyData.cfPaymentId ? { cfPaymentId: verifyData.cfPaymentId } : {}),
          paymentMode: verifyData.paymentGroup || 'Cashfree PG',
        };

        const replyRef = makeReplyReference(replyingTo);
        const ok = await dispatchChatMessage(
          '',
          undefined,
          replyRef,
          false,
          undefined,
          pendingPayment
        );
        if (ok) {
          setReplyingTo(null);
        }
        showInfoNotice(
          'Payment is pending confirmation and will turn green automatically once completed.'
        );
        return;
      }

      const terminalFailureStatus: 'user_dropped' | 'failed' =
        gatewayStatus === 'USER_DROPPED' ? 'user_dropped' : 'failed';
      const terminalGatewayStatus: 'USER_DROPPED' | 'FAILED' =
        gatewayStatus === 'USER_DROPPED' ? 'USER_DROPPED' : 'FAILED';
      const checkoutErr = checkoutResult?.error?.message;
      const failureMessage =
        verifyData.error ||
        checkoutErr ||
        (terminalFailureStatus === 'user_dropped'
          ? 'Checkout was dropped before completing payment.'
          : 'Payment was declined or could not be confirmed by Cashfree.');

      const errWithMeta = new Error(failureMessage) as Error & {
        paymentStatus?: 'user_dropped' | 'failed';
        gatewayStatus?: 'USER_DROPPED' | 'FAILED';
        cfPaymentId?: string;
        paymentGroup?: string;
      };
      errWithMeta.paymentStatus = terminalFailureStatus;
      errWithMeta.gatewayStatus = terminalGatewayStatus;
      errWithMeta.cfPaymentId = verifyData.cfPaymentId;
      errWithMeta.paymentGroup = verifyData.paymentGroup;
      throw errWithMeta;
    } catch (err) {
      const typedErr = err as Error & {
        paymentStatus?: 'user_dropped' | 'failed';
        gatewayStatus?: 'USER_DROPPED' | 'FAILED';
        cfPaymentId?: string;
        paymentGroup?: string;
      };
      const reason =
        err instanceof Error && err.message
          ? err.message
          : 'Payment Failed: Gateway Verification Error';
      const resolvedFailStatus = typedErr.paymentStatus || 'failed';
      const resolvedGatewayStatus = typedErr.gatewayStatus || 'FAILED';
      try {
        const replyRef = makeReplyReference(replyingTo);
        await dispatchChatMessage(
          '',
          undefined,
          replyRef,
          false,
          undefined,
          {
            ...payment,
            status: resolvedFailStatus,
            gatewayStatus: resolvedGatewayStatus,
            failureReason: reason.slice(0, 120),
            ...(createdOrderId ? { cashfreeOrderId: createdOrderId } : {}),
            ...(typedErr.cfPaymentId ? { cfPaymentId: typedErr.cfPaymentId } : {}),
            ...(typedErr.paymentGroup ? { paymentMode: typedErr.paymentGroup } : {}),
          }
        );
      } catch {
        // Ignore secondary chat dispatch failure when surfacing primary payment error
      }
      throw err;
    }
  };

  const handleSendLiveLink = (liveLink: LiveLinkMetadata) => {
    if (!memberProfile || isModerating) return;
    if (!isDmScope && isGroupChatLockedNow()) {
      showInfoNotice(
        'The community is currently closed. Sharing is disabled until reopened.'
      );
      return;
    }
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
    if (voiceSpeechRecRef.current) {
      try {
        voiceSpeechRecRef.current.stop?.();
      } catch {
        // Ignore stop errors
      }
      voiceSpeechRecRef.current = null;
    }
    voiceSpeechHintRef.current = '';
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
    mediaRecorderRef.current = null;
    setIsRecordingVoice(false);
    setVoiceDurationSec(0);
  }, []);

  const startVoiceRecording = async () => {
    const isDm = activeChatScopeRef.current !== 'community';
    if (
      isRecordingVoice ||
      !memberProfile ||
      (!isDm && isGroupChatLockedNow()) ||
      (isDm && isDmBlocked) ||
      (!isDm && canUseBot && botMode) ||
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
      voiceSpeechHintRef.current = '';

      try {
        type SpeechRecognitionLike = {
          continuous: boolean;
          interimResults: boolean;
          lang: string;
          onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
          onerror: (() => void) | null;
          start: () => void;
          stop: () => void;
          abort: () => void;
        };
        const speechWin = window as unknown as {
          SpeechRecognition?: new () => SpeechRecognitionLike;
          webkitSpeechRecognition?: new () => SpeechRecognitionLike;
        };
        const SpeechRecognitionCtor =
          speechWin.SpeechRecognition || speechWin.webkitSpeechRecognition;
        if (SpeechRecognitionCtor) {
          const recognition = new SpeechRecognitionCtor();
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.lang = navigator.language || 'en-US';
          recognition.onresult = (ev) => {
            const parts: string[] = [];
            for (let i = 0; i < ev.results.length; i++) {
              const alt = ev.results[i]?.[0]?.transcript;
              if (alt) parts.push(alt.trim());
            }
            const combined = parts.filter(Boolean).join(' ').trim();
            if (combined) {
              voiceSpeechHintRef.current = combined.slice(0, 1200);
            }
          };
          recognition.onerror = () => {};
          recognition.start();
          voiceSpeechRecRef.current = recognition;
        }
      } catch {
        // Ignore if SpeechRecognition is unavailable or blocked
      }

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
        const cleanSpeechHint = voiceSpeechHintRef.current.trim();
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
            ...(cleanSpeechHint ? { speechHint: cleanSpeechHint } : {}),
          };
          void dispatchChatMessage('', [voiceAttachment], activeReply).then((ok) => {
            if (ok) setReplyingTo(null);
          });
        };
        reader.onerror = () => {
          showInfoNotice('Recorded voice message could not be read. Please try again.');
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
        secondsLeft: 10,
      });

      let remaining = 10;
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
    const pool =
      activeChatScopeRef.current !== 'community'
        ? directMessagesRef.current
        : messagesRef.current;
    const selectedMsgs = pool.filter((m) =>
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
    const scope = activeChatScopeRef.current;
    const me = memberProfileRef.current;
    if (scope !== 'community' && me?.id) {
      const threadId = getDirectChatThreadId(me.id, scope.peerId);
      void Promise.all(ids.map((id) => deleteDirectMessage(threadId, id))).catch((err) => {
        showInfoNotice(extractFriendlyFirestoreMessage(err));
      });
      return;
    }
    void Promise.all(ids.map((id) => deleteChatMessage(id)))
      .then(() => {
        setUnreadReplyIds((prev) => prev.filter((id) => !ids.includes(id)));
      })
      .catch((err) => {
        showInfoNotice(extractFriendlyFirestoreMessage(err));
      });
  }, [deleteChoiceModal, showInfoNotice]);

  const handleClearDirectChats = useCallback(async () => {
    const me = memberProfileRef.current;
    const scope = activeChatScopeRef.current;
    if (!me?.id || scope === 'community') return;
    const threadId = getDirectChatThreadId(me.id, scope.peerId);
    const maxTs = directMessagesRef.current.reduce(
      (acc, m) => Math.max(acc, m.createdAt || 0),
      Date.now()
    );
    try {
      await clearDirectChatHistory(threadId, me.id, scope.peerId, maxTs);
      setSelectedMessageIds([]);
      showInfoNotice('All messages in this personal chat were cleared for you.');
    } catch (err) {
      showInfoNotice(extractFriendlyFirestoreMessage(err));
    }
  }, [showInfoNotice]);

  const handleToggleBlockPeer = useCallback(async () => {
    const me = memberProfileRef.current;
    const scope = activeChatScopeRef.current;
    if (!me?.id || scope === 'community') return;
    const peer = membersRef.current.find((m) => m.id === scope.peerId);
    const threadId = getDirectChatThreadId(me.id, scope.peerId);
    const currentlyBlocked = Boolean(activeDirectThreadRef.current?.blockedBy?.[me.id]);
    const nextBlocked = !currentlyBlocked;
    try {
      await setDirectChatBlocked(threadId, me.id, scope.peerId, nextBlocked);
      showInfoNotice(
        nextBlocked
          ? `Blocked ${peer?.fullName || 'this member'}.`
          : `Unblocked ${peer?.fullName || 'this member'}.`
      );
    } catch (err) {
      showInfoNotice(extractFriendlyFirestoreMessage(err));
    }
  }, [showInfoNotice]);

  const handleOpenDirectChat = useCallback((peer: MemberProfile) => {
    const me = memberProfileRef.current;
    if (!me || peer.id === me.id) return;
    stopLocalTypingSignal();
    setActiveChatScope({ type: 'dm', peerId: peer.id });
    setActiveView('chat');
    setSidebarMobileOpen(false);
    setHeaderMenuOpen(false);
    setSearchOpen(false);
    setSearchQuery('');
    setSearchFilter('all');
    setOnlyReadByEveryone(false);
    setPinnedExpanded(false);
    setSelectedMessageIds([]);
    setReplyingTo(null);
    setEditingMessage(null);
    setBotMode(false);
    setOneTimeMedia(false);
    setDmAlienMode(false);
    setActiveGameVsMessageId(null);
    setDmUnreadByPeerId((prev) => {
      if (!prev[peer.id]) return prev;
      const next = { ...prev };
      delete next[peer.id];
      return next;
    });
    void ensureDirectChatThread(me.id, peer.id).catch(() => {});
  }, [stopLocalTypingSignal]);

  const handleOpenCommunityChat = useCallback(() => {
    stopLocalTypingSignal();
    setActiveChatScope('community');
    setActiveView('chat');
    setSidebarMobileOpen(false);
    setHeaderMenuOpen(false);
    setSearchOpen(false);
    setSearchQuery('');
    setSearchFilter('all');
    setOnlyReadByEveryone(false);
    setPinnedExpanded(false);
    setSelectedMessageIds([]);
    setReplyingTo(null);
    setEditingMessage(null);
    setOneTimeMedia(false);
    setDmAlienMode(false);
    setActiveGameVsMessageId(null);
  }, [stopLocalTypingSignal]);

  const handleAllDeleteForMe = useCallback(() => {
    if (activeChatScopeRef.current !== 'community') {
      void handleClearDirectChats();
      return;
    }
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
  }, [applyHiddenMessagesWithUndo, handleClearDirectChats, visibleMessages]);

  const handleEditMessage = useCallback(
    (messageId: string, nextContent: string) => {
      const me = memberProfileRef.current;
      if (!me) return;
      const scope = activeChatScopeRef.current;
      const isDm = scope !== 'community';
      if (!isDm && isGroupChatLockedNow()) {
        showInfoNotice(
          'The community is currently closed. Editing messages is disabled until reopened.'
        );
        return;
      }
      const trimmed = nextContent.trim().slice(0, 4000);
      const pool = isDm ? directMessagesRef.current : messagesRef.current;
      const target = pool.find((m) => m.id === messageId);
      if (!target || target.role !== 'user') return;
      if (target.senderId !== me.id && (!me.isFounder || isDm)) return;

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
                if (isDm) {
                  const threadId = getDirectChatThreadId(me.id, scope.peerId);
                  await deleteDirectMessage(threadId, messageId);
                } else {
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
                }
                showModerationNotice(
                  `Abusive language detected${langLabel} — your edited message was automatically deleted.`
                );
                return;
              }
            }
          }

          if (isDm) {
            const threadId = getDirectChatThreadId(me.id, scope.peerId);
            await editDirectMessageContent(threadId, messageId, trimmed);
            return;
          }

          const editedOk = await updateChatMessageContent(messageId, trimmed);
          if (!editedOk) return;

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
    [getIdToken, isGroupChatLockedNow, runMrBotResponse, showInfoNotice, showModerationNotice]
  );

  const handleStartEditMessage = useCallback(
    (target: ChatMessage) => {
      if (activeChatScopeRef.current === 'community' && isGroupChatLockedNow()) {
        showInfoNotice(
          'The community is currently closed. Editing messages is disabled until reopened.'
        );
        return;
      }
      if (!editingMessageRef.current) {
        preEditDraftRef.current = input;
      }
      setReplyingTo(null);
      setBotMode(false);
      setEditingMessage(target);
      setInput(target.content);
    },
    [input, isGroupChatLockedNow, showInfoNotice]
  );

  const handleCancelEditMessage = useCallback(() => {
    setEditingMessage(null);
    setInput(preEditDraftRef.current || '');
    preEditDraftRef.current = '';
    stopLocalTypingSignal();
  }, [stopLocalTypingSignal]);

  const handleSaveEditedMessage = useCallback(
    (nextContent: string) => {
      const target = editingMessageRef.current;
      if (!target) return;
      const trimmed = nextContent.trim().slice(0, 4000);
      const originalTrimmed = (target.content || '').trim();

      setEditingMessage(null);
      setInput(preEditDraftRef.current || '');
      preEditDraftRef.current = '';
      stopLocalTypingSignal();

      if (!trimmed && !(target.attachments && target.attachments.length > 0)) {
        return;
      }
      // If user didn't change a single character, leave the message untouched with no "Edited" badge
      if (trimmed === originalTrimmed) {
        return;
      }

      handleEditMessage(target.id, nextContent);
    },
    [handleEditMessage, stopLocalTypingSignal]
  );

  const handleResolveBotProposal = useCallback(
    async (message: ChatMessage, decision: 'approved' | 'rejected') => {
      const me = memberProfileRef.current;
      if (!me?.isFounder) {
        showInfoNotice(
          'Only the Community Founder can approve or decline @MrBot changes.'
        );
        return;
      }
      try {
        const resolved = await resolveBotProposalOnMessage({
          messageId: message.id,
          decision,
          actor: me,
        });
        if (resolved) {
          showInfoNotice(
            decision === 'approved'
              ? '@MrBot update approved by Community Founder.'
              : '@MrBot update declined by Community Founder.'
          );
        }
      } catch (err) {
        showInfoNotice(
          err instanceof Error
            ? err.message
            : 'Unable to update @MrBot proposal status right now.'
        );
      }
    },
    [showInfoNotice]
  );

  const handleUpdateAvailabilityStatus = useCallback(
    async (
      status: AvailabilityStatus,
      customMsg?: string,
      styling?: { color?: string; font?: string }
    ) => {
      const me = memberProfileRef.current;
      if (!me) return;
      const cleanCustom = status === 'custom' ? (customMsg?.trim().slice(0, 80) || '') : '';
      const effectiveStatus: AvailabilityStatus =
        status === 'custom' && !cleanCustom ? 'available' : status;
      const nextUpdatedAtMs = effectiveStatus === 'custom' ? Date.now() : 0;
      const nextColor =
        effectiveStatus === 'custom' && styling?.color?.trim()
          ? styling.color.trim().slice(0, 160)
          : me.customStatusColor;
      const nextFont =
        effectiveStatus === 'custom' && styling?.font?.trim()
          ? styling.font.trim().slice(0, 32)
          : me.customStatusFont;

      setMemberProfile((prev) =>
        prev
          ? {
              ...prev,
              availabilityStatus: effectiveStatus,
              customStatus: cleanCustom,
              customStatusUpdatedAtMs: nextUpdatedAtMs || undefined,
              customStatusColor: nextColor,
              customStatusFont: nextFont,
            }
          : prev
      );
      setMembers((prev) =>
        prev.map((m) =>
          m.id === me.id
            ? {
                ...m,
                availabilityStatus: effectiveStatus,
                customStatus: cleanCustom,
                customStatusUpdatedAtMs: nextUpdatedAtMs || undefined,
                customStatusColor: nextColor,
                customStatusFont: nextFont,
              }
            : m
        )
      );
      try {
        await updateMemberAvailabilityStatus(me.id, effectiveStatus, cleanCustom, {
          color: nextColor,
          font: nextFont,
        });
      } catch (err) {
        showInfoNotice(
          err instanceof Error ? err.message : 'Unable to update availability status.'
        );
      }
    },
    [showInfoNotice]
  );

  const handleUpdateGameBadge = useCallback(
    async (badgeId: string) => {
      const me = memberProfileRef.current;
      if (!me) return;
      const previousBadgeId = me.gameBadgeId;
      const safeId = resolveGameBadgeId(badgeId);
      if ((previousBadgeId || '') === safeId || lastSyncedBadgeIdRef.current === safeId) return;
      lastSyncedBadgeIdRef.current = safeId;

      setMemberProfile((prev) =>
        prev
          ? {
              ...prev,
              gameBadgeId: safeId || undefined,
            }
          : prev
      );
      setMembers((prev) =>
        prev.map((m) =>
          m.id === me.id
            ? {
                ...m,
                gameBadgeId: safeId || undefined,
              }
            : m
        )
      );
      try {
        await updateMemberGameBadge(me.id, safeId);
      } catch (err) {
        lastSyncedBadgeIdRef.current = previousBadgeId || '';
        setMemberProfile((prev) =>
          prev
            ? {
                ...prev,
                gameBadgeId: previousBadgeId,
              }
            : prev
        );
        setMembers((prev) =>
          prev.map((m) =>
            m.id === me.id
              ? {
                  ...m,
                  gameBadgeId: previousBadgeId,
                }
              : m
          )
        );
        showInfoNotice(
          err instanceof Error ? err.message : 'Unable to sync game badge.'
        );
      }
    },
    [showInfoNotice]
  );

  const handleUpdateGameCoins = useCallback(async (coins: number) => {
    const me = memberProfileRef.current;
    if (!me) return;
    const safeCoins = Math.max(0, Math.min(100_000_000, Math.round(Number(coins) || 0)));
    if ((me.gameCoins ?? 0) === safeCoins && lastSyncedGameCoinsRef.current === safeCoins) return;
    lastSyncedGameCoinsRef.current = safeCoins;

    try {
      localStorage.setItem(`beepboop_game_coins_${me.id}`, String(safeCoins));
    } catch {
      // Ignore storage errors
    }

    setMemberProfile((prev) =>
      prev
        ? {
            ...prev,
            gameCoins: safeCoins,
          }
        : prev
    );
    setMembers((prev) =>
      prev.map((m) =>
        m.id === me.id
          ? {
              ...m,
              gameCoins: safeCoins,
            }
          : m
      )
    );
    try {
      await updateMemberGameCoins(me.id, safeCoins);
    } catch {
      lastSyncedGameCoinsRef.current = null;
      // Ignore transient network errors during silent coin sync
    }
  }, []);

  const handleTogglePin = useCallback(
    (msg: ChatMessage) => {
      const me = memberProfileRef.current;
      if (!me) return;
      const scope = activeChatScopeRef.current;
      const isDm = scope !== 'community';
      if (!isDm && !me.isFounder && !me.isAdmin) return;
      const nextPinned = !msg.pinned;
      if (isDm) {
        const threadId = getDirectChatThreadId(me.id, scope.peerId);
        void toggleDirectMessagePin({
          threadId,
          messageId: msg.id,
          pinned: nextPinned,
          actor: me,
        })
          .then((updated) => {
            if (!updated) return;
            showInfoNotice(
              nextPinned ? 'Message pinned to this chat.' : 'Message unpinned.',
              nextPinned ? 'pin' : 'unpin'
            );
          })
          .catch((err) => {
            showInfoNotice(
              err instanceof Error ? err.message : 'Unable to update pinned message.'
            );
          });
        return;
      }
      void toggleMessagePin({
        messageId: msg.id,
        pinned: nextPinned,
        actor: me,
      })
        .then((updated) => {
          if (!updated) return;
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
      const scope = activeChatScopeRef.current;
      if (scope !== 'community') {
        const threadId = getDirectChatThreadId(me.id, scope.peerId);
        void toggleDirectMessageReaction({
          threadId,
          messageId,
          emoji,
          memberId: me.id,
        }).catch((err) => {
          showInfoNotice(
            err instanceof Error ? err.message : 'Unable to update reaction.'
          );
        });
        return;
      }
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

  const handleCreatePoll = useCallback(
    (pollInput: { question: string; options: string[]; allowMultiple: boolean }) => {
      const me = memberProfileRef.current;
      if (!me) return;
      const isDm = activeChatScopeRef.current !== 'community';
      if (!isDm && isGroupChatLockedNow()) {
        showInfoNotice(
          'The community is currently closed. Polls cannot be posted until reopened.'
        );
        return;
      }
      if (isDm && isDmBlocked) {
        showInfoNotice('This conversation is blocked. Unblock to post a poll.');
        return;
      }
      if (
        !isDm &&
        me.isMuted &&
        (me.mutedUntil == null || me.mutedUntil <= 0 || Date.now() < me.mutedUntil)
      ) {
        showInfoNotice('Muted members cannot create polls.');
        return;
      }
      const cleanQuestion = pollInput.question.trim().slice(0, 240);
      const cleanOptions = pollInput.options
        .map((opt) => opt.trim().slice(0, 120))
        .filter(Boolean)
        .slice(0, 6);
      if (!cleanQuestion || cleanOptions.length < 2) return;

      const pollData: PollMetadata = {
        question: cleanQuestion,
        options: cleanOptions.map((label) => ({
          id: makeId(),
          label,
          votes: [],
        })),
        allowMultiple: pollInput.allowMultiple,
        closed: false,
        createdBy: me.id,
      };
      const replyRef = makeReplyReference(replyingTo);
      setPollModalOpen(false);
      void dispatchChatMessage(
        '',
        undefined,
        replyRef,
        false,
        undefined,
        undefined,
        undefined,
        pollData
      ).then((ok) => {
        if (ok) {
          setReplyingTo(null);
        }
      });
    },
    [dispatchChatMessage, isDmBlocked, isGroupChatLockedNow, makeReplyReference, replyingTo, showInfoNotice]
  );

  const handleVotePoll = useCallback(
    (messageId: string, optionId: string) => {
      const me = memberProfileRef.current;
      if (!me) return;
      const scope = activeChatScopeRef.current;
      const isDm = scope !== 'community';
      if (!isDm && isGroupChatLockedNow()) {
        showInfoNotice(
          'The community is currently closed. Voting is paused until reopened.'
        );
        return;
      }
      if (isDm && isDmBlocked) {
        showInfoNotice('This conversation is blocked.');
        return;
      }
      if (
        !isDm &&
        me.isMuted &&
        (me.mutedUntil == null || me.mutedUntil <= 0 || Date.now() < me.mutedUntil)
      ) {
        showInfoNotice('You are muted and cannot vote on polls right now.');
        return;
      }

      const pool = isDm ? directMessagesRef.current : messagesRef.current;
      const targetMsg = pool.find((m) => m.id === messageId);
      const previousPoll = targetMsg?.poll
        ? {
            ...targetMsg.poll,
            options: targetMsg.poll.options.map((o) => ({ ...o, votes: [...o.votes] })),
          }
        : null;

      const applyOptimisticVote = (prev: ChatMessage[]) =>
        prev.map((msg) => {
          if (msg.id !== messageId || !msg.poll || msg.poll.closed) return msg;
          const poll = msg.poll;
          const alreadyVoted = Boolean(
            poll.options.find((o) => o.id === optionId)?.votes.includes(me.id)
          );

          const nextOptions = poll.options.map((opt) => {
            if (poll.allowMultiple) {
              if (opt.id !== optionId) return opt;
              const withoutMe = opt.votes.filter((uid) => uid !== me.id);
              return alreadyVoted
                ? { ...opt, votes: withoutMe }
                : { ...opt, votes: [...withoutMe, me.id] };
            }
            const withoutMe = opt.votes.filter((uid) => uid !== me.id);
            if (opt.id === optionId && !alreadyVoted) {
              return { ...opt, votes: [...withoutMe, me.id] };
            }
            return { ...opt, votes: withoutMe };
          });

          return {
            ...msg,
            poll: { ...poll, options: nextOptions },
          };
        });

      if (isDm) {
        const threadId = getDirectChatThreadId(me.id, scope.peerId);
        setDirectMessages(applyOptimisticVote);
        void voteDirectPoll({
          threadId,
          messageId,
          optionId,
          memberId: me.id,
        }).catch((err) => {
          if (previousPoll) {
            setDirectMessages((prev) =>
              prev.map((msg) => (msg.id === messageId ? { ...msg, poll: previousPoll } : msg))
            );
          }
          const msg = err instanceof Error ? err.message : '';
          showInfoNotice(msg || 'Unable to record your poll vote.');
        });
        return;
      }

      // Optimistic local update for instant fluid visual feedback
      setMessages(applyOptimisticVote);

      void voteCommunityPoll({
        messageId,
        optionId,
        memberId: me.id,
      }).catch((err) => {
        if (previousPoll) {
          setMessages((prev) =>
            prev.map((msg) => (msg.id === messageId ? { ...msg, poll: previousPoll } : msg))
          );
        }
        const msg = err instanceof Error ? err.message : '';
        showInfoNotice(
          msg.toLowerCase().includes('permission')
            ? 'Unable to record your poll vote right now. Please try again.'
            : msg || 'Unable to record your poll vote.'
        );
      });
    },
    [isDmBlocked, isGroupChatLockedNow, showInfoNotice]
  );

  const handleTogglePollClosed = useCallback(
    (messageId: string, closed: boolean) => {
      const me = memberProfileRef.current;
      if (!me) return;
      const scope = activeChatScopeRef.current;
      if (scope !== 'community') {
        const threadId = getDirectChatThreadId(me.id, scope.peerId);
        void toggleDirectPollClosed({
          threadId,
          messageId,
          closed,
          actor: me,
        })
          .then(() => {
            showInfoNotice(closed ? 'Poll closed.' : 'Poll reopened for voting.');
          })
          .catch((err) => {
            showInfoNotice(
              err instanceof Error ? err.message : 'Unable to update poll status.'
            );
          });
        return;
      }
      void toggleCommunityPollClosed({
        messageId,
        closed,
        actor: me,
      })
        .then(() => {
          showInfoNotice(closed ? 'Poll closed.' : 'Poll reopened for voting.');
        })
        .catch((err) => {
          showInfoNotice(
            err instanceof Error ? err.message : 'Unable to update poll status.'
          );
        });
    },
    [showInfoNotice]
  );

  const handleStartGameVs = useCallback(async () => {
    const me = memberProfileRef.current;
    const scope = activeChatScopeRef.current;
    if (!me?.id || scope === 'community') return;
    const peer = membersRef.current.find((m) => m.id === scope.peerId);
    if (!peer) return;
    const thread = activeDirectThreadRef.current;
    if (thread?.blockedBy?.[me.id] || thread?.blockedBy?.[peer.id]) {
      showInfoNotice('Unblock this conversation to start a Game VS Battle.');
      return;
    }

    const threadId = getDirectChatThreadId(me.id, peer.id);
    const msgId = makeId();
    const battle: GameVsBattleData = {
      matchId: makeId(),
      challengerId: me.id,
      challengerName: me.fullName,
      opponentId: peer.id,
      opponentName: peer.fullName,
      challengerScore: 0,
      opponentScore: 0,
      challengerCoinsDelta: 0,
      opponentCoinsDelta: 0,
      challengerFinished: false,
      opponentFinished: false,
      status: 'active',
      startedAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };

    try {
      await sendDirectMessage({
        threadId,
        myUid: me.id,
        peerUid: peer.id,
        id: msgId,
        sender: me,
        content: `Challenged ${peer.fullName} to a 14M28 Neon World VS Battle!`,
        gameVs: battle,
      });
      sendWsMessage({
        type: 'dm:message:notify',
        toMemberId: peer.id,
        threadId,
        messageId: msgId,
      });
      setActiveGameVsMessageId(msgId);
    } catch (err) {
      showInfoNotice(
        err instanceof Error ? err.message : 'Unable to start Game VS Battle.'
      );
    }
  }, [sendWsMessage, showInfoNotice]);

  const handleSyncGameVsScore = useCallback(
    (score: number, coinsDelta: number, finished: boolean) => {
      const me = memberProfileRef.current;
      const scope = activeChatScopeRef.current;
      const targetMsgId = activeGameVsMessageId;
      if (!me?.id || scope === 'community' || !targetMsgId) return;
      const threadId = getDirectChatThreadId(me.id, scope.peerId);
      const battleMsg = directMessagesRef.current.find((m) => m.id === targetMsgId);
      const matchId = battleMsg?.gameVs?.matchId;

      if (matchId) {
        sendWsMessage({
          type: 'dm:gamevs:sync',
          toMemberId: scope.peerId,
          threadId,
          matchId,
          score,
          coinsDelta,
          finished,
        });
      }

      void updateDirectGameVsScore({
        threadId,
        messageId: targetMsgId,
        actorId: me.id,
        score,
        coinsDelta,
        finished,
      }).catch(() => {});

      if (finished && coinsDelta > 0) {
        void handleUpdateGameCoins((me.gameCoins ?? 0) + coinsDelta);
      }
    },
    [activeGameVsMessageId, handleUpdateGameCoins, sendWsMessage]
  );

  const handleResolveGameVs = useCallback(
    async (messageId: string) => {
      const me = memberProfileRef.current;
      const scope = activeChatScopeRef.current;
      if (!me?.id || scope === 'community') return;
      const threadId = getDirectChatThreadId(me.id, scope.peerId);
      try {
        await updateDirectGameVsScore({
          threadId,
          messageId,
          actorId: me.id,
          score: 0,
          forceFinishMatch: true,
        });
      } catch {
        // Ignore transient resolve error
      }
    },
    []
  );

  const getDmDeliveryStatus = useCallback(
    (msg: ChatMessage): DirectMessageDeliveryStatus | undefined => {
      if (!isDmScope || !memberProfile?.id || !activeDirectPeer?.id) return undefined;
      if (msg.role !== 'user' || msg.senderId !== memberProfile.id || msg.callLog) {
        return undefined;
      }
      if (!msg.createdAt || msg.createdAt <= 0) return 'sending';
      const peerLastRead = Math.max(
        effectiveDirectThread?.lastReadAtMsBy?.[activeDirectPeer.id] || 0,
        activeDirectThreadId ? dmLiveSeenAtByThread[activeDirectThreadId] || 0 : 0
      );
      if (peerLastRead > 0 && msg.createdAt <= peerLastRead) {
        return 'seen';
      }
      if (dmDeliveredIds[msg.id] || onlineMemberIds.includes(activeDirectPeer.id)) {
        return 'delivered';
      }
      return 'sent';
    },
    [
      activeDirectPeer?.id,
      activeDirectThreadId,
      dmDeliveredIds,
      dmLiveSeenAtByThread,
      effectiveDirectThread?.lastReadAtMsBy,
      isDmScope,
      memberProfile?.id,
      onlineMemberIds,
    ]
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

  const handleFounderUnlockGroup = useCallback(async () => {
    const me = memberProfileRef.current;
    if (!me || !me.isFounder) return;
    try {
      await persistCommunityChatState({
        isLocked: false,
        lockedUntilMs: 0,
        lockLabel: 'Open',
        lockReason: '',
        actor: me,
      });
      sendWsMessage({
        type: 'group:lock_sync',
        isLocked: false,
        lockedUntilMs: 0,
        lockLabel: 'Open',
        lockReason: '',
      });
      void saveAssistantChatMessage({
        id: makeId(),
        senderId: '__system__',
        senderName: 'BeepBoop',
        senderRoleTitle: 'Community System',
        content: `${me.fullName} reopened the community chat. Conversation has resumed.`,
      }).catch(() => {});
      showInfoNotice('Community chat is open again.');
    } catch (err) {
      showInfoNotice(
        err instanceof Error ? err.message : 'Unable to reopen community chat.'
      );
    }
  }, [sendWsMessage, showInfoNotice]);

  useEffect(() => {
    if (!isGroupChatLocked) return;
    stopLocalTypingSignal();
    if (isRecordingVoice) {
      cancelVoiceRecording();
    }
    if (voiceCall.inCall || voiceCall.isConnecting) {
      voiceCall.leaveCall();
    }
    setIncomingCall(null);
    setBotMode(false);
    setAttachedLocation(null);
    videoUploadAbortRefs.current.forEach((ctrl) => ctrl.abort());
    videoUploadAbortRefs.current.clear();
    setAttachments([]);
    setActiveView((prev) =>
      prev === 'call' || prev === 'location' || prev === 'payment' ? 'chat' : prev
    );
  }, [isGroupChatLocked]);

  const handleStartOrOpenCall = useCallback(() => {
    if (isGroupChatLockedNow()) {
      showInfoNotice(
        'The community is currently closed. Audio calls are disabled until reopened.'
      );
      return;
    }
    setIncomingCall(null);
    setActiveView('call');
    if (!voiceCall.inCall && !voiceCall.isConnecting) {
      void voiceCall.joinCall();
    }
  }, [isGroupChatLockedNow, showInfoNotice, voiceCall]);

  const handleNotificationClick = useCallback(
    (notif: AppNotification) => {
      if (!notif.read) {
        void handleMarkNotificationDone(notif.id);
      }
      if (notif.type === 'name_approved') {
        setNotificationsOpen(false);
        setActiveView('edit_profile');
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
    if (isDmScope && activeDirectThreadId && activeDirectPeer) {
      const dmTyper = dmTypingByThread[activeDirectThreadId];
      if (!dmTyper || dmTyper.memberId !== activeDirectPeer.id) return [];
      return [
        {
          memberId: activeDirectPeer.id,
          fullName: activeDirectPeer.fullName,
          avatarColor: activeDirectPeer.avatarColor,
        },
      ];
    }
    return typingMembers.filter((m) => m.memberId !== memberProfile.id);
  }, [
    activeDirectPeer,
    activeDirectThreadId,
    dmTypingByThread,
    isDmScope,
    memberProfile,
    typingMembers,
  ]);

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
    if (searchFilter === 'media') {
      list = list.filter((m) =>
        Boolean(
          m.attachments?.some((att) => att.kind === 'image' || att.kind === 'video')
        )
      );
    } else if (searchFilter === 'files') {
      list = list.filter((m) =>
        Boolean(
          m.attachments?.some((att) => att.kind === 'text' || att.kind === 'audio')
        )
      );
    } else if (searchFilter === 'links') {
      list = list.filter((m) =>
        Boolean(m.liveLink || /https?:\/\/[^\s]+/i.test(m.content || ''))
      );
    } else if (searchFilter === 'polls') {
      list = list.filter((m) => Boolean(m.poll));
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
      if (
        (m.location?.name || '').toLowerCase().includes(trimmedSearchQuery) ||
        (m.location?.address || '').toLowerCase().includes(trimmedSearchQuery)
      ) {
        return true;
      }
      if (
        m.poll &&
        ((m.poll.question || '').toLowerCase().includes(trimmedSearchQuery) ||
          m.poll.options.some((opt) =>
            opt.label.toLowerCase().includes(trimmedSearchQuery)
          ))
      ) {
        return true;
      }
      return false;
    });
  }, [
    memberProfile,
    minOtherMemberReadAt,
    onlyReadByEveryone,
    searchFilter,
    trimmedSearchQuery,
    visibleMessages,
  ]);

  useEffect(() => {
    setActiveSearchMatchIdx(0);
  }, [trimmedSearchQuery, searchFilter, onlyReadByEveryone]);

  useEffect(() => {
    if (!memberProfile?.id) return;
    try {
      const done = localStorage.getItem(`beepboop_onboarding_done_${memberProfile.id}`);
      if (!done) {
        setOnboardingOpen(true);
      }
    } catch {
      // Ignore storage access errors
    }
  }, [memberProfile?.id]);

  useEffect(() => {
    if (!memberProfile) return;
    const handleShortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setActiveView('chat');
        setHeaderMenuOpen(false);
        setSearchOpen((prev) => {
          const next = !prev;
          if (next) {
            window.setTimeout(() => searchInputRef.current?.focus(), 40);
          }
          return next;
        });
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, [memberProfile]);

  const readByByMessageId = useMemo(() => {
    const map: Record<string, MemberProfile[]> = {};
    if (isDmScope || !memberProfile || messages.length === 0) return map;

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
  }, [isDmScope, memberProfile, members, messages]);

  const appContent = !memberProfile ? (
    restoringSession ? (
      <div className="min-h-screen w-screen flex items-center justify-center bg-gradient-to-br from-[#DFD3F6] via-[#D6C7F3] to-[#C9B4EE] dark:from-[#1A1030] dark:via-[#21143B] dark:to-[#140B26] text-[#210F3F] dark:text-[#F5EEFF] px-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3 }}
          className="flex flex-col items-center gap-5 text-center max-w-xs w-full"
        >
          <BeepBoopLoader size={88} label="Restoring your BeepBoop account…" />
        </motion.div>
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
          onEditProfile={() => setActiveView('edit_profile')}
          onRegenerateCode={() => void handleRegenerateCode()}
          onSelectMember={(member) => {
            setSelectedMemberForAction(member);
            setActiveView('member_action');
          }}
          onUpdateAvailabilityStatus={(status, customMsg) => void handleUpdateAvailabilityStatus(status, customMsg)}
          onOpenCustomStatusModal={() => {
            setSidebarMobileOpen(false);
            setActiveView('notepad');
          }}
          onOpenNotepad={() => {
            setSidebarMobileOpen(false);
            setActiveView('notepad');
          }}
          onSelectMemberCustomStatus={(member) => setInspectingCustomMember(member)}
          onOpenPersonalAi={() => setActiveView('personal_ai')}
          onOpenVerifyBadge={() => setActiveView('verify_badge')}
          onOpenGameWorld={() => setActiveView('gameworld')}
          onOpenMusicStation={() => setActiveView('music')}
          activeChatScope={activeChatScope}
          onOpenDirectChat={handleOpenDirectChat}
          onOpenCommunityChat={handleOpenCommunityChat}
          dmUnreadByPeerId={dmUnreadByPeerId}
          onLogout={() => void handleLogout()}
        />

        {/* Main Workspace */}
        <div className="flex-1 min-w-0 h-full flex flex-col relative overflow-hidden chat-pattern-backdrop">
          {/* High-quality theme-responsive live backdrop */}
          <ChatThemeBackdrop
            themeId={activeChatThemeId}
            themeMode={theme}
            silkDarkSrc={chatBackdropDark}
            silkLightSrc={chatBackdropLight}
          />

          {/* Always-mounted remote audio mixer so audio keeps playing while chatting */}
          <VoiceCallAudioMixer
            inCall={voiceCall.inCall}
            speakerMuted={voiceCall.speakerMuted}
            remoteStreams={voiceCall.remoteStreams}
          />

          {/* Incoming Group Call Ring Overlay for online members not yet in call */}
          <IncomingCallOverlay
            incomingCall={isGroupChatLocked ? null : incomingCall}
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
              subscriptionVerifiedByMemberId={subscriptionVerifiedByMemberId}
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
              {activeView === 'chat' && (
                <>
                  <header
                    style={{
                      backgroundColor: composerPalette.headerGlassBg,
                      borderColor: composerPalette.headerBorderColor,
                    }}
                    className="relative z-30 px-4 sm:px-6 py-2.5 border-b backdrop-blur-2xl backdrop-saturate-150 shadow-[0_4px_24px_-8px_rgba(0,0,0,0.22)] flex items-center justify-between gap-4 shrink-0 transition-colors"
                  >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSidebarMobileOpen(true)}
                    aria-label="Open community directory"
                    style={{ color: composerPalette.iconColor }}
                    className="lg:hidden p-2 rounded-xl hover:bg-white/15 cursor-pointer shrink-0 transition-colors"
                  >
                    <Menu className="w-4 h-4" />
                  </button>

                  {isDmScope && activeDirectPeer ? (
                    (() => {
                      const peerIsOnline = onlineMemberIds.includes(activeDirectPeer.id);
                      const peerNote = getActiveMemberNote(activeDirectPeer);
                      const peerLastSeen =
                        lastSeenByMember[activeDirectPeer.id] || activeDirectPeer.lastSeenAtMs;
                      return (
                        <div className="flex items-center gap-2.5 min-w-0">
                          {peerNote ? (
                            <NoteOrbitAvatar
                              name={activeDirectPeer.fullName}
                              avatarColor={activeDirectPeer.avatarColor}
                              avatarUrl={activeDirectPeer.avatarUrl}
                              note={peerNote}
                              size="sm"
                              fontStyle={activeDirectPeer.customStatusFont}
                              textColor={activeDirectPeer.customStatusColor}
                              onClick={() => setInspectingCustomMember(activeDirectPeer)}
                            />
                          ) : (
                            <div
                              className={`relative w-9 h-9 rounded-full overflow-hidden ${getAvatarColorClass(
                                activeDirectPeer.avatarColor
                              )} font-semibold text-xs flex items-center justify-center shrink-0 ring-1 ring-white/35`}
                            >
                              {activeDirectPeer.avatarUrl ? (
                                <img
                                  src={activeDirectPeer.avatarUrl}
                                  alt={activeDirectPeer.fullName}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                getFirstLetter(activeDirectPeer.fullName)
                              )}
                            </div>
                          )}

                          <div className="flex flex-col leading-tight min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                style={{ color: composerPalette.primaryText }}
                                className="font-semibold text-sm truncate"
                              >
                                {activeDirectPeer.fullName}
                              </span>
                              {(activeDirectPeer.verified ||
                                activeDirectPeer.isFounder ||
                                activeDirectPeer.isAdmin) && (
                                <VerifiedBadge
                                  variant={activeDirectPeer.subscriptionVerified ? 'app' : 'verified'}
                                  size={15}
                                />
                              )}
                            </div>
                            <span
                              style={{ color: composerPalette.secondaryText }}
                              className="inline-flex items-center gap-1.5 text-[11px] font-medium tracking-wide whitespace-nowrap truncate"
                            >
                              {isDmBlocked ? (
                                <span className="text-rose-400 font-semibold">
                                  {isPeerBlocked ? 'Blocked by you' : 'Unavailable'}
                                </span>
                              ) : peerIsOnline ? (
                                <>
                                  <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)] shrink-0" />
                                  <span>Online</span>
                                </>
                              ) : (
                                <span>{formatLastSeenLabel(peerLastSeen)}</span>
                              )}
                            </span>
                          </div>
                        </div>
                      );
                    })()
                  ) : (
                    <div className="flex items-center gap-2.5 min-w-0">
                      <BeepBoopIcon
                        size={32}
                        variant="brand"
                        className="shrink-0"
                      />

                      <div className="flex flex-col leading-tight min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            style={{ color: composerPalette.primaryText }}
                            className="font-semibold text-sm whitespace-nowrap shrink-0"
                          >
                            BeepBoop
                          </span>
                          <VerifiedBadge size={16} />
                        </div>
                        <span
                          style={{ color: composerPalette.secondaryText }}
                          className="text-[11px] font-medium tracking-wide whitespace-nowrap truncate tabular-nums"
                        >
                          Community Chat
                          {onlineMemberIds.length > 0
                            ? ` · ${onlineMemberIds.length} online`
                            : ''}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Top-Right Header Actions */}
                <div className="flex items-center gap-1.5 shrink-0">
                  {isDmScope && activeDirectPeer ? (
                    <>
                      <button
                        type="button"
                        disabled={isDmBlocked || directCall.callStatus !== 'idle'}
                        onClick={() => void directCall.startDirectCall(activeDirectPeer, 'audio')}
                        aria-label={`Audio call ${activeDirectPeer.fullName}`}
                        title="Personal Audio Call"
                        style={{ color: composerPalette.iconColor }}
                        className="inline-flex items-center justify-center w-9 h-9 rounded-xl hover:bg-white/15 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        <Phone className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        disabled={isDmBlocked || directCall.callStatus !== 'idle'}
                        onClick={() => void directCall.startDirectCall(activeDirectPeer, 'video')}
                        aria-label={`Video call ${activeDirectPeer.fullName}`}
                        title="Personal Video Call"
                        style={{ color: composerPalette.iconColor }}
                        className="inline-flex items-center justify-center w-9 h-9 rounded-xl hover:bg-white/15 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        <Video className="w-4 h-4" />
                      </button>
                    </>
                  ) : null}

                  <div ref={headerMenuRef} className="relative shrink-0">
                    <button
                      type="button"
                      onClick={() => setHeaderMenuOpen((open) => !open)}
                      aria-expanded={headerMenuOpen}
                      aria-haspopup="menu"
                      aria-label="Chat options"
                      title="Chat options"
                      style={
                        headerMenuOpen || (!isDmScope && onlyReadByEveryone)
                          ? {
                              backgroundColor: composerPalette.accentBg,
                              color: composerPalette.buttonOnAccentText,
                            }
                          : { color: composerPalette.iconColor }
                      }
                      className="relative inline-flex items-center justify-center w-9 h-9 rounded-xl transition-colors cursor-pointer hover:bg-white/15"
                    >
                      <MoreVertical className="w-4 h-4" />
                      {((!isDmScope && onlyReadByEveryone) ||
                        Boolean(trimmedSearchQuery) ||
                        searchFilter !== 'all') &&
                        !headerMenuOpen && (
                          <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-amber-400 border border-white dark:border-[#190F30]" />
                        )}
                    </button>

                    <AnimatePresence>
                      {headerMenuOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: -8, scale: 0.94 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -6, scale: 0.95 }}
                          transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                          role="menu"
                          aria-label="Chat menu"
                          style={{
                            backgroundColor: composerPalette.glassMenuBg,
                            borderColor: composerPalette.glassMenuBorder,
                            color: composerPalette.primaryText,
                          }}
                          className="origin-top-right absolute right-0 top-11 w-[275px] sm:w-[300px] rounded-2xl border backdrop-blur-2xl backdrop-saturate-150 shadow-2xl p-2.5 space-y-1 z-50"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setHeaderMenuOpen(false);
                              setActiveView('chat');
                              setSearchOpen(true);
                              window.setTimeout(() => searchInputRef.current?.focus(), 50);
                            }}
                            className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium hover:bg-white/15 transition-colors cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-2">
                              <Search className="w-3.5 h-3.5" style={{ color: composerPalette.accentText }} />
                              <span>Search &amp; Filter Chat</span>
                            </span>
                            <kbd
                              style={{
                                backgroundColor: composerPalette.accentSoftBg,
                                color: composerPalette.accentText,
                              }}
                              className="text-[10px] font-mono px-1.5 py-0.5 rounded"
                            >
                              Ctrl+K
                            </kbd>
                          </button>

                          {isDmScope && activeDirectPeer ? (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setHeaderMenuOpen(false);
                                void handleClearDirectChats();
                              }}
                              className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium hover:bg-rose-500/15 text-rose-500 dark:text-rose-300 transition-colors cursor-pointer"
                            >
                              <span className="inline-flex items-center gap-2 min-w-0">
                                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">Delete All Chats</span>
                              </span>
                            </button>
                          ) : (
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
                                  : 'hover:bg-white/15'
                              }`}
                            >
                              <span className="inline-flex items-center gap-2 min-w-0">
                                <CheckCheck className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-300 shrink-0" />
                                <span className="truncate">Read by Everyone</span>
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold tabular-nums shrink-0 ${
                                  onlyReadByEveryone
                                    ? 'bg-emerald-600 text-white dark:bg-emerald-500'
                                    : ''
                                }`}
                                style={
                                  !onlyReadByEveryone
                                    ? {
                                        backgroundColor: composerPalette.accentSoftBg,
                                        color: composerPalette.accentText,
                                      }
                                    : undefined
                                }
                              >
                                {readByEveryoneCount}
                              </span>
                            </button>
                          )}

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
                              className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium hover:bg-white/15 transition-colors cursor-pointer"
                            >
                              <span className="inline-flex items-center gap-2">
                                <Pin className="w-3.5 h-3.5 text-amber-500 dark:text-amber-300" />
                                <span>Pinned Messages</span>
                              </span>
                              <span className="px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-700 dark:text-amber-200 text-[10px] font-semibold tabular-nums">
                                {pinnedMessages.length}
                              </span>
                            </button>
                          )}

                          {/* Themes Picker */}
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setHeaderMenuOpen(false);
                              setActiveView('themes');
                            }}
                            className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium hover:bg-white/15 transition-colors cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-2">
                              <Palette className="w-3.5 h-3.5" style={{ color: composerPalette.accentText }} />
                              <span>Themes</span>
                            </span>
                          </button>

                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setHeaderMenuOpen(false);
                              setActiveView('shared_history');
                            }}
                            className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium hover:bg-white/15 transition-colors cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-2">
                              <Layers className="w-3.5 h-3.5" style={{ color: composerPalette.accentText }} />
                              <span>Media, Files &amp; History</span>
                            </span>
                          </button>

                          {isDmScope && activeDirectPeer ? (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setHeaderMenuOpen(false);
                                void handleToggleBlockPeer();
                              }}
                              className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                                isPeerBlocked
                                  ? 'hover:bg-emerald-500/15 text-emerald-500 dark:text-emerald-300'
                                  : 'hover:bg-rose-500/15 text-rose-500 dark:text-rose-300'
                              }`}
                            >
                              <span className="inline-flex items-center gap-2 min-w-0">
                                <Ban className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">
                                  {isPeerBlocked
                                    ? `Unblock ${activeDirectPeer.fullName}`
                                    : `Block ${activeDirectPeer.fullName}`}
                                </span>
                              </span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setHeaderMenuOpen(false);
                                setActiveView('rules');
                              }}
                              className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium hover:bg-white/15 transition-colors cursor-pointer"
                            >
                              <span className="inline-flex items-center gap-2">
                                <ScrollText className="w-3.5 h-3.5" style={{ color: composerPalette.accentText }} />
                                <span>Community Rules &amp; Guidelines</span>
                              </span>
                            </button>
                          )}

                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setHeaderMenuOpen(false);
                              setActiveView('help_faq');
                            }}
                            className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium hover:bg-white/15 transition-colors cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-2">
                              <HelpCircle className="w-3.5 h-3.5" style={{ color: composerPalette.accentText }} />
                              <span>Help &amp; FAQ</span>
                            </span>
                          </button>

                          <div
                            style={{ backgroundColor: composerPalette.subStripBorder }}
                            className="h-px my-1"
                          />

                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setHeaderMenuOpen(false);
                              setOnboardingOpen(true);
                            }}
                            className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium hover:bg-white/15 transition-colors cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-2">
                              <Compass className="w-3.5 h-3.5" style={{ color: composerPalette.accentText }} />
                              <span>App Guide &amp; Tour</span>
                            </span>
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </header>

              {/* Slim single-line group call banner (Community chat only) */}
              {!isDmScope && !isGroupChatLocked && (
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
              )}
            </>
          )}

                <motion.div
                  key={`${activeView}_${isDmScope && activeDirectPeer ? activeDirectPeer.id : 'community'}`}
                  initial={{ opacity: 0.92, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                  className="flex-1 min-h-0 min-w-0 flex flex-col"
                >
                  {activeView === 'themes' ? (
                    <ThemeGalleryPage
                      selectedThemeId={activeChatThemeId}
                      themeMode={theme}
                      scopeLabel={
                        isDmScope && activeDirectPeer
                          ? `Personal Chat · ${activeDirectPeer.fullName}`
                          : 'Community Chat'
                      }
                      onSelectTheme={handleSelectChatTheme}
                      onToggleThemeMode={() =>
                        setTheme((t) => (t === 'dark' ? 'light' : 'dark'))
                      }
                      onBackToChat={() => setActiveView('chat')}
                    />
                  ) : activeView === 'gameworld' && memberProfile ? (
                    <GameWorldModal
                      member={memberProfile}
                      userEmail={memberProfile.email || auth.currentUser?.email || ''}
                      onBackToChat={() => setActiveView('chat')}
                      onUpdateGameBadge={(badgeId) => void handleUpdateGameBadge(badgeId)}
                      onUpdateGameCoins={(coins) => void handleUpdateGameCoins(coins)}
                    />
                  ) : activeView === 'music' ? (
                    <MusicStationPage onBackToChat={() => setActiveView('chat')} />
                  ) : activeView === 'verify_badge' ? (
                    <VerifyBadgePage
                      member={memberProfile}
                      getIdToken={getIdToken}
                      onMemberUpdated={(updatedMember) => {
                        setMemberProfile(updatedMember);
                        setMembers((prev) =>
                          prev.map((m) => (m.id === updatedMember.id ? updatedMember : m))
                        );
                      }}
                      onOpenPaymentSetup={() => {
                        setPaymentSetupReturnView('verify_badge');
                        setActiveView('payment_setup');
                      }}
                      onOpenPersonalAi={() => setActiveView('personal_ai')}
                      onBackToChat={() => setActiveView('chat')}
                    />
                  ) : activeView === 'notepad' && memberProfile ? (
                    <NotepadPage
                      member={memberProfile}
                      onSaveNote={(noteText, styling) => {
                        void handleUpdateAvailabilityStatus(
                          noteText.trim() ? 'custom' : 'available',
                          noteText,
                          styling
                        );
                        setActiveView('chat');
                        setSidebarMobileOpen(true);
                        showInfoNotice(
                          noteText.trim()
                            ? 'Note updated live across the community!'
                            : 'Profile Note removed.'
                        );
                      }}
                      onBackToChat={() => {
                        setActiveView('chat');
                        setSidebarMobileOpen(true);
                      }}
                    />
                  ) : activeView === 'personal_ai' && memberProfile?.verified ? (
                    <PersonalAiChatPage
                      memberProfile={memberProfile}
                      botConfig={botConfig}
                      getIdToken={getIdToken}
                      onBackToChat={() => setActiveView('chat')}
                    />
                  ) : activeView === 'member_action' && activeTargetMember && memberProfile ? (
                    <MemberActionPage
                      targetMember={activeTargetMember}
                      viewerProfile={memberProfile}
                      onBack={() => {
                        setSelectedMemberForAction(null);
                        setActiveView('chat');
                      }}
                      onAction={handleMemberAction}
                    />
                  ) : activeView === 'help_faq' ? (
                    <HelpFaqPage
                      memberProfile={memberProfile}
                      getIdToken={getIdToken}
                      onBackToChat={() => setActiveView('chat')}
                    />
                  ) : activeView === 'rules' ? (
                    <CommunityRulesPage
                      isFounder={memberProfile.isFounder}
                      nameRequests={nameRequests}
                      unbanRequests={unbanRequests}
                      onResolveNameRequest={handleResolveNameRequest}
                      onDeleteNameRequest={handleDeleteNameRequest}
                      onResolveUnbanRequest={handleResolveUnbanRequest}
                      onDeleteUnbanRequest={handleDeleteUnbanRequest}
                      onBackToChat={() => setActiveView('chat')}
                      onEditProfile={() => setActiveView('edit_profile')}
                    />
                  ) : activeView === 'edit_profile' ? (
                    <EditProfilePage
                      member={memberProfile}
                      onMemberUpdated={(updatedMember) => {
                        setMemberProfile(updatedMember);
                        setMembers((prev) =>
                          prev.map((m) => (m.id === updatedMember.id ? updatedMember : m))
                        );
                      }}
                      onProfileSaved={(updatedMember) => {
                        setMemberProfile(updatedMember);
                        setMembers((prev) =>
                          prev.map((m) => (m.id === updatedMember.id ? updatedMember : m))
                        );
                        setActiveView('chat');
                        showInfoNotice('Profile saved and synced across BeepBoop.');
                      }}
                      onOpenPaymentSetup={() => {
                        setPaymentSetupReturnView('edit_profile');
                        setActiveView('payment_setup');
                      }}
                      onBackToChat={() => setActiveView('chat')}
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
                      onNavigateToPayment={() =>
                        setActiveView(
                          paymentSetupReturnView === 'verify_badge' ? 'verify_badge' : 'payment'
                        )
                      }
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
                      onPreviewMedia={(att) =>
                        setPreviewMediaState({ items: [att], index: 0 })
                      }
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

                  {/* Expandable Chat Search & Category Filter Drawer */}
                  <AnimatePresence>
                    {(searchOpen ||
                      Boolean(trimmedSearchQuery) ||
                      searchFilter !== 'all' ||
                      onlyReadByEveryone) && (
                      <motion.section
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.18 }}
                        aria-label="Search and filter chat history"
                        className="relative z-20 overflow-hidden border-b border-purple-400/25 dark:border-purple-300/15 bg-[#EFE8FD]/90 dark:bg-[#231542]/90 backdrop-blur-xl"
                      >
                        <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 py-2.5 space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="flex-1 min-w-[200px] flex items-center gap-2 px-3 py-1.5 rounded-xl border border-purple-400/35 dark:border-purple-300/25 bg-white/80 dark:bg-[#190F32]/90">
                              <Search className="w-3.5 h-3.5 text-purple-700 dark:text-purple-300 shrink-0" />
                              <input
                                ref={searchInputRef}
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Escape') {
                                    setSearchOpen(false);
                                  } else if (
                                    e.key === 'Enter' &&
                                    displayedMessages.length > 0
                                  ) {
                                    e.preventDefault();
                                    const nextIdx = e.shiftKey
                                      ? (activeSearchMatchIdx - 1 + displayedMessages.length) %
                                        displayedMessages.length
                                      : (activeSearchMatchIdx + 1) %
                                        displayedMessages.length;
                                    setActiveSearchMatchIdx(nextIdx);
                                    jumpToMessageById(displayedMessages[nextIdx].id);
                                  }
                                }}
                                placeholder="Search messages, files, polls, locations, or members…"
                                aria-label="Search chat history"
                                className="flex-1 min-w-0 bg-transparent text-xs text-[#210F3F] dark:text-white placeholder:text-purple-700/55 dark:placeholder:text-purple-200/50 outline-none"
                              />
                              {searchQuery && (
                                <button
                                  type="button"
                                  onClick={() => setSearchQuery('')}
                                  aria-label="Clear search query"
                                  className="p-0.5 rounded-md text-purple-700 dark:text-purple-300 hover:bg-purple-300/40 cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <span className="text-[11px] font-semibold text-[#442874] dark:text-purple-200 tabular-nums px-1.5">
                                {displayedMessages.length === 0
                                  ? '0 matches'
                                  : `${Math.min(
                                      activeSearchMatchIdx + 1,
                                      displayedMessages.length
                                    )} / ${displayedMessages.length}`}
                              </span>

                              <button
                                type="button"
                                disabled={displayedMessages.length === 0}
                                onClick={() => {
                                  if (displayedMessages.length === 0) return;
                                  const nextIdx =
                                    (activeSearchMatchIdx - 1 + displayedMessages.length) %
                                    displayedMessages.length;
                                  setActiveSearchMatchIdx(nextIdx);
                                  jumpToMessageById(displayedMessages[nextIdx].id);
                                }}
                                aria-label="Previous match"
                                title="Previous match"
                                className="p-1.5 rounded-lg border border-purple-400/25 dark:border-purple-300/20 text-purple-800 dark:text-purple-200 hover:bg-purple-300/40 dark:hover:bg-purple-500/20 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed transition-colors"
                              >
                                <ChevronLeft className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                disabled={displayedMessages.length === 0}
                                onClick={() => {
                                  if (displayedMessages.length === 0) return;
                                  const nextIdx =
                                    (activeSearchMatchIdx + 1) % displayedMessages.length;
                                  setActiveSearchMatchIdx(nextIdx);
                                  jumpToMessageById(displayedMessages[nextIdx].id);
                                }}
                                aria-label="Next match"
                                title="Next match"
                                className="p-1.5 rounded-lg border border-purple-400/25 dark:border-purple-300/20 text-purple-800 dark:text-purple-200 hover:bg-purple-300/40 dark:hover:bg-purple-500/20 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed transition-colors"
                              >
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setSearchOpen(false);
                                  setSearchQuery('');
                                  setSearchFilter('all');
                                  setOnlyReadByEveryone(false);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-purple-800 dark:text-purple-200 hover:bg-purple-300/50 dark:hover:bg-purple-500/25 transition-colors shrink-0 cursor-pointer whitespace-nowrap"
                              >
                                <X className="w-3 h-3" />
                                <span>Close</span>
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                            {(
                              [
                                { id: 'all', label: 'All' },
                                { id: 'media', label: 'Media' },
                                { id: 'files', label: 'Files' },
                                { id: 'links', label: 'Links' },
                                { id: 'polls', label: 'Polls' },
                              ] as const
                            ).map((tab) => {
                              const active = searchFilter === tab.id;
                              return (
                                <button
                                  key={tab.id}
                                  type="button"
                                  onClick={() => setSearchFilter(tab.id)}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                    active
                                      ? 'bg-purple-700 text-white dark:bg-purple-500 shadow-xs'
                                      : 'text-[#442874] dark:text-purple-200/85 hover:bg-purple-300/45 dark:hover:bg-purple-500/20'
                                  }`}
                                >
                                  {tab.label}
                                </button>
                              );
                            })}

                            {onlyReadByEveryone && (
                              <button
                                type="button"
                                onClick={() => setOnlyReadByEveryone(false)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-600/20 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-600/30 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <CheckCheck className="w-3 h-3" />
                                <span>Read by Everyone</span>
                                <X className="w-3 h-3 ml-0.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </motion.section>
                    )}
                  </AnimatePresence>

                  {/* Pinned Messages Section at Top of Chat View */}
                  <AnimatePresence initial={false}>
                    {pinnedMessages.length > 0 && (
                      <motion.section
                        key="pinned-messages-banner"
                        aria-label="Pinned Messages"
                        initial={{ opacity: 0, y: -14, scale: 0.985 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -12, scale: 0.985 }}
                        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                        className="relative z-20 overflow-hidden px-4 sm:px-6 py-2 border-b border-amber-500/30 bg-[#F4EEFD]/84 dark:bg-[#271847]/84 backdrop-blur-md shadow-[0_6px_22px_-12px_rgba(245,158,11,0.45)]"
                      >
                        <span aria-hidden="true" className="pin-banner-sheen" />
                        <div className="relative z-10 w-full max-w-4xl mx-auto">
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
                              <Pin className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0 pin-banner-tack" />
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
                                (isDmScope ||
                                  memberProfile.isFounder ||
                                  memberProfile.isAdmin) && (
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
                                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                                className="overflow-hidden"
                              >
                                <div className="pt-2 space-y-1.5 max-h-44 overflow-y-auto">
                                  {pinnedMessages.map((pm, idx) => (
                                    <motion.div
                                      key={pm.id}
                                      layout
                                      initial={{ opacity: 0, x: -8 }}
                                      animate={{ opacity: 1, x: 0 }}
                                      transition={{
                                        delay: Math.min(idx * 0.03, 0.15),
                                        duration: 0.18,
                                      }}
                                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border border-amber-500/20 dark:border-amber-300/15 bg-white/55 dark:bg-[#1E1238]/75"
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
                                      {(isDmScope ||
                                        memberProfile.isFounder ||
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
                                    </motion.div>
                                  ))}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </motion.section>
                    )}
                  </AnimatePresence>

                  {/* Scrollable Chat Viewport + Floating @ Reply Tracker & Animated Arrow */}
                  <div className="relative z-10 flex-1 min-h-0 flex flex-col">
                    <main
                      ref={mainScrollRef}
                      onScroll={handleChatScroll}
                      className="flex-1 overflow-y-auto overflow-x-hidden smooth-chat-scroll"
                    >
                      {visibleMessages.length === 0 && activeOtherTypers.length === 0 ? (
                        isDmScope && activeDirectPeer ? (
                          <div className="h-full w-full max-w-md mx-auto px-6 py-12 flex flex-col items-center justify-center text-center gap-4">
                            <div
                              style={{
                                backgroundColor: composerPalette.peerBubbleBg,
                                borderColor: composerPalette.peerBubbleBorder,
                                boxShadow: composerPalette.peerBubbleShadow,
                              }}
                              className="w-full rounded-3xl border backdrop-blur-2xl p-6 space-y-4"
                            >
                              <div className="flex flex-col items-center gap-2.5">
                                <div
                                  className={`w-16 h-16 rounded-full overflow-hidden ${getAvatarColorClass(
                                    activeDirectPeer.avatarColor
                                  )} font-bold text-xl flex items-center justify-center ring-2 ring-white/40 shadow-lg`}
                                >
                                  {activeDirectPeer.avatarUrl ? (
                                    <img
                                      src={activeDirectPeer.avatarUrl}
                                      alt={activeDirectPeer.fullName}
                                      referrerPolicy="no-referrer"
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    getFirstLetter(activeDirectPeer.fullName)
                                  )}
                                </div>
                                <div className="space-y-1">
                                  <div className="flex items-center justify-center gap-1.5">
                                    <MessageCircle
                                      className="w-4 h-4 shrink-0"
                                      style={{ color: composerPalette.accentText }}
                                    />
                                    <h2
                                      style={{ color: composerPalette.primaryText }}
                                      className="text-base font-bold tracking-tight"
                                    >
                                      {activeDirectPeer.fullName}
                                    </h2>
                                  </div>
                                  <p
                                    style={{ color: composerPalette.secondaryText }}
                                    className="text-xs leading-relaxed"
                                  >
                                    Private 1-on-1 personal chat with encrypted delivery ticks, audio &amp; video calls, custom chat themes, and Neon World VS battles.
                                  </p>
                                </div>
                              </div>

                              {!isDmBlocked && (
                                <button
                                  type="button"
                                  onClick={() => void handleStartGameVs()}
                                  style={{
                                    backgroundColor: composerPalette.accentBg,
                                    color: composerPalette.buttonOnAccentText,
                                  }}
                                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold shadow-md hover:brightness-110 transition-all cursor-pointer"
                                >
                                  <Swords className="w-3.5 h-3.5" />
                                  <span>Challenge to 14M28 Game VS</span>
                                </button>
                              )}
                            </div>
                          </div>
                        ) : (
                          <WelcomeHero
                            memberProfile={memberProfile}
                            onStartTour={() => setOnboardingOpen(true)}
                          />
                        )
                      ) : displayedMessages.length === 0 &&
                        (trimmedSearchQuery || searchFilter !== 'all' || onlyReadByEveryone) ? (
                        <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 py-14 text-center space-y-3">
                          <p
                            style={{ color: composerPalette.primaryText }}
                            className="text-sm font-medium"
                          >
                            {onlyReadByEveryone && !trimmedSearchQuery && searchFilter === 'all'
                              ? otherCommunityMembers.length === 0
                                ? 'No other community members have joined yet to read your messages.'
                                : 'None of your sent messages have been read by everyone yet.'
                              : trimmedSearchQuery
                                ? `No ${searchFilter === 'all' ? '' : `${searchFilter} `}messages match “${searchQuery.trim()}”.`
                                : `No ${searchFilter} messages found yet.`}
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setSearchQuery('');
                              setSearchFilter('all');
                              setOnlyReadByEveryone(false);
                            }}
                            style={{
                              backgroundColor: composerPalette.accentBg,
                              color: composerPalette.buttonOnAccentText,
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold hover:brightness-110 transition-all cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>
                              {onlyReadByEveryone && !trimmedSearchQuery && searchFilter === 'all'
                                ? 'Show all messages'
                                : 'Reset filters'}
                            </span>
                          </button>
                        </div>
                      ) : (
                        <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-4">
                          {displayedMessages.map((msg, idx) => {
                            const prevMsg = idx > 0 ? displayedMessages[idx - 1] : null;
                            const showDaySeparator =
                              !prevMsg ||
                              getCalendarDayKey(msg.createdAt) !==
                                getCalendarDayKey(prevMsg.createdAt);

                            return (
                              <React.Fragment key={msg.id}>
                                {showDaySeparator && (
                                  <div
                                    aria-label={`Messages from ${formatChatDayLabel(msg.createdAt)}`}
                                    className="flex items-center gap-3 py-1.5 select-none"
                                  >
                                    <div
                                      style={{ backgroundColor: composerPalette.dayDividerLine }}
                                      className="h-px flex-1"
                                    />
                                    <span
                                      style={{ color: composerPalette.dayDividerText }}
                                      className="text-[11px] font-semibold tracking-wide tabular-nums"
                                    >
                                      {formatChatDayLabel(msg.createdAt)}
                                    </span>
                                    <div
                                      style={{ backgroundColor: composerPalette.dayDividerLine }}
                                      className="h-px flex-1"
                                    />
                                  </div>
                                )}

                                <MessageItem
                                  message={msg}
                                  currentMemberId={memberProfile.id}
                                  senderAvatarUrl={
                                    msg.senderId ? avatarByMemberId[msg.senderId] : undefined
                                  }
                                  senderMember={
                                    msg.senderId ? memberById[msg.senderId] : undefined
                                  }
                                  memberById={memberById}
                                  readByMembers={readByByMessageId[msg.id]}
                                  canFounderModerate={!isDmScope && memberProfile.isFounder}
                                  canAdminModerate={
                                    !isDmScope &&
                                    Boolean(memberProfile.isFounder || memberProfile.isAdmin)
                                  }
                                  canDeleteBotMessages={
                                    !isDmScope &&
                                    Boolean(
                                      memberProfile.isFounder ||
                                        memberProfile.isAdmin ||
                                        memberProfile.verified
                                    )
                                  }
                                  canPin={
                                    isDmScope ||
                                    Boolean(memberProfile.isFounder || memberProfile.isAdmin)
                                  }
                                  canUseBot={!isDmScope && canUseBot}
                                  chatThemeId={activeChatThemeId}
                                  themeMode={theme}
                                  chatScope={isDmScope ? 'direct' : 'community'}
                                  dmDeliveryStatus={getDmDeliveryStatus(msg)}
                                  ephemeralNowMs={ephemeralNowMs}
                                  onOpenEphemeralMedia={handleOpenEphemeralMedia}
                                  onJoinGameVs={() => setActiveGameVsMessageId(msg.id)}
                                  onResolveGameVs={(m) => void handleResolveGameVs(m.id)}
                                  selectionMode={selectedMessageIds.length > 0}
                                  isSelected={selectedMessageIds.includes(msg.id)}
                                  replyCount={replyCountByTargetId[msg.id] || 0}
                                  isHighlighted={msg.id === highlightedMessageId}
                                  searchQuery={trimmedSearchQuery}
                                  memberNames={memberNames}
                                  onToggleSelect={handleToggleSelectMessage}
                                  onTogglePin={handleTogglePin}
                                  onToggleReaction={handleToggleReaction}
                                  onVotePoll={handleVotePoll}
                                  onTogglePollClosed={handleTogglePollClosed}
                                  onReplyMessage={(m) => {
                                    if (m.role === 'assistant' && isRecordingVoice) {
                                      cancelVoiceRecording();
                                    }
                                    setReplyingTo(m);
                                  }}
                                  onJumpToMessage={jumpToMessageById}
                                  onJumpToLatestReply={handleJumpToLatestReply}
                                  isBeingEdited={editingMessage?.id === msg.id}
                                  onStartEditMessage={handleStartEditMessage}
                                  onResolveBotProposal={(m, decision) =>
                                    void handleResolveBotProposal(m, decision)
                                  }
                                  onDeleteMessage={handleDeleteMessage}
                                  onPreviewDocument={(att) => setPreviewAttachment(att)}
                                  onPreviewMedia={(att, list) => {
                                    const items = list && list.length > 0 ? list : [att];
                                    const index = Math.max(
                                      0,
                                      items.findIndex((i) => i.id === att.id)
                                    );
                                    setPreviewMediaState({ items, index });
                                  }}
                                  onViewLocation={(loc) => {
                                    setViewingLocation(loc);
                                    setActiveView('location_view');
                                  }}
                                  onSelectMemberCustomStatus={(member) =>
                                    setInspectingCustomMember(member)
                                  }
                                  getIdToken={getIdToken}
                                />
                              </React.Fragment>
                            );
                          })}

                          {/* Unboxed 3-bubble popping indicator directly beneath typing member's name */}
                          <AnimatePresence>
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
                                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                                  animate={{ opacity: 1, y: 0, scale: 1 }}
                                  exit={{ opacity: 0, y: 4, scale: 0.96 }}
                                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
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
                          </AnimatePresence>

                          <div ref={messagesEndRef} className="h-4" />
                        </div>
                      )}
                    </main>

                    {/* Bottom-Right Floating @ Reply Counter (Community Chat only, circle-free) + Animated Scroll-to-Bottom Arrow */}
                    <div className="pointer-events-none absolute bottom-3 right-4 sm:right-6 z-20 flex flex-col items-center gap-2.5">
                      <AnimatePresence>
                        {!isDmScope && unreadReplyIds.length > 0 && (
                          <motion.button
                            key="unread-replies-btn"
                            type="button"
                            initial={{ opacity: 0, scale: 0.84, y: 8 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.84, y: 8 }}
                            transition={{ type: 'spring', stiffness: 460, damping: 28 }}
                            whileTap={{ scale: 0.9 }}
                            onClick={handleJumpToNextReply}
                            aria-label={`Jump to unread reply (${unreadReplyIds.length} remaining)`}
                            title={`Jump to next reply (${unreadReplyIds.length})`}
                            className="pointer-events-auto relative p-1.5 text-purple-800 dark:text-purple-100 hover:text-[#210F3F] dark:hover:text-white transition-transform hover:scale-105 cursor-pointer drop-shadow-[0_2px_8px_rgba(124,58,237,0.5)]"
                          >
                            <AtSign className="w-7 h-7 stroke-[2.3]" />
                            <span className="absolute -top-1 -right-1 text-[11px] font-extrabold leading-none tracking-tight text-purple-950 dark:text-cyan-200 tabular-nums drop-shadow-[0_1px_3px_rgba(255,255,255,0.9)] dark:drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                              {unreadReplyIds.length}
                            </span>
                          </motion.button>
                        )}
                      </AnimatePresence>

                      <AnimatePresence>
                        {isScrolledUp && (
                          <motion.button
                            key="scroll-bottom-btn"
                            type="button"
                            initial={{ opacity: 0, y: 10, scale: 0.88 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 10, scale: 0.88 }}
                            transition={{ type: 'spring', stiffness: 440, damping: 28 }}
                            whileTap={{ scale: 0.9 }}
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
                      </AnimatePresence>
                    </div>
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

                  {/* 10-Second Boxless Transparent Undo Notification at Bottom of Chat */}
                  <AnimatePresence>
                    {undoHiddenToast && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 10 }}
                        transition={{ duration: 0.18 }}
                        role="status"
                        className="relative z-30 w-full max-w-4xl mx-auto px-4 sm:px-6 pb-1.5"
                      >
                        <div className="flex items-center justify-between gap-3 px-1 py-1 text-[#210F3F] dark:text-purple-100">
                          <div className="flex items-center gap-2 min-w-0 text-xs sm:text-sm font-semibold">
                            <Trash2 className="w-4 h-4 text-purple-600 dark:text-purple-300 shrink-0" />
                            <span className="truncate">{undoHiddenToast.label}</span>
                            <span className="text-[11px] font-bold text-purple-700 dark:text-purple-300 tabular-nums shrink-0">
                              · {undoHiddenToast.secondsLeft}s
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={handleUndoHiddenDelete}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold text-purple-700 dark:text-purple-200 hover:text-purple-950 dark:hover:text-white hover:bg-purple-500/12 transition-colors shrink-0 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Undo</span>
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* DM Blocked Notice Banner */}
                  {isDmScope && activeDirectPeer && isDmBlocked && (
                    <div className="relative z-20 w-full max-w-4xl mx-auto px-4 sm:px-6 pb-2">
                      <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl border border-rose-500/35 bg-rose-500/15 backdrop-blur-xl text-rose-800 dark:text-rose-200 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <Ban className="w-4 h-4 shrink-0" />
                          <span className="truncate font-medium">
                            {isPeerBlocked
                              ? `You blocked ${activeDirectPeer.fullName}. Unblock them to continue chatting or calling.`
                              : `You cannot send messages or start calls in this personal chat right now.`}
                          </span>
                        </div>
                        {isPeerBlocked && (
                          <button
                            type="button"
                            onClick={() => void handleToggleBlockPeer()}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold shrink-0 cursor-pointer"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>Unblock</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Chatting Box */}
                  <Composer
                    input={input}
                    onInputChange={handleInputChange}
                    attachments={attachments}
                    onAddAttachments={handleAddAttachments}
                    onRemoveAttachment={(id) => {
                      const activeController = videoUploadAbortRefs.current.get(id);
                      if (activeController) {
                        activeController.abort();
                        videoUploadAbortRefs.current.delete(id);
                      }
                      setAttachments((prev) => prev.filter((a) => a.id !== id));
                    }}
                    attachedLocation={attachedLocation}
                    onRemoveAttachedLocation={() => setAttachedLocation(null)}
                    onOpenLocationPage={() => {
                      if (!isDmScope && isGroupChatLockedNow()) {
                        showInfoNotice(
                          'The community is currently closed. Location sharing is disabled until reopened.'
                        );
                        return;
                      }
                      setBotMode(false);
                      setActiveView('location');
                    }}
                    onOpenPaymentPage={() => {
                      if (!isDmScope && isGroupChatLockedNow()) {
                        showInfoNotice(
                          'The community is currently closed. Payments are disabled until reopened.'
                        );
                        return;
                      }
                      setBotMode(false);
                      setActiveView('payment');
                    }}
                    onOpenPollModal={() => {
                      if (!isDmScope && isGroupChatLockedNow()) {
                        showInfoNotice(
                          'The community is currently closed. Polls are disabled until reopened.'
                        );
                        return;
                      }
                      setBotMode(false);
                      setPollModalOpen(true);
                    }}
                    memberNames={memberNames}
                    memberStatusByName={Object.fromEntries(
                      members
                        .filter((m) => m.id !== memberProfile.id && m.availabilityStatus)
                        .map((m) => [m.fullName.trim().toLowerCase(), m.availabilityStatus!])
                    )}
                    replyingTo={replyingTo}
                    onCancelReply={() => setReplyingTo(null)}
                    editingMessage={editingMessage}
                    onCancelEdit={handleCancelEditMessage}
                    onSaveEdit={handleSaveEditedMessage}
                    isModerating={isModerating || (isDmScope && isDmBlocked)}
                    isRecordingVoice={isRecordingVoice}
                    voiceDurationSec={voiceDurationSec}
                    onStartVoiceRecording={startVoiceRecording}
                    onStopAndSendVoiceRecording={stopAndSendVoiceRecording}
                    onCancelVoiceRecording={cancelVoiceRecording}
                    inCall={voiceCall.inCall}
                    callActive={callParticipants.length > 0}
                    isConnectingCall={voiceCall.isConnecting}
                    isMuted={isDmScope ? false : isCurrentlyMuted}
                    mutedUntil={isDmScope ? null : memberProfile.mutedUntil ?? null}
                    onOpenGameWorld={() => setActiveView('gameworld')}
                    onOpenGameVs={() => void handleStartGameVs()}
                    chatScope={isDmScope ? 'direct' : 'community'}
                    activeView={activeView}
                    muteLabel={isDmScope ? null : memberProfile.muteLabel ?? null}
                    muteReason={isDmScope ? null : memberProfile.muteReason ?? null}
                    groupLocked={isDmScope ? false : isGroupChatLocked}
                    groupLockedUntilMs={
                      isDmScope ? null : communityChatState?.lockedUntilMs ?? null
                    }
                    groupLockLabel={isDmScope ? null : communityChatState?.lockLabel ?? null}
                    groupLockReason={isDmScope ? null : communityChatState?.lockReason ?? null}
                    isFounder={memberProfile.isFounder}
                    onFounderUnlockGroup={() => void handleFounderUnlockGroup()}
                    onCallClick={handleStartOrOpenCall}
                    onSend={sendMessage}
                    onPreviewDocument={(att) => setPreviewAttachment(att)}
                    onPreviewMedia={(att, list) => {
                      const items = list && list.length > 0 ? list : [att];
                      const index = Math.max(
                        0,
                        items.findIndex((i) => i.id === att.id)
                      );
                      setPreviewMediaState({ items, index });
                    }}
                    canUseBot={!isDmScope && canUseBot}
                    botMode={!isDmScope && canUseBot && botMode}
                    chatThemeId={activeChatThemeId}
                    themeMode={theme}
                    oneTimeMedia={oneTimeMedia}
                    onToggleOneTimeMedia={() => setOneTimeMedia((prev) => !prev)}
                    alienMode={isDmScope ? dmAlienMode : false}
                    onToggleAlienMode={
                      isDmScope ? () => void handleToggleDmAlienMode() : undefined
                    }
                    onToggleBotMode={() =>
                      setBotMode((prev) => {
                        if (isDmScope || attachments.length > 0 || attachedLocation) {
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

                  <PoweredByEcoFooter
                    tone={composerPalette.isDarkSurface ? 'on-dark' : 'on-light'}
                    style={{ color: composerPalette.secondaryText }}
                    className="relative z-20 pt-0 pb-1"
                  />
                </>
              )}
                </motion.div>
            </>
          )}
        </div>

        {/* Dedicated Document Previewer Modal */}
        <DocumentPreviewModal
          attachment={previewAttachment}
          onClose={() => setPreviewAttachment(null)}
        />

        {/* Fullscreen Zoomable Media Slideshow Modal */}
        <MediaPreviewModal
          mediaItems={previewMediaState?.items || null}
          initialIndex={previewMediaState?.index ?? 0}
          ephemeralSession={previewEphemeralSession}
          onEphemeralVaporized={(msgId) =>
            setLocallyExpiredEphemeralIds((prev) => ({ ...prev, [msgId]: true }))
          }
          onClose={() => {
            setPreviewMediaState(null);
            setPreviewEphemeralSession(null);
          }}
        />

        {/* Poll Creator Modal */}
        <PollCreatorModal
          isOpen={pollModalOpen}
          onClose={() => setPollModalOpen(false)}
          onSubmit={handleCreatePoll}
        />

        {/* Max 10 Media Limit Notification Modal */}
        <MaxMediaLimitModal
          isOpen={Boolean(maxMediaExceededModal)}
          attemptedCount={maxMediaExceededModal?.count}
          onClose={() => setMaxMediaExceededModal(null)}
        />

        {/* Interactive First-Time & On-Demand Onboarding Tour */}
        <OnboardingTourModal
          isOpen={onboardingOpen}
          memberName={memberProfile.fullName}
          isVerified={Boolean(
            memberProfile.verified || memberProfile.isFounder || memberProfile.isAdmin
          )}
          isFounder={memberProfile.isFounder}
          onClose={() => {
            if (memberProfile?.id) {
              try {
                localStorage.setItem(`beepboop_onboarding_done_${memberProfile.id}`, '1');
              } catch {
                // Ignore storage errors
              }
            }
            setOnboardingOpen(false);
          }}
        />

        {/* Notifications Modal */}
        <NotificationsModal
          isOpen={notificationsOpen}
          notifications={notifications}
          onClose={() => setNotificationsOpen(false)}
          onMarkDone={(id) => void handleMarkNotificationDone(id)}
          onRemoveNotification={(id) => void handleRemoveNotification(id)}
          onNotificationClick={handleNotificationClick}
        />

        {/* Custom Status Lightbox (for viewing member notes) */}
        <CustomStatusLightbox
          member={
            inspectingCustomMember
              ? memberById[inspectingCustomMember.id] || inspectingCustomMember
              : null
          }
          onClose={() => setInspectingCustomMember(null)}
        />

        {/* Delete Choice Modal: Transparent glassmorphic with boxless options and no top-right X */}
        <AnimatePresence>
          {deleteChoiceModal && (
            <div
              onClick={() => setDeleteChoiceModal(null)}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-md"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                transition={{ duration: 0.18 }}
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-label="Delete message options"
                className="w-full max-w-sm rounded-3xl border border-white/25 dark:border-purple-300/20 bg-white/15 dark:bg-[#170C2E]/35 backdrop-blur-2xl p-6 shadow-2xl space-y-4 text-white"
              >
                {/* Clean Header without top-right X button */}
                <div className="flex items-center gap-3">
                  <Trash2 className="w-5 h-5 text-red-400 shrink-0" />
                  <div>
                    <h3 className="text-sm font-bold text-white tracking-tight">
                      {deleteChoiceModal.messageIds.length === 1
                        ? 'Delete Message?'
                        : `Delete ${deleteChoiceModal.messageIds.length} Messages?`}
                    </h3>
                    <p className="text-xs text-white/75">
                      Choose how you want to remove this message.
                    </p>
                  </div>
                </div>

                {/* Completely Boxless Options */}
                <div className="divide-y divide-white/15 pt-1">
                  <button
                    type="button"
                    onClick={handleConfirmDeleteForMe}
                    className="w-full flex items-center gap-3 py-3.5 px-1 text-left transition-opacity hover:opacity-80 cursor-pointer group"
                  >
                    <User className="w-4 h-4 text-purple-200 shrink-0 transition-transform group-hover:scale-110" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white group-hover:text-purple-200 transition-colors">
                        Delete for Me
                      </div>
                      <div className="text-[11px] text-white/70">
                        Removes only from your view (10s Undo available)
                      </div>
                    </div>
                  </button>

                  {deleteChoiceModal.canDeleteForEveryone && (
                    <button
                      type="button"
                      onClick={handleConfirmDeleteForEveryone}
                      className="w-full flex items-center gap-3 py-3.5 px-1 text-left transition-opacity hover:opacity-85 cursor-pointer group"
                    >
                      <Users className="w-4 h-4 text-red-300 shrink-0 transition-transform group-hover:scale-110" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-red-300 group-hover:text-red-200 transition-colors">
                          Delete for Everyone
                        </div>
                        <div className="text-[11px] text-red-200/75">
                          Permanently deletes for all community members
                        </div>
                      </div>
                    </button>
                  )}
                </div>

                {/* Single Bottom Cancel Button */}
                <div className="pt-1 border-t border-white/15">
                  <button
                    type="button"
                    onClick={() => setDeleteChoiceModal(null)}
                    className="w-full pt-3 pb-1 text-xs font-semibold text-white/80 hover:text-white transition-colors cursor-pointer text-center"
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
        {/* 1-on-1 Personal Audio & Video Call Modal */}
        <DirectCallModal
          callStatus={directCall.callStatus}
          callMode={directCall.callMode}
          peerMember={directCall.peerMember}
          currentAvailability={memberProfile.availabilityStatus}
          localStream={directCall.localStream}
          remoteStream={directCall.remoteStream}
          isMicMuted={directCall.isMicMuted}
          isCameraEnabled={directCall.isCameraEnabled}
          isSpeakerMuted={directCall.isSpeakerMuted}
          peerMicMuted={directCall.peerMicMuted}
          peerCameraEnabled={directCall.peerCameraEnabled}
          facingMode={directCall.facingMode}
          canFlipCamera={directCall.canFlipCamera}
          callDurationSec={directCall.callDurationSec}
          callError={directCall.callError}
          onClearError={directCall.clearCallError}
          onAccept={() => void directCall.acceptIncomingCall()}
          onDecline={() => directCall.declineIncomingCall()}
          onEnd={() => directCall.endDirectCall()}
          onToggleMic={directCall.toggleMicMute}
          onToggleCamera={() => void directCall.toggleCameraEnabled()}
          onFlipCamera={() => void directCall.flipCamera()}
          onToggleSpeaker={directCall.toggleSpeakerMute}
        />

        {/* 1-on-1 Live 14M28 Neon World VS Battle Modal */}
        {activeGameVsMessageId &&
          isDmScope &&
          activeDirectPeer &&
          (() => {
            const vsMsg = directMessages.find((m) => m.id === activeGameVsMessageId);
            if (!vsMsg?.gameVs) return null;
            return (
              <GameVsModal
                battle={vsMsg.gameVs}
                currentMember={memberProfile}
                peerMember={activeDirectPeer}
                userEmail={memberProfile.email || auth.currentUser?.email || ''}
                onSyncScore={handleSyncGameVsScore}
                onClose={() => setActiveGameVsMessageId(null)}
              />
            );
          })()}
      </div>
    </div>
  );

  return (
    <MotionConfig reducedMotion="user">
      <ScreenshotPrivacyShield
        enabled={Boolean(memberProfile) && activeView === 'chat'}
      >
        {appContent}
      </ScreenshotPrivacyShield>
    </MotionConfig>
  );
}
