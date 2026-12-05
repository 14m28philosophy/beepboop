import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limitToLast,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { OperationType, auth, db, handleFirestoreError } from '../firebase';
import type {
  AppNotification,
  Attachment,
  AvailabilityStatus,
  BanDetails,
  BotChartData,
  CallLogMetadata,
  ChatMessage,
  HiddenMessagesState,
  LiveLinkMetadata,
  LocationMetadata,
  MemberPaymentProfile,
  MemberProfile,
  NameChangeRequest,
  NotificationType,
  PaymentAppPreference,
  PaymentMetadata,
  ReplyReference,
  UnbanRequest,
} from '../types/chat';
import type { MemberActionType } from '../components/MemberActionModal';

const CODE_REGEX = /^[A-Z0-9-]+$/;

export function makeId(): string {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function generateCommunityCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let part1 = '';
  let part2 = '';
  for (let i = 0; i < 3; i++) {
    part1 += alphabet[bytes[i] % alphabet.length];
    part2 += alphabet[bytes[i + 3] % alphabet.length];
  }
  return `BB-${part1}-${part2}`;
}

export function normalizeCommunityCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 32);
}

export function isValidCommunityCodeFormat(code: string): boolean {
  return code.length >= 4 && code.length <= 32 && CODE_REGEX.test(code);
}

export async function sha256Hex(raw: string): Promise<string> {
  const encoded = new TextEncoder().encode(raw);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function toMillis(ts: unknown, fallback = Date.now()): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (
    ts &&
    typeof ts === 'object' &&
    'toMillis' in ts &&
    typeof (ts as { toMillis?: unknown }).toMillis === 'function'
  ) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (typeof ts === 'number' && Number.isFinite(ts)) return ts;
  return fallback;
}

function sanitizeRoleTitle(
  isFounder: boolean,
  isAdmin: boolean
): MemberProfile['roleTitle'] {
  if (isFounder) return 'Community Founder';
  if (isAdmin) return 'Community Admin';
  return 'Member';
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      return value;
    }
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        clean[k] = stripUndefinedDeep(v);
      }
    }
    return clean as T;
  }
  return value;
}

function mapMemberDoc(raw: Record<string, unknown>, email?: string): MemberProfile {
  const isFounder = Boolean(raw.isFounder);
  const isAdmin = Boolean(raw.isAdmin && !isFounder);
  const verified = Boolean(isFounder || isAdmin || raw.verified);
  const isMuted = Boolean(raw.isMuted);
  const muteIsTimed = Boolean(raw.muteIsTimed);
  const rawMutedUntil =
    typeof raw.mutedUntil === 'number' && raw.mutedUntil > 0 ? raw.mutedUntil : null;
  const expiredMute = isMuted && muteIsTimed && rawMutedUntil !== null && Date.now() >= rawMutedUntil;
  const rawStatus = raw.availabilityStatus;
  const availabilityStatus: AvailabilityStatus =
    rawStatus === 'focusing' || rawStatus === 'dnd' ? rawStatus : 'available';
  const rawAvatarUrl =
    typeof raw.avatarUrl === 'string' && raw.avatarUrl.startsWith('data:image/')
      ? raw.avatarUrl
      : undefined;
  const rawLastReadAtMs =
    typeof raw.lastReadAtMs === 'number' && Number.isFinite(raw.lastReadAtMs) && raw.lastReadAtMs > 0
      ? Math.round(raw.lastReadAtMs)
      : undefined;

  return {
    id: String(raw.id || ''),
    fullName: String(raw.fullName || 'Member'),
    roleTitle: sanitizeRoleTitle(isFounder, isAdmin),
    bio: String(raw.bio || ''),
    email,
    avatarColor: 'purple',
    avatarUrl: rawAvatarUrl,
    availabilityStatus,
    lastReadAtMs: rawLastReadAtMs,
    isFounder,
    isAdmin,
    verified,
    joinedAt: toMillis(raw.joinedAt),
    nameChangePending: Boolean(raw.nameChangePending),
    nameChangeApproved: Boolean(raw.nameChangeApproved),
    isMuted: expiredMute ? false : isMuted,
    mutedUntil: expiredMute ? null : rawMutedUntil,
    muteLabel: expiredMute ? undefined : (String(raw.muteLabel || '') || undefined),
    muteReason: expiredMute ? undefined : (String(raw.muteReason || '') || undefined),
    mutedBySystem: expiredMute ? undefined : Boolean(raw.mutedBySystem),
    paymentConfigured: Boolean(raw.paymentConfigured),
    paymentVerified: Boolean(raw.paymentVerified),
    paymentIntegrityHash:
      typeof raw.paymentIntegrityHash === 'string' ? raw.paymentIntegrityHash : '',
  };
}

function mapMessageDoc(raw: Record<string, unknown>): ChatMessage {
  const editedAtMs =
    typeof raw.editedAtMs === 'number' && raw.editedAtMs > 0 ? raw.editedAtMs : undefined;
  const rawAttachments = Array.isArray(raw.attachments)
    ? (raw.attachments as Attachment[])
    : [];
  const msg: ChatMessage = {
    id: String(raw.id || ''),
    role: raw.role === 'assistant' ? 'assistant' : 'user',
    content: String(raw.content || ''),
    createdAt: toMillis(raw.createdAt),
    senderId: typeof raw.senderId === 'string' ? raw.senderId : undefined,
    senderName: typeof raw.senderName === 'string' ? raw.senderName : undefined,
    senderRoleTitle:
      typeof raw.senderRoleTitle === 'string' ? raw.senderRoleTitle : undefined,
    senderAvatarColor: 'purple',
    senderVerified: Boolean(raw.senderVerified),
  };
  if (editedAtMs) msg.editedAt = editedAtMs;
  if (rawAttachments.length > 0) msg.attachments = rawAttachments;
  if (raw.replyTo && typeof raw.replyTo === 'object') {
    msg.replyTo = raw.replyTo as ReplyReference;
  }
  if (raw.callLog && typeof raw.callLog === 'object') {
    msg.callLog = raw.callLog as CallLogMetadata;
  }
  if (raw.chart && typeof raw.chart === 'object') {
    msg.chart = raw.chart as BotChartData;
  }
  if (raw.liveLink && typeof raw.liveLink === 'object') {
    msg.liveLink = raw.liveLink as LiveLinkMetadata;
  }
  if (raw.payment && typeof raw.payment === 'object') {
    msg.payment = raw.payment as PaymentMetadata;
  }
  if (raw.location && typeof raw.location === 'object') {
    msg.location = raw.location as LocationMetadata;
  }
  if (raw.reactions && typeof raw.reactions === 'object' && !Array.isArray(raw.reactions)) {
    const cleanReactions: Record<string, string[]> = {};
    for (const [emoji, voters] of Object.entries(raw.reactions as Record<string, unknown>)) {
      if (typeof emoji === 'string' && emoji.trim() && Array.isArray(voters)) {
        const cleanVoters = voters.filter((v): v is string => typeof v === 'string' && v.length > 0);
        if (cleanVoters.length > 0) {
          cleanReactions[emoji] = cleanVoters;
        }
      }
    }
    if (Object.keys(cleanReactions).length > 0) {
      msg.reactions = cleanReactions;
    }
  }
  if (raw.pinned === true) {
    msg.pinned = true;
    if (typeof raw.pinnedAtMs === 'number' && raw.pinnedAtMs > 0) {
      msg.pinnedAt = raw.pinnedAtMs;
    }
    if (typeof raw.pinnedBy === 'string' && raw.pinnedBy) {
      msg.pinnedBy = raw.pinnedBy;
    }
    if (typeof raw.pinnedByName === 'string' && raw.pinnedByName) {
      msg.pinnedByName = raw.pinnedByName;
    }
  }
  return msg;
}

function mapNotificationDoc(raw: Record<string, unknown>): AppNotification {
  return {
    id: String(raw.id || ''),
    memberId: String(raw.memberId || ''),
    type: (raw.type as NotificationType) || 'account_update',
    title: String(raw.title || 'Update'),
    message: String(raw.message || ''),
    createdAt: toMillis(raw.createdAt),
    read: Boolean(raw.read),
  };
}

function mapNameRequestDoc(raw: Record<string, unknown>): NameChangeRequest {
  const resolvedAtMs =
    typeof raw.resolvedAtMs === 'number' && raw.resolvedAtMs > 0
      ? raw.resolvedAtMs
      : undefined;
  return {
    id: String(raw.id || ''),
    memberId: String(raw.memberId || ''),
    currentName: String(raw.currentName || ''),
    status:
      raw.status === 'accepted' || raw.status === 'rejected' ? raw.status : 'pending',
    createdAt: toMillis(raw.createdAt),
    resolvedAt: resolvedAtMs,
  };
}

function mapUnbanRequestDoc(raw: Record<string, unknown>): UnbanRequest {
  const resolvedAtMs =
    typeof raw.resolvedAtMs === 'number' && raw.resolvedAtMs > 0
      ? raw.resolvedAtMs
      : undefined;
  const rawScreenshots = Array.isArray(raw.screenshots)
    ? raw.screenshots.filter(
        (s): s is string => typeof s === 'string' && s.startsWith('data:image/')
      )
    : [];
  return {
    id: String(raw.id || ''),
    uid: String(raw.uid || ''),
    applicantName: String(raw.applicantName || 'Member'),
    applicantEmail: String(raw.applicantEmail || ''),
    banReason: String(raw.banReason || ''),
    message: String(raw.message || ''),
    screenshots: rawScreenshots.slice(0, 5),
    status:
      raw.status === 'accepted' || raw.status === 'rejected' ? raw.status : 'pending',
    createdAt: toMillis(raw.createdAt),
    resolvedAt: resolvedAtMs,
  };
}

export async function checkCommunityStatus(): Promise<{
  initialized: boolean;
  founderName?: string;
}> {
  const path = 'community/meta';
  try {
    const snap = await getDoc(doc(db, 'community', 'meta'));
    if (!snap.exists()) {
      return { initialized: false };
    }
    const data = snap.data() as { initialized?: boolean; founderName?: string };
    return {
      initialized: Boolean(data.initialized),
      founderName: data.founderName,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function fetchOwnBanDetails(uid: string): Promise<BanDetails | null> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== uid || !currentUser.emailVerified) {
    return null;
  }
  const path = `bannedUsers/${uid}`;
  try {
    await currentUser.getIdToken();
    if (!auth.currentUser || auth.currentUser.uid !== uid) {
      return null;
    }
    const snap = await getDoc(doc(db, 'bannedUsers', uid));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      uid,
      reason:
        typeof data.reason === 'string' && data.reason.trim()
          ? data.reason
          : 'You have been banned from this BeepBoop community by the Founder.',
      bannedAt: data.createdAt ? toMillis(data.createdAt) : undefined,
      memberName:
        typeof data.memberName === 'string' && data.memberName.trim()
          ? data.memberName
          : undefined,
      memberBio:
        typeof data.memberBio === 'string' && data.memberBio.trim()
          ? data.memberBio
          : undefined,
    };
  } catch (err) {
    if (!auth.currentUser) {
      return null;
    }
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function checkBannedReason(uid: string): Promise<string | null> {
  const details = await fetchOwnBanDetails(uid);
  return details ? details.reason : null;
}

export function subscribeOwnBanStatus(
  uid: string,
  onBanChange: (details: BanDetails | null) => void
): () => void {
  const path = `bannedUsers/${uid}`;
  return onSnapshot(
    doc(db, 'bannedUsers', uid),
    (snap) => {
      if (!snap.exists()) {
        onBanChange(null);
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      onBanChange({
        uid,
        reason:
          typeof data.reason === 'string' && data.reason.trim()
            ? data.reason
            : 'You have been banned from this BeepBoop community by the Founder.',
        bannedAt: data.createdAt ? toMillis(data.createdAt) : undefined,
        memberName:
          typeof data.memberName === 'string' && data.memberName.trim()
            ? data.memberName
            : undefined,
        memberBio:
          typeof data.memberBio === 'string' && data.memberBio.trim()
            ? data.memberBio
            : undefined,
      });
    },
    (err) => {
      if (!auth.currentUser) return;
      handleFirestoreError(err, OperationType.GET, path);
    }
  );
}

export async function fetchOwnMemberAndEmail(uid: string): Promise<MemberProfile | null> {
  const memberPath = `members/${uid}`;
  let memberSnap;
  try {
    memberSnap = await getDoc(doc(db, 'members', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, memberPath);
  }
  if (!memberSnap.exists()) return null;

  let email: string | undefined;
  const privatePath = `members/${uid}/private/info`;
  try {
    const privSnap = await getDoc(doc(db, 'members', uid, 'private', 'info'));
    if (privSnap.exists()) {
      email = String((privSnap.data() as { email?: string }).email || '') || undefined;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, privatePath);
  }

  return mapMemberDoc(memberSnap.data() as Record<string, unknown>, email);
}

export async function createFounderCommunity(params: {
  uid: string;
  email: string;
  fullName: string;
  bio: string;
  communityCode: string;
}): Promise<MemberProfile> {
  const cleanName = params.fullName.trim().slice(0, 50);
  const cleanBio = params.bio.trim().slice(0, 120);
  const cleanEmail = params.email.trim().toLowerCase().slice(0, 160);
  const cleanCode = normalizeCommunityCode(params.communityCode);

  if (cleanName.length < 2) {
    throw new Error('Please enter your full name (at least 2 characters).');
  }
  if (!isValidCommunityCodeFormat(cleanCode)) {
    throw new Error(
      'Community Code must be 4–32 characters using letters, numbers, or hyphens.'
    );
  }

  const codeHash = await sha256Hex(cleanCode);
  const batch = writeBatch(db);

  batch.set(doc(db, 'community', 'meta'), {
    initialized: true,
    founderUid: params.uid,
    founderName: cleanName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'community', 'invite'), {
    code: cleanCode,
    codeHash,
    updatedBy: params.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'communityCodes', codeHash), {
    codeHash,
    active: true,
    createdBy: params.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'members', params.uid), {
    id: params.uid,
    fullName: cleanName,
    roleTitle: 'Community Founder',
    bio: cleanBio,
    avatarColor: 'purple',
    availabilityStatus: 'available',
    isFounder: true,
    isAdmin: false,
    verified: true,
    inviteCodeHash: codeHash,
    nameChangePending: false,
    nameChangeApproved: false,
    isMuted: false,
    mutedUntil: 0,
    muteIsTimed: false,
    muteLabel: '',
    muteReason: '',
    mutedBySystem: false,
    joinedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'members', params.uid, 'private', 'info'), {
    uid: params.uid,
    email: cleanEmail,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `members/${params.uid}`);
  }

  // Write initial welcome message after member doc exists
  const welcomeId = makeId();
  try {
    await setDoc(doc(db, 'messages', welcomeId), {
      id: welcomeId,
      role: 'assistant',
      content: `Welcome to BeepBoop, ${cleanName}! Your community is live and stored permanently in Firestore. Your Group Code (${cleanCode}) is protected inside your Sidebar—share it only with people you want to admit as Members.`,
      senderId: '__system__',
      senderName: 'BeepBoop',
      senderRoleTitle: 'Community System',
      senderAvatarColor: 'purple',
      senderVerified: true,
      attachments: [],
      editedAtMs: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-critical if welcome message fails
  }

  const created = await fetchOwnMemberAndEmail(params.uid);
  if (!created) {
    throw new Error('Account created, but profile could not be loaded.');
  }
  return created;
}

export async function joinMemberWithCode(params: {
  uid: string;
  email: string;
  fullName: string;
  bio: string;
  communityCode: string;
}): Promise<MemberProfile> {
  const cleanName = params.fullName.trim().slice(0, 50);
  const cleanBio = params.bio.trim().slice(0, 120);
  const cleanEmail = params.email.trim().toLowerCase().slice(0, 160);
  const cleanCode = normalizeCommunityCode(params.communityCode);

  if (cleanName.length < 2) {
    throw new Error('Please enter your full name (at least 2 characters).');
  }
  if (!isValidCommunityCodeFormat(cleanCode)) {
    throw new Error('Please enter a valid Group / Community Code.');
  }

  const codeHash = await sha256Hex(cleanCode);
  const codePath = `communityCodes/${codeHash}`;
  let codeSnap;
  try {
    codeSnap = await getDoc(doc(db, 'communityCodes', codeHash));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, codePath);
  }

  if (!codeSnap.exists() || (codeSnap.data() as { active?: boolean }).active !== true) {
    throw new Error(
      'Invalid or expired Group Code. Ask the Community Founder for the current code.'
    );
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'members', params.uid), {
    id: params.uid,
    fullName: cleanName,
    roleTitle: 'Member',
    bio: cleanBio,
    avatarColor: 'purple',
    availabilityStatus: 'available',
    isFounder: false,
    isAdmin: false,
    verified: false,
    inviteCodeHash: codeHash,
    nameChangePending: false,
    nameChangeApproved: false,
    isMuted: false,
    mutedUntil: 0,
    muteIsTimed: false,
    muteLabel: '',
    muteReason: '',
    mutedBySystem: false,
    joinedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'members', params.uid, 'private', 'info'), {
    uid: params.uid,
    email: cleanEmail,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `members/${params.uid}`);
  }

  const created = await fetchOwnMemberAndEmail(params.uid);
  if (!created) {
    throw new Error('Account created, but profile could not be loaded.');
  }
  return created;
}

export async function rotateCommunityCode(params: {
  founderUid: string;
  newCode?: string;
}): Promise<string> {
  const invitePath = 'community/invite';
  let currentHash = '';
  try {
    const invSnap = await getDoc(doc(db, 'community', 'invite'));
    if (invSnap.exists()) {
      currentHash = String((invSnap.data() as { codeHash?: string }).codeHash || '');
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, invitePath);
  }

  const nextCode = params.newCode
    ? normalizeCommunityCode(params.newCode)
    : generateCommunityCode();
  if (!isValidCommunityCodeFormat(nextCode)) {
    throw new Error('Invalid code format.');
  }
  const nextHash = await sha256Hex(nextCode);
  if (nextHash === currentHash) {
    return nextCode;
  }

  let existingEntry = false;
  try {
    const snap = await getDoc(doc(db, 'communityCodes', nextHash));
    existingEntry = snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `communityCodes/${nextHash}`);
  }

  const batch = writeBatch(db);
  if (currentHash) {
    batch.update(doc(db, 'communityCodes', currentHash), {
      active: false,
      updatedAt: serverTimestamp(),
    });
  }
  if (existingEntry) {
    batch.update(doc(db, 'communityCodes', nextHash), {
      active: true,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(doc(db, 'communityCodes', nextHash), {
      codeHash: nextHash,
      active: true,
      createdBy: params.founderUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  batch.update(doc(db, 'community', 'invite'), {
    code: nextCode,
    codeHash: nextHash,
    updatedBy: params.founderUid,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, invitePath);
  }
  return nextCode;
}

export async function updateOwnProfile(params: {
  member: MemberProfile;
  fullName: string;
  bio: string;
  avatarUrl?: string | null;
}): Promise<MemberProfile> {
  const cleanName = params.fullName.trim().slice(0, 50);
  const cleanBio = params.bio.trim().slice(0, 120);
  const nameChanged = cleanName !== params.member.fullName;

  if (nameChanged) {
    if (!params.member.nameChangeApproved) {
      throw new Error(
        'Name change is locked. Submit a name-change request for Founder approval.'
      );
    }
    if (cleanName.length < 2) {
      throw new Error('Full name must be at least 2 characters.');
    }
  }

  let nextAvatarUrl = params.member.avatarUrl;
  const updatePayload: Record<string, unknown> = {
    fullName: nameChanged ? cleanName : params.member.fullName,
    bio: cleanBio,
    nameChangeApproved: nameChanged ? false : Boolean(params.member.nameChangeApproved),
    nameChangePending: nameChanged ? false : Boolean(params.member.nameChangePending),
    updatedAt: serverTimestamp(),
  };

  if (params.avatarUrl !== undefined) {
    const trimmedAvatar = typeof params.avatarUrl === 'string' ? params.avatarUrl.trim() : '';
    if (trimmedAvatar) {
      if (
        !trimmedAvatar.match(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i) ||
        trimmedAvatar.length > 178_000
      ) {
        throw new Error('Generated avatar is too large or invalid. Please retake your selfie.');
      }
      updatePayload.avatarUrl = trimmedAvatar;
      nextAvatarUrl = trimmedAvatar;
    } else {
      updatePayload.avatarUrl = '';
      nextAvatarUrl = undefined;
    }
  }

  const path = `members/${params.member.id}`;
  try {
    await updateDoc(doc(db, 'members', params.member.id), updatePayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }

  return {
    ...params.member,
    fullName: nameChanged ? cleanName : params.member.fullName,
    bio: cleanBio,
    avatarUrl: nextAvatarUrl,
    nameChangeApproved: nameChanged ? false : Boolean(params.member.nameChangeApproved),
    nameChangePending: nameChanged ? false : Boolean(params.member.nameChangePending),
  };
}

export async function submitNameChangeRequest(
  member: MemberProfile
): Promise<MemberProfile> {
  if (member.nameChangeApproved) {
    throw new Error('Your name edit is already unlocked.');
  }

  const existingQ = query(
    collection(db, 'nameRequests'),
    where('memberId', '==', member.id)
  );
  let existingSnap;
  try {
    existingSnap = await getDocs(existingQ);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'nameRequests');
  }

  const alreadyPending = existingSnap.docs.some(
    (d) => (d.data() as { status?: string }).status === 'pending'
  );

  if (!alreadyPending) {
    const reqId = makeId();
    const reqPath = `nameRequests/${reqId}`;
    try {
      await setDoc(doc(db, 'nameRequests', reqId), {
        id: reqId,
        memberId: member.id,
        currentName: member.fullName.slice(0, 50),
        status: 'pending',
        resolvedAtMs: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, reqPath);
    }
  }

  const memPath = `members/${member.id}`;
  try {
    await updateDoc(doc(db, 'members', member.id), {
      nameChangePending: true,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, memPath);
  }

  return {
    ...member,
    nameChangePending: true,
  };
}

export async function resolveNameChangeRequest(params: {
  request: NameChangeRequest;
  decision: 'accept' | 'reject';
}): Promise<void> {
  const { request, decision } = params;
  const accepted = decision === 'accept';
  const memberRef = doc(db, 'members', request.memberId);

  let memberExists = false;
  try {
    const memberSnap = await getDoc(memberRef);
    memberExists = memberSnap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `members/${request.memberId}`);
  }

  const batch = writeBatch(db);

  batch.update(doc(db, 'nameRequests', request.id), {
    status: accepted ? 'accepted' : 'rejected',
    resolvedAtMs: Date.now(),
    updatedAt: serverTimestamp(),
  });

  if (memberExists) {
    batch.update(memberRef, {
      nameChangePending: false,
      nameChangeApproved: accepted,
      updatedAt: serverTimestamp(),
    });

    const notifId = makeId();
    batch.set(doc(db, 'members', request.memberId, 'notifications', notifId), {
      id: notifId,
      memberId: request.memberId,
      type: accepted ? 'name_approved' : 'name_rejected',
      title: accepted ? 'Name Change Accepted' : 'Name Change Rejected',
      message: accepted
        ? 'Your request to edit your name was accepted. Click here to update your name once.'
        : 'Your request to change your name was rejected by the Community Founder.',
      read: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `nameRequests/${request.id}`);
  }
}

export async function deleteNameChangeRequest(requestId: string): Promise<void> {
  const path = `nameRequests/${requestId}`;
  try {
    await deleteDoc(doc(db, 'nameRequests', requestId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function pushNotification(params: {
  memberId: string;
  type: NotificationType;
  title: string;
  message: string;
}): Promise<void> {
  const notifId = makeId();
  const path = `members/${params.memberId}/notifications/${notifId}`;
  try {
    await setDoc(doc(db, 'members', params.memberId, 'notifications', notifId), {
      id: notifId,
      memberId: params.memberId,
      type: params.type,
      title: params.title.slice(0, 120),
      message: params.message.slice(0, 500),
      read: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

const VALID_PAYMENT_APPS: ReadonlyArray<PaymentAppPreference> = [
  'any',
  'gpay',
  'phonepe',
  'paytm',
  'bhim',
  'amazonpay',
  'cred',
  'whatsapp',
  'supermoney',
  'navi',
  'other',
];

function normalizePaymentCompareText(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').toLowerCase();
}

export async function computePaymentIntegrityHash(params: {
  uid: string;
  accountHolderName: string;
  upiId: string;
  bankName: string;
}): Promise<string> {
  const canonical = [
    params.uid.trim(),
    normalizePaymentCompareText(params.accountHolderName),
    normalizePaymentCompareText(params.upiId),
    normalizePaymentCompareText(params.bankName),
  ].join('|');
  return sha256Hex(canonical);
}

export async function fetchOwnPaymentMethod(
  uid: string
): Promise<MemberPaymentProfile | null> {
  const path = `members/${uid}/private/payment`;
  try {
    const snap = await getDoc(doc(db, 'members', uid, 'private', 'payment'));
    if (!snap.exists()) return null;
    const raw = snap.data() as Record<string, unknown>;
    const rawApp = String(raw.preferredApp || 'any') as PaymentAppPreference;
    return {
      uid: String(raw.uid || uid),
      accountHolderName: String(raw.accountHolderName || ''),
      upiId: String(raw.upiId || ''),
      bankName: String(raw.bankName || ''),
      accountLast4: String(raw.accountLast4 || ''),
      ifscCode: String(raw.ifscCode || ''),
      preferredApp: VALID_PAYMENT_APPS.includes(rawApp) ? rawApp : 'any',
      otherUpiApp: typeof raw.otherUpiApp === 'string' ? raw.otherUpiApp : '',
      updatedAt: toMillis(raw.updatedAt),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveOwnPaymentMethod(params: {
  uid: string;
  accountHolderName: string;
  upiId: string;
  bankName: string;
  accountLast4?: string;
  ifscCode?: string;
  preferredApp: PaymentAppPreference;
  otherUpiApp?: string;
}): Promise<MemberPaymentProfile & { paymentIntegrityHash: string }> {
  const accountHolderName = params.accountHolderName.trim().slice(0, 80);
  const upiId = params.upiId.trim().toLowerCase().slice(0, 100);
  const bankName = params.bankName.trim().slice(0, 80);
  const accountLast4 = (params.accountLast4 || '').trim().slice(0, 4);
  const ifscCode = (params.ifscCode || '').trim().toUpperCase().slice(0, 11);
  const preferredApp: PaymentAppPreference = VALID_PAYMENT_APPS.includes(
    params.preferredApp
  )
    ? params.preferredApp
    : 'any';
  const otherUpiApp =
    preferredApp === 'other'
      ? (params.otherUpiApp || '').trim().slice(0, 50)
      : '';

  if (accountHolderName.length < 2) {
    throw new Error('Please enter the account holder name (at least 2 characters).');
  }
  if (!/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/.test(upiId) || upiId.length < 5) {
    throw new Error('Please enter a valid UPI ID (e.g. yourname@okicici or 98xxxx@ybl).');
  }
  if (bankName.length < 2) {
    throw new Error('Please enter your bank name (e.g. HDFC Bank, SBI, ICICI).');
  }
  if (accountLast4 && !/^[0-9]{4}$/.test(accountLast4)) {
    throw new Error('Account last 4 digits must be exactly 4 numbers (or leave blank).');
  }
  if (ifscCode && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscCode)) {
    throw new Error('IFSC code must be 11 characters like HDFC0001234 (or leave blank).');
  }
  if (preferredApp === 'other' && otherUpiApp.length < 2) {
    throw new Error('Please enter the name of your Other UPI app (at least 2 characters).');
  }

  const paymentIntegrityHash = await computePaymentIntegrityHash({
    uid: params.uid,
    accountHolderName,
    upiId,
    bankName,
  });

  const payRef = doc(db, 'members', params.uid, 'private', 'payment');
  const memberRef = doc(db, 'members', params.uid);
  const path = `members/${params.uid}/private/payment`;

  let exists = false;
  try {
    const existing = await getDoc(payRef);
    exists = existing.exists();
  } catch {
    exists = false;
  }

  const batch = writeBatch(db);
  if (exists) {
    batch.update(payRef, {
      accountHolderName,
      upiId,
      bankName,
      accountLast4,
      ifscCode,
      preferredApp,
      otherUpiApp,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(payRef, {
      uid: params.uid,
      accountHolderName,
      upiId,
      bankName,
      accountLast4,
      ifscCode,
      preferredApp,
      otherUpiApp,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  batch.update(memberRef, {
    paymentConfigured: true,
    paymentVerified: true,
    paymentIntegrityHash,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }

  return {
    uid: params.uid,
    accountHolderName,
    upiId,
    bankName,
    accountLast4,
    ifscCode,
    preferredApp,
    otherUpiApp,
    updatedAt: Date.now(),
    paymentIntegrityHash,
  };
}

export async function clearOwnPaymentMethod(uid: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'members', uid, 'private', 'payment'));
  batch.update(doc(db, 'members', uid), {
    paymentConfigured: false,
    paymentVerified: false,
    paymentIntegrityHash: '',
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `members/${uid}/private/payment`);
  }
}

export async function verifyStrictPaymentDetailsAndReceivers(params: {
  senderId: string;
  confirmHolderName: string;
  confirmUpiId: string;
  confirmBankName: string;
  recipients: MemberProfile[];
}): Promise<void> {
  // 1. Re-fetch sender's private payment vault + public member flags directly from Firestore
  let senderPaySnap;
  let senderMemberSnap;
  try {
    [senderPaySnap, senderMemberSnap] = await Promise.all([
      getDoc(doc(db, 'members', params.senderId, 'private', 'payment')),
      getDoc(doc(db, 'members', params.senderId)),
    ]);
  } catch {
    throw new Error('Payment Failed: Details Mismatch');
  }

  if (!senderPaySnap.exists() || !senderMemberSnap.exists()) {
    throw new Error('Payment Failed: Details Mismatch');
  }

  const dbPay = senderPaySnap.data() as Record<string, unknown>;
  const dbMember = senderMemberSnap.data() as Record<string, unknown>;

  const dbHolder = String(dbPay.accountHolderName || '');
  const dbUpi = String(dbPay.upiId || '');
  const dbBank = String(dbPay.bankName || '');

  if (!dbMember.paymentConfigured || !dbHolder || !dbUpi || !dbBank) {
    throw new Error('Payment Failed: Details Mismatch');
  }

  // If the user has an integrity hash recorded on their profile, enforce exact match against vault
  const expectedHash = await computePaymentIntegrityHash({
    uid: params.senderId,
    accountHolderName: dbHolder,
    upiId: dbUpi,
    bankName: dbBank,
  });
  const storedHash =
    typeof dbMember.paymentIntegrityHash === 'string'
      ? dbMember.paymentIntegrityHash
      : '';
  if (storedHash && storedHash !== expectedHash) {
    throw new Error('Payment Failed: Details Mismatch');
  }

  // 2. Enforce strict server-side payment gateway check comparing submitted details vs DB vault
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== params.senderId) {
    throw new Error('Payment Failed: Details Mismatch');
  }
  const idToken = await currentUser.getIdToken();
  const gatewayRes = await fetch('/api/verify-payment-gateway', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      submittedHolderName: params.confirmHolderName,
      submittedUpiId: params.confirmUpiId,
      submittedBankName: params.confirmBankName,
      dbHolderName: dbHolder,
      dbUpiId: dbUpi,
      dbBankName: dbBank,
    }),
  });

  if (!gatewayRes.ok) {
    throw new Error('Payment Failed: Details Mismatch');
  }

  // 3. Verify every receiver account's live validity in Firebase before proceeding
  const validTargets = params.recipients.filter(
    (r) => r.id && r.id !== params.senderId
  );
  if (validTargets.length === 0) {
    throw new Error('Payment Failed: Details Mismatch');
  }

  const receiverSnaps = await Promise.all(
    validTargets.slice(0, 200).map((r) => getDoc(doc(db, 'members', r.id)))
  );

  for (const snap of receiverSnaps) {
    if (!snap.exists()) {
      throw new Error('Payment Failed: Details Mismatch');
    }
    const rData = snap.data() as Record<string, unknown>;
    if (rData.paymentConfigured !== true) {
      throw new Error('Payment Failed: Details Mismatch');
    }
    // Note: require paymentVerified/hash when present or require paymentConfigured + non-tampered profile
    if (
      typeof rData.paymentIntegrityHash === 'string' &&
      rData.paymentIntegrityHash.length > 0 &&
      !/^[a-f0-9]{64}$/.test(rData.paymentIntegrityHash)
    ) {
      throw new Error('Payment Failed: Details Mismatch');
    }
    if (rData.paymentVerified === false) {
      throw new Error('Payment Failed: Details Mismatch');
    }
  }
}

export async function recordCommunityPayment(params: {
  sender: MemberProfile;
  payment: PaymentMetadata;
  recipients: MemberProfile[];
}): Promise<void> {
  const { sender, payment, recipients } = params;
  const paymentId = makeId();
  const isAllMembers = Boolean(payment.isAllMembers);
  const validRecipients = recipients.filter((r) => r.id && r.id !== sender.id);
  const recipientCount = isAllMembers
    ? Math.max(1, payment.recipientCount || validRecipients.length || 1)
    : 1;
  const amount = Math.round(Number(payment.amount) * 100) / 100;
  const amountPerMember =
    Math.round(Number(payment.amountPerMember || amount / recipientCount) * 100) / 100;
  const cleanNote = (payment.note || '').trim().slice(0, 140);

  const batch = writeBatch(db);
  batch.set(doc(db, 'payments', paymentId), {
    id: paymentId,
    senderId: sender.id,
    senderName: sender.fullName.slice(0, 60),
    recipientId: isAllMembers ? '__all_members__' : payment.recipientId || '__member__',
    recipientName: isAllMembers
      ? 'All Members'
      : (payment.recipientName || 'Member').slice(0, 80),
    amount,
    currency: 'INR',
    note: cleanNote,
    isAllMembers,
    recipientCount,
    amountPerMember,
    status: 'completed',
    createdAt: serverTimestamp(),
  });

  // Notify each recipient (leave room below Firestore 500-op batch ceiling)
  for (const recipient of validRecipients.slice(0, 200)) {
    const notifId = makeId();
    const formattedPerMember = amountPerMember.toLocaleString('en-IN');
    batch.set(doc(db, 'members', recipient.id, 'notifications', notifId), {
      id: notifId,
      memberId: recipient.id,
      type: 'payment_received',
      title: isAllMembers ? 'Community Split Received' : 'Payment Received',
      message: isAllMembers
        ? `@${sender.fullName} sent you ₹${formattedPerMember} (All Members community payment)${cleanNote ? ` — "${cleanNote}"` : '.'}`
        : `@${sender.fullName} sent you ₹${formattedPerMember} via BeepBoop Pay${cleanNote ? ` — "${cleanNote}"` : '.'}`,
      read: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `payments/${paymentId}`);
  }
}

export async function markNotificationDone(
  memberId: string,
  notifId: string
): Promise<void> {
  const path = `members/${memberId}/notifications/${notifId}`;
  try {
    await updateDoc(doc(db, 'members', memberId, 'notifications', notifId), {
      read: true,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function removeNotification(
  memberId: string,
  notifId: string
): Promise<void> {
  const path = `members/${memberId}/notifications/${notifId}`;
  try {
    await deleteDoc(doc(db, 'members', memberId, 'notifications', notifId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function performMemberAction(params: {
  actor: MemberProfile;
  target: MemberProfile;
  action: MemberActionType;
  mutedUntil?: number | null;
  muteLabel?: string;
}): Promise<void> {
  const { actor, target, action } = params;
  if (target.isFounder) {
    throw new Error('Community Founder cannot be modified, muted, removed, or banned.');
  }
  const targetRef = doc(db, 'members', target.id);
  const targetPath = `members/${target.id}`;

  if (action === 'verify') {
    const batch = writeBatch(db);
    batch.update(targetRef, {
      verified: true,
      updatedAt: serverTimestamp(),
    });
    const notifId = makeId();
    batch.set(doc(db, 'members', target.id, 'notifications', notifId), {
      id: notifId,
      memberId: target.id,
      type: 'account_update',
      title: 'Profile Verified',
      message: 'Your profile is now verified. You now have access to the Community Code.',
      read: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, targetPath);
    }
    return;
  }

  if (action === 'unverify') {
    if (target.isAdmin) {
      throw new Error('Remove Admin role first before removing verification.');
    }
    const batch = writeBatch(db);
    batch.update(targetRef, {
      verified: false,
      updatedAt: serverTimestamp(),
    });
    const notifId = makeId();
    batch.set(doc(db, 'members', target.id, 'notifications', notifId), {
      id: notifId,
      memberId: target.id,
      type: 'account_update',
      title: 'Verification Removed',
      message: 'Your profile verification was removed by the Community Founder.',
      read: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, targetPath);
    }
    return;
  }

  if (action === 'make_admin') {
    const batch = writeBatch(db);
    batch.update(targetRef, {
      isAdmin: true,
      verified: true,
      roleTitle: 'Community Admin',
      updatedAt: serverTimestamp(),
    });
    const notifId = makeId();
    batch.set(doc(db, 'members', target.id, 'notifications', notifId), {
      id: notifId,
      memberId: target.id,
      type: 'account_update',
      title: 'Promoted to Community Admin',
      message:
        'The Community Founder granted you Community Admin status and verified access.',
      read: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, targetPath);
    }
    return;
  }

  if (action === 'remove_admin') {
    const batch = writeBatch(db);
    batch.update(targetRef, {
      isAdmin: false,
      verified: Boolean(target.verified),
      roleTitle: 'Member',
      updatedAt: serverTimestamp(),
    });
    const notifId = makeId();
    batch.set(doc(db, 'members', target.id, 'notifications', notifId), {
      id: notifId,
      memberId: target.id,
      type: 'account_update',
      title: 'Admin Role Removed',
      message: 'Your Community Admin role was removed by the Community Founder.',
      read: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, targetPath);
    }
    return;
  }

  if (action === 'mute') {
    const isTimed = typeof params.mutedUntil === 'number' && params.mutedUntil > 0;
    const label = (params.muteLabel || 'Until unmuted').slice(0, 80);
    const batch = writeBatch(db);
    batch.update(targetRef, {
      isMuted: true,
      mutedUntil: isTimed ? Math.round(params.mutedUntil!) : 0,
      muteIsTimed: isTimed,
      muteLabel: label,
      muteReason: 'Muted for call and chat by Community moderation',
      mutedBySystem: false,
      updatedAt: serverTimestamp(),
    });
    const notifId = makeId();
    batch.set(doc(db, 'members', target.id, 'notifications', notifId), {
      id: notifId,
      memberId: target.id,
      type: 'abuse_warning',
      title: 'Muted for Call & Chat',
      message: isTimed
        ? `You were muted for ${label}. You can listen on calls, but your mic and chat box are disabled until the timer ends or you are unmuted.`
        : 'You were muted for call and chat until unmuted by the Founder or a verified member.',
      read: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, targetPath);
    }
    return;
  }

  if (action === 'unmute') {
    const batch = writeBatch(db);
    batch.update(targetRef, {
      isMuted: false,
      mutedUntil: 0,
      muteIsTimed: false,
      muteLabel: '',
      muteReason: '',
      mutedBySystem: false,
      updatedAt: serverTimestamp(),
    });
    const notifId = makeId();
    batch.set(doc(db, 'members', target.id, 'notifications', notifId), {
      id: notifId,
      memberId: target.id,
      type: 'account_update',
      title: 'You Have Been Unmuted',
      message: `${actor.fullName} unmuted you for calls and group chat.`,
      read: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, targetPath);
    }
    return;
  }

  if (action === 'remove') {
    try {
      await deleteDoc(targetRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, targetPath);
    }
    return;
  }

  if (action === 'ban') {
    let existingRaw: Record<string, unknown> | null = null;
    try {
      const targetSnap = await getDoc(targetRef);
      if (targetSnap.exists()) {
        existingRaw = targetSnap.data() as Record<string, unknown>;
      }
    } catch {
      // Proceed with available target profile fields
    }

    const banRecord: Record<string, unknown> = {
      uid: target.id,
      bannedBy: actor.id,
      reason: 'You were banned and removed from the community by the Founder.',
      memberName: (
        (typeof existingRaw?.fullName === 'string' && existingRaw.fullName) ||
        target.fullName ||
        'Member'
      )
        .trim()
        .slice(0, 50),
      memberBio: (
        (typeof existingRaw?.bio === 'string' && existingRaw.bio) ||
        target.bio ||
        ''
      )
        .trim()
        .slice(0, 120),
      createdAt: serverTimestamp(),
    };

    const rawAvatar =
      (typeof existingRaw?.avatarUrl === 'string' && existingRaw.avatarUrl) ||
      target.avatarUrl ||
      '';
    if (
      rawAvatar &&
      rawAvatar.length <= 180_000 &&
      /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(rawAvatar)
    ) {
      banRecord.memberAvatarUrl = rawAvatar;
    }

    const rawInviteHash =
      typeof existingRaw?.inviteCodeHash === 'string' ? existingRaw.inviteCodeHash : '';
    if (/^[a-f0-9]{64}$/.test(rawInviteHash)) {
      banRecord.inviteCodeHash = rawInviteHash;
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'bannedUsers', target.id), banRecord);
    batch.delete(targetRef);
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `bannedUsers/${target.id}`);
    }
  }
}

export async function submitUnbanRequest(params: {
  uid: string;
  applicantName: string;
  applicantEmail: string;
  banReason: string;
  message: string;
  screenshots: string[];
}): Promise<UnbanRequest> {
  const cleanMessage = params.message.trim().slice(0, 1500);
  if (cleanMessage.length < 10) {
    throw new Error('Please write at least 10 characters explaining your unban appeal.');
  }

  const cleanScreenshots = params.screenshots
    .slice(0, 5)
    .filter(
      (s) =>
        typeof s === 'string' &&
        s.length >= 30 &&
        s.length <= 165_000 &&
        /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(s)
    );

  if (cleanScreenshots.length !== Math.min(params.screenshots.length, 5)) {
    throw new Error(
      'One or more screenshots could not be processed. Please attach valid images.'
    );
  }

  const payloadBytes = JSON.stringify({
    message: cleanMessage,
    screenshots: cleanScreenshots,
  }).length;
  if (payloadBytes > 860_000) {
    throw new Error(
      'Total screenshot size is too large. Please remove or retake a screenshot.'
    );
  }

  const existingQ = query(
    collection(db, 'unbanRequests'),
    where('uid', '==', params.uid)
  );
  let existingSnap;
  try {
    existingSnap = await getDocs(existingQ);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'unbanRequests');
  }

  if (existingSnap.docs.some((d) => (d.data() as { status?: string }).status === 'pending')) {
    throw new Error(
      'You already have a pending unban request under review by the Founder.'
    );
  }

  const reqId = makeId();
  const cleanName = (params.applicantName || 'Member').trim().slice(0, 50) || 'Member';
  const cleanEmail =
    (params.applicantEmail || `${params.uid}@google.local`).trim().slice(0, 160);
  const cleanBanReason = (params.banReason || '').trim().slice(0, 240);

  const path = `unbanRequests/${reqId}`;
  try {
    await setDoc(doc(db, 'unbanRequests', reqId), {
      id: reqId,
      uid: params.uid,
      applicantName: cleanName,
      applicantEmail: cleanEmail,
      banReason: cleanBanReason,
      message: cleanMessage,
      screenshots: cleanScreenshots,
      status: 'pending',
      resolvedAtMs: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  return {
    id: reqId,
    uid: params.uid,
    applicantName: cleanName,
    applicantEmail: cleanEmail,
    banReason: cleanBanReason,
    message: cleanMessage,
    screenshots: cleanScreenshots,
    status: 'pending',
    createdAt: Date.now(),
  };
}

export async function resolveUnbanRequest(params: {
  request: UnbanRequest;
  decision: 'accept' | 'reject';
}): Promise<void> {
  const { request, decision } = params;
  const accepted = decision === 'accept';

  if (!accepted) {
    const path = `unbanRequests/${request.id}`;
    try {
      await updateDoc(doc(db, 'unbanRequests', request.id), {
        status: 'rejected',
        resolvedAtMs: Date.now(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
    return;
  }

  let banSnap;
  let memberSnap;
  let fallbackInviteHash = '0'.repeat(64);
  try {
    banSnap = await getDoc(doc(db, 'bannedUsers', request.uid));
    memberSnap = await getDoc(doc(db, 'members', request.uid));
    const inviteSnap = await getDoc(doc(db, 'community', 'invite'));
    if (inviteSnap.exists()) {
      const codeHash = (inviteSnap.data() as { codeHash?: string }).codeHash;
      if (typeof codeHash === 'string' && /^[a-f0-9]{64}$/.test(codeHash)) {
        fallbackInviteHash = codeHash;
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `bannedUsers/${request.uid}`);
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'unbanRequests', request.id), {
    status: 'accepted',
    resolvedAtMs: Date.now(),
    updatedAt: serverTimestamp(),
  });

  if (banSnap.exists()) {
    const banData = banSnap.data() as Record<string, unknown>;
    batch.delete(doc(db, 'bannedUsers', request.uid));

    if (!memberSnap.exists()) {
      const restoredName = (
        (typeof banData.memberName === 'string' && banData.memberName.trim()) ||
        request.applicantName ||
        'Member'
      )
        .trim()
        .slice(0, 50);
      const safeName = restoredName.length >= 2 ? restoredName : 'Member';
      const restoredBio =
        typeof banData.memberBio === 'string' ? banData.memberBio.trim().slice(0, 120) : '';
      const rawHash =
        typeof banData.inviteCodeHash === 'string' ? banData.inviteCodeHash : '';
      const inviteCodeHash = /^[a-f0-9]{64}$/.test(rawHash)
        ? rawHash
        : fallbackInviteHash;

      const restoredMember: Record<string, unknown> = {
        id: request.uid,
        fullName: safeName,
        roleTitle: 'Member',
        bio: restoredBio,
        avatarColor: 'purple',
        availabilityStatus: 'available',
        isFounder: false,
        isAdmin: false,
        verified: false,
        inviteCodeHash,
        nameChangePending: false,
        nameChangeApproved: false,
        isMuted: false,
        mutedUntil: 0,
        muteIsTimed: false,
        muteLabel: '',
        muteReason: '',
        mutedBySystem: false,
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const rawAvatar =
        typeof banData.memberAvatarUrl === 'string' ? banData.memberAvatarUrl : '';
      if (
        rawAvatar &&
        rawAvatar.length <= 180_000 &&
        /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(rawAvatar)
      ) {
        restoredMember.avatarUrl = rawAvatar;
      }

      batch.set(doc(db, 'members', request.uid), restoredMember);
    }
  }

  const notifId = makeId();
  batch.set(doc(db, 'members', request.uid, 'notifications', notifId), {
    id: notifId,
    memberId: request.uid,
    type: 'account_update',
    title: 'Unban Appeal Accepted',
    message:
      'Your unban request was accepted by the Community Founder. Welcome back to BeepBoop!',
    read: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `unbanRequests/${request.id}`);
  }
}

export async function deleteUnbanRequest(requestId: string): Promise<void> {
  const path = `unbanRequests/${requestId}`;
  try {
    await deleteDoc(doc(db, 'unbanRequests', requestId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function applySelfAudioMute(
  memberId: string,
  options?: {
    mutedUntil?: number | null;
    muteLabel?: string;
    reason?: string;
  }
): Promise<void> {
  const hasTimed = typeof options?.mutedUntil === 'number' && options.mutedUntil > 0;
  const mutedUntilVal = hasTimed ? Math.round(options!.mutedUntil!) : 0;
  const label = (
    options?.muteLabel || (hasTimed ? '1 hour' : 'Until unmuted by Founder or Verified Member')
  ).slice(0, 80);
  const reason = (options?.reason || 'Abusive language detected during voice call').slice(0, 160);

  const batch = writeBatch(db);
  batch.update(doc(db, 'members', memberId), {
    isMuted: true,
    mutedUntil: mutedUntilVal,
    muteIsTimed: hasTimed,
    muteLabel: label,
    muteReason: reason,
    mutedBySystem: true,
    updatedAt: serverTimestamp(),
  });
  const notifId = makeId();
  batch.set(doc(db, 'members', memberId, 'notifications', notifId), {
    id: notifId,
    memberId,
    type: 'abuse_warning',
    title: 'Muted for Call & Chat',
    message: hasTimed
      ? `${reason} You were muted for ${label} until the timer ends or the Founder unmutes you.`
      : `${reason} Only the Community Founder or a verified member can unmute you.`,
    read: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `members/${memberId}`);
  }
}

export async function updateMemberAvailabilityStatus(
  memberId: string,
  status: AvailabilityStatus
): Promise<void> {
  const safeStatus: AvailabilityStatus =
    status === 'focusing' || status === 'dnd' ? status : 'available';
  const path = `members/${memberId}`;
  try {
    await updateDoc(doc(db, 'members', memberId), {
      availabilityStatus: safeStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateMemberLastRead(
  memberId: string,
  lastReadAtMs: number
): Promise<void> {
  const safeTs = Math.max(0, Math.round(lastReadAtMs));
  if (!safeTs || !memberId) return;
  const path = `members/${memberId}`;
  try {
    await updateDoc(doc(db, 'members', memberId), {
      lastReadAtMs: safeTs,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveUserChatMessage(params: {
  id: string;
  sender: MemberProfile;
  content: string;
  attachments?: Attachment[];
  replyTo?: ReplyReference;
  liveLink?: LiveLinkMetadata;
  payment?: PaymentMetadata;
  location?: LocationMetadata;
}): Promise<void> {
  const path = `messages/${params.id}`;
  const cleanContent = params.content.trim().slice(0, 4000);
  const cleanAttachments = stripUndefinedDeep((params.attachments || []).slice(0, 6));

  // Guard Firestore 1MB document limit cleanly
  const estimatedBytes = JSON.stringify({
    content: cleanContent,
    attachments: cleanAttachments,
    liveLink: params.liveLink,
    payment: params.payment,
    location: params.location,
  }).length;
  if (estimatedBytes > 850_000) {
    throw new Error(
      'Attachment payload is too large for database storage (limit ~850 KB per message). Please send a smaller file or compressed photo.'
    );
  }

  const payload: Record<string, unknown> = {
    id: params.id,
    role: 'user',
    content: cleanContent,
    senderId: params.sender.id,
    senderName: params.sender.fullName.slice(0, 60),
    senderRoleTitle: params.sender.roleTitle.slice(0, 60),
    senderAvatarColor: 'purple',
    senderVerified: Boolean(params.sender.verified),
    attachments: cleanAttachments,
    editedAtMs: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.replyTo) {
    payload.replyTo = stripUndefinedDeep(params.replyTo);
  }
  if (params.liveLink) {
    payload.liveLink = stripUndefinedDeep(params.liveLink);
  }
  if (params.payment) {
    payload.payment = stripUndefinedDeep(params.payment);
  }
  if (params.location) {
    payload.location = stripUndefinedDeep(params.location);
  }

  try {
    await setDoc(doc(db, 'messages', params.id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function saveAssistantChatMessage(params: {
  id: string;
  senderId: '__mrbot__' | '__guard__' | '__system__';
  senderName: string;
  senderRoleTitle: string;
  content: string;
  replyTo?: ReplyReference;
  callLog?: CallLogMetadata;
  chart?: BotChartData;
}): Promise<void> {
  const path = `messages/${params.id}`;
  const payload: Record<string, unknown> = {
    id: params.id,
    role: 'assistant',
    content: params.content.slice(0, 4000),
    senderId: params.senderId,
    senderName: params.senderName.slice(0, 60),
    senderRoleTitle: params.senderRoleTitle.slice(0, 60),
    senderAvatarColor: 'purple',
    senderVerified: true,
    attachments: [],
    editedAtMs: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.replyTo) payload.replyTo = stripUndefinedDeep(params.replyTo);
  if (params.callLog) payload.callLog = stripUndefinedDeep(params.callLog);
  if (params.chart) payload.chart = stripUndefinedDeep(params.chart);

  try {
    await setDoc(doc(db, 'messages', params.id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateChatMessageContent(
  messageId: string,
  nextContent: string
): Promise<void> {
  const path = `messages/${messageId}`;
  try {
    await updateDoc(doc(db, 'messages', messageId), {
      content: nextContent.trim().slice(0, 4000),
      editedAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteChatMessage(messageId: string): Promise<void> {
  const path = `messages/${messageId}`;
  try {
    await deleteDoc(doc(db, 'messages', messageId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function toggleMessageReaction(params: {
  messageId: string;
  emoji: string;
  memberId: string;
}): Promise<void> {
  const cleanEmoji = params.emoji.trim().slice(0, 16);
  if (!cleanEmoji || !params.memberId) return;
  const path = `messages/${params.messageId}`;
  const msgRef = doc(db, 'messages', params.messageId);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(msgRef);
      if (!snap.exists()) return;
      const data = snap.data() as Record<string, unknown>;
      const rawMap =
        data.reactions && typeof data.reactions === 'object' && !Array.isArray(data.reactions)
          ? (data.reactions as Record<string, unknown>)
          : {};

      const nextMap: Record<string, string[]> = {};
      for (const [k, v] of Object.entries(rawMap)) {
        if (typeof k === 'string' && Array.isArray(v)) {
          const list = v.filter((id): id is string => typeof id === 'string' && id.length > 0);
          if (list.length > 0) {
            nextMap[k] = list;
          }
        }
      }

      const alreadyReactedSameEmoji = (nextMap[cleanEmoji] || []).includes(
        params.memberId
      );

      for (const emojiKey of Object.keys(nextMap)) {
        const filtered = nextMap[emojiKey].filter((id) => id !== params.memberId);
        if (filtered.length > 0) {
          nextMap[emojiKey] = filtered;
        } else {
          delete nextMap[emojiKey];
        }
      }

      if (!alreadyReactedSameEmoji) {
        if (!(cleanEmoji in nextMap) && Object.keys(nextMap).length >= 24) {
          throw new Error('Maximum reaction variety reached for this message.');
        }
        nextMap[cleanEmoji] = [...(nextMap[cleanEmoji] || []), params.memberId];
      }

      tx.update(msgRef, {
        reactions: nextMap,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function toggleMessagePin(params: {
  messageId: string;
  pinned: boolean;
  actor: MemberProfile;
}): Promise<void> {
  if (!params.actor.isFounder && !params.actor.isAdmin) {
    throw new Error('Only Founders and Admins can pin or unpin messages.');
  }
  const path = `messages/${params.messageId}`;
  try {
    await updateDoc(doc(db, 'messages', params.messageId), {
      pinned: params.pinned,
      pinnedAtMs: params.pinned ? Date.now() : 0,
      pinnedBy: params.pinned ? params.actor.id : '',
      pinnedByName: params.pinned ? params.actor.fullName.slice(0, 60) : '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeOwnMember(
  uid: string,
  onMember: (member: MemberProfile | null) => void
): () => void {
  const path = `members/${uid}`;
  return onSnapshot(
    doc(db, 'members', uid),
    (snap) => {
      if (!snap.exists()) {
        onMember(null);
        return;
      }
      onMember(mapMemberDoc(snap.data() as Record<string, unknown>));
    },
    (err) => {
      if (!auth.currentUser) return;
      handleFirestoreError(err, OperationType.GET, path);
    }
  );
}

export function subscribeMembers(
  onMembers: (members: MemberProfile[]) => void
): () => void {
  const path = 'members';
  return onSnapshot(
    collection(db, 'members'),
    (snap) => {
      const list = snap.docs.map((d) =>
        mapMemberDoc(d.data() as Record<string, unknown>)
      );
      onMembers(list);
    },
    (err) => {
      if (!auth.currentUser) return;
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export function subscribeMessages(
  onMessages: (messages: ChatMessage[]) => void
): () => void {
  const path = 'messages';
  const q = query(
    collection(db, 'messages'),
    orderBy('createdAt', 'asc'),
    limitToLast(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) =>
        mapMessageDoc(d.data() as Record<string, unknown>)
      );
      onMessages(list);
    },
    (err) => {
      if (!auth.currentUser) return;
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export function subscribeCommunityInvite(
  onCode: (code: string) => void
): () => void {
  const path = 'community/invite';
  return onSnapshot(
    doc(db, 'community', 'invite'),
    (snap) => {
      if (!snap.exists()) {
        onCode('');
        return;
      }
      const data = snap.data() as { code?: string };
      onCode(typeof data.code === 'string' ? data.code : '');
    },
    (err) => {
      if (!auth.currentUser) return;
      handleFirestoreError(err, OperationType.GET, path);
    }
  );
}

export function subscribeNotifications(
  uid: string,
  onNotifications: (list: AppNotification[]) => void
): () => void {
  const path = `members/${uid}/notifications`;
  const q = query(
    collection(db, 'members', uid, 'notifications'),
    where('memberId', '==', uid)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapNotificationDoc(d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 100);
      onNotifications(list);
    },
    (err) => {
      if (!auth.currentUser) return;
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export function subscribeNameRequests(
  uid: string,
  isFounder: boolean,
  onRequests: (list: NameChangeRequest[]) => void
): () => void {
  const path = 'nameRequests';
  const q = isFounder
    ? query(collection(db, 'nameRequests'), orderBy('createdAt', 'desc'))
    : query(collection(db, 'nameRequests'), where('memberId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapNameRequestDoc(d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAt - a.createdAt);
      onRequests(list);
    },
    (err) => {
      if (!auth.currentUser) return;
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export function subscribeOwnUnbanRequests(
  uid: string,
  onRequests: (list: UnbanRequest[]) => void
): () => void {
  const path = 'unbanRequests';
  const q = query(collection(db, 'unbanRequests'), where('uid', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapUnbanRequestDoc(d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAt - a.createdAt);
      onRequests(list);
    },
    (err) => {
      if (!auth.currentUser) return;
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export function subscribeFounderUnbanRequests(
  onRequests: (list: UnbanRequest[]) => void
): () => void {
  const path = 'unbanRequests';
  const q = query(collection(db, 'unbanRequests'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapUnbanRequestDoc(d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAt - a.createdAt);
      onRequests(list);
    },
    (err) => {
      if (!auth.currentUser) return;
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

const HIDDEN_STORAGE_PREFIX = 'beepboop_hidden_msgs_v1_';

function readLocalHiddenState(uid: string): HiddenMessagesState {
  try {
    const raw = localStorage.getItem(`${HIDDEN_STORAGE_PREFIX}${uid}`);
    if (!raw) return { hiddenIds: [], hiddenBeforeMs: 0 };
    const parsed = JSON.parse(raw) as Partial<HiddenMessagesState>;
    const hiddenIds = Array.isArray(parsed.hiddenIds)
      ? parsed.hiddenIds
          .filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 128)
          .slice(-550)
      : [];
    const hiddenBeforeMs =
      typeof parsed.hiddenBeforeMs === 'number' && Number.isFinite(parsed.hiddenBeforeMs)
        ? Math.max(0, Math.round(parsed.hiddenBeforeMs))
        : 0;
    return { hiddenIds, hiddenBeforeMs };
  } catch {
    return { hiddenIds: [], hiddenBeforeMs: 0 };
  }
}

function writeLocalHiddenState(uid: string, state: HiddenMessagesState): void {
  try {
    localStorage.setItem(`${HIDDEN_STORAGE_PREFIX}${uid}`, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export function subscribeHiddenMessagesState(
  uid: string,
  onState: (state: HiddenMessagesState) => void
): () => void {
  const localInitial = readLocalHiddenState(uid);
  onState(localInitial);

  const path = `members/${uid}/private/hidden`;
  return onSnapshot(
    doc(db, 'members', uid, 'private', 'hidden'),
    (snap) => {
      if (!snap.exists()) {
        onState(readLocalHiddenState(uid));
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      const hiddenIds = Array.isArray(data.hiddenIds)
        ? data.hiddenIds
            .filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 128)
            .slice(-550)
        : [];
      const hiddenBeforeMs =
        typeof data.hiddenBeforeMs === 'number' && Number.isFinite(data.hiddenBeforeMs)
          ? Math.max(0, Math.round(data.hiddenBeforeMs))
          : 0;
      const next: HiddenMessagesState = { hiddenIds, hiddenBeforeMs };
      writeLocalHiddenState(uid, next);
      onState(next);
    },
    (err) => {
      if (!auth.currentUser) return;
      handleFirestoreError(err, OperationType.GET, path);
    }
  );
}

export async function saveHiddenMessagesState(
  uid: string,
  nextState: HiddenMessagesState
): Promise<void> {
  const cleanIds = Array.from(
    new Set(
      nextState.hiddenIds.filter(
        (id): id is string => typeof id === 'string' && id.length > 0 && id.length <= 128
      )
    )
  ).slice(-550);
  const cleanBefore = Math.max(0, Math.round(nextState.hiddenBeforeMs || 0));
  writeLocalHiddenState(uid, { hiddenIds: cleanIds, hiddenBeforeMs: cleanBefore });

  const docRef = doc(db, 'members', uid, 'private', 'hidden');
  const path = `members/${uid}/private/hidden`;

  let exists = false;
  try {
    const snap = await getDoc(docRef);
    exists = snap.exists();
  } catch {
    exists = false;
  }

  try {
    if (exists) {
      await updateDoc(docRef, {
        hiddenIds: cleanIds,
        hiddenBeforeMs: cleanBefore,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        uid,
        hiddenIds: cleanIds,
        hiddenBeforeMs: cleanBefore,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
