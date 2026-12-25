export type ChatMode = 'daily' | 'gmc';

export type AvatarColorId =
  | 'purple'
  | 'violet'
  | 'indigo'
  | 'rose'
  | 'emerald'
  | 'sky';

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  dataUrl: string;
  textContent?: string;
  durationSec?: number;
  posterDataUrl?: string;
  localVideoId?: string;
  ownerEmail?: string;
  localStorageKey?: string;
  kind: 'image' | 'video' | 'audio' | 'text';
  attachmentSource?: 'voice' | 'file';
  speechHint?: string;
  uploadStatus?: 'uploading' | 'ready';
  uploadProgress?: number;
}

export interface HiddenMessagesState {
  hiddenIds: string[];
  hiddenBeforeMs: number;
}

export interface ReplyReference {
  id: string;
  senderName: string;
  contentSnippet: string;
  attachmentKind?: Attachment['kind'];
}

export interface CallLogMetadata {
  event: 'started' | 'ended';
  actorName: string;
  actorId?: string;
  mode?: 'audio' | 'video';
  durationSec?: number;
  participantCount?: number;
}

export type BotChartColorTheme =
  | 'default'
  | 'rainbow'
  | 'mix'
  | 'sunset'
  | 'neon'
  | 'ocean'
  | 'forest'
  | 'gold'
  | 'pastel'
  | 'custom';

export interface BotChartPoint {
  label: string;
  value: number;
  detail?: string;
  color?: string;
}

export interface BotChartData {
  title: string;
  subtitle?: string;
  insight?: string;
  accentColor?: string;
  colorTheme?: BotChartColorTheme;
  colors?: string[];
  type: 'bar' | 'donut' | 'line';
  unitLabel?: string;
  data: BotChartPoint[];
}

export type BotColorPreset =
  | 'default'
  | 'purple'
  | 'red'
  | 'rose'
  | 'pink'
  | 'orange'
  | 'amber'
  | 'emerald'
  | 'teal'
  | 'sky'
  | 'blue'
  | 'indigo'
  | 'slate'
  | 'rainbow'
  | 'mix'
  | 'sunset'
  | 'neon'
  | 'gold'
  | 'ocean'
  | 'aurora';

export type BotFontStyle =
  | 'default'
  | 'serif'
  | 'mono'
  | 'handwritten'
  | 'bold'
  | 'italic';

export interface BotMessageStyle {
  textColor?: BotColorPreset | string;
  bubbleColor?: BotColorPreset | string;
  fontStyle?: BotFontStyle;
}

export interface BotProposalData {
  id: string;
  title: string;
  description: string;
  capabilityKey?:
    | 'allowCustomColors'
    | 'allowCustomFonts'
    | 'allowDetailedCharts'
    | 'allowWebLinks'
    | 'allowAdaptiveMemory'
    | 'guideline';
  guidelineText?: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedByName?: string;
  resolvedByName?: string;
  resolvedAtMs?: number;
}

export interface MrBotConfig {
  allowCustomColors: boolean;
  allowCustomFonts: boolean;
  allowDetailedCharts: boolean;
  allowWebLinks: boolean;
  allowAdaptiveMemory: boolean;
  learnedGuidelines: string[];
  updatedAtMs?: number;
  updatedByName?: string;
}

export type MrBotMemberActionKind =
  | 'verify'
  | 'unverify'
  | 'make_admin'
  | 'remove_admin'
  | 'mute'
  | 'unmute'
  | 'remove'
  | 'ban';

export type MrBotAction =
  | {
      type: 'delete_messages';
      messageIds: string[];
      reason?: string;
    }
  | {
      type: 'moderate_member';
      targetId: string;
      targetName: string;
      action: MrBotMemberActionKind;
      mutedUntil?: number | null;
      muteLabel?: string;
      reason?: string;
    }
  | {
      type: 'set_group_lock';
      locked: boolean;
      isTimed: boolean;
      lockedUntil: number | null;
      durationLabel: string;
      reason?: string;
    };

export interface CommunityChatState {
  isLocked: boolean;
  lockedUntilMs: number;
  lockLabel: string;
  lockReason: string;
  lockedById: string;
  lockedByName: string;
  updatedAt: number;
}

export type AvailabilityStatus = 'available' | 'focusing' | 'dnd' | 'custom';

export interface LiveLinkMetadata {
  url: string;
  title: string;
  description?: string;
}

export interface PaymentMetadata {
  amount: number;
  currency: string;
  note?: string;
  recipientId?: string;
  recipientName?: string;
  recipientAvatarColor?: AvatarColorId;
  recipientRoleTitle?: string;
  isAllMembers?: boolean;
  recipientCount?: number;
  amountPerMember?: number;
  status?: 'completed' | 'pending' | 'user_dropped' | 'failed';
  gatewayStatus?: 'SUCCESS' | 'PENDING' | 'USER_DROPPED' | 'FAILED';
  failureReason?: string;
  cashfreeOrderId?: string;
  cfPaymentId?: string;
  paymentMode?: string;
}

export type PaymentAppPreference =
  | 'any'
  | 'gpay'
  | 'phonepe'
  | 'paytm'
  | 'bhim'
  | 'amazonpay'
  | 'cred'
  | 'whatsapp'
  | 'supermoney'
  | 'navi'
  | 'other';

export interface MemberPaymentProfile {
  uid: string;
  accountHolderName: string;
  upiId: string;
  bankName: string;
  accountLast4?: string;
  ifscCode?: string;
  preferredApp: PaymentAppPreference;
  otherUpiApp?: string;
  pinHash?: string;
  updatedAt: number;
}

export interface LocationMetadata {
  latitude: number;
  longitude: number;
  name?: string;
  address?: string;
  purpose?: string;
  googleMapsUrl: string;
}

export interface PollOption {
  id: string;
  label: string;
  votes: string[];
}

export interface PollMetadata {
  question: string;
  options: PollOption[];
  allowMultiple: boolean;
  closed: boolean;
  createdBy: string;
  closedAtMs?: number;
}

export interface GameVsBattleData {
  matchId: string;
  challengerId: string;
  challengerName: string;
  opponentId: string;
  opponentName: string;
  challengerScore: number;
  opponentScore: number;
  challengerCoinsDelta?: number;
  opponentCoinsDelta?: number;
  challengerFinished?: boolean;
  opponentFinished?: boolean;
  status: 'active' | 'finished';
  winnerId?: string;
  winnerName?: string;
  startedAtMs: number;
  updatedAtMs: number;
}

export type DirectCallMode = 'audio' | 'video';

export type DirectMessageDeliveryStatus = 'sending' | 'sent' | 'delivered' | 'seen';

export interface DirectChatThread {
  id: string;
  participants: string[];
  blockedBy: Record<string, boolean>;
  clearedBeforeBy: Record<string, number>;
  lastReadAtMsBy: Record<string, number>;
  themeBy: Record<string, string>;
  alienMode?: boolean;
  alienModeUpdatedBy?: string;
  updatedAt: number;
}

export interface DirectCallAlert {
  callId: string;
  threadId: string;
  fromMemberId: string;
  fromMemberName: string;
  fromAvatarUrl?: string;
  fromAvatarColor?: AvatarColorId;
  mode: DirectCallMode;
  startedAt: number;
}

export type EphemeralMessageMode = 'message' | 'picture' | 'video';

export interface EphemeralMessageMetadata {
  mode: EphemeralMessageMode;
  ttlSec: number;
  viewedByPeerAtMs?: number;
  expiresAtMs?: number;
  openedByPeer?: boolean;
  videoDurationSec?: number;
  vaporizeOnExpire?: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  editedAt?: number;
  senderId?: string;
  senderName?: string;
  senderRoleTitle?: string;
  senderAvatarColor?: AvatarColorId;
  senderVerified?: boolean;
  attachments?: Attachment[];
  replyTo?: ReplyReference;
  callLog?: CallLogMetadata;
  chart?: BotChartData;
  payment?: PaymentMetadata;
  location?: LocationMetadata;
  liveLink?: LiveLinkMetadata;
  poll?: PollMetadata;
  gameVs?: GameVsBattleData;
  alienEvent?: AlienEventMetadata;
  ephemeral?: EphemeralMessageMetadata;
  reactions?: Record<string, string[]>;
  botStyle?: BotMessageStyle;
  botProposal?: BotProposalData;
  pinned?: boolean;
  pinnedAt?: number;
  pinnedBy?: string;
  pinnedByName?: string;
  hasPendingWrites?: boolean;
}

export type SubscriptionStatus =
  | 'none'
  | 'INITIALIZED'
  | 'ACTIVE'
  | 'ON_HOLD'
  | 'PAST_DUE'
  | 'PAUSED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'FAILED';

export interface MemberProfile {
  id: string;
  fullName: string;
  roleTitle: string;
  bio: string;
  email?: string;
  hasPassword?: boolean;
  avatarColor: AvatarColorId;
  avatarUrl?: string;
  availabilityStatus?: AvailabilityStatus;
  customStatus?: string;
  customStatusUpdatedAtMs?: number;
  customStatusColor?: string;
  customStatusFont?: string;
  lastReadAtMs?: number;
  lastSeenAtMs?: number;
  isFounder: boolean;
  isAdmin?: boolean;
  verified: boolean;
  joinedAt: number;
  nameChangePending?: boolean;
  nameChangeApproved?: boolean;
  isMuted?: boolean;
  mutedUntil?: number | null;
  muteLabel?: string;
  muteReason?: string;
  mutedBySystem?: boolean;
  paymentConfigured?: boolean;
  paymentVerified?: boolean;
  paymentIntegrityHash?: string;
  subscriptionVerified?: boolean;
  subscriptionId?: string;
  subscriptionStatus?: SubscriptionStatus;
  subscriptionNextChargeAtMs?: number;
  subscriptionLastChargedAtMs?: number;
  gameBadgeId?: string;
  gameCoins?: number;
}

export interface NameChangeRequest {
  id: string;
  memberId: string;
  currentName: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: number;
  resolvedAt?: number;
}

export interface BanDetails {
  uid: string;
  reason: string;
  bannedAt?: number;
  memberName?: string;
  memberBio?: string;
}

export interface UnbanRequest {
  id: string;
  uid: string;
  applicantName: string;
  applicantEmail: string;
  banReason: string;
  message: string;
  screenshots: string[];
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: number;
  resolvedAt?: number;
}

export type NotificationType =
  | 'call'
  | 'abuse_warning'
  | 'name_approved'
  | 'name_rejected'
  | 'account_update'
  | 'payment_received';

export interface AppNotification {
  id: string;
  memberId: string;
  type: NotificationType;
  title: string;
  message: string;
  createdAt: number;
  read: boolean;
}

export interface CallParticipant {
  memberId: string;
  fullName: string;
  roleTitle: string;
  avatarColor: AvatarColorId;
  isFounder: boolean;
  verified: boolean;
  muted: boolean;
  speaking: boolean;
  noiseGuard: boolean;
  joinedAt: number;
}

export interface IncomingCallAlert {
  initiatorId: string;
  initiatorName: string;
  startedAt: number;
}

export interface TypingMember {
  memberId: string;
  fullName: string;
  avatarColor: AvatarColorId;
}

export interface CommunityStatusResponse {
  initialized: boolean;
  memberCount: number;
}

export interface CommunityJoinResponse {
  token: string;
  member: MemberProfile;
  communityCode: string;
  members: MemberProfile[];
  messages: ChatMessage[];
  onlineMemberIds: string[];
  callParticipants: CallParticipant[];
  callStartedAt: number | null;
  notifications: AppNotification[];
  nameRequests?: NameChangeRequest[];
}

export type AlienThemeKey =
  | 'nebula_monday'
  | 'discovery_tuesday'
  | 'scifi_wednesday'
  | 'orbit_thursday'
  | 'stargazer_friday'
  | 'alien_saturday'
  | 'cosmic_sunday';

export type AlienTopicId =
  | 'cosmic_lounge'
  | 'icebreakers'
  | 'weekly_theme'
  | 'late_night_theories'
  | 'mini_games';

export type AlienTabId = 'hangouts' | 'games' | 'polls' | 'events';

export type AlienEventKey =
  | 'saturday_party'
  | 'wednesday_madness'
  | 'sunday_chill';

export interface AlienEventMetadata {
  eventKey: AlienEventKey;
  title: string;
  subtitle: string;
  scheduleLabel: string;
  dayWindowLabel: string;
  ctaLabel: string;
  targetTab: AlienTabId;
  dateKey: string;
  themeKey: AlienThemeKey;
}

export type AlienPollKind = 'poll' | 'survey' | 'weekly_activity' | 'this_or_that';

export type AlienPromptKind =
  | 'chat'
  | 'icebreaker'
  | 'trivia'
  | 'would_you_rather'
  | 'weekly_challenge'
  | 'welcome'
  | 'about_me'
  | 'truth_or_dare'
  | 'confession';

export interface AlienCardData {
  badgeLabel?: string;
  promptText?: string;
  vibeWords?: string;
  craving?: string;
  hotTake?: string;
  talent?: string;
  optionA?: string;
  optionB?: string;
  answerReveal?: string;
}

export interface AlienState {
  activeThemeKey: AlienThemeKey;
  weekKey: string;
  lastAutoDateKey: string;
  lastAutoPollAtMs: number;
  lastAutoIcebreakerAtMs: number;
  icebreakerCursor: number;
  updatedById?: string;
}

export interface AlienPollItem {
  id: string;
  kind: AlienPollKind;
  question: string;
  description: string;
  topicTag: string;
  themeKey: AlienThemeKey | '';
  options: PollOption[];
  allowMultiple: boolean;
  closed: boolean;
  autoGenerated: boolean;
  createdBy: string;
  createdByName: string;
  createdAt: number;
  closedAtMs?: number;
}

export interface AlienHangoutMessage {
  id: string;
  topic: AlienTopicId;
  role: 'user' | 'alien';
  senderId: string;
  senderName: string;
  senderRoleTitle: string;
  senderVerified: boolean;
  content: string;
  promptKind: AlienPromptKind;
  themeKey: AlienThemeKey | '';
  cardData?: AlienCardData;
  reactions?: Record<string, string[]>;
  createdAt: number;
}

