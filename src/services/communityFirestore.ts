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
  BotChartData,
  CallLogMetadata,
  ChatMessage,
  MemberProfile,
  NameChangeRequest,
  NotificationType,
  ReplyReference,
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

  return {
    id: String(raw.id || ''),
    fullName: String(raw.fullName || 'Member'),
    roleTitle: sanitizeRoleTitle(isFounder, isAdmin),
    bio: String(raw.bio || ''),
    email,
    avatarColor: 'purple',
    availabilityStatus,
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

export async function checkBannedReason(uid: string): Promise<string | null> {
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
    const data = snap.data() as { reason?: string };
    return data.reason || 'You have been permanently banned from this BeepBoop community.';
  } catch (err) {
    if (!auth.currentUser) {
      return null;
    }
    handleFirestoreError(err, OperationType.GET, path);
  }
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

  const path = `members/${params.member.id}`;
  try {
    await updateDoc(doc(db, 'members', params.member.id), {
      fullName: nameChanged ? cleanName : params.member.fullName,
      bio: cleanBio,
      nameChangeApproved: nameChanged ? false : Boolean(params.member.nameChangeApproved),
      nameChangePending: nameChanged ? false : Boolean(params.member.nameChangePending),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }

  return {
    ...params.member,
    fullName: nameChanged ? cleanName : params.member.fullName,
    bio: cleanBio,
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
  const batch = writeBatch(db);

  batch.update(doc(db, 'nameRequests', request.id), {
    status: accepted ? 'accepted' : 'rejected',
    resolvedAtMs: Date.now(),
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'members', request.memberId), {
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

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `nameRequests/${request.id}`);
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
    const batch = writeBatch(db);
    batch.set(doc(db, 'bannedUsers', target.id), {
      uid: target.id,
      bannedBy: actor.id,
      reason: 'You were permanently banned and removed by the Community Founder.',
      createdAt: serverTimestamp(),
    });
    batch.delete(targetRef);
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `bannedUsers/${target.id}`);
    }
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

export async function saveUserChatMessage(params: {
  id: string;
  sender: MemberProfile;
  content: string;
  attachments?: Attachment[];
  replyTo?: ReplyReference;
}): Promise<void> {
  const path = `messages/${params.id}`;
  const cleanContent = params.content.trim().slice(0, 4000);
  const cleanAttachments = stripUndefinedDeep((params.attachments || []).slice(0, 6));

  // Guard Firestore 1MB document limit cleanly
  const estimatedBytes = JSON.stringify({
    content: cleanContent,
    attachments: cleanAttachments,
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
