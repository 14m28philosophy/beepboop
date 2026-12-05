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
  kind: 'image' | 'video' | 'audio' | 'text';
  attachmentSource?: 'voice' | 'file';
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
  durationSec?: number;
  participantCount?: number;
}

export interface BotChartPoint {
  label: string;
  value: number;
  detail?: string;
}

export interface BotChartData {
  title: string;
  subtitle?: string;
  type: 'bar' | 'donut' | 'line';
  unitLabel?: string;
  data: BotChartPoint[];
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
    };

export type AvailabilityStatus = 'available' | 'focusing' | 'dnd';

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
  reactions?: Record<string, string[]>;
  pinned?: boolean;
  pinnedAt?: number;
  pinnedBy?: string;
  pinnedByName?: string;
}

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
  lastReadAtMs?: number;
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
