import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import os from 'os';
import fs from 'fs';
import http from 'http';
import crypto from 'crypto';
import dns from 'dns/promises';
import net from 'net';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { Content, FunctionDeclaration, Part } from '@google/genai';
import type {
  AvatarColorId,
  BotChartColorTheme,
  BotChartData,
  BotChartPoint,
  BotMessageStyle,
  BotProposalData,
  CallParticipant,
  MemberProfile,
  MrBotAction,
  MrBotConfig,
  MrBotMemberActionKind,
  TypingMember,
} from './src/types/chat.ts';
import {
  normalizeBotColorPreset,
  normalizeBotFontStyle,
  normalizeChartColorTheme,
  resolveCssColor,
} from './src/utils/botStyles.ts';
import {
  resolveIndianBank,
  validateBankNameLocal,
  validateHolderNameLocal,
  validateUpiIdLocal,
} from './src/data/indianBanks.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface FirebaseConfigFile {
  projectId?: string;
}

function loadFirebaseProjectId(): string {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  try {
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as FirebaseConfigFile;
    if (raw.projectId && raw.projectId !== 'remixed-project-id') {
      return raw.projectId;
    }
  } catch {
    // Fall back to environment variable if config file is missing
  }
  return process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT || '';
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();
let firebaseAdminAuth: ReturnType<typeof getAuth> | null = null;
try {
  const firebaseAdminApp =
    getApps().length === 0
      ? initializeApp(FIREBASE_PROJECT_ID ? { projectId: FIREBASE_PROJECT_ID } : undefined)
      : getApp();
  firebaseAdminAuth = getAuth(firebaseAdminApp);
} catch (err) {
  console.warn('[Server] Firebase Admin initialization warning:', err);
}

interface VerifiedFirebaseIdentity {
  uid: string;
  email: string;
  emailVerified: boolean;
}

async function verifyFirebaseIdToken(
  token: string
): Promise<VerifiedFirebaseIdentity | null> {
  if (!token || token.length < 20 || !firebaseAdminAuth) return null;
  try {
    const decoded = await firebaseAdminAuth.verifyIdToken(token);
    if (!decoded.uid) return null;
    if (decoded.email_verified === false) return null;
    return {
      uid: decoded.uid,
      email: typeof decoded.email === 'string' ? decoded.email : '',
      emailVerified: Boolean(decoded.email_verified),
    };
  } catch {
    return null;
  }
}

function makeId(): string {
  return `${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

interface WsMemberCache {
  id: string;
  fullName: string;
  roleTitle: string;
  avatarColor: AvatarColorId;
  isFounder: boolean;
  isAdmin: boolean;
  verified: boolean;
  isMuted: boolean;
  mutedUntil: number | null;
}

function sanitizeWsMember(raw: unknown, uid: string): WsMemberCache | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Partial<MemberProfile>;
  if (typeof m.id !== 'string' || m.id !== uid) return null;
  const isFounder = Boolean(m.isFounder);
  const isAdmin = Boolean(m.isAdmin && !isFounder);
  const verified = Boolean(isFounder || isAdmin || m.verified);
  const roleTitle = isFounder
    ? 'Community Founder'
    : isAdmin
      ? 'Community Admin'
      : 'Member';
  return {
    id: uid,
    fullName:
      typeof m.fullName === 'string' && m.fullName.trim()
        ? m.fullName.trim().slice(0, 50)
        : 'Member',
    roleTitle,
    avatarColor: 'purple',
    isFounder,
    isAdmin,
    verified,
    isMuted: Boolean(m.isMuted),
    mutedUntil: typeof m.mutedUntil === 'number' && m.mutedUntil > 0 ? m.mutedUntil : null,
  };
}

function isWsMemberMutedNow(member: WsMemberCache): boolean {
  if (!member.isMuted) return false;
  if (typeof member.mutedUntil === 'number' && member.mutedUntil > 0) {
    return Date.now() < member.mutedUntil;
  }
  return true;
}

const socketToMember = new Map<WebSocket, string>();
const memberSockets = new Map<string, Set<WebSocket>>();
const memberCache = new Map<string, WsMemberCache>();
const callParticipants = new Map<string, CallParticipant>();
let callStartedAt: number | null = null;
const callJoinedMemberIds = new Set<string>();
const typingMembers = new Map<string, TypingMember>();
const typingTimers = new Map<string, ReturnType<typeof setTimeout>>();
const lastSeenByMember = new Map<string, number>();

function getLastSeenSnapshot(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, ts] of lastSeenByMember.entries()) {
    out[id] = ts;
  }
  return out;
}

interface ServerGroupLockState {
  isLocked: boolean;
  lockedUntilMs: number;
  lockLabel: string;
  lockReason: string;
  lockedByName: string;
}

let serverGroupLock: ServerGroupLockState = {
  isLocked: false,
  lockedUntilMs: 0,
  lockLabel: '',
  lockReason: '',
  lockedByName: '',
};

function isServerGroupLockedNow(): boolean {
  if (!serverGroupLock.isLocked) return false;
  if (serverGroupLock.lockedUntilMs > 0 && Date.now() >= serverGroupLock.lockedUntilMs) {
    serverGroupLock = {
      isLocked: false,
      lockedUntilMs: 0,
      lockLabel: '',
      lockReason: '',
      lockedByName: '',
    };
    return false;
  }
  return true;
}

function getTypingMembersList(): TypingMember[] {
  return Array.from(typingMembers.values());
}

function clearMemberTyping(memberId: string): boolean {
  const existingTimer = typingTimers.get(memberId);
  if (existingTimer) {
    clearTimeout(existingTimer);
    typingTimers.delete(memberId);
  }
  return typingMembers.delete(memberId);
}

function getOnlineMemberIds(): string[] {
  return Array.from(memberSockets.entries())
    .filter(([, sockets]) => sockets.size > 0)
    .map(([memberId]) => memberId);
}

function createFallbackSnapshot(): CommunityAnalyticsSnapshot {
  return {
    generatedAt: new Date().toISOString(),
    appOverview: {
      appName: 'BeepBoop',
      totalMembers: memberCache.size,
      verifiedMembersCount: Array.from(memberCache.values()).filter((m) => m.verified).length,
      unverifiedMembersCount: Array.from(memberCache.values()).filter((m) => !m.verified).length,
      onlineMembersCount: getOnlineMemberIds().length,
      onlineMemberNames: getOnlineMemberIds().map((id) => memberCache.get(id)?.fullName || 'Member'),
      mutedMembersCount: Array.from(memberCache.values()).filter((m) => m.isMuted).length,
      totalUserMessages: 0,
      totalAssistantMessages: 0,
      totalCallLogEvents: 0,
      callActive: callParticipants.size > 0,
      callDurationSec: callStartedAt
        ? Math.max(0, Math.round((Date.now() - callStartedAt) / 1000))
        : 0,
      callParticipantNames: getCallParticipantsList().map((p) => p.fullName),
      pendingNameRequestsCount: 0,
      appStructureAndFeatures: [
        'Real-time Google Login & permanent Firestore accounts',
        'Founder-created Group Code & verified-only access',
        'Multilingual AI text & voice-call moderation',
        'Live group WebRTC audio calls & @MrBot analytics',
      ],
    },
    memberStats: [],
    dailyMessageCounts: [],
    recentConversation: [],
  };
}

function getCallParticipantsList(): CallParticipant[] {
  return Array.from(callParticipants.values()).sort(
    (a, b) => a.joinedAt - b.joinedAt
  );
}

function broadcastToAll(payload: unknown): void {
  const serialized = JSON.stringify(payload);
  for (const ws of socketToMember.keys()) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(serialized);
    }
  }
}

function sendToMember(memberId: string, payload: unknown): void {
  const sockets = memberSockets.get(memberId);
  if (!sockets) return;
  const serialized = JSON.stringify(payload);
  for (const ws of sockets) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(serialized);
    }
  }
}

function dispatchSingleCallLogPrompt(
  preferredWs: WebSocket | null,
  payload: {
    event: 'started' | 'ended';
    logId: string;
    actorName: string;
    durationSec?: number;
    participantCount?: number;
    onlineMemberIds?: string[];
  }
): void {
  const msg = JSON.stringify({
    type: 'call:record_log',
    ...payload,
  });

  if (preferredWs && preferredWs.readyState === WebSocket.OPEN) {
    preferredWs.send(msg);
    return;
  }

  for (const ws of socketToMember.keys()) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(msg);
      return;
    }
  }
}

function sendCallRingToMembers(
  initiator: { id: string; fullName: string },
  targetMemberId?: string
): void {
  const startedAt = callStartedAt || Date.now();
  if (targetMemberId) {
    if (targetMemberId !== initiator.id && !callParticipants.has(targetMemberId)) {
      sendToMember(targetMemberId, {
        type: 'call:ring',
        initiatorId: initiator.id,
        initiatorName: initiator.fullName,
        startedAt,
      });
    }
    return;
  }

  for (const onlineId of getOnlineMemberIds()) {
    if (onlineId !== initiator.id && !callParticipants.has(onlineId)) {
      sendToMember(onlineId, {
        type: 'call:ring',
        initiatorId: initiator.id,
        initiatorName: initiator.fullName,
        startedAt,
      });
    }
  }
}

function removeMemberFromCall(
  member: { id: string; fullName: string },
  actorWs: WebSocket | null
): void {
  if (!callParticipants.delete(member.id)) return;

  if (callParticipants.size === 0 && callStartedAt !== null) {
    const startSnap = callStartedAt;
    const durationSec = Math.max(0, Math.floor((Date.now() - startSnap) / 1000));
    const totalJoined = Math.max(1, callJoinedMemberIds.size);
    callStartedAt = null;
    callJoinedMemberIds.clear();

    dispatchSingleCallLogPrompt(actorWs, {
      event: 'ended',
      logId: `call_end_${startSnap}_${makeId()}`,
      actorName: member.fullName,
      durationSec,
      participantCount: totalJoined,
    });

    broadcastToAll({
      type: 'call:ended',
      endedBy: member.fullName,
      reason: 'last_left',
    });
  }

  broadcastToAll({
    type: 'call:participants',
    participants: getCallParticipantsList(),
    callStartedAt,
  });
}

function endCallForEveryone(founder: WsMemberCache, actorWs: WebSocket | null): void {
  if (callParticipants.size === 0 && callStartedAt === null) return;
  const startSnap = callStartedAt || Date.now();
  const durationSec =
    callStartedAt !== null
      ? Math.max(0, Math.floor((Date.now() - callStartedAt) / 1000))
      : 0;
  const totalJoined = Math.max(1, callJoinedMemberIds.size || callParticipants.size);
  callParticipants.clear();
  callStartedAt = null;
  callJoinedMemberIds.clear();

  dispatchSingleCallLogPrompt(actorWs, {
    event: 'ended',
    logId: `call_end_${startSnap}_${makeId()}`,
    actorName: founder.fullName,
    durationSec,
    participantCount: totalJoined,
  });

  broadcastToAll({
    type: 'call:ended',
    endedBy: founder.fullName,
    reason: 'host_ended',
  });
  broadcastToAll({
    type: 'call:participants',
    participants: [],
    callStartedAt: null,
  });
}

const app = express();
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '15mb' }));

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getOpenRouterKey(): string | null {
  const key = (
    process.env.PCB_open_key ||
    process.env.PCB_OPEN_KEY ||
    process.env.OPENROUTER_API_KEY
  )?.trim();
  if (!key || key === 'MY_OPENROUTER_API_KEY') return null;
  return key;
}

function getLessUsedOpenRouterKey(): string | null {
  const helpKey = process.env.OPENROUTER_HELP_API_KEY?.trim();
  if (helpKey && helpKey !== 'MY_OPENROUTER_API_KEY') {
    return helpKey;
  }
  return getOpenRouterKey();
}

function getVoiceOpenRouterKey(): string | null {
  const voiceKey = process.env.OPENROUTER_VOICE_API_KEY?.trim();
  if (voiceKey && voiceKey !== 'MY_OPENROUTER_API_KEY') {
    return voiceKey;
  }
  return getLessUsedOpenRouterKey();
}

const BEEPBOOP_AI_CREATOR_INFO = `CREATOR & PLATFORM KNOWLEDGE (share naturally ONLY when specifically asked who created/built BeepBoop, what powers BeepBoop, or who founded 14M28 ECO):
- BeepBoop was created and built by Prodipto Sundar Biswas.
- BeepBoop is powered by 14M28 ECO.
- Prodipto Sundar Biswas is the founder of 14M28 ECO.`;

const FALLBACK_ABUSE_REGEX =
  /\b(fuck|fucking|fucker|shit|bitch|asshole|bastard|dickhead|motherfucker|cunt|whore|slut|madarchod|behenchod|bhenchod|bhosdike|bhosdi|chutiya|chutiye|chut|randi|gandu|gaand|harami|haramzada|kamina|kamine|kutta|kutte|saala|saale|laude|lode|lund|bc|mc|mkc|bkl|puta|mierda|cabron|pendejo|connard|salope|scheisse|arschloch|sharmuta)\b/i;

async function moderateTextContent(
  text: string
): Promise<{ isAbusive: boolean; language?: string; reason?: string }> {
  const cleanText = text.trim().slice(0, 4000);
  if (!cleanText) return { isAbusive: false };

  if (FALLBACK_ABUSE_REGEX.test(cleanText)) {
    return {
      isAbusive: true,
      language: 'Detected Language',
      reason: 'Abusive or profane language detected.',
    };
  }

  const moderationPrompt = `You are a strict multilingual content safety classifier. Determine if the user's message contains profanity, swear words, slurs, insults, or abusive language ("gali") in ANY language, script, or Romanized transliteration (English, Hindi, Hinglish, Urdu, Bengali, Punjabi, Tamil, Telugu, Spanish, French, Arabic, German, etc.).
Normal questions, greetings, coding, daily life help, or neutral discussions are NOT abusive.
Respond ONLY with valid JSON: {"isAbusive": boolean, "language": string, "reason": string}`;

  const openRouterKey = getOpenRouterKey();
  const geminiClient = getGeminiClient();

  if (openRouterKey) {
    try {
      const upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${openRouterKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': process.env.APP_URL || 'http://localhost:3000',
          'X-Title': 'BeepBoop Community Chat',
        },
        body: JSON.stringify({
          model: 'openai/gpt-4o-mini',
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: moderationPrompt },
            { role: 'user', content: cleanText },
          ],
        }),
      });

      if (upstream.ok) {
        const data = (await upstream.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = data.choices?.[0]?.message?.content?.trim();
        if (content) {
          const parsed = JSON.parse(content) as {
            isAbusive?: boolean;
            language?: string;
            reason?: string;
          };
          return {
            isAbusive: Boolean(parsed.isAbusive),
            language: parsed.language || 'Auto-detected',
            reason: parsed.reason || '',
          };
        }
      }
    } catch {
      // Fall through to Gemini or safe default
    }
  }

  if (geminiClient) {
    try {
      const result = await geminiClient.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: cleanText,
        config: {
          systemInstruction: moderationPrompt,
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      const raw = result.text?.trim() || '{}';
      const parsed = JSON.parse(raw) as {
        isAbusive?: boolean;
        language?: string;
        reason?: string;
      };
      return {
        isAbusive: Boolean(parsed.isAbusive),
        language: parsed.language || 'Auto-detected',
        reason: parsed.reason || '',
      };
    } catch {
      // Fall through to safe default
    }
  }

  return { isAbusive: false };
}

function parseDurationFallback(rawText: string): {
  isIndefinite: boolean;
  durationSeconds: number;
  label: string;
} {
  const text = rawText.trim().toLowerCase();
  if (
    !text ||
    /(manual|indefinite|forever|permanent|until\s*unmute|jab\s*tak)/i.test(text)
  ) {
    return { isIndefinite: true, durationSeconds: 0, label: 'Until unmuted' };
  }

  const regex =
    /(\d+(?:\.\d+)?)\s*(s|sec|secs|second|seconds|m|min|mins|minute|minutes|h|hr|hrs|hour|hours|ghanta|ghante|d|day|days|din|w|wk|week|weeks|hafte)/gi;
  let totalSec = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const val = parseFloat(match[1]);
    if (!Number.isFinite(val) || val <= 0) continue;
    const unit = match[2];
    if (/^(s|sec)/i.test(unit)) totalSec += val;
    else if (/^(m|min)/i.test(unit)) totalSec += val * 60;
    else if (/^(h|hr|hour|ghant)/i.test(unit)) totalSec += val * 3600;
    else if (/^(d|day|din)/i.test(unit)) totalSec += val * 86400;
    else if (/^(w|wk|week|haft)/i.test(unit)) totalSec += val * 604800;
  }

  if (totalSec <= 0 && /^\d+$/.test(text)) {
    totalSec = parseInt(text, 10) * 60;
  }

  if (totalSec <= 0) {
    return { isIndefinite: true, durationSeconds: 0, label: 'Until unmuted' };
  }

  const clamped = Math.min(365 * 86400, Math.max(10, Math.round(totalSec)));
  const label =
    clamped >= 86400
      ? `${Math.round(clamped / 86400)} day(s)`
      : clamped >= 3600
        ? `${Math.round(clamped / 3600)} hour(s)`
        : clamped >= 60
          ? `${Math.round(clamped / 60)} minute(s)`
          : `${clamped} second(s)`;

  return { isIndefinite: false, durationSeconds: clamped, label };
}

async function parseMuteDurationWithAI(rawText: string): Promise<{
  mutedUntil: number | null;
  label: string;
}> {
  const clean = rawText.trim().slice(0, 120);
  if (!clean) {
    return { mutedUntil: null, label: 'Until unmuted' };
  }

  const geminiClient = getGeminiClient();
  if (geminiClient) {
    try {
      const result = await geminiClient.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Duration input: "${clean}"`,
        config: {
          systemInstruction:
            'Convert the admin mute duration input (English, Hindi, or Hinglish like "1hr", "30 min", "ek ghanta", "2 days", "until unmuted") into seconds. Set isIndefinite=true if no finite time is specified or if it asks to mute until manually unmuted. Keep label concise in English (e.g., "1 hour", "30 minutes", "2 days", "Until unmuted").',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isIndefinite: { type: Type.BOOLEAN },
              durationSeconds: { type: Type.INTEGER },
              label: { type: Type.STRING },
            },
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      const parsed = JSON.parse(result.text?.trim() || '{}') as {
        isIndefinite?: boolean;
        durationSeconds?: number;
        label?: string;
      };
      if (parsed.isIndefinite) {
        return {
          mutedUntil: null,
          label: parsed.label?.trim() || 'Until unmuted',
        };
      }
      if (
        typeof parsed.durationSeconds === 'number' &&
        Number.isFinite(parsed.durationSeconds) &&
        parsed.durationSeconds > 0
      ) {
        const clamped = Math.min(
          365 * 86400,
          Math.max(10, Math.round(parsed.durationSeconds))
        );
        return {
          mutedUntil: Date.now() + clamped * 1000,
          label: parsed.label?.trim() || parseDurationFallback(clean).label,
        };
      }
    } catch {
      // Fall through to deterministic parser
    }
  }

  const fb = parseDurationFallback(clean);
  if (fb.isIndefinite) {
    return { mutedUntil: null, label: fb.label };
  }
  return {
    mutedUntil: Date.now() + fb.durationSeconds * 1000,
    label: fb.label,
  };
}

async function moderateCallAudioChunk(
  base64Data: string,
  mimeType: string,
  options?: {
    checkFounderTarget?: boolean;
    founderName?: string;
  }
): Promise<{
  isAbusive: boolean;
  targetedFounder?: boolean;
  transcript?: string;
  language?: string;
}> {
  const geminiClient = getGeminiClient();
  const openRouterKey = getOpenRouterKey();
  if (!base64Data) {
    return { isAbusive: false };
  }

  let transcript = '';
  if (geminiClient) {
    try {
      const audioPart = {
        inlineData: {
          mimeType,
          data: base64Data,
        },
      };
      const transcribeRes = await geminiClient.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            audioPart,
            {
              text: 'Transcribe any spoken words verbatim in their original or Romanized form. If there is only background noise or silence, return an empty string.',
            },
          ],
        },
      });
      transcript = (transcribeRes.text || '').trim();
    } catch {
      try {
        const fallbackPrompt = options?.checkFounderTarget
          ? `Return JSON {"isAbusive": boolean, "targetedFounder": boolean, "language": string, "transcript": string} indicating whether this short speech clip contains profanity/swear words/insults AND whether it is specifically directed at the Community Founder ("${options.founderName || 'Founder'}" or "founder"). General swearing not directed at the Founder must set targetedFounder=false.`
          : 'Return JSON {"isAbusive": boolean, "language": string, "transcript": string} indicating whether this short speech clip contains profanity, swear words, slurs, or abusive language in any language (including Hindi/Hinglish/English). If silent or clean, return {"isAbusive": false, "language": "", "transcript": ""}.';
        const fallbackRes = await geminiClient.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: {
            parts: [
              { inlineData: { mimeType, data: base64Data } },
              { text: fallbackPrompt },
            ],
          },
          config: {
            responseMimeType: 'application/json',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        const parsed = JSON.parse(fallbackRes.text?.trim() || '{}') as {
          isAbusive?: boolean;
          targetedFounder?: boolean;
          language?: string;
          transcript?: string;
        };
        return {
          isAbusive: Boolean(parsed.isAbusive),
          targetedFounder: Boolean(parsed.targetedFounder),
          transcript: parsed.transcript || undefined,
          language: parsed.language || undefined,
        };
      } catch {
        return { isAbusive: false };
      }
    }
  }

  if (!transcript) {
    return { isAbusive: false };
  }

  const modResult = await moderateTextContent(transcript);
  if (!modResult.isAbusive) {
    return { isAbusive: false, targetedFounder: false, transcript };
  }

  if (!options?.checkFounderTarget) {
    return {
      isAbusive: true,
      transcript,
      language: modResult.language,
    };
  }

  const founderTargetPrompt = `You are a moderation analyzer. The transcript contains abusive language. Determine whether the speaker is abusing, cursing at, or insulting the Community Founder ("${options.founderName || 'Founder'}" or referring to "founder"/"owner"/"host"). Casual profanity not aimed at the Founder must return targetedFounder=false. Respond ONLY with JSON: {"targetedFounder": boolean}`;

  if (openRouterKey) {
    try {
      const upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${openRouterKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': process.env.APP_URL || 'http://localhost:3000',
          'X-Title': 'BeepBoop Community Chat',
        },
        body: JSON.stringify({
          model: process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini',
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: founderTargetPrompt },
            { role: 'user', content: transcript },
          ],
        }),
      });
      if (upstream.ok) {
        const data = (await upstream.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = data.choices?.[0]?.message?.content?.trim();
        if (content) {
          const parsed = JSON.parse(content) as { targetedFounder?: boolean };
          return {
            isAbusive: true,
            targetedFounder: Boolean(parsed.targetedFounder),
            transcript,
            language: modResult.language,
          };
        }
      }
    } catch {
      // Fall through to Gemini or name check
    }
  }

  if (geminiClient) {
    try {
      const res = await geminiClient.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: transcript,
        config: {
          systemInstruction: founderTargetPrompt,
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      const parsed = JSON.parse(res.text?.trim() || '{}') as { targetedFounder?: boolean };
      return {
        isAbusive: true,
        targetedFounder: Boolean(parsed.targetedFounder),
        transcript,
        language: modResult.language,
      };
    } catch {
      // Fall through to deterministic check
    }
  }

  const lower = transcript.toLowerCase();
  const fName = (options.founderName || '').trim().toLowerCase();
  const targetedFallback =
    /\bfounder\b/.test(lower) ||
    (fName.length >= 2 && lower.includes(fName.split(/\s+/)[0]));

  return {
    isAbusive: true,
    targetedFounder: targetedFallback,
    transcript,
    language: modResult.language,
  };
}

async function detectFounderVoiceUnmuteCommand(
  base64Data: string,
  mimeType: string,
  mutedMembers: Array<{ id: string; fullName: string }>
): Promise<{ targetId?: string; targetName?: string; transcript?: string }> {
  if (!base64Data || mutedMembers.length === 0) return {};
  const geminiClient = getGeminiClient();
  const openRouterKey = getOpenRouterKey();
  if (!geminiClient) return {};

  let transcript = '';
  try {
    const res = await geminiClient.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          { inlineData: { mimeType, data: base64Data } },
          {
            text: 'Transcribe spoken words verbatim (English, Hindi, Hinglish). Return empty string if silent.',
          },
        ],
      },
    });
    transcript = (res.text || '').trim();
  } catch {
    return {};
  }

  if (!transcript) return {};

  const lower = transcript.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const mentionsUnmute =
    /\b(unmute|un\s*mute|mute\s*hata|mute\s*khol|bolne\s*de)\b/i.test(lower);
  const mentionsBotOrPerson =
    /\b(mr\s*bot|mister\s*bot|bot|person|member|isko)\b/i.test(lower);

  if (!mentionsUnmute) return { transcript };

  // Deterministic direct name match first
  if (mentionsBotOrPerson || mentionsUnmute) {
    for (const candidate of mutedMembers) {
      const cleanName = candidate.fullName
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      const firstToken = cleanName.split(' ')[0];
      if (
        (cleanName.length >= 2 && lower.includes(cleanName)) ||
        (firstToken.length >= 3 && new RegExp(`\\b${firstToken}\\b`, 'i').test(lower))
      ) {
        return {
          targetId: candidate.id,
          targetName: candidate.fullName,
          transcript,
        };
      }
    }
  }

  // AI fuzzy matching for spoken Romanized / accented names
  const matchPrompt = `The Community Founder spoke during a voice call. Determine if they asked @MrBot to unmute one of the currently muted members.
Muted members list: ${JSON.stringify(mutedMembers)}
Respond ONLY with valid JSON: {"matchedMemberId": string | null}`;

  if (openRouterKey) {
    try {
      const upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${openRouterKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': process.env.APP_URL || 'http://localhost:3000',
          'X-Title': 'BeepBoop Community Chat',
        },
        body: JSON.stringify({
          model: process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini',
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: matchPrompt },
            { role: 'user', content: transcript },
          ],
        }),
      });
      if (upstream.ok) {
        const data = (await upstream.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = data.choices?.[0]?.message?.content?.trim();
        if (content) {
          const parsed = JSON.parse(content) as { matchedMemberId?: string | null };
          const found = mutedMembers.find((m) => m.id === parsed.matchedMemberId);
          if (found) {
            return { targetId: found.id, targetName: found.fullName, transcript };
          }
        }
      }
    } catch {
      // Ignore
    }
  }

  return { transcript };
}

export interface MemberChatStat {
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

export interface RecentConversationEntry {
  id: string;
  senderId: string;
  senderName: string;
  senderIsFounder: boolean;
  role: 'user' | 'assistant';
  time: string;
  snippet: string;
  replyToTargetId?: string;
  attachments: string[];
}

export interface MrBotReplyTarget {
  id: string;
  senderId: string;
  senderName: string;
  senderIsFounder: boolean;
  role: 'user' | 'assistant';
  snippet: string;
}

export interface CallLogHistoryEntry {
  id: string;
  senderId?: string;
  event: 'started' | 'ended';
  actorName: string;
  time: string;
  durationSec?: number;
  participantCount?: number;
}

export interface PinnedMessageSummary {
  id: string;
  senderName: string;
  snippet: string;
  pinnedByName?: string;
}

export interface RecentChartSummary {
  messageId: string;
  title: string;
  subtitle?: string;
  insight?: string;
  type: 'bar' | 'donut' | 'line';
  unitLabel?: string;
  colorTheme?: BotChartColorTheme;
  colors?: string[];
  data: BotChartPoint[];
}

export interface CommunityAnalyticsSnapshot {
  generatedAt: string;
  appOverview: {
    appName: string;
    totalMembers: number;
    verifiedMembersCount: number;
    unverifiedMembersCount: number;
    onlineMembersCount: number;
    onlineMemberNames: string[];
    mutedMembersCount: number;
    totalUserMessages: number;
    totalAssistantMessages: number;
    totalCallLogEvents: number;
    callActive: boolean;
    callDurationSec: number;
    callParticipantNames: string[];
    pendingNameRequestsCount: number;
    pinnedMessagesCount?: number;
    groupLocked?: boolean;
    groupLockLabel?: string;
    appStructureAndFeatures: string[];
  };
  memberStats: MemberChatStat[];
  dailyMessageCounts: Array<{ date: string; messageCount: number }>;
  recentConversation: RecentConversationEntry[];
  callLogHistory?: CallLogHistoryEntry[];
  pinnedMessagesSummary?: PinnedMessageSummary[];
  recentCharts?: RecentChartSummary[];
}

function redactSensitiveBotOutput(raw: string): string {
  let clean = raw;
  clean = clean.replace(/\bBB-[A-Z0-9]{2,8}-[A-Z0-9]{2,8}\b/gi, '[PROTECTED]');
  clean = clean.replace(
    /\b(?:GEMINI_API_KEY|OPENROUTER_API_KEY|OPENROUTER_HELP_API_KEY)\b/gi,
    '[PROTECTED]'
  );
  clean = clean.replace(/\b[a-f0-9]{32,}\b/gi, '[PROTECTED]');
  return clean;
}

function buildDeterministicMrBotFallback(
  queryText: string,
  snapshot: CommunityAnalyticsSnapshot,
  requester?: { isFounder?: boolean }
): { reply: string; chart?: BotChartData; actions?: MrBotAction[] } {
  const lower = queryText.toLowerCase();
  const wantsLockClose =
    /(?:turn\s*off|close|lock|band|stop|disable|pause).*(?:group|chat|community|messaging)|(?:group|chat|community).*(?:turn\s*off|off\s*kar|band\s*kar|band\s*rakho|close|lock|stop)/i.test(
      lower
    );
  const wantsLockOpen =
    /(?:turn\s*on|reopen|open|unlock|start|enable|resume|khol|chalu).*(?:group|chat|community|messaging)|(?:group|chat|community).*(?:turn\s*on|on\s*kar|khol\s*do|open|reopen|unlock|chalu)/i.test(
      lower
    );

  if (wantsLockClose || wantsLockOpen) {
    if (!requester?.isFounder) {
      return {
        reply: 'Sorry, only the Community Founder can turn off or reopen the group chat.',
      };
    }
    if (wantsLockOpen && !wantsLockClose) {
      return {
        reply: 'Community chat is now reopened! Members can chat, call, and share normally.',
        actions: [
          {
            type: 'set_group_lock',
            locked: false,
            isTimed: false,
            lockedUntil: null,
            durationLabel: 'Open',
          },
        ],
      };
    }
    const parsedDur = parseDurationFallback(queryText);
    const isTimed = !parsedDur.isIndefinite && parsedDur.durationSeconds > 0;
    const lockedUntil = isTimed ? Date.now() + parsedDur.durationSeconds * 1000 : null;
    const label = isTimed ? parsedDur.label : 'Until reopened by Founder';
    return {
      reply: isTimed
        ? `Community chat has been closed for ${label}. Messaging, calls, and sharing will automatically resume after ${label}.`
        : 'Community chat has been closed. Messaging, calls, and sharing are paused until reopened.',
      actions: [
        {
          type: 'set_group_lock',
          locked: true,
          isTimed,
          lockedUntil,
          durationLabel: label,
        },
      ],
    };
  }

  const wantsGraph =
    /(graph|chart|plot|visual|diagram|bar|pie|donut|line|breakdown|compare|ranking|stats|kitna\s*baat|kisne|most\s*active|talked)/i.test(
      lower
    );
  const asksDailyTrend =
    /(daily|day|trend|over\s*time|timeline|date|line\s*chart)/i.test(lower);
  const asksCodeOrSecret =
    /(community\s*code|group\s*code|invite\s*code|joining\s*code|secret|api\s*key|token|device\s*id|public\s*key|password)/i.test(
      lower
    );

  if (asksCodeOrSecret && /(show|give|tell|what\s*is|bata|dikha|send|share|copy)/i.test(lower)) {
    return {
      reply:
        'For community security, I never share Group Codes, tokens, or private security keys in chat. Verified members can view and copy the Group Code directly inside the cubical-blurred Sidebar panel.',
    };
  }

  if (asksDailyTrend && snapshot.dailyMessageCounts.length > 0) {
    return {
      reply: `Here is the message activity trend across ${snapshot.dailyMessageCounts.length} recorded day(s) (${snapshot.appOverview.totalUserMessages} total member messages).`,
      chart: {
        title: 'Daily Group Message Activity',
        subtitle: `${snapshot.appOverview.totalUserMessages} total messages`,
        type: 'line',
        unitLabel: 'messages',
        data: snapshot.dailyMessageCounts.map((d) => ({
          label: d.date,
          value: d.messageCount,
        })),
      },
    };
  }

  if (wantsGraph) {
    const activeMembers = snapshot.memberStats;
    const summaryLines = activeMembers
      .slice(0, 6)
      .map(
        (m, idx) =>
          `${idx + 1}. ${m.fullName}: ${m.messageCount} message${
            m.messageCount === 1 ? '' : 's'
          } (${m.wordCount} words${
            m.voiceNoteCount > 0 ? `, ${m.voiceNoteCount} voice` : ''
          })`
      )
      .join('\n');

    return {
      reply:
        activeMembers.length > 0
          ? `Here is the live group conversation breakdown (${snapshot.appOverview.totalUserMessages} total member messages):\n${summaryLines}`
          : 'No member messages have been sent in this group yet.',
      chart: {
        title: 'Group Chat Activity by Member',
        subtitle: `${snapshot.appOverview.totalUserMessages} messages across ${snapshot.appOverview.totalMembers} member${snapshot.appOverview.totalMembers === 1 ? '' : 's'}`,
        type: 'bar',
        unitLabel: 'messages',
        data: activeMembers.slice(0, 12).map((m) => ({
          label: m.fullName,
          value: m.messageCount,
          detail: `${m.wordCount} words${m.voiceNoteCount > 0 ? ` · ${m.voiceNoteCount} voice` : ''}${m.mediaCount > 0 ? ` · ${m.mediaCount} media` : ''}`,
        })),
      },
    };
  }

  if (/(who\s*started|call|joined|kisne\s*call|call\s*me|kaun)/i.test(lower)) {
    const recentCalls = (snapshot.callLogHistory || []).slice(-5);
    const callLines = recentCalls.map((c) =>
      c.event === 'started'
        ? `${c.actorName} started a call at ${c.time}`
        : `${c.actorName} ended call (${c.durationSec || 0}s, ${c.participantCount || 1} joined) at ${c.time}`
    );
    const liveInfo = snapshot.appOverview.callActive
      ? `Right now an audio call is LIVE with: ${snapshot.appOverview.callParticipantNames.join(', ')}.`
      : 'There is no active audio call right now.';
    return {
      reply:
        callLines.length > 0
          ? `${liveInfo}\nRecent call history:\n${callLines.join('\n')}`
          : liveInfo,
    };
  }

  return {
    reply: `BeepBoop right now: ${snapshot.appOverview.totalMembers} member(s) (${snapshot.appOverview.verifiedMembersCount} verified, ${snapshot.appOverview.onlineMembersCount} online), ${snapshot.appOverview.totalUserMessages} messages sent, and ${
      snapshot.appOverview.callActive
        ? `an active audio call with ${snapshot.appOverview.callParticipantNames.join(', ')}`
        : 'no active audio call'
    }. Ask me anything about the app or request a graph!`,
  };
}

export interface AudioAttachmentInput {
  name?: string;
  mimeType?: string;
  dataUrl?: string;
  durationSec?: number;
}

interface ParsedAudioClip {
  name: string;
  mimeType: string;
  base64Data: string;
  durationSec?: number;
}

function parseAudioAttachments(rawList: unknown): ParsedAudioClip[] {
  if (!Array.isArray(rawList)) return [];
  const parsed: ParsedAudioClip[] = [];

  for (const item of rawList.slice(0, 2)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as AudioAttachmentInput;
    const dataUrl = typeof obj.dataUrl === 'string' ? obj.dataUrl.trim() : '';
    const match = dataUrl.match(
      /^data:(audio\/[a-z0-9.+-]+)(?:;[a-z0-9=.-]+)*;base64,([A-Za-z0-9+/=]+)$/i
    );
    if (!match) continue;

    const mimeType = match[1].toLowerCase();
    const base64Data = match[2];
    if (!base64Data || base64Data.length > 3_500_000) continue;

    parsed.push({
      name:
        typeof obj.name === 'string' && obj.name.trim()
          ? obj.name.trim().slice(0, 80)
          : 'voice-message.webm',
      mimeType,
      base64Data,
      durationSec:
        typeof obj.durationSec === 'number' && Number.isFinite(obj.durationSec)
          ? Math.max(1, Math.round(obj.durationSec))
          : undefined,
    });
  }

  return parsed;
}

async function transcribeAudioClip(
  geminiClient: GoogleGenAI,
  clip: ParsedAudioClip
): Promise<string> {
  try {
    const res = await geminiClient.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: clip.mimeType,
              data: clip.base64Data,
            },
          },
          {
            text: 'Transcribe all spoken words verbatim in their original language or script (English, Hindi, Hinglish, Urdu, Bengali, etc.). If there is only silence or noise with no speech, return an empty string.',
          },
        ],
      },
    });
    return (res.text || '').trim();
  } catch (err) {
    console.warn('[MrBot] gemini-3.5-transcribe failed, falling back to direct audio part:', err);
    return '';
  }
}

const VALID_MRBOT_MEMBER_ACTIONS = new Set<MrBotMemberActionKind>([
  'verify',
  'unverify',
  'make_admin',
  'remove_admin',
  'mute',
  'unmute',
  'remove',
  'ban',
]);

const deleteMessagesTool: FunctionDeclaration = {
  name: 'delete_messages',
  description:
    'Delete one or more chat or call-log messages using their exact `id` from `recentConversation`, `callLogHistory`, or `replyTarget`. STRICT RULES: NEVER pass IDs of Founder user messages (`senderIsFounder === true`); call-log/system messages (`callLogHistory` / `__system__`) are allowed ONLY when `requester.isFounder === true`; BeepBoop safety guard messages (`__guard__`) are allowed ONLY when `requester.isFounder || requester.isAdmin`; `@MrBot` messages (`__mrbot__`) require Founder or Verified status.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      messageIds: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description:
          'Exact message `id` strings to delete (from `recentConversation`, `callLogHistory`, or `replyTarget.id`). Up to 100 per call.',
      },
      reason: {
        type: Type.STRING,
        description: 'Brief reason why these messages are being deleted.',
      },
    },
    required: ['messageIds'],
  },
};

const moderateMemberTool: FunctionDeclaration = {
  name: 'moderate_member',
  description:
    'Perform a member moderation or role action (`verify`, `unverify`, `make_admin`, `remove_admin`, `mute`, `unmute`, `remove`, `ban`) using the target member exact `id` from `memberStats`. STRICT PROTECTION: NEVER target the Community Founder (`isFounder === true`).',
  parameters: {
    type: Type.OBJECT,
    properties: {
      memberId: {
        type: Type.STRING,
        description: 'Exact `id` of the target member from `memberStats`.',
      },
      action: {
        type: Type.STRING,
        description:
          'Action to execute: `verify`, `unverify`, `make_admin`, `remove_admin`, `mute`, `unmute`, `remove`, or `ban`.',
      },
      durationText: {
        type: Type.STRING,
        description:
          'Optional duration for `mute`, e.g. "10 minutes", "1 hour", "2 days", or "until unmuted".',
      },
      reason: {
        type: Type.STRING,
        description: 'Optional brief reason for the action.',
      },
    },
    required: ['memberId', 'action'],
  },
};

const createAnalyticsChartTool: FunctionDeclaration = {
  name: 'create_analytics_chart',
  description:
    'Attach a visual interactive chart card when the user asks for stats visuals, rankings, comparisons, custom/rainbow/multi-color charts, or daily activity trends. Include detailed analytical insight, per-point details, and custom/rainbow colors when requested.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      title: {
        type: Type.STRING,
        description: 'Short crisp title for the chart.',
      },
      subtitle: {
        type: Type.STRING,
        description: 'Optional short subtitle summarizing totals.',
      },
      insight: {
        type: Type.STRING,
        description:
          'Concise 1-2 sentence analytical takeaway highlighting peaks, engagement ratios, or key trends.',
      },
      chartType: {
        type: Type.STRING,
        description: 'Chart type: `bar`, `donut`, or `line`.',
      },
      unitLabel: {
        type: Type.STRING,
        description: 'Unit label such as "messages", "words", or "voice notes".',
      },
      colorTheme: {
        type: Type.STRING,
        description:
          'Color palette theme: default, rainbow (full spectrum), mix (all colors mixed), sunset, neon, ocean, forest, gold, pastel, or custom.',
      },
      colors: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description:
          'Optional custom list of CSS hex or named colors (e.g. ["#EF4444", "#F59E0B", "#10B981", "#3B82F6", "#EC4899"]).',
      },
      dataPoints: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            label: { type: Type.STRING },
            value: { type: Type.NUMBER },
            detail: { type: Type.STRING },
            color: {
              type: Type.STRING,
              description: 'Optional exact CSS hex or color name for this specific bar/slice/point.',
            },
          },
          required: ['label', 'value'],
        },
        description: 'Numeric data points for the chart.',
      },
    },
    required: ['title', 'chartType', 'dataPoints'],
  },
};

const updateAnalyticsChartTool: FunctionDeclaration = {
  name: 'update_analytics_chart',
  description:
    'Update an existing chart/graph already posted in chat (`recentCharts`)—for example changing its colors to rainbow/mix/custom hex, updating values, adding/removing bars, or switching chartType (bar/donut/line). If targetMessageId is omitted, updates the most recent chart automatically.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      targetMessageId: {
        type: Type.STRING,
        description: 'Optional messageId from `recentCharts`. Defaults to the latest chart if omitted.',
      },
      title: { type: Type.STRING, description: 'Updated chart title (optional).' },
      subtitle: { type: Type.STRING, description: 'Updated subtitle (optional).' },
      insight: { type: Type.STRING, description: 'Updated analytical insight (optional).' },
      chartType: {
        type: Type.STRING,
        description: 'Optional new chart type: `bar`, `donut`, or `line`.',
      },
      unitLabel: { type: Type.STRING, description: 'Updated unit label (optional).' },
      colorTheme: {
        type: Type.STRING,
        description:
          'Color palette theme: default, rainbow, mix, sunset, neon, ocean, forest, gold, pastel, or custom.',
      },
      colors: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: 'Optional list of custom hex or named colors to mix across bars/slices/lines.',
      },
      dataPoints: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            label: { type: Type.STRING },
            value: { type: Type.NUMBER },
            detail: { type: Type.STRING },
            color: { type: Type.STRING },
          },
          required: ['label', 'value'],
        },
        description: 'Optional updated data points (omit to keep existing chart values and only update colors/type/title).',
      },
    },
  },
};

const styleBotMessageTool: FunctionDeclaration = {
  name: 'style_bot_message',
  description:
    'Style the current @MrBot message bubble with custom text color (including rainbow, mix, sunset, neon, gold, ocean, aurora, any preset, #hex color, or comma-separated hex mix), bubble box color, or writing/font style (handwritten, serif, mono, bold, italic).',
  parameters: {
    type: Type.OBJECT,
    properties: {
      textColor: {
        type: Type.STRING,
        description:
          'Text color: rainbow, mix, sunset, neon, gold, ocean, aurora, red, blue, emerald, pink, purple, orange, amber, teal, sky, indigo, slate, or any #hex (or comma mix "#ef4444,#22c55e,#3b82f6").',
      },
      bubbleColor: {
        type: Type.STRING,
        description:
          'Message box background color: rainbow, mix, sunset, neon, gold, ocean, aurora, default, purple, red, rose, pink, orange, amber, emerald, teal, sky, blue, indigo, slate, or any #hex.',
      },
      fontStyle: {
        type: Type.STRING,
        description:
          'Writing style preset: default, serif, mono, handwritten, bold, or italic.',
      },
    },
  },
};

const searchLiveLinksTool: FunctionDeclaration = {
  name: 'search_live_links',
  description:
    'Search live in real time for genuine, verified clickable URLs on YouTube, Spotify, music platforms, Wikipedia, or the web. ALWAYS call this whenever a user asks for YouTube videos, Spotify songs/playlists, music links, or web URLs—and ALWAYS include the exact returned URL(s) in your reply!',
  parameters: {
    type: Type.OBJECT,
    properties: {
      query: {
        type: Type.STRING,
        description: 'Clear search query (e.g. "Kesariya Arijit Singh", "Lo-fi chill beats", "TypeScript docs").',
      },
      platform: {
        type: Type.STRING,
        description: 'Preferred platform: any, youtube, spotify, music, or web.',
      },
    },
    required: ['query'],
  },
};

const proposeBotUpgradeTool: FunctionDeclaration = {
  name: 'propose_bot_upgrade',
  description:
    'Submit an interactive Founder-Approval card proposing a new learned guideline/behavior or capability adjustment for @MrBot. STRICT RULE: Only use when genuinely helpful, when asked by the Founder, or when proposing a clear rule-abiding improvement—never spam or ask for unnecessary access.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      title: {
        type: Type.STRING,
        description: 'Short clear title of the proposed upgrade or learned rule (max 80 chars).',
      },
      description: {
        type: Type.STRING,
        description: 'Concise explanation of why you are asking the Founder to approve this (max 240 chars).',
      },
      capabilityKey: {
        type: Type.STRING,
        description:
          'One of: guideline, allowCustomColors, allowCustomFonts, allowDetailedCharts, allowWebLinks, allowAdaptiveMemory.',
      },
      guidelineText: {
        type: Type.STRING,
        description: 'Exact behavioral guideline to permanently remember if the Founder clicks Approve (max 180 chars).',
      },
    },
    required: ['title', 'description', 'capabilityKey'],
  },
};

const setGroupLockTool: FunctionDeclaration = {
  name: 'set_group_lock',
  description:
    'Turn OFF (close/lock) or turn ON (reopen/unlock) community group chat, voice calls, and all media/file/location/payment sharing. STRICT FOUNDER-ONLY RULE: Only execute when `requester.isFounder === true`. Never allow non-founder admins or members to lock or unlock the group.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      locked: {
        type: Type.BOOLEAN,
        description: 'Set true to turn off / close the group chat; set false to turn on / reopen it.',
      },
      durationText: {
        type: Type.STRING,
        description:
          'Optional duration when locking the group, e.g. "30 minutes", "1 hour", "2 hours", or "until reopened" if indefinite.',
      },
      reason: {
        type: Type.STRING,
        description: 'Optional brief reason shown in the locked banner.',
      },
    },
    required: ['locked'],
  },
};

const MRBOT_FUNCTION_DECLARATIONS: FunctionDeclaration[] = [
  deleteMessagesTool,
  moderateMemberTool,
  createAnalyticsChartTool,
  updateAnalyticsChartTool,
  styleBotMessageTool,
  searchLiveLinksTool,
  proposeBotUpgradeTool,
  setGroupLockTool,
];

interface MrBotExecutionContext {
  requester: {
    id?: string;
    fullName: string;
    roleTitle: string;
    isFounder: boolean;
    verified: boolean;
    isAdmin?: boolean;
  };
  snapshot: CommunityAnalyticsSnapshot;
  replyTarget?: MrBotReplyTarget;
  botConfig: MrBotConfig;
  queuedActions: MrBotAction[];
  demotedAdminIds: Set<string>;
  chart?: BotChartData;
  updatedChartTargetId?: string;
  botStyle?: BotMessageStyle;
  botProposal?: BotProposalData;
}

async function executeMrBotToolCall(
  name: string,
  args: Record<string, unknown>,
  ctx: MrBotExecutionContext
): Promise<Record<string, unknown>> {
  const founderIds = new Set<string>();
  for (const m of ctx.snapshot.memberStats) {
    if (m.isFounder && m.id) founderIds.add(m.id);
  }
  for (const msg of ctx.snapshot.recentConversation) {
    if (msg.senderIsFounder && msg.senderId) founderIds.add(msg.senderId);
  }
  if (ctx.replyTarget?.senderIsFounder && ctx.replyTarget.senderId) {
    founderIds.add(ctx.replyTarget.senderId);
  }

  if (name === 'delete_messages') {
    const rawIds = Array.isArray(args.messageIds) ? args.messageIds : [];
    const reason =
      typeof args.reason === 'string' && args.reason.trim()
        ? args.reason.trim().slice(0, 140)
        : undefined;

    const msgMap = new Map<
      string,
      {
        id: string;
        senderId: string;
        senderName: string;
        senderIsFounder: boolean;
        isCallLog: boolean;
      }
    >();
    for (const m of ctx.snapshot.recentConversation) {
      if (m.id) {
        msgMap.set(m.id, {
          id: m.id,
          senderId: m.senderId,
          senderName: m.senderName,
          senderIsFounder: Boolean(m.senderIsFounder),
          isCallLog: false,
        });
      }
    }
    for (const c of ctx.snapshot.callLogHistory || []) {
      if (c.id) {
        msgMap.set(c.id, {
          id: c.id,
          senderId: c.senderId || '__system__',
          senderName: 'BeepBoop',
          senderIsFounder: false,
          isCallLog: true,
        });
      }
    }
    if (ctx.replyTarget?.id) {
      msgMap.set(ctx.replyTarget.id, {
        id: ctx.replyTarget.id,
        senderId: ctx.replyTarget.senderId,
        senderName: ctx.replyTarget.senderName,
        senderIsFounder: Boolean(ctx.replyTarget.senderIsFounder),
        isCallLog: ctx.replyTarget.senderId === '__system__',
      });
    }

    const allowedIds: string[] = [];
    const seen = new Set<string>();
    let blockedFounderCount = 0;
    let blockedCallLogCount = 0;
    let blockedGuardCount = 0;
    let blockedBotCount = 0;
    let missingCount = 0;

    const requesterIsVerified = Boolean(
      ctx.requester.isFounder || ctx.requester.isAdmin || ctx.requester.verified
    );
    const requesterIsAdminOrFounder = Boolean(
      ctx.requester.isFounder || ctx.requester.isAdmin
    );

    for (const raw of rawIds.slice(0, 100)) {
      const msgId = typeof raw === 'string' ? raw.trim() : '';
      if (!msgId || seen.has(msgId)) continue;
      seen.add(msgId);

      const entry = msgMap.get(msgId);
      if (!entry) {
        missingCount += 1;
        continue;
      }

      if (entry.senderIsFounder || (entry.senderId && founderIds.has(entry.senderId))) {
        blockedFounderCount += 1;
        continue;
      }

      if (entry.isCallLog || entry.senderId === '__system__') {
        if (!ctx.requester.isFounder) {
          blockedCallLogCount += 1;
          continue;
        }
      } else if (entry.senderId === '__guard__') {
        if (!requesterIsAdminOrFounder) {
          blockedGuardCount += 1;
          continue;
        }
      } else if (entry.senderId === '__mrbot__') {
        if (!requesterIsVerified) {
          blockedBotCount += 1;
          continue;
        }
      }

      allowedIds.push(msgId);
    }

    if (allowedIds.length > 0) {
      ctx.queuedActions.push({
        type: 'delete_messages',
        messageIds: allowedIds,
        reason,
      });
    }

    const errorMessages: string[] = [];
    if (blockedFounderCount > 0) {
      errorMessages.push(
        'FOUNDER_PROTECTED: Community Founder messages cannot be deleted or tampered with by anyone, including @MrBot.'
      );
    }
    if (blockedCallLogCount > 0) {
      errorMessages.push(
        'ONLY_FOUNDER_CALL_LOGS: Only the Community Founder can command @MrBot to delete group audio call log or system messages.'
      );
    }
    if (blockedGuardCount > 0) {
      errorMessages.push(
        'ADMIN_OR_FOUNDER_ONLY: Official BeepBoop safety guard messages can only be deleted by Community Founders or Admins.'
      );
    }
    if (blockedBotCount > 0) {
      errorMessages.push(
        'VERIFIED_OR_FOUNDER_ONLY: @MrBot messages can only be deleted by the Founder or Verified accounts.'
      );
    }

    return {
      ok: allowedIds.length > 0,
      deletedCount: allowedIds.length,
      blockedFounderMessagesCount: blockedFounderCount,
      blockedCallLogMessagesCount: blockedCallLogCount,
      blockedGuardMessagesCount: blockedGuardCount,
      blockedBotMessagesCount: blockedBotCount,
      notFoundCount: missingCount,
      ...(errorMessages.length > 0 ? { error: errorMessages.join(' ') } : {}),
    };
  }

  if (name === 'moderate_member') {
    const rawMemberId = typeof args.memberId === 'string' ? args.memberId.trim() : '';
    const rawAction = typeof args.action === 'string' ? args.action.trim() : '';
    const durationText =
      typeof args.durationText === 'string' ? args.durationText.trim() : '';
    const reason =
      typeof args.reason === 'string' && args.reason.trim()
        ? args.reason.trim().slice(0, 140)
        : undefined;

    if (!VALID_MRBOT_MEMBER_ACTIONS.has(rawAction as MrBotMemberActionKind)) {
      return {
        ok: false,
        error: `Unsupported member action "${rawAction}".`,
      };
    }
    const action = rawAction as MrBotMemberActionKind;

    const targetMember =
      ctx.snapshot.memberStats.find((m) => m.id === rawMemberId) ||
      ctx.snapshot.memberStats.find(
        (m) => m.fullName.toLowerCase() === rawMemberId.toLowerCase()
      );

    if (!targetMember || !targetMember.id) {
      return {
        ok: false,
        error: 'Target member was not found in the active community directory.',
      };
    }

    if (targetMember.isFounder || founderIds.has(targetMember.id)) {
      return {
        ok: false,
        blockedReason: 'FOUNDER_PROTECTED',
        error:
          'FOUNDER_PROTECTED: Nobody can mute, unverify, demote, remove, ban, or tamper with the Community Founder.',
      };
    }

    if (ctx.requester.id && targetMember.id === ctx.requester.id) {
      return {
        ok: false,
        error: 'You cannot run moderation or role changes on your own account via @MrBot.',
      };
    }

    if (
      action === 'unverify' &&
      targetMember.isAdmin &&
      !ctx.demotedAdminIds.has(targetMember.id)
    ) {
      return {
        ok: false,
        error:
          'Target member is currently a Community Admin. Call `remove_admin` first before `unverify`.',
      };
    }

    if (action === 'remove_admin') {
      ctx.demotedAdminIds.add(targetMember.id);
    } else if (action === 'make_admin') {
      ctx.demotedAdminIds.delete(targetMember.id);
    }

    let mutedUntil: number | null | undefined;
    let muteLabel: string | undefined;
    if (action === 'mute') {
      const parsedDuration = await parseMuteDurationWithAI(durationText);
      mutedUntil = parsedDuration.mutedUntil ?? null;
      muteLabel = parsedDuration.label || 'Until unmuted';
    }

    ctx.queuedActions.push({
      type: 'moderate_member',
      targetId: targetMember.id,
      targetName: targetMember.fullName,
      action,
      ...(action === 'mute' ? { mutedUntil, muteLabel } : {}),
      reason,
    });

    return {
      ok: true,
      targetName: targetMember.fullName,
      action,
      ...(muteLabel ? { muteLabel } : {}),
    };
  }

  if (name === 'create_analytics_chart' || name === 'update_analytics_chart') {
    const isUpdateCall = name === 'update_analytics_chart';
    const recentCharts = ctx.snapshot.recentCharts || [];
    const requestedTargetId =
      typeof args.targetMessageId === 'string' ? args.targetMessageId.trim() : '';
    const existingTarget = isUpdateCall
      ? (requestedTargetId
          ? recentCharts.find((c) => c.messageId === requestedTargetId)
          : recentCharts[recentCharts.length - 1])
      : undefined;

    const rawPoints = Array.isArray(args.dataPoints) ? args.dataPoints : [];
    const safeType: BotChartData['type'] =
      args.chartType === 'donut' || args.chartType === 'line' || args.chartType === 'bar'
        ? args.chartType
        : existingTarget?.type || 'bar';

    const cleanPoints: BotChartPoint[] = [];
    for (const pt of rawPoints.slice(0, 16)) {
      if (!pt || typeof pt !== 'object') continue;
      const item = pt as {
        label?: unknown;
        value?: unknown;
        detail?: unknown;
        color?: unknown;
      };
      if (typeof item.label !== 'string' || !item.label.trim()) continue;
      const val =
        typeof item.value === 'number' && Number.isFinite(item.value)
          ? Math.max(0, Math.round(item.value * 100) / 100)
          : 0;
      const resolvedPointColor = resolveCssColor(item.color);
      cleanPoints.push({
        label: redactSensitiveBotOutput(item.label.trim().slice(0, 60)),
        value: val,
        ...(typeof item.detail === 'string' && item.detail.trim()
          ? { detail: redactSensitiveBotOutput(item.detail.trim().slice(0, 80)) }
          : {}),
        ...(resolvedPointColor ? { color: resolvedPointColor } : {}),
      });
    }

    const finalPoints =
      cleanPoints.length > 0
        ? cleanPoints
        : existingTarget?.data
          ? existingTarget.data.map((pt) => ({ ...pt }))
          : [];

    if (finalPoints.length === 0) {
      return {
        ok: false,
        error: isUpdateCall
          ? 'No previous chart found to update and no dataPoints provided.'
          : 'Chart requires at least one valid dataPoint.',
      };
    }

    const colorTheme =
      normalizeChartColorTheme(args.colorTheme) || existingTarget?.colorTheme;
    const rawColors = Array.isArray(args.colors) ? args.colors : undefined;
    const cleanColors = rawColors
      ? rawColors
          .map((c) => resolveCssColor(c))
          .filter((c): c is string => Boolean(c))
          .slice(0, 16)
      : existingTarget?.colors;

    const chart: BotChartData = {
      title: redactSensitiveBotOutput(
        (typeof args.title === 'string' && args.title.trim()
          ? args.title
          : existingTarget?.title || 'Community Activity Chart'
        )
          .trim()
          .slice(0, 80)
      ),
      ...(typeof args.subtitle === 'string' && args.subtitle.trim()
        ? { subtitle: redactSensitiveBotOutput(args.subtitle.trim().slice(0, 100)) }
        : existingTarget?.subtitle
          ? { subtitle: existingTarget.subtitle }
          : {}),
      ...(ctx.botConfig.allowDetailedCharts &&
      typeof args.insight === 'string' &&
      args.insight.trim()
        ? { insight: redactSensitiveBotOutput(args.insight.trim().slice(0, 240)) }
        : ctx.botConfig.allowDetailedCharts && existingTarget?.insight
          ? { insight: existingTarget.insight }
          : {}),
      ...(colorTheme && colorTheme !== 'default' ? { colorTheme } : {}),
      ...(cleanColors && cleanColors.length > 0 ? { colors: cleanColors } : {}),
      type: safeType,
      ...(typeof args.unitLabel === 'string' && args.unitLabel.trim()
        ? { unitLabel: redactSensitiveBotOutput(args.unitLabel.trim().slice(0, 32)) }
        : existingTarget?.unitLabel
          ? { unitLabel: existingTarget.unitLabel }
          : {}),
      data: finalPoints,
    };

    ctx.chart = chart;
    if (isUpdateCall && existingTarget?.messageId) {
      ctx.updatedChartTargetId = existingTarget.messageId;
    }

    return {
      ok: true,
      mode: isUpdateCall && existingTarget ? 'updated_existing_chart' : 'created_new_chart',
      ...(ctx.updatedChartTargetId
        ? { updatedChartTargetId: ctx.updatedChartTargetId }
        : {}),
      attachedChartTitle: chart.title,
      ...(chart.colorTheme ? { colorTheme: chart.colorTheme } : {}),
    };
  }

  if (name === 'style_bot_message') {
    const nextTextColor = normalizeBotColorPreset(args.textColor);
    const nextBubbleColor = normalizeBotColorPreset(args.bubbleColor);
    const nextFontStyle = normalizeBotFontStyle(args.fontStyle);

    const stylePayload: BotMessageStyle = {};
    if (ctx.botConfig.allowCustomColors) {
      if (nextTextColor && nextTextColor !== 'default') {
        stylePayload.textColor = nextTextColor;
      }
      if (nextBubbleColor && nextBubbleColor !== 'default') {
        stylePayload.bubbleColor = nextBubbleColor;
      }
    }
    if (ctx.botConfig.allowCustomFonts && nextFontStyle && nextFontStyle !== 'default') {
      stylePayload.fontStyle = nextFontStyle;
    }

    if (Object.keys(stylePayload).length === 0) {
      return {
        ok: false,
        error:
          'No custom color or font style was applied (either disabled by Founder or set to default).',
      };
    }

    ctx.botStyle = {
      ...(ctx.botStyle || {}),
      ...stylePayload,
    };
    return { ok: true, appliedStyle: ctx.botStyle };
  }

  if (name === 'search_live_links') {
    if (!ctx.botConfig.allowWebLinks) {
      return {
        ok: false,
        error: 'Live web link search is currently disabled by Community Founder settings.',
      };
    }
    const rawQuery = typeof args.query === 'string' ? args.query.trim().slice(0, 180) : '';
    const platform =
      typeof args.platform === 'string' ? args.platform.trim().toLowerCase() : 'any';
    if (!rawQuery) {
      return { ok: false, error: 'Search query is required.' };
    }

    const resolveRedirectTarget = async (rawUrl: string): Promise<string> => {
      try {
        const parsed = new URL(rawUrl);
        if (!parsed.hostname.includes('vertexaisearch.cloud.google.com')) {
          return rawUrl;
        }
        await assertPublicHttpUrl(rawUrl);
        const resp = await fetch(rawUrl, {
          method: 'GET',
          redirect: 'manual',
          signal: AbortSignal.timeout(3000),
        });
        const loc = resp.headers.get('location');
        if (loc && /^https?:\/\//i.test(loc)) {
          return loc;
        }
      } catch {
        // Keep original URL on timeout/failure
      }
      return rawUrl;
    };

    const searchYouTubeLive = async (
      q: string
    ): Promise<Array<{ title: string; url: string; source: string }>> => {
      try {
        const ytRes = await fetch(
          `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
          {
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
              'Accept-Language': 'en-US,en;q=0.9',
            },
            signal: AbortSignal.timeout(5000),
          }
        );
        if (!ytRes.ok) return [];
        const html = await ytRes.text();
        const marker = 'var ytInitialData = ';
        const idx = html.indexOf(marker);
        const found: Array<{ title: string; url: string; source: string }> = [];
        const seenIds = new Set<string>();

        if (idx !== -1) {
          const endIdx = html.indexOf(';</script>', idx);
          if (endIdx !== -1) {
            try {
              const jsonData = JSON.parse(
                html.slice(idx + marker.length, endIdx)
              ) as {
                contents?: {
                  twoColumnSearchResultsRenderer?: {
                    primaryContents?: {
                      sectionListRenderer?: {
                        contents?: Array<{
                          itemSectionRenderer?: {
                            contents?: Array<{
                              videoRenderer?: {
                                videoId?: string;
                                title?: { runs?: Array<{ text?: string }> };
                                ownerText?: { runs?: Array<{ text?: string }> };
                              };
                            }>;
                          };
                        }>;
                      };
                    };
                  };
                };
              };
              const items =
                jsonData.contents?.twoColumnSearchResultsRenderer?.primaryContents
                  ?.sectionListRenderer?.contents?.[0]?.itemSectionRenderer?.contents || [];
              for (const item of items) {
                const v = item.videoRenderer;
                const vid = v?.videoId?.trim();
                if (!vid || seenIds.has(vid)) continue;
                seenIds.add(vid);
                const title = v?.title?.runs?.[0]?.text?.trim() || 'YouTube Video';
                const channel = v?.ownerText?.runs?.[0]?.text?.trim();
                found.push({
                  title: channel ? `${title} — ${channel}` : title,
                  url: `https://www.youtube.com/watch?v=${vid}`,
                  source: 'YouTube',
                });
                if (found.length >= 4) break;
              }
            } catch {
              // Fall back to regex extraction below
            }
          }
        }

        if (found.length === 0) {
          const vidMatches = html.matchAll(/"videoId":"([a-zA-Z0-9_-]{11})"/g);
          for (const m of vidMatches) {
            const vid = m[1];
            if (!vid || seenIds.has(vid)) continue;
            seenIds.add(vid);
            found.push({
              title: `${q} (YouTube)`,
              url: `https://www.youtube.com/watch?v=${vid}`,
              source: 'YouTube',
            });
            if (found.length >= 3) break;
          }
        }
        return found;
      } catch {
        return [];
      }
    };

    const searchMusicPlatformsLive = async (
      q: string
    ): Promise<Array<{ title: string; url: string; source: string }>> => {
      const results: Array<{ title: string; url: string; source: string }> = [];
      try {
        const [itunesRes, deezerRes] = await Promise.allSettled([
          fetch(
            `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&entity=song&limit=3`,
            { signal: AbortSignal.timeout(4500) }
          ),
          fetch(
            `https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=3`,
            { signal: AbortSignal.timeout(4500) }
          ),
        ]);

        let bestTrackLabel = q;
        if (itunesRes.status === 'fulfilled' && itunesRes.value.ok) {
          const iJson = (await itunesRes.value.json().catch(() => ({}))) as {
            results?: Array<{
              trackName?: string;
              artistName?: string;
              trackViewUrl?: string;
            }>;
          };
          const first = iJson.results?.[0];
          if (first?.trackName && first?.artistName) {
            bestTrackLabel = `${first.trackName} ${first.artistName}`;
          }
          for (const item of (iJson.results || []).slice(0, 2)) {
            if (item.trackViewUrl) {
              results.push({
                title: `${item.trackName || q} — ${item.artistName || 'Artist'}`,
                url: item.trackViewUrl,
                source: 'Apple Music',
              });
            }
          }
        }

        if (deezerRes.status === 'fulfilled' && deezerRes.value.ok) {
          const dJson = (await deezerRes.value.json().catch(() => ({}))) as {
            data?: Array<{
              title?: string;
              artist?: { name?: string };
              link?: string;
            }>;
          };
          const first = dJson.data?.[0];
          if (bestTrackLabel === q && first?.title && first?.artist?.name) {
            bestTrackLabel = `${first.title} ${first.artist.name}`;
          }
          if (first?.link) {
            results.push({
              title: `${first.title || q} — ${first.artist?.name || 'Artist'}`,
              url: first.link,
              source: 'Deezer',
            });
          }
        }

        results.unshift({
          title: `Open "${bestTrackLabel}" on Spotify`,
          url: `https://open.spotify.com/search/${encodeURIComponent(bestTrackLabel)}`,
          source: 'Spotify',
        });
      } catch {
        // Ignore music metadata errors
      }
      return results;
    };

    const collectedLinks: Array<{ title: string; url: string; source?: string }> = [];
    const seenUrls = new Set<string>();
    const pushUniqueLink = (item: { title: string; url: string; source?: string }) => {
      const cleanUrl = (item.url || '').trim();
      if (!/^https?:\/\//i.test(cleanUrl) || seenUrls.has(cleanUrl)) return;
      seenUrls.add(cleanUrl);
      collectedLinks.push({
        title: (item.title || 'Link').slice(0, 120),
        url: cleanUrl,
        ...(item.source ? { source: item.source } : {}),
      });
    };

    const geminiClient = getGeminiClient();
    const openRouterKey = getOpenRouterKey();
    const platformHint =
      platform === 'youtube'
        ? ' site:youtube.com OR site:youtu.be'
        : platform === 'spotify'
          ? ' site:open.spotify.com'
          : platform === 'music'
            ? ' site:open.spotify.com OR site:youtube.com'
            : '';

    let searchSummary = '';

    // 1) Try Gemini Google Search Grounding (and unwrap redirect URLs)
    if (geminiClient) {
      try {
        const searchRes = await geminiClient.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Find direct, official, working public web URLs for: ${rawQuery}${platformHint}. Include direct links and titles.`,
          config: {
            tools: [{ googleSearch: {} }],
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        searchSummary = (searchRes.text || '').trim().slice(0, 400);
        const chunks =
          searchRes.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
        const resolved = await Promise.all(
          chunks.slice(0, 6).map(async (ch) => {
            const rawUri = ch.web?.uri?.trim() || '';
            if (!rawUri) return null;
            const finalUri = await resolveRedirectTarget(rawUri);
            return {
              title: ch.web?.title?.trim() || 'Web Result',
              url: finalUri,
              source: 'Google Search',
            };
          })
        );
        for (const item of resolved) {
          if (item && !item.url.includes('vertexaisearch.cloud.google.com')) {
            pushUniqueLink(item);
          }
        }
      } catch {
        // Fall through cleanly to OpenRouter Web + Direct platform search
      }
    }

    // 2) Try OpenRouter Live Web Plugin if Gemini returned nothing and OpenRouter key exists
    if (collectedLinks.length === 0 && openRouterKey) {
      try {
        const orRes = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${openRouterKey}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': process.env.APP_URL || 'http://localhost:3000',
            'X-Title': 'BeepBoop Community Chat',
          },
          body: JSON.stringify({
            model: process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini',
            plugins: [{ id: 'web', max_results: 5 }],
            messages: [
              {
                role: 'user',
                content: `Find direct official working links for: ${rawQuery}${platformHint}`,
              },
            ],
          }),
          signal: AbortSignal.timeout(7000),
        });
        if (orRes.ok) {
          const orJson = (await orRes.json()) as {
            choices?: Array<{
              message?: {
                content?: string;
                annotations?: Array<{
                  type?: string;
                  url_citation?: { url?: string; title?: string };
                }>;
              };
            }>;
          };
          const msg = orJson.choices?.[0]?.message;
          if (msg?.content && !searchSummary) {
            searchSummary = msg.content.trim().slice(0, 400);
          }
          for (const ann of msg?.annotations || []) {
            if (ann.url_citation?.url) {
              pushUniqueLink({
                title: ann.url_citation.title || rawQuery,
                url: ann.url_citation.url,
                source: 'Live Web',
              });
            }
          }
          const inlineUrls = (msg?.content || '').match(/https?:\/\/[^\s<>"')\]]+/gi) || [];
          for (const u of inlineUrls) {
            pushUniqueLink({ title: rawQuery, url: u, source: 'Live Web' });
          }
        }
      } catch {
        // Ignore OpenRouter web search error and continue to direct platform search
      }
    }

    // 3) Guaranteed real-time direct searches (YouTube, Spotify/Music, Wikipedia)
    const wantsYouTube =
      platform === 'youtube' ||
      platform === 'music' ||
      platform === 'any' ||
      /youtube|video|trailer|mv|song|music|tutorial|podcast/i.test(rawQuery);
    const wantsSpotifyOrMusic =
      platform === 'spotify' ||
      platform === 'music' ||
      /spotify|song|music|track|album|playlist|gaana|singer|arijit|lofi|lo-fi/i.test(rawQuery);

    const directTasks: Array<Promise<void>> = [];
    if (wantsYouTube) {
      directTasks.push(
        searchYouTubeLive(rawQuery).then((vids) => {
          vids.forEach(pushUniqueLink);
        })
      );
    }
    if (wantsSpotifyOrMusic) {
      directTasks.push(
        searchMusicPlatformsLive(rawQuery).then((items) => {
          items.forEach(pushUniqueLink);
        })
      );
    }
    if (!wantsYouTube && !wantsSpotifyOrMusic && collectedLinks.length === 0) {
      directTasks.push(
        fetch(
          `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(rawQuery)}&limit=3&format=json`,
          { signal: AbortSignal.timeout(4000) }
        )
          .then((r) => (r.ok ? r.json() : null))
          .then((wiki: unknown) => {
            if (Array.isArray(wiki) && Array.isArray(wiki[1]) && Array.isArray(wiki[3])) {
              for (let i = 0; i < Math.min(3, wiki[3].length); i++) {
                if (typeof wiki[3][i] === 'string') {
                  pushUniqueLink({
                    title: String(wiki[1][i] || rawQuery),
                    url: String(wiki[3][i]),
                    source: 'Wikipedia',
                  });
                }
              }
            }
          })
          .catch(() => {})
      );
    }
    await Promise.all(directTasks);

    if (collectedLinks.length === 0) {
      return {
        ok: false,
        summary: searchSummary,
        error: 'Could not find verified public URLs for that query. Try a more specific song, video, or topic name.',
      };
    }

    return {
      ok: true,
      links: collectedLinks.slice(0, 6),
      ...(searchSummary ? { summary: searchSummary } : {}),
    };
  }

  if (name === 'propose_bot_upgrade') {
    const title =
      typeof args.title === 'string' && args.title.trim()
        ? redactSensitiveBotOutput(args.title.trim().slice(0, 80))
        : 'Bot Upgrade Request';
    const description =
      typeof args.description === 'string' && args.description.trim()
        ? redactSensitiveBotOutput(args.description.trim().slice(0, 240))
        : 'Requesting Founder permission to adapt behavior.';
    const rawCap = typeof args.capabilityKey === 'string' ? args.capabilityKey.trim() : 'guideline';
    const allowedCaps = new Set([
      'allowCustomColors',
      'allowCustomFonts',
      'allowDetailedCharts',
      'allowWebLinks',
      'allowAdaptiveMemory',
      'guideline',
    ]);
    const capabilityKey = (
      allowedCaps.has(rawCap) ? rawCap : 'guideline'
    ) as BotProposalData['capabilityKey'];
    const guidelineText =
      typeof args.guidelineText === 'string' && args.guidelineText.trim()
        ? redactSensitiveBotOutput(args.guidelineText.trim().slice(0, 180))
        : undefined;

    ctx.botProposal = {
      id: makeId(),
      title,
      description,
      capabilityKey,
      ...(guidelineText ? { guidelineText } : {}),
      status: 'pending',
      requestedByName: ctx.requester.fullName,
    };

    return {
      ok: true,
      proposalId: ctx.botProposal.id,
      status: 'pending_founder_approval',
    };
  }

  if (name === 'set_group_lock') {
    if (!ctx.requester.isFounder) {
      return {
        ok: false,
        blockedReason: 'FOUNDER_ONLY',
        error:
          'FOUNDER_ONLY: Only the Community Founder can turn off, lock, or reopen community chat.',
      };
    }

    const locked = Boolean(args.locked);
    const durationText =
      typeof args.durationText === 'string' ? args.durationText.trim() : '';
    const reason =
      typeof args.reason === 'string' && args.reason.trim()
        ? args.reason.trim().slice(0, 140)
        : undefined;

    if (!locked) {
      ctx.queuedActions.push({
        type: 'set_group_lock',
        locked: false,
        isTimed: false,
        lockedUntil: null,
        durationLabel: 'Open',
        reason,
      });
      return {
        ok: true,
        locked: false,
        durationLabel: 'Open',
      };
    }

    let isTimed = false;
    let lockedUntil: number | null = null;
    let durationLabel = 'Until reopened by Founder';

    if (durationText) {
      const parsedDuration = await parseMuteDurationWithAI(durationText);
      if (typeof parsedDuration.mutedUntil === 'number' && parsedDuration.mutedUntil > 0) {
        isTimed = true;
        lockedUntil = parsedDuration.mutedUntil;
        durationLabel =
          parsedDuration.label && parsedDuration.label !== 'Until unmuted'
            ? parsedDuration.label
            : parseDurationFallback(durationText).label;
      }
    }

    ctx.queuedActions.push({
      type: 'set_group_lock',
      locked: true,
      isTimed,
      lockedUntil,
      durationLabel,
      reason,
    });

    return {
      ok: true,
      locked: true,
      isTimed,
      durationLabel,
    };
  }

  return { ok: false, error: `Unknown tool "${name}".` };
}

const OPENROUTER_MRBOT_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'delete_messages',
      description: deleteMessagesTool.description,
      parameters: {
        type: 'object',
        properties: {
          messageIds: {
            type: 'array',
            items: { type: 'string' },
            description:
              'Exact message `id` strings to delete (from `recentConversation`, `callLogHistory`, or `replyTarget.id`). Up to 100 per call.',
          },
          reason: {
            type: 'string',
            description: 'Brief reason why these messages are being deleted.',
          },
        },
        required: ['messageIds'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'moderate_member',
      description: moderateMemberTool.description,
      parameters: {
        type: 'object',
        properties: {
          memberId: {
            type: 'string',
            description: 'Exact `id` of the target member from `memberStats`.',
          },
          action: {
            type: 'string',
            enum: [
              'verify',
              'unverify',
              'make_admin',
              'remove_admin',
              'mute',
              'unmute',
              'remove',
              'ban',
            ],
            description: 'Action to execute on the target member.',
          },
          durationText: {
            type: 'string',
            description:
              'Optional duration for `mute`, e.g. "10 minutes", "1 hour", "2 days", or "until unmuted".',
          },
          reason: {
            type: 'string',
            description: 'Optional brief reason for the action.',
          },
        },
        required: ['memberId', 'action'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_analytics_chart',
      description: createAnalyticsChartTool.description,
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Short crisp title for the chart.' },
          subtitle: { type: 'string', description: 'Optional short subtitle.' },
          insight: {
            type: 'string',
            description: 'Concise analytical takeaway highlighting peaks or key trends.',
          },
          chartType: {
            type: 'string',
            enum: ['bar', 'donut', 'line'],
            description: 'Chart type: `bar`, `donut`, or `line`.',
          },
          unitLabel: { type: 'string', description: 'Unit label such as "messages" or "words".' },
          colorTheme: {
            type: 'string',
            description:
              'Optional theme: default, rainbow, mix, sunset, neon, ocean, forest, gold, pastel, or custom.',
          },
          colors: {
            type: 'array',
            items: { type: 'string' },
            description: 'Optional list of hex/named colors to apply across chart points.',
          },
          dataPoints: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                label: { type: 'string' },
                value: { type: 'number' },
                detail: { type: 'string' },
                color: { type: 'string' },
              },
              required: ['label', 'value'],
            },
          },
        },
        required: ['title', 'chartType', 'dataPoints'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_analytics_chart',
      description: updateAnalyticsChartTool.description,
      parameters: {
        type: 'object',
        properties: {
          targetMessageId: {
            type: 'string',
            description: 'Optional messageId from `recentCharts` (defaults to latest chart).',
          },
          title: { type: 'string' },
          subtitle: { type: 'string' },
          insight: { type: 'string' },
          chartType: { type: 'string', enum: ['bar', 'donut', 'line'] },
          unitLabel: { type: 'string' },
          colorTheme: { type: 'string' },
          colors: { type: 'array', items: { type: 'string' } },
          dataPoints: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                label: { type: 'string' },
                value: { type: 'number' },
                detail: { type: 'string' },
                color: { type: 'string' },
              },
              required: ['label', 'value'],
            },
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'style_bot_message',
      description: styleBotMessageTool.description,
      parameters: {
        type: 'object',
        properties: {
          textColor: {
            type: 'string',
            description:
              'Text color: rainbow, mix, sunset, neon, gold, ocean, aurora, purple, red, rose, pink, orange, amber, emerald, teal, sky, blue, indigo, slate, or #hex / comma mix.',
          },
          bubbleColor: {
            type: 'string',
            description:
              'Bubble box color: rainbow, mix, sunset, neon, gold, ocean, aurora, default, purple, red, rose, pink, orange, amber, emerald, teal, sky, blue, indigo, slate, or #hex / comma mix.',
          },
          fontStyle: {
            type: 'string',
            description: 'Writing style: default, serif, mono, handwritten, bold, italic.',
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_live_links',
      description: searchLiveLinksTool.description,
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search query for real live links.' },
          platform: {
            type: 'string',
            enum: ['any', 'youtube', 'spotify', 'music', 'web'],
          },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'propose_bot_upgrade',
      description: proposeBotUpgradeTool.description,
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          capabilityKey: {
            type: 'string',
            enum: [
              'guideline',
              'allowCustomColors',
              'allowCustomFonts',
              'allowDetailedCharts',
              'allowWebLinks',
              'allowAdaptiveMemory',
            ],
          },
          guidelineText: { type: 'string' },
        },
        required: ['title', 'description', 'capabilityKey'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'set_group_lock',
      description: setGroupLockTool.description,
      parameters: {
        type: 'object',
        properties: {
          locked: {
            type: 'boolean',
            description: 'True to turn off / close the group chat, false to reopen it.',
          },
          durationText: {
            type: 'string',
            description:
              'Optional lock duration such as "30 minutes", "1 hour", or "until reopened".',
          },
          reason: {
            type: 'string',
            description: 'Optional brief reason for closing chat.',
          },
        },
        required: ['locked'],
      },
    },
  },
];

interface OpenRouterToolCall {
  id?: string;
  type?: string;
  function?: {
    name?: string;
    arguments?: string;
  };
}

interface OpenRouterMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_calls?: OpenRouterToolCall[];
  tool_call_id?: string;
  name?: string;
}

async function runMrBotWithOpenRouter(
  openRouterKey: string,
  systemInstruction: string,
  userPayload: string,
  ctx: MrBotExecutionContext
): Promise<string | null> {
  const messages: OpenRouterMessage[] = [
    { role: 'system', content: systemInstruction },
    { role: 'user', content: userPayload },
  ];

  const model = process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini';

  let allowTools = true;
  for (let round = 0; round < 4; round++) {
    const requestBody: Record<string, unknown> = {
      model,
      messages,
    };
    if (allowTools) {
      requestBody.tools = OPENROUTER_MRBOT_TOOLS;
      requestBody.tool_choice = 'auto';
    }

    const upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openRouterKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.APP_URL || 'http://localhost:3000',
        'X-Title': 'BeepBoop Community Chat',
      },
      body: JSON.stringify(requestBody),
    });

    if (!upstream.ok) {
      if (allowTools && (upstream.status === 400 || upstream.status === 404 || upstream.status === 422)) {
        allowTools = false;
        continue;
      }
      const errText = await upstream.text().catch(() => '');
      throw new Error(`OpenRouter request failed (${upstream.status}): ${errText.slice(0, 160)}`);
    }

    const data = (await upstream.json()) as {
      choices?: Array<{
        message?: {
          role?: string;
          content?: string | null;
          tool_calls?: OpenRouterToolCall[];
        };
      }>;
    };

    const assistantMsg = data.choices?.[0]?.message;
    if (!assistantMsg) return null;

    const toolCalls = assistantMsg.tool_calls;
    if (!toolCalls || toolCalls.length === 0) {
      return (assistantMsg.content || '').trim() || null;
    }

    messages.push({
      role: 'assistant',
      content: assistantMsg.content ?? null,
      tool_calls: toolCalls,
    });

    for (const tc of toolCalls) {
      const fnName = tc.function?.name || '';
      let parsedArgs: Record<string, unknown> = {};
      try {
        if (tc.function?.arguments) {
          parsedArgs = JSON.parse(tc.function.arguments) as Record<string, unknown>;
        }
      } catch {
        parsedArgs = {};
      }
      const resultPayload = await executeMrBotToolCall(fnName, parsedArgs, ctx);
      messages.push({
        role: 'tool',
        tool_call_id: tc.id || makeId(),
        name: fnName,
        content: JSON.stringify(resultPayload),
      });
    }
  }

  return null;
}

const SERVER_DEFAULT_BOT_CONFIG: MrBotConfig = {
  allowCustomColors: true,
  allowCustomFonts: true,
  allowDetailedCharts: true,
  allowWebLinks: true,
  allowAdaptiveMemory: true,
  learnedGuidelines: [],
};

function sanitizeBotConfig(raw?: Partial<MrBotConfig> | null): MrBotConfig {
  if (!raw || typeof raw !== 'object') return { ...SERVER_DEFAULT_BOT_CONFIG };
  const guidelines = Array.isArray(raw.learnedGuidelines)
    ? raw.learnedGuidelines
        .filter((g): g is string => typeof g === 'string' && g.trim().length > 0)
        .map((g) => g.trim().slice(0, 180))
        .slice(-25)
    : [];
  return {
    allowCustomColors:
      typeof raw.allowCustomColors === 'boolean' ? raw.allowCustomColors : true,
    allowCustomFonts:
      typeof raw.allowCustomFonts === 'boolean' ? raw.allowCustomFonts : true,
    allowDetailedCharts:
      typeof raw.allowDetailedCharts === 'boolean' ? raw.allowDetailedCharts : true,
    allowWebLinks: typeof raw.allowWebLinks === 'boolean' ? raw.allowWebLinks : true,
    allowAdaptiveMemory:
      typeof raw.allowAdaptiveMemory === 'boolean' ? raw.allowAdaptiveMemory : true,
    learnedGuidelines: guidelines,
  };
}

async function runMrBotCommand(
  queryText: string,
  requester: {
    id?: string;
    fullName: string;
    roleTitle: string;
    isFounder: boolean;
    verified: boolean;
    isAdmin?: boolean;
  },
  snapshot: CommunityAnalyticsSnapshot,
  audioClips: ParsedAudioClip[] = [],
  replyTarget?: MrBotReplyTarget,
  personalHistory: Array<{ role: 'user' | 'model'; text: string }> = [],
  botConfigInput?: MrBotConfig
): Promise<{
  reply: string;
  chart?: BotChartData;
  updatedChartTargetId?: string;
  actions?: MrBotAction[];
  botStyle?: BotMessageStyle;
  botProposal?: BotProposalData;
}> {
  const botConfig = sanitizeBotConfig(botConfigInput);
  const openRouterKey = getOpenRouterKey();
  const geminiClient = getGeminiClient();

  const hasAudio = audioClips.length > 0;
  const voiceTranscripts =
    hasAudio && geminiClient
      ? await Promise.all(
          audioClips.map(async (clip) => ({
            name: clip.name,
            durationSec: clip.durationSec,
            transcript: await transcribeAudioClip(geminiClient, clip),
          }))
        )
      : [];

  const learnedRulesBlock =
    botConfig.allowAdaptiveMemory && botConfig.learnedGuidelines.length > 0
      ? `\n\nAPPROVED FOUNDER ADAPTIVE GUIDELINES (FOLLOW THESE CLOSELY):\n${botConfig.learnedGuidelines
          .map((g, idx) => `${idx + 1}. ${g}`)
          .join('\n')}`
      : '';

  const systemInstruction = `You are @MrBot, the verified-only AI companion and community co-moderator inside the "BeepBoop" group chat.

PERSONALITY & CONVERSATION STYLE (VERY IMPORTANT):
1. Answer EVERY question or message sent to @MrBot thoughtfully, accurately, and directly in a real, warm, sharp, emotionally aware human tone—NOT a stiff corporate bot or dry dashboard report.
2. Mirror the user's exact language, script, and vibe naturally:
   - If they talk in Roman Hinglish ("bhai kya scene hai", "ye wala msg uda de", "bata yaar", "kisne call kiya tha"), reply in natural conversational Roman Hinglish.
   - If they talk in Hindi Devanagari, reply in natural Hindi.
   - If they talk in English, reply in natural casual/smart English.
3. Have real conversations! Answer general knowledge, coding, advice, banter, AND community/call questions cleanly and helpfully. Keep messages punchy and easy to read.
4. Never say robotic clichés like "As an AI language model", "How can I assist you today?", or dump raw JSON/markdown code fences in chat.

COMPLETE LIVE COMMUNITY & CALL AWARENESS + FUNCTION TOOLS:
5. You have COMPLETE live context of:
   - \`memberStats\`: every member, role, online status, mute status, and exact counts of messages, words, voice notes, media, documents, and replies.
   - \`recentConversation\`: exact recent messages (who said what and when).
   - \`callLogHistory\` & \`appOverview.callParticipantNames\`: every call-log message with its exact \`id\`, who started/ended every audio call, timestamps, durations, how many joined, and who is currently in the call right now.
   - \`pinnedMessagesSummary\`: currently pinned messages.
   - \`replyTarget\`: the exact message the user replied to (if any).
   Plus real function tools:
   - \`delete_messages\`: Use when asked to delete specific message(s), spam, call-log messages, or \`replyTarget\`. Always pass exact \`id\`s from \`recentConversation\`, \`callLogHistory\`, or \`replyTarget\`.
   - \`moderate_member\`: Use when asked to mute, unmute, verify, unverify, promote/demote admin, remove, or ban a member. Pass their exact \`id\` from \`memberStats\`.
   - \`create_analytics_chart\`: Use when asked for stats visuals, rankings, comparisons, custom/rainbow/multi-color graphs, or activity charts. You have FULL access to \`colorTheme\` (\`rainbow\`, \`mix\`, \`sunset\`, \`neon\`, \`ocean\`, \`forest\`, \`gold\`, \`pastel\`), \`colors\` (array of hex/named colors), and per-point \`color\`! Always fill \`insight\` and per-point \`detail\`.
   - \`update_analytics_chart\`: Use whenever the user asks to update, edit, recolor (e.g. rainbow/mixed colors), switch type (bar/donut/line), or change data on an existing/previous chart! Reference \`recentCharts\` from \`liveCommunitySnapshot\` (or omit \`targetMessageId\` to update the most recent chart).
   - \`style_bot_message\`: Use whenever the user asks you to send a message in ANY color—including \`rainbow\`, \`mix\` (multi-color), \`sunset\`, \`neon\`, \`gold\`, \`ocean\`, \`aurora\`, red, blue, green, pink, or exact \`#hex\` colors—or change your message box background color, or use a writing style (\`handwritten\`, \`serif\`, \`mono\`, \`bold\`, \`italic\`).
   - \`search_live_links\`: Use whenever the user asks for real-time links (YouTube videos, Spotify music tracks/playlists, tutorials, or web URLs). NEVER invent or guess URLs! Call \`search_live_links\` first and ALWAYS paste the exact returned verified \`https://...\` link(s) cleanly in your message reply (with a brief title—avoid wrapping a raw URL inside trailing parentheses) so the chat renders rich preview cards.
   - \`propose_bot_upgrade\`: Use ONLY when you genuinely think a new behavioral guideline/rule or capability upgrade would help the community, or when the Founder asks you to propose an upgrade. Strictly respect community rules—NEVER beg, spam, or demand unrestricted powers. Remember: ONLY the Community Founder can approve or decline your proposal card.
   - \`set_group_lock\`: Use when asked to turn OFF/close/lock the group chat ("group band kar do", "turn off chat for 30 minutes", "30 min tak band rakho") OR turn ON/reopen the group chat ("open group", "group chalu karo"). STRICT RULE: ONLY the Community Founder (\`requester.isFounder === true\`) can lock or reopen the group! If anyone else (even an Admin or verified member) asks to turn off/on the group, DO NOT call \`set_group_lock\`—politely refuse and clarify that only the Founder can close or reopen the community.
6. STRICT FOUNDER PROTECTION & DELETION POWER RULES (ABSOLUTE, UNBREAKABLE):
   - NEVER call \`delete_messages\` on any message where \`senderIsFounder\` is \`true\`.
   - NEVER call \`moderate_member\` on any member where \`isFounder\` is \`true\`.
   - Group Audio Call Log / System messages (\`callLogHistory\` / \`senderId === "__system__"\`, e.g. "started a group audio call", "Group audio call ended"): ONLY the Community Founder (\`requester.isFounder === true\`) can command @MrBot to delete them. If the Founder asks to delete call logs (or "all call messages"), pass their \`id\`s from \`callLogHistory\` to \`delete_messages\`. If anyone else asks, refuse naturally.
   - Official BeepBoop AI Safety Guard messages (\`senderId === "__guard__"\`, e.g. abuse block/delete warnings): ONLY Founders and Admins (\`requester.isFounder || requester.isAdmin\`) can delete them. Refuse if anyone else asks.
   - @MrBot messages (\`senderId === "__mrbot__"\`): Only Founders and Verified accounts (including Admins) can delete them.
   - If someone asks you to target the Founder (or a Founder's message) or perform a deletion outside their role permission, refuse naturally in your human tone.
7. PRIVACY & ACCURACY:
   - Never print raw internal IDs (\`id\`, \`senderId\`, UIDs, emails, API keys, tokens) or Group/Invite Codes in your chat reply.
   - When answering stats, conversation, or call-history questions ("kisne kya bola", "kitni baar baat ki", "call kisne kiya tha", "call mein kaun tha"), use the exact facts from the live snapshot—never invent members or numbers.
8. VOICE MESSAGES: If audio or \`voiceTranscripts\` are provided, listen carefully in any language and respond naturally in that same vibe.
9. ${BEEPBOOP_AI_CREATOR_INFO}${learnedRulesBlock}`;

  if (!openRouterKey && !geminiClient) {
    if (audioClips.length > 0) {
      throw new Error(
        'Voice transcription requires an AI API key configured on the server.'
      );
    }
    return buildDeterministicMrBotFallback(queryText, snapshot, requester);
  }

  const effectiveQuestion =
    queryText.trim() ||
    (hasAudio
      ? 'The requester sent a voice message directly to @MrBot. Listen to the attached audio / voiceTranscripts and respond naturally in their language.'
      : 'Hey MrBot, what is going on in the community right now?');

  const userPayload = JSON.stringify({
    requester,
    messageFromRequester: effectiveQuestion,
    ...(personalHistory.length > 1
      ? { personalConversationHistory: personalHistory.slice(0, -1) }
      : {}),
    ...(replyTarget ? { replyTarget } : {}),
    ...(hasAudio ? { voiceTranscripts } : {}),
    botConfig,
    liveCommunitySnapshot: snapshot,
  });

  const ctx: MrBotExecutionContext = {
    requester,
    snapshot,
    replyTarget,
    botConfig,
    queuedActions: [],
    demotedAdminIds: new Set<string>(),
  };

  // Prefer OpenRouter API (also used for text moderation) whenever available for text or transcribed voice
  const canUseOpenRouter =
    Boolean(openRouterKey) &&
    (!hasAudio || voiceTranscripts.some((v) => v.transcript.length > 0));

  if (openRouterKey && canUseOpenRouter) {
    try {
      const openRouterReply = await runMrBotWithOpenRouter(
        openRouterKey,
        systemInstruction,
        userPayload,
        ctx
      );
      if (
        openRouterReply ||
        ctx.queuedActions.length > 0 ||
        ctx.chart ||
        ctx.botProposal ||
        ctx.botStyle
      ) {
        const fallbackText =
          ctx.queuedActions.length > 0
            ? 'Done! Ho gaya.'
            : ctx.chart
              ? `Ye raha "${ctx.chart.title}".`
              : ctx.botProposal
                ? `Founder ji, maine ek naya upgrade request submit kiya hai — aap approve ya decline kar sakte ho.`
                : buildDeterministicMrBotFallback(effectiveQuestion, snapshot, requester).reply;
        return {
          reply: redactSensitiveBotOutput(openRouterReply || fallbackText),
          ...(ctx.chart ? { chart: ctx.chart } : {}),
          ...(ctx.updatedChartTargetId
            ? { updatedChartTargetId: ctx.updatedChartTargetId }
            : {}),
          ...(ctx.queuedActions.length > 0 ? { actions: ctx.queuedActions } : {}),
          ...(ctx.botStyle ? { botStyle: ctx.botStyle } : {}),
          ...(ctx.botProposal ? { botProposal: ctx.botProposal } : {}),
        };
      }
    } catch (orErr) {
      console.warn('[MrBot] OpenRouter generation failed, falling back:', orErr);
      ctx.queuedActions = [];
      ctx.chart = undefined;
      ctx.updatedChartTargetId = undefined;
      ctx.botStyle = undefined;
      ctx.botProposal = undefined;
    }
  }

  if (!geminiClient) {
    return buildDeterministicMrBotFallback(effectiveQuestion, snapshot, requester);
  }

  const audioParts: Part[] = hasAudio
    ? audioClips.map((clip) => ({
        inlineData: {
          mimeType: clip.mimeType,
          data: clip.base64Data,
        },
      }))
    : [];

  const initialUserParts: Part[] = [...audioParts, { text: userPayload }];
  const contents: Content[] = [{ role: 'user', parts: initialUserParts }];

  const toolConfig = {
    systemInstruction,
    tools: [{ functionDeclarations: MRBOT_FUNCTION_DECLARATIONS }],
    thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
  };

  try {
    let response;
    try {
      response = await geminiClient.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: toolConfig,
      });
    } catch (audioErr) {
      if (hasAudio && voiceTranscripts.some((v) => v.transcript.length > 0)) {
        console.warn(
          '[MrBot] Direct audio part failed, retrying with voice transcript:',
          audioErr
        );
        contents[0] = { role: 'user', parts: [{ text: userPayload }] };
        response = await geminiClient.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents,
          config: toolConfig,
        });
      } else {
        throw audioErr;
      }
    }

    for (let round = 0; round < 3; round++) {
      const calls = response.functionCalls;
      if (!calls || calls.length === 0) break;

      const previousContent = response.candidates?.[0]?.content;
      if (previousContent) {
        contents.push(previousContent);
      }

      const responseParts: Part[] = [];
      for (const call of calls) {
        const callName = call.name || '';
        const callArgs =
          call.args && typeof call.args === 'object'
            ? (call.args as Record<string, unknown>)
            : {};
        const resultPayload = await executeMrBotToolCall(callName, callArgs, ctx);
        responseParts.push({
          functionResponse: {
            ...(call.id ? { id: call.id } : {}),
            name: callName,
            response: resultPayload,
          },
        });
      }

      contents.push({
        role: 'user',
        parts: responseParts,
      });

      response = await geminiClient.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: toolConfig,
      });
    }

    const rawText = (response.text || '').trim();
    if (
      !rawText &&
      ctx.queuedActions.length === 0 &&
      !ctx.chart &&
      !ctx.botProposal &&
      !ctx.botStyle
    ) {
      if (hasAudio) {
        throw new Error('AI returned an empty response while processing your voice message.');
      }
      return buildDeterministicMrBotFallback(effectiveQuestion, snapshot, requester);
    }

    const fallbackText =
      ctx.queuedActions.length > 0
        ? 'Done! Ho gaya.'
        : ctx.chart
          ? `Ye raha "${ctx.chart.title}".`
          : ctx.botProposal
            ? `Founder ji, maine ek naya upgrade request submit kiya hai — aap approve ya decline kar sakte ho.`
            : buildDeterministicMrBotFallback(effectiveQuestion, snapshot, requester).reply;

    const reply = redactSensitiveBotOutput(rawText || fallbackText);

    return {
      reply,
      ...(ctx.chart ? { chart: ctx.chart } : {}),
      ...(ctx.updatedChartTargetId
        ? { updatedChartTargetId: ctx.updatedChartTargetId }
        : {}),
      ...(ctx.queuedActions.length > 0 ? { actions: ctx.queuedActions } : {}),
      ...(ctx.botStyle ? { botStyle: ctx.botStyle } : {}),
      ...(ctx.botProposal ? { botProposal: ctx.botProposal } : {}),
    };
  } catch (err) {
    console.warn('[MrBot] Gemini generation failed:', err);
    if (hasAudio) {
      throw err;
    }
    return buildDeterministicMrBotFallback(effectiveQuestion, snapshot, requester);
  }
}

interface FirebaseAuthedRequest extends Request {
  firebaseIdentity?: VerifiedFirebaseIdentity;
}

async function requireFirebaseAuth(
  req: FirebaseAuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'Firebase authentication required.' });
    return;
  }
  const identity = await verifyFirebaseIdToken(token);
  if (!identity) {
    res.status(401).json({ error: 'Invalid or expired Firebase token.' });
    return;
  }
  req.firebaseIdentity = identity;
  next();
}

app.get('/health', (_req, res) => {
  res.status(200).json({ ok: true });
});

app.get('/api/capabilities', (_req, res) => {
  res.json({
    hasOpenRouter: Boolean(getOpenRouterKey()),
    hasLessUsedOpenRouter: Boolean(getLessUsedOpenRouterKey()),
    hasGemini: Boolean(getGeminiClient()),
  });
});

const musicSearchCache = new Map<string, { expiresAt: number; payload: unknown }>();
const MUSIC_SEARCH_CACHE_TTL_MS = 5 * 60 * 1000;
const MUSIC_SEARCH_CACHE_MAX_ENTRIES = 200;

const JIOSAAVN_DES_IP = [
  58, 50, 42, 34, 26, 18, 10, 2, 60, 52, 44, 36, 28, 20, 12, 4,
  62, 54, 46, 38, 30, 22, 14, 6, 64, 56, 48, 40, 32, 24, 16, 8,
  57, 49, 41, 33, 25, 17, 9, 1, 59, 51, 43, 35, 27, 19, 11, 3,
  61, 53, 45, 37, 29, 21, 13, 5, 63, 55, 47, 39, 31, 23, 15, 7,
];
const JIOSAAVN_DES_FP = [
  40, 8, 48, 16, 56, 24, 64, 32, 39, 7, 47, 15, 55, 23, 63, 31,
  38, 6, 46, 14, 54, 22, 62, 30, 37, 5, 45, 13, 53, 21, 61, 29,
  36, 4, 44, 12, 52, 20, 60, 28, 35, 3, 43, 11, 51, 19, 59, 27,
  34, 2, 42, 10, 50, 18, 58, 26, 33, 1, 41, 9, 49, 17, 57, 25,
];
const JIOSAAVN_DES_E = [
  32, 1, 2, 3, 4, 5, 4, 5, 6, 7, 8, 9,
  8, 9, 10, 11, 12, 13, 12, 13, 14, 15, 16, 17,
  16, 17, 18, 19, 20, 21, 20, 21, 22, 23, 24, 25,
  24, 25, 26, 27, 28, 29, 28, 29, 30, 31, 32, 1,
];
const JIOSAAVN_DES_P = [
  16, 7, 20, 21, 29, 12, 28, 17, 1, 15, 23, 26, 5, 18, 31, 10,
  2, 8, 24, 14, 32, 27, 3, 9, 19, 13, 30, 6, 22, 11, 4, 25,
];
const JIOSAAVN_DES_PC1 = [
  57, 49, 41, 33, 25, 17, 9, 1, 58, 50, 42, 34, 26, 18,
  10, 2, 59, 51, 43, 35, 27, 19, 11, 3, 60, 52, 44, 36,
  63, 55, 47, 39, 31, 23, 15, 7, 62, 54, 46, 38, 30, 22,
  14, 6, 61, 53, 45, 37, 29, 21, 13, 5, 28, 20, 12, 4,
];
const JIOSAAVN_DES_PC2 = [
  14, 17, 11, 24, 1, 5, 3, 28, 15, 6, 21, 10, 23, 19, 12, 4,
  26, 8, 16, 7, 27, 20, 13, 2, 41, 52, 31, 37, 47, 55, 30, 40,
  51, 45, 33, 48, 44, 49, 39, 56, 34, 53, 46, 42, 50, 36, 29, 32,
];
const JIOSAAVN_DES_SHIFTS = [1, 1, 2, 2, 2, 2, 2, 2, 1, 2, 2, 2, 2, 2, 2, 1];
const JIOSAAVN_DES_SBOX = [
  [14,4,13,1,2,15,11,8,3,10,6,12,5,9,0,7,0,15,7,4,14,2,13,1,10,6,12,11,9,5,3,8,4,1,14,8,13,6,2,11,15,12,9,7,3,10,5,0,15,12,8,2,4,9,1,7,5,11,3,14,10,0,6,13],
  [15,1,8,14,6,11,3,4,9,7,2,13,12,0,5,10,3,13,4,7,15,2,8,14,12,0,1,10,6,9,11,5,0,14,7,11,10,4,13,1,5,8,12,6,9,3,2,15,13,8,10,1,3,15,4,2,11,6,7,12,0,5,14,9],
  [10,0,9,14,6,3,15,5,1,13,12,7,11,4,2,8,13,7,0,9,3,4,6,10,2,8,5,14,12,11,15,1,13,6,4,9,8,15,3,0,11,1,2,12,5,10,14,7,1,10,13,0,6,9,8,7,4,15,14,3,11,5,2,12],
  [7,13,14,3,0,6,9,10,1,2,8,5,11,12,4,15,13,8,11,5,6,15,0,3,4,7,2,12,1,10,14,9,10,6,9,0,12,11,7,13,15,1,3,14,5,2,8,4,3,15,0,6,10,1,13,8,9,4,5,11,12,7,2,14],
  [2,12,4,1,7,10,11,6,8,5,3,15,13,0,14,9,14,11,2,12,4,7,13,1,5,0,15,10,3,9,8,6,4,2,1,11,10,13,7,8,15,9,12,5,6,3,0,14,11,8,12,7,1,14,2,13,6,15,0,9,10,4,5,3],
  [12,1,10,15,9,2,6,8,0,13,3,4,14,7,5,11,10,15,4,2,7,12,9,5,6,1,13,14,0,11,3,8,9,14,15,5,2,8,12,3,7,0,4,10,1,13,11,6,4,3,2,12,9,5,15,10,11,14,1,7,6,0,8,13],
  [4,11,2,14,15,0,8,13,3,12,9,7,5,10,6,1,13,0,11,7,4,9,1,10,14,3,5,12,2,15,8,6,1,4,11,13,12,3,7,14,10,15,6,8,0,5,9,2,6,11,13,8,1,4,10,7,9,5,0,15,14,2,3,12],
  [13,2,8,4,6,15,11,1,10,9,3,14,5,0,12,7,1,15,13,8,10,3,7,4,12,5,6,11,0,14,9,2,7,11,4,1,9,12,14,2,0,6,10,13,15,3,5,8,2,1,14,7,4,10,8,13,15,12,9,0,3,5,6,11],
];

const JIOSAAVN_DES_SUBKEYS = (() => {
  const key = Buffer.from('38346591', 'utf8');
  const getBit = (buf: Buffer, pos1: number) => (buf[(pos1 - 1) >> 3] >> (7 - ((pos1 - 1) & 7))) & 1;
  let c = 0;
  let d = 0;
  for (let i = 0; i < 28; i++) c = (c << 1) | getBit(key, JIOSAAVN_DES_PC1[i]);
  for (let i = 28; i < 56; i++) d = (d << 1) | getBit(key, JIOSAAVN_DES_PC1[i]);
  const rot28 = (v: number, n: number) => ((v << n) | (v >>> (28 - n))) & 0xfffffff;
  const subkeys: [number, number][] = [];
  for (let r = 0; r < 16; r++) {
    c = rot28(c, JIOSAAVN_DES_SHIFTS[r]);
    d = rot28(d, JIOSAAVN_DES_SHIFTS[r]);
    let hi = 0;
    let lo = 0;
    for (let i = 0; i < 24; i++) {
      const p = JIOSAAVN_DES_PC2[i];
      const bit = p <= 28 ? (c >>> (28 - p)) & 1 : (d >>> (56 - p)) & 1;
      hi = (hi << 1) | bit;
    }
    for (let i = 24; i < 48; i++) {
      const p = JIOSAAVN_DES_PC2[i];
      const bit = p <= 28 ? (c >>> (28 - p)) & 1 : (d >>> (56 - p)) & 1;
      lo = (lo << 1) | bit;
    }
    subkeys.push([hi >>> 0, lo >>> 0]);
  }
  return subkeys;
})();

function decryptJioSaavnUrl(encryptedBase64: string): string {
  if (!encryptedBase64 || typeof encryptedBase64 !== 'string') return '';
  try {
    const data = Buffer.from(encryptedBase64.trim(), 'base64');
    if (data.length < 8 || data.length % 8 !== 0) return '';
    const out = Buffer.alloc(data.length);
    for (let offset = 0; offset < data.length; offset += 8) {
      let l = 0;
      let r = 0;
      for (let i = 0; i < 32; i++) {
        const p = JIOSAAVN_DES_IP[i] - 1;
        l = ((l << 1) | ((data[offset + (p >> 3)] >> (7 - (p & 7))) & 1)) >>> 0;
      }
      for (let i = 32; i < 64; i++) {
        const p = JIOSAAVN_DES_IP[i] - 1;
        r = ((r << 1) | ((data[offset + (p >> 3)] >> (7 - (p & 7))) & 1)) >>> 0;
      }
      for (let round = 15; round >= 0; round--) {
        const [khi, klo] = JIOSAAVN_DES_SUBKEYS[round];
        let eHi = 0;
        let eLo = 0;
        for (let i = 0; i < 24; i++) eHi = ((eHi << 1) | ((r >>> (32 - JIOSAAVN_DES_E[i])) & 1)) >>> 0;
        for (let i = 24; i < 48; i++) eLo = ((eLo << 1) | ((r >>> (32 - JIOSAAVN_DES_E[i])) & 1)) >>> 0;
        eHi = (eHi ^ khi) >>> 0;
        eLo = (eLo ^ klo) >>> 0;
        let sOut = 0;
        for (let b = 0; b < 8; b++) {
          const six = b < 4 ? (eHi >>> (18 - b * 6)) & 0x3f : (eLo >>> (18 - (b - 4) * 6)) & 0x3f;
          const row = ((six & 0x20) >> 4) | (six & 1);
          const col = (six >> 1) & 0x0f;
          sOut = ((sOut << 4) | JIOSAAVN_DES_SBOX[b][row * 16 + col]) >>> 0;
        }
        let fRes = 0;
        for (let i = 0; i < 32; i++) fRes = ((fRes << 1) | ((sOut >>> (32 - JIOSAAVN_DES_P[i])) & 1)) >>> 0;
        const nextR = (l ^ fRes) >>> 0;
        l = r;
        r = nextR;
      }
      for (let i = 0; i < 64; i++) {
        const p = JIOSAAVN_DES_FP[i];
        const bit = p <= 32 ? (r >>> (32 - p)) & 1 : (l >>> (64 - p)) & 1;
        out[offset + (i >> 3)] |= bit << (7 - (i & 7));
      }
    }
    const pad = out[out.length - 1];
    const unpadded = pad >= 1 && pad <= 8 ? out.subarray(0, out.length - pad) : out;
    const decoded = unpadded.toString('utf8').replace(/^http:\/\//i, 'https://').trim();
    return decoded.startsWith('https://') ? decoded : '';
  } catch {
    return '';
  }
}

function decodeHtmlEntities(input: unknown): string {
  if (typeof input !== 'string' || !input) return '';
  return input
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)))
    .trim();
}

interface NormalizedMusicResult {
  id: string;
  name: string;
  title: string;
  album: { name: string };
  duration: number;
  primaryArtists: string;
  artists: { primary: Array<{ name: string }> };
  image: Array<{ quality: string; url: string }>;
  downloadUrl: Array<{ quality: string; url: string }>;
  source: string;
}

function normalizeSongDedupKey(title: string, artist: string): string {
  const cleanTitle = title
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const cleanArtist = artist
    .split(',')[0]
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return `${cleanTitle}::${cleanArtist}`;
}

function mapJioSaavnRawItems(rows: Array<Record<string, unknown>>, sourceLabel = 'JioSaavn'): NormalizedMusicResult[] {
  return rows
    .map((item): NormalizedMusicResult | null => {
      const enc = typeof item.encrypted_media_url === 'string' ? item.encrypted_media_url : '';
      const baseUrl = decryptJioSaavnUrl(enc);
      const previewFallback =
        typeof item.media_preview_url === 'string'
          ? item.media_preview_url.replace(/^http:\/\//i, 'https://')
          : '';
      const downloadUrl: Array<{ quality: string; url: string }> = [];
      if (baseUrl) {
        const url96 = baseUrl.replace(/_(96|160|320)\.mp4$/i, '_96.mp4');
        const url160 = baseUrl.replace(/_(96|160|320)\.mp4$/i, '_160.mp4');
        const url320 = baseUrl.replace(/_(96|160|320)\.mp4$/i, '_320.mp4');
        downloadUrl.push({ quality: '96kbps', url: url96 });
        downloadUrl.push({ quality: '160kbps', url: url160 });
        if (item['320kbps'] === 'true' || item['320kbps'] === true) {
          downloadUrl.push({ quality: '320kbps', url: url320 });
        }
      } else if (previewFallback) {
        downloadUrl.push({ quality: '96kbps', url: previewFallback });
      }
      if (!downloadUrl.length) return null;

      const rawImg = typeof item.image === 'string' ? item.image.replace(/^http:\/\//i, 'https://') : '';
      const img150 = rawImg ? rawImg.replace(/-(50x50|150x150|500x500)\./, '-150x150.') : '';
      const img500 = rawImg ? rawImg.replace(/-(50x50|150x150|500x500)\./, '-500x500.') : '';
      const title = decodeHtmlEntities(item.song || item.title) || 'Untitled';
      const albumName = decodeHtmlEntities(item.album) || 'Single';
      const artistsStr =
        decodeHtmlEntities(item.primary_artists || item.singers) || 'Unknown Artist';
      const artistNames = artistsStr
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const id = String(item.id || '').trim();
      if (!id) return null;

      return {
        id: `saavn-${id}`,
        name: title,
        title,
        album: { name: albumName },
        duration: Number(item.duration) || 180,
        primaryArtists: artistsStr,
        artists: {
          primary: (artistNames.length ? artistNames : ['Unknown Artist']).map((name) => ({ name })),
        },
        image: [
          { quality: '150x150', url: img150 },
          { quality: '500x500', url: img500 },
        ],
        downloadUrl,
        source: sourceLabel,
      };
    })
    .filter((x): x is NormalizedMusicResult => x !== null);
}

async function fetchOfficialJioSaavnPage(query: string, page: number, limit = 40): Promise<NormalizedMusicResult[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  try {
    const url = `https://www.jiosaavn.com/api.php?__call=search.getResults&_format=json&_marker=0&cc=in&includeMetaTags=1&q=${encodeURIComponent(query)}&n=${limit}&p=${page}`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json, text/plain, */*',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Referer: 'https://www.jiosaavn.com/',
      },
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const json = (await res.json()) as { results?: Array<Record<string, unknown>> };
    const rows = Array.isArray(json?.results) ? json.results : [];
    return mapJioSaavnRawItems(rows, 'JioSaavn');
  } catch {
    clearTimeout(timer);
    return [];
  }
}

async function fetchOfficialJioSaavn(query: string): Promise<{ status: string; data: { results: NormalizedMusicResult[] } } | null> {
  const [page1, page2] = await Promise.all([
    fetchOfficialJioSaavnPage(query, 1, 40),
    fetchOfficialJioSaavnPage(query, 2, 30),
  ]);
  const seen = new Set<string>();
  const combined: NormalizedMusicResult[] = [];
  for (const track of [...page1, ...page2]) {
    if (seen.has(track.id)) continue;
    seen.add(track.id);
    combined.push(track);
  }
  if (!combined.length) return null;
  return { status: 'SUCCESS', data: { results: combined } };
}

async function fetchJioSaavnMirrorSongs(query: string): Promise<NormalizedMusicResult[]> {
  const encoded = encodeURIComponent(query);
  const mirrorUrls = [
    `https://saavn.sumit.co/api/search/songs?query=${encoded}&page=0&limit=40`,
    `https://jiosaavn-api-privatecvc2.vercel.app/search/songs?query=${encoded}&limit=40`,
  ];

  for (const upstreamUrl of mirrorUrls) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const res = await fetch(upstreamUrl, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const json = (await res.json()) as {
        data?: { results?: Array<Record<string, unknown>> };
        results?: Array<Record<string, unknown>>;
      };
      const rawList = json?.data?.results || json?.results || [];
      if (!Array.isArray(rawList) || !rawList.length) continue;

      const mapped = rawList
        .map((item): NormalizedMusicResult | null => {
          const dls = Array.isArray(item.downloadUrl) ? (item.downloadUrl as Array<{ quality?: string; url?: string; link?: string }>) : [];
          const normalizedDls = dls
            .map((d) => ({
              quality: String(d.quality || '160kbps'),
              url: String(d.url || d.link || '').replace(/^http:\/\//i, 'https://'),
            }))
            .filter((d) => Boolean(d.url));
          if (!normalizedDls.length) return null;

          const imgs = Array.isArray(item.image) ? (item.image as Array<{ quality?: string; url?: string; link?: string }>) : [];
          const normalizedImgs = imgs
            .map((im) => ({
              quality: String(im.quality || '500x500'),
              url: String(im.url || im.link || '').replace(/^http:\/\//i, 'https://'),
            }))
            .filter((im) => Boolean(im.url));

          const primaryArr = (item.artists as { primary?: Array<{ name?: string }> } | undefined)?.primary;
          const primaryArtists =
            primaryArr?.map((a) => decodeHtmlEntities(a.name || '')).filter(Boolean).join(', ') ||
            decodeHtmlEntities(item.primaryArtists) ||
            'Unknown Artist';
          const title = decodeHtmlEntities(item.name || item.title) || 'Untitled';
          const albumObj = item.album as { name?: string } | undefined;
          const albumName = decodeHtmlEntities(albumObj?.name || 'Single') || 'Single';
          const id = String(item.id || '').trim();
          if (!id) return null;

          return {
            id: id.startsWith('saavn-') ? id : `saavn-${id}`,
            name: title,
            title,
            album: { name: albumName },
            duration: Number(item.duration) || 180,
            primaryArtists,
            artists: {
              primary: primaryArtists.split(',').map((s) => ({ name: s.trim() })).filter((x) => x.name),
            },
            image: normalizedImgs,
            downloadUrl: normalizedDls,
            source: 'JioSaavn',
          };
        })
        .filter((x): x is NormalizedMusicResult => x !== null);

      if (mapped.length > 0) return mapped;
    } catch {
      clearTimeout(timer);
    }
  }
  return [];
}

async function fetchAudiusSongs(query: string): Promise<NormalizedMusicResult[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const url = `https://api.audius.co/v1/tracks/search?query=${encodeURIComponent(query)}&app_name=beepboop&limit=25`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: Array<Record<string, unknown>> };
    const rows = Array.isArray(json?.data) ? json.data : [];

    return rows
      .map((item): NormalizedMusicResult | null => {
        if (item.is_streamable === false || item.is_delete === true) return null;
        const id = String(item.id || '').trim();
        const duration = Number(item.duration) || 0;
        if (!id || duration < 45 || duration > 720) return null;

        const user = (item.user as Record<string, unknown> | undefined) || {};
        const artistName = String(user.name || user.handle || 'Audius Artist').trim();
        const title = String(item.title || 'Untitled').trim();
        const artwork = (item.artwork as Record<string, string> | undefined) || {};
        const img150 = artwork['150x150'] || artwork['480x480'] || '';
        const img500 = artwork['480x480'] || artwork['1000x1000'] || img150;
        const streamUrl = `https://api.audius.co/v1/tracks/${encodeURIComponent(id)}/stream?app_name=beepboop`;

        return {
          id: `audius-${id}`,
          name: title,
          title,
          album: { name: String(item.genre || 'Audius Release') },
          duration,
          primaryArtists: artistName,
          artists: { primary: [{ name: artistName }] },
          image: img500
            ? [
                { quality: '150x150', url: img150 },
                { quality: '500x500', url: img500 },
              ]
            : [],
          downloadUrl: [{ quality: '320kbps', url: streamUrl }],
          source: 'Audius',
        };
      })
      .filter((x): x is NormalizedMusicResult => x !== null);
  } catch {
    clearTimeout(timer);
    return [];
  }
}

async function fetchDeezerSongs(query: string): Promise<NormalizedMusicResult[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const url = `https://api.deezer.com/search?q=${encodeURIComponent(query)}&limit=25`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: Array<Record<string, unknown>> };
    const rows = Array.isArray(json?.data) ? json.data : [];

    return rows
      .map((item): NormalizedMusicResult | null => {
        const preview = typeof item.preview === 'string' ? item.preview.replace(/^http:\/\//i, 'https://').trim() : '';
        const id = String(item.id || '').trim();
        if (!id || !preview) return null;

        const artistObj = (item.artist as Record<string, string> | undefined) || {};
        const albumObj = (item.album as Record<string, string> | undefined) || {};
        const artistName = String(artistObj.name || 'Unknown Artist').trim();
        const title = String(item.title_short || item.title || 'Untitled').trim();
        const img150 = (albumObj.cover_medium || albumObj.cover || '').replace(/^http:\/\//i, 'https://');
        const img500 = (albumObj.cover_xl || albumObj.cover_big || img150).replace(/^http:\/\//i, 'https://');

        return {
          id: `deezer-${id}`,
          name: title,
          title,
          album: { name: String(albumObj.title || 'Single') },
          duration: 30,
          primaryArtists: artistName,
          artists: { primary: [{ name: artistName }] },
          image: img500
            ? [
                { quality: '150x150', url: img150 },
                { quality: '500x500', url: img500 },
              ]
            : [],
          downloadUrl: [{ quality: '128kbps', url: preview }],
          source: 'Deezer',
        };
      })
      .filter((x): x is NormalizedMusicResult => x !== null);
  } catch {
    clearTimeout(timer);
    return [];
  }
}

async function fetchItunesSongs(query: string): Promise<NormalizedMusicResult[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&entity=song&limit=25&country=US`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const json = (await res.json()) as { results?: Array<Record<string, unknown>> };
    const rows = Array.isArray(json?.results) ? json.results : [];

    return rows
      .map((item): NormalizedMusicResult | null => {
        const preview = typeof item.previewUrl === 'string' ? item.previewUrl.replace(/^http:\/\//i, 'https://').trim() : '';
        const id = String(item.trackId || '').trim();
        if (!id || !preview) return null;

        const artistName = String(item.artistName || 'Unknown Artist').trim();
        const title = String(item.trackName || 'Untitled').trim();
        const rawArt = String(item.artworkUrl100 || '').replace(/^http:\/\//i, 'https://');
        const img150 = rawArt ? rawArt.replace('100x100bb', '200x200bb') : '';
        const img500 = rawArt ? rawArt.replace('100x100bb', '600x600bb') : '';

        return {
          id: `itunes-${id}`,
          name: title,
          title,
          album: { name: String(item.collectionName || 'Single') },
          duration: 30,
          primaryArtists: artistName,
          artists: { primary: [{ name: artistName }] },
          image: img500
            ? [
                { quality: '150x150', url: img150 },
                { quality: '500x500', url: img500 },
              ]
            : [],
          downloadUrl: [{ quality: '256kbps', url: preview }],
          source: 'iTunes',
        };
      })
      .filter((x): x is NormalizedMusicResult => x !== null);
  } catch {
    clearTimeout(timer);
    return [];
  }
}

app.get('/api/music/search', async (req: Request, res: Response) => {
  const rawQuery = typeof req.query.query === 'string' ? req.query.query.trim() : '';
  if (!rawQuery || rawQuery.length > 120) {
    res.status(400).json({ error: 'Query must be between 1 and 120 characters.' });
    return;
  }

  const cacheKey = rawQuery.toLowerCase();
  const cached = musicSearchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    res.json(cached.payload);
    return;
  }
  if (cached) {
    musicSearchCache.delete(cacheKey);
  }

  const storeInCache = (payload: unknown) => {
    if (musicSearchCache.size >= MUSIC_SEARCH_CACHE_MAX_ENTRIES) {
      const oldestKey = musicSearchCache.keys().next().value;
      if (oldestKey) musicSearchCache.delete(oldestKey);
    }
    musicSearchCache.set(cacheKey, {
      expiresAt: Date.now() + MUSIC_SEARCH_CACHE_TTL_MS,
      payload,
    });
  };

  // Query JioSaavn Official (p1+p2), Audius, Deezer, and iTunes concurrently in the background
  const [saavnSettled, audiusSettled, deezerSettled, itunesSettled] = await Promise.allSettled([
    fetchOfficialJioSaavn(rawQuery),
    fetchAudiusSongs(rawQuery),
    fetchDeezerSongs(rawQuery),
    fetchItunesSongs(rawQuery),
  ]);

  let saavnTracks =
    saavnSettled.status === 'fulfilled' && saavnSettled.value?.data?.results?.length
      ? saavnSettled.value.data.results
      : [];

  // Fallback/supplement via community JioSaavn mirrors if official returned few or no tracks
  if (saavnTracks.length < 15) {
    const mirrorTracks = await fetchJioSaavnMirrorSongs(rawQuery);
    if (mirrorTracks.length > 0) {
      saavnTracks = [...saavnTracks, ...mirrorTracks];
    }
  }

  const audiusTracks = audiusSettled.status === 'fulfilled' ? audiusSettled.value : [];
  const deezerTracks = deezerSettled.status === 'fulfilled' ? deezerSettled.value : [];
  const itunesTracks = itunesSettled.status === 'fulfilled' ? itunesSettled.value : [];

  const merged: NormalizedMusicResult[] = [];
  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();

  const pushTracks = (list: NormalizedMusicResult[]) => {
    for (const track of list) {
      if (!track.id || !track.downloadUrl.length || seenIds.has(track.id)) continue;
      const dedupKey = normalizeSongDedupKey(track.title, track.primaryArtists);
      if (dedupKey !== '::' && seenKeys.has(dedupKey)) continue;
      seenIds.add(track.id);
      if (dedupKey !== '::') seenKeys.add(dedupKey);
      merged.push(track);
    }
  };

  // Priority order: Full-length JioSaavn first, then full-length Audius, then direct-link Deezer & iTunes
  pushTracks(saavnTracks);
  pushTracks(audiusTracks);
  pushTracks(deezerTracks);
  pushTracks(itunesTracks);

  const finalResults = merged.slice(0, 100);
  if (finalResults.length > 0) {
    const activeSources = Array.from(new Set(finalResults.map((t) => t.source)));
    const payload = {
      status: 'SUCCESS',
      sources: activeSources,
      data: { results: finalResults },
    };
    storeInCache(payload);
    res.json(payload);
    return;
  }

  res.status(200).json({ status: 'EMPTY', data: { results: [] } });
});

function resolveOpenRouterAudioFormat(mimeType: string): string {
  const lower = mimeType.toLowerCase();
  if (lower.includes('mp4') || lower.includes('m4a')) return 'm4a';
  if (lower.includes('mpeg') || lower.includes('mp3')) return 'mp3';
  if (lower.includes('wav')) return 'wav';
  if (lower.includes('ogg')) return 'ogg';
  if (lower.includes('aac')) return 'aac';
  if (lower.includes('flac')) return 'flac';
  return 'webm';
}

function parseJsonObjectFromModelText(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const unwrapped = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    const parsed = JSON.parse(unwrapped) as unknown;
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

async function transcribeAndTranslateVoiceNote(
  base64Data: string,
  mimeType: string,
  speechHint = ''
): Promise<{ transcript: string; language: string; isSilent: boolean }> {
  const voiceOpenRouterKey = getVoiceOpenRouterKey();
  const openRouterModel =
    process.env.OPENROUTER_VOICE_MODEL?.trim() ||
    process.env.OPENROUTER_HELP_MODEL?.trim() ||
    'google/gemini-2.0-flash-001';
  const geminiClient = getGeminiClient();
  const cleanHint = speechHint.trim().slice(0, 2000);

  if (!voiceOpenRouterKey && !geminiClient && !cleanHint) {
    throw new Error('Voice transcription requires OPENROUTER_VOICE_API_KEY or GEMINI_API_KEY.');
  }

  const cleanMime = mimeType
    .split(';')[0]
    .trim()
    .toLowerCase()
    .replace(/^video\/webm$/, 'audio/webm')
    .replace(/^video\/mp4$/, 'audio/mp4')
    .replace(/^audio\/x-m4a$/, 'audio/mp4');

  const voiceSystemPrompt = `You are a multilingual voice message transcriber.
Listen carefully to the voice message—even if the voice is soft, fast, or accented—and transcribe ALL spoken words accurately into clean, natural, punctuated written text in the exact language spoken (English, Hindi, Hinglish, Urdu, Bengali, Tamil, Telugu, Marathi, Punjabi, Spanish, Arabic, etc.).
If the speaker mixes Hindi and English (Hinglish), transcribe it clearly and naturally in that voice message's language so it is easy to read.
Do NOT add greetings, labels, or commentary.
Only return {"transcript": "", "language": ""} if the entire recording contains zero spoken words (pure silence).
Respond ONLY with valid JSON: {"transcript": string, "language": string}`;

  let anyProviderSucceeded = false;

  // 1) Try dedicated OpenRouter Voice key on audio directly (only trust non-empty output;
  // many OpenRouter backends reject webm/mp4 input_audio or return empty)
  if (voiceOpenRouterKey) {
    try {
      const audioFormat = resolveOpenRouterAudioFormat(cleanMime);
      const upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${voiceOpenRouterKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': process.env.APP_URL || 'http://localhost:3000',
          'X-Title': 'BeepBoop Voice Transcription',
        },
        body: JSON.stringify({
          model: openRouterModel,
          temperature: 0.1,
          messages: [
            { role: 'system', content: voiceSystemPrompt },
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: cleanHint
                    ? `Transcribe this voice message accurately in its spoken language and return JSON only. Live browser speech hint (verify against audio): "${cleanHint}"`
                    : 'Transcribe this voice message accurately in its spoken language and return JSON only.',
                },
                {
                  type: 'input_audio',
                  input_audio: {
                    data: base64Data,
                    format: audioFormat,
                  },
                },
              ],
            },
          ],
        }),
        signal: AbortSignal.timeout(25000),
      });

      if (upstream.ok) {
        anyProviderSucceeded = true;
        const data = (await upstream.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const rawContent = data.choices?.[0]?.message?.content || '';
        const parsed = parseJsonObjectFromModelText(rawContent);
        const directText =
          parsed && typeof parsed.transcript === 'string'
            ? parsed.transcript.trim().slice(0, 4000)
            : '';
        if (directText.length > 0) {
          const cleanLang =
            parsed && typeof parsed.language === 'string'
              ? parsed.language.trim().slice(0, 60)
              : '';
          return {
            transcript: directText,
            language: cleanLang,
            isSilent: false,
          };
        }
      }
    } catch {
      // Fall through cleanly to Gemini transcription + Gemini multimodal audio understanding
    }
  }

  // 2) Fallback: Extract speech with Gemini Transcribe, and if empty/error ALWAYS follow up with Gemini 4 Hydrogen
  let rawSpeech = '';
  if (geminiClient) {
    try {
      const transcribeRes = await geminiClient.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            { inlineData: { mimeType: cleanMime, data: base64Data } },
            {
              text: 'Transcribe all spoken words verbatim in their original spoken language (including English, Hindi, Hinglish, Urdu, Bengali, etc.). Only return empty text if there are truly no spoken words.',
            },
          ],
        },
      });
      anyProviderSucceeded = true;
      rawSpeech = (transcribeRes.text || '').trim().slice(0, 4000);
    } catch {
      // Proceed to gemini-4-hydrogen audio understanding below
    }

    if (!rawSpeech) {
      try {
        const altRes = await geminiClient.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: {
            parts: [
              { inlineData: { mimeType: cleanMime, data: base64Data } },
              {
                text: cleanHint
                  ? `${voiceSystemPrompt}\n\nOptional live microphone speech hint (verify against the audio): "${cleanHint}"`
                  : voiceSystemPrompt,
              },
            ],
          },
          config: {
            responseMimeType: 'application/json',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        anyProviderSucceeded = true;
        const parsed = parseJsonObjectFromModelText(altRes.text || '');
        if (parsed && typeof parsed.transcript === 'string') {
          const cleanTranscript = parsed.transcript.trim().slice(0, 4000);
          const cleanLang =
            typeof parsed.language === 'string'
              ? parsed.language.trim().slice(0, 60)
              : '';
          if (cleanTranscript.length > 0) {
            return {
              transcript: cleanTranscript,
              language: cleanLang,
              isSilent: false,
            };
          }
        } else if (altRes.text && altRes.text.trim()) {
          const fallbackPlain = altRes.text
            .trim()
            .replace(/^```(?:json)?\s*|\s*```$/gi, '')
            .trim()
            .slice(0, 4000);
          if (fallbackPlain && !fallbackPlain.startsWith('{')) {
            rawSpeech = fallbackPlain;
          }
        }
      } catch {
        // Handled below using cleanHint if available
      }
    }
  }

  // 3) If audio extraction couldn't decode words (or provider failed) but live Web Speech captured words, use it!
  if (!rawSpeech && cleanHint) {
    rawSpeech = cleanHint;
  }

  if (!rawSpeech) {
    if (!anyProviderSucceeded) {
      throw new Error('Voice transcription service is unavailable right now. Please try again.');
    }
    return { transcript: '', language: '', isSilent: true };
  }

  // 4) Polish & preserve spoken language cleanly with OpenRouter (OPENROUTER_VOICE_API_KEY)
  if (voiceOpenRouterKey) {
    try {
      const polishRes = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${voiceOpenRouterKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': process.env.APP_URL || 'http://localhost:3000',
          'X-Title': 'BeepBoop Voice Transcription',
        },
        body: JSON.stringify({
          model: openRouterModel,
          temperature: 0.1,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'Clean and punctuate this raw voice transcript cleanly into natural written text in the exact language spoken (English, Hindi, Hinglish, Urdu, Bengali, etc.). Preserve meaning without adding extra words. Respond ONLY with JSON: {"transcript": string, "language": string}',
            },
            { role: 'user', content: rawSpeech },
          ],
        }),
        signal: AbortSignal.timeout(15000),
      });

      if (polishRes.ok) {
        const data = (await polishRes.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const parsed = parseJsonObjectFromModelText(
          data.choices?.[0]?.message?.content || ''
        );
        if (parsed && typeof parsed.transcript === 'string' && parsed.transcript.trim()) {
          return {
            transcript: parsed.transcript.trim().slice(0, 4000),
            language:
              typeof parsed.language === 'string'
                ? parsed.language.trim().slice(0, 60)
                : '',
            isSilent: false,
          };
        }
      }
    } catch {
      // Return rawSpeech directly
    }
  }

  return {
    transcript: rawSpeech,
    language: '',
    isSilent: false,
  };
}

app.post('/api/voice/transcribe', requireFirebaseAuth, async (req, res) => {
  try {
    const body = (req.body || {}) as { audioDataUrl?: string; speechHint?: string };
    const dataUrl = typeof body.audioDataUrl === 'string' ? body.audioDataUrl.trim() : '';
    const speechHint = typeof body.speechHint === 'string' ? body.speechHint.trim() : '';
    const match = dataUrl.match(
      /^data:((?:audio|video)\/[a-z0-9.+-]+)(?:;[^,]*)*;base64,([A-Za-z0-9+/=\s]+)$/i
    );
    if (!match) {
      res.status(400).json({ error: 'Valid base64 audio data URL is required.' });
      return;
    }

    const mimeType = match[1].toLowerCase();
    const base64Data = match[2].replace(/\s+/g, '');
    if (!base64Data || base64Data.length > 3_500_000) {
      res.status(400).json({ error: 'Audio clip is missing or exceeds size limit.' });
      return;
    }

    const result = await transcribeAndTranslateVoiceNote(base64Data, mimeType, speechHint);
    res.json(result);
  } catch (err) {
    const message =
      err instanceof Error && err.message
        ? err.message
        : 'Unable to transcribe voice message right now.';
    const status = message.includes('API key') ? 503 : 502;
    res.status(status).json({ error: message });
  }
});

app.post('/api/moderate', requireFirebaseAuth, async (req, res) => {
  try {
    const { text } = (req.body || {}) as { text?: string };
    if (!text || typeof text !== 'string' || !text.trim()) {
      res.json({ isAbusive: false });
      return;
    }
    const result = await moderateTextContent(text);
    res.json(result);
  } catch {
    res.json({ isAbusive: false });
  }
});

app.post('/api/parse-mute-duration', requireFirebaseAuth, async (req, res) => {
  try {
    const { durationText } = (req.body || {}) as { durationText?: string };
    const result = await parseMuteDurationWithAI(
      typeof durationText === 'string' ? durationText : ''
    );
    res.json(result);
  } catch {
    res.json({ mutedUntil: null, label: 'Until unmuted' });
  }
});

function getServerMapsApiKey(): string {
  return (
    process.env.GOOGLE_MAPS_API_KEY ||
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    ''
  ).trim();
}

function extractPlaceShortName(
  formattedAddress: string,
  addressComponents?: Array<{
    longText?: string;
    shortText?: string;
    long_name?: string;
    short_name?: string;
    types?: string[];
  }>
): string {
  if (Array.isArray(addressComponents) && addressComponents.length > 0) {
    const preferredTypes = [
      'point_of_interest',
      'establishment',
      'premise',
      'sublocality_level_1',
      'sublocality',
      'neighborhood',
      'locality',
      'administrative_area_level_2',
    ];
    for (const targetType of preferredTypes) {
      const match = addressComponents.find((c) => c.types?.includes(targetType));
      const text = match?.longText || match?.long_name || match?.shortText || match?.short_name;
      if (text && text.trim()) {
        return text.trim();
      }
    }
  }
  const firstPart = formattedAddress.split(',')[0]?.trim();
  return firstPart || formattedAddress || 'Selected Location';
}

app.post('/api/geolocation', requireFirebaseAuth, async (_req, res) => {
  const apiKey = getServerMapsApiKey();
  if (!apiKey) {
    res.status(503).json({ error: 'Google Maps API key is not configured.' });
    return;
  }

  try {
    const response = await fetch(
      `https://www.googleapis.com/geolocation/v1/geolocate?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
        },
        body: JSON.stringify({ considerIp: true }),
      }
    );

    const payload = (await response.json().catch(() => ({}))) as {
      location?: { lat?: number; lng?: number };
      accuracy?: number;
      error?: { code?: number; status?: string; message?: string };
    };

    if (
      response.status === 429 ||
      payload.error?.status === 'RESOURCE_EXHAUSTED' ||
      payload.error?.code === 429
    ) {
      res.status(429).json({ error: 'Google Maps Platform quota reached.', quotaExceeded: true });
      return;
    }

    if (!response.ok || typeof payload.location?.lat !== 'number' || typeof payload.location?.lng !== 'number') {
      res.status(response.ok ? 404 : response.status).json({
        error: 'Unable to determine approximate network location.',
      });
      return;
    }

    res.json({
      latitude: payload.location.lat,
      longitude: payload.location.lng,
      accuracy: typeof payload.accuracy === 'number' ? payload.accuracy : 1000,
    });
  } catch {
    res.status(502).json({ error: 'Network error while reaching Google Geolocation API.' });
  }
});

app.post('/api/geocode', requireFirebaseAuth, async (req, res) => {
  const apiKey = getServerMapsApiKey();
  if (!apiKey) {
    res.status(503).json({ error: 'Google Maps API key is not configured.' });
    return;
  }

  const body = (req.body || {}) as {
    query?: string;
    latitude?: number;
    longitude?: number;
  };

  const hasCoords =
    typeof body.latitude === 'number' &&
    Number.isFinite(body.latitude) &&
    typeof body.longitude === 'number' &&
    Number.isFinite(body.longitude);
  const searchQuery = typeof body.query === 'string' ? body.query.trim().slice(0, 300) : '';

  if (!hasCoords && !searchQuery) {
    res.status(400).json({ error: 'Provide either query or latitude/longitude.' });
    return;
  }

  try {
    // Primary: Geocoding API v4 (recommended modern REST contract)
    const v4Url = hasCoords
      ? `https://geocode.googleapis.com/v4/geocode/location?location.latitude=${encodeURIComponent(String(body.latitude))}&location.longitude=${encodeURIComponent(String(body.longitude))}&languageCode=en`
      : `https://geocode.googleapis.com/v4/geocode/address/${encodeURIComponent(searchQuery)}?languageCode=en`;

    const v4Res = await fetch(v4Url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask':
          'results.placeId,results.formattedAddress,results.addressComponents,results.location,results.types',
        'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
      },
    });

    const v4Json = (await v4Res.json().catch(() => ({}))) as {
      results?: Array<{
        placeId?: string;
        formattedAddress?: string;
        location?: { latitude?: number; longitude?: number };
        addressComponents?: Array<{
          longText?: string;
          shortText?: string;
          types?: string[];
        }>;
      }>;
      error?: { status?: string; code?: number; message?: string };
    };

    if (
      v4Res.status === 429 ||
      v4Json.error?.status === 'RESOURCE_EXHAUSTED' ||
      v4Json.error?.code === 429
    ) {
      res.status(429).json({ error: 'Google Maps Platform quota reached.', quotaExceeded: true });
      return;
    }

    if (v4Res.ok) {
      const mapped = (v4Json.results || [])
        .filter((r) => typeof r.location?.latitude === 'number' && typeof r.location?.longitude === 'number')
        .slice(0, 5)
        .map((r) => {
          const formatted = r.formattedAddress || searchQuery || 'Selected Location';
          return {
            placeId: r.placeId || '',
            name: extractPlaceShortName(formatted, r.addressComponents),
            address: formatted,
            latitude: r.location!.latitude!,
            longitude: r.location!.longitude!,
          };
        });
      res.json({ results: mapped });
      return;
    }

    // Fallback: Standard Geocoding REST JSON endpoint if v4 SKU isn't active on the demo key
    const v3Url = hasCoords
      ? `https://maps.googleapis.com/maps/api/geocode/json?latlng=${encodeURIComponent(`${body.latitude},${body.longitude}`)}&key=${encodeURIComponent(apiKey)}`
      : `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(searchQuery)}&key=${encodeURIComponent(apiKey)}`;

    const v3Res = await fetch(v3Url, {
      headers: {
        'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
      },
    });
    const v3Json = (await v3Res.json().catch(() => ({}))) as {
      status?: string;
      results?: Array<{
        place_id?: string;
        formatted_address?: string;
        geometry?: { location?: { lat?: number; lng?: number } };
        address_components?: Array<{
          long_name?: string;
          short_name?: string;
          types?: string[];
        }>;
      }>;
    };

    if (v3Res.status === 429 || v3Json.status === 'OVER_QUERY_LIMIT') {
      res.status(429).json({ error: 'Google Maps Platform quota reached.', quotaExceeded: true });
      return;
    }

    const mappedFallback = (v3Json.results || [])
      .filter((r) => typeof r.geometry?.location?.lat === 'number' && typeof r.geometry?.location?.lng === 'number')
      .slice(0, 5)
      .map((r) => {
        const formatted = r.formatted_address || searchQuery || 'Selected Location';
        return {
          placeId: r.place_id || '',
          name: extractPlaceShortName(formatted, r.address_components),
          address: formatted,
          latitude: r.geometry!.location!.lat!,
          longitude: r.geometry!.location!.lng!,
        };
      });

    res.json({ results: mappedFallback });
  } catch {
    res.status(502).json({ error: 'Unable to contact Google Geocoding API.' });
  }
});

app.post('/api/mrbot', requireFirebaseAuth, async (req: FirebaseAuthedRequest, res) => {
  try {
    const body = (req.body || {}) as {
      queryText?: string;
      audioAttachments?: AudioAttachmentInput[];
      replyTarget?: MrBotReplyTarget;
      botConfig?: MrBotConfig;
      requester?: {
        id?: string;
        fullName?: string;
        roleTitle?: string;
        isFounder?: boolean;
        verified?: boolean;
        isAdmin?: boolean;
      };
      snapshot?: CommunityAnalyticsSnapshot;
    };

    const audioClips = parseAudioAttachments(body.audioAttachments);
    const rawQuery = typeof body.queryText === 'string' ? body.queryText.trim() : '';
    const queryText = rawQuery
      ? rawQuery.slice(0, 1200)
      : audioClips.length > 0
        ? ''
        : 'Hey MrBot, what is going on in the community right now?';

    const uid = req.firebaseIdentity?.uid || '';
    const cachedRequester = uid ? memberCache.get(uid) : undefined;
    const requester = {
      id: uid || String(body.requester?.id || '').slice(0, 128),
      fullName: String(
        cachedRequester?.fullName || body.requester?.fullName || 'Verified Member'
      ).slice(0, 50),
      roleTitle: String(
        cachedRequester?.roleTitle || body.requester?.roleTitle || 'Member'
      ).slice(0, 40),
      isFounder: cachedRequester
        ? Boolean(cachedRequester.isFounder)
        : Boolean(body.requester?.isFounder),
      verified: cachedRequester
        ? Boolean(cachedRequester.verified)
        : Boolean(body.requester?.verified),
      isAdmin: cachedRequester
        ? Boolean(cachedRequester.isAdmin)
        : Boolean(body.requester?.isAdmin),
    };

    if (!requester.verified && !requester.isFounder && !requester.isAdmin) {
      res.status(403).json({ error: '@MrBot only responds to verified profiles.' });
      return;
    }

    const fallbackSnapshot = createFallbackSnapshot();

    const snapshot =
      body.snapshot && typeof body.snapshot === 'object' && body.snapshot.appOverview
        ? body.snapshot
        : fallbackSnapshot;

    const replyTarget =
      body.replyTarget && typeof body.replyTarget === 'object' && body.replyTarget.id
        ? {
            id: String(body.replyTarget.id).slice(0, 128),
            senderId: String(body.replyTarget.senderId || '').slice(0, 128),
            senderName: String(body.replyTarget.senderName || 'Member').slice(0, 60),
            senderIsFounder: Boolean(body.replyTarget.senderIsFounder),
            role: (body.replyTarget.role === 'assistant' ? 'assistant' : 'user') as
              | 'user'
              | 'assistant',
            snippet: String(body.replyTarget.snippet || '').slice(0, 320),
          }
        : undefined;

    const result = await runMrBotCommand(
      queryText,
      requester,
      snapshot,
      audioClips,
      replyTarget,
      [],
      body.botConfig
    );
    res.json(result);
  } catch (err) {
    const message =
      err instanceof Error && err.message
        ? err.message
        : 'Unable to process @MrBot voice/text request right now.';
    const status = message.includes('GEMINI_API_KEY') ? 503 : 500;
    res.status(status).json({ error: message });
  }
});

app.post('/api/personal-ai', requireFirebaseAuth, async (req: FirebaseAuthedRequest, res) => {
  try {
    const uid = req.firebaseIdentity?.uid || '';
    const cached = uid ? memberCache.get(uid) : undefined;
    if (cached && !cached.verified && !cached.isFounder && !cached.isAdmin) {
      res.status(403).json({ error: 'Personal AI Assistant is available only for verified accounts.' });
      return;
    }

    const body = (req.body || {}) as {
      memberName?: string;
      messages?: Array<{ role?: string; content?: string }>;
      recentCharts?: RecentChartSummary[];
      botConfig?: MrBotConfig;
    };

    const rawMessages = Array.isArray(body.messages) ? body.messages : [];
    const cleanHistory = rawMessages
      .filter(
        (m) =>
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.content === 'string' &&
          m.content.trim().length > 0
      )
      .slice(-20)
      .map((m) => ({
        role: m.role === 'assistant' ? ('model' as const) : ('user' as const),
        text: String(m.content).trim().slice(0, 2000),
      }));

    if (cleanHistory.length === 0) {
      res.status(400).json({ error: 'Please send a message to start chatting.' });
      return;
    }

    const latestUserMsg = cleanHistory[cleanHistory.length - 1]?.text || '';
    const memberName = (cached?.fullName || body.memberName || 'Member').trim().slice(0, 50);
    const requester = cached || {
      id: uid,
      fullName: memberName,
      roleTitle: 'Member',
      isFounder: false,
      verified: true,
      isAdmin: false,
    };

    const fallbackSnapshot = createFallbackSnapshot();
    if (Array.isArray(body.recentCharts) && body.recentCharts.length > 0) {
      fallbackSnapshot.recentCharts = body.recentCharts.slice(-6);
    }

    const botResult = await runMrBotCommand(
      latestUserMsg,
      requester,
      fallbackSnapshot,
      [],
      undefined,
      cleanHistory,
      body.botConfig
    );

    res.json({
      reply: botResult.reply,
      chart: botResult.chart,
      ...(botResult.updatedChartTargetId
        ? { updatedChartTargetId: botResult.updatedChartTargetId }
        : {}),
      actions: botResult.actions,
      ...(botResult.botStyle ? { botStyle: botResult.botStyle } : {}),
    });
  } catch (err) {
    const message =
      err instanceof Error && err.message ? err.message : 'Unable to reach Personal AI / MrBot right now.';
    res.status(500).json({ error: message });
  }
});

const HELP_MRBOT_SYSTEM_INSTRUCTION = `You are @MrBot (BeepBoop Help Assistant), embedded ONLY inside BeepBoop's Help & FAQ page to assist all community members (free and verified alike).

STRICT RULES — OBEY WITHOUT EXCEPTION:
1. HELPER-ONLY SCOPE: You ONLY answer questions about how to use BeepBoop, its features, navigation, settings, safety rules, troubleshooting, or community workflows.
2. REFUSE UNNECESSARY / OFF-TOPIC CHAT: If a user asks anything unrelated to BeepBoop app help (such as general chitchat, jokes, stories, homework, coding help, recipes, trivia, personal advice, poems, math, or random questions), DO NOT answer that topic. Politely decline in 1–2 short sentences and say this Help Assistant only assists with BeepBoop app questions (and verified members can use Personal @MrBot from the Sidebar for general AI chats).
3. CONCISE, HELPFUL STEPS: Give clear, direct step-by-step guidance in the user's language (English, Hindi, or Hinglish). Keep answers brief, practical, and easy to scan. Do NOT ramble or make unnecessary small talk.
4. REAL BEEPBOOP FACTS ONLY (do not invent features):
   - Menu (3-line Dashboard / Sidebar): Opens Notifications (bell icon), full-width 14M28 Neon World arcade strip at the top, Community Code (behind cubical blur for verified profiles & Founder only), Community Founder & live Members list, Personal @MrBot icon at bottom-right of members area (Verify Badge required), Self Profile Card with Edit Profile pencil, Availability statuses (AVL, Idle, DND, Note), Dark/Light mode toggle, Rules, and Logout.
   - Community Chat Header: Back-to-Menu, Audio Call phone button, and 3-dots menu (Search & Filter Chat Ctrl+K, Read by Everyone filter, Pinned Messages, Themes [changes background theme on your own device only], Media/Files/History, Community Rules & Guidelines, Help & FAQ, App Guide & Tour).
   - Chat Composer Bar: Text input, @MrBot bot mode (adds rotating purple glowing border around composer when active), Polls, Location, 14M28 Neon World game icon, UPI Payment icon, Media/Files (up to 10 items, videos up to 5 min), and Voice Notes with live transcripts.
   - Rotating Notes (24-Hour Profile Orbit): Tap "Note" in the Sidebar footer to open Create Note. Type up to 80 chars (no emojis), pick Text Color (including 4 premium gradient shines for Green Badge/Founder) and Font Style (including Neon Pulse and Shimmer Wave animations). Saved Note colors and animations sync live to everyone's screen around your avatar; tap any member's avatar with a Note to view it full-screen.
   - Edit Profile: Update Bio, take live selfie or upload gallery photo, request a one-time Founder-approved Name Change, set up private UPI & Banking details (PIN protected), or sync your 14M28 Neon World badge crest.
   - 14M28 Neon World: Opens directly from the top neon strip in the Sidebar or the gamepad icon in the chat composer with automatic email login. Earned Reward Vault badges appear on your Menu & Chat avatars and can also be synced in Edit Profile.
   - Audio Calls & Safety: WebRTC multi-device group calls with Noise Guard, background listening banner, mute/speaker controls, and automated real-time AI Profanity Guard across text & voice. Banned users can submit an Unban Appeal with screenshots for Founder review.
5. ${BEEPBOOP_AI_CREATOR_INFO}`;

app.post('/api/help-mrbot', requireFirebaseAuth, async (req: FirebaseAuthedRequest, res) => {
  try {
    const helpOpenRouterKey = (
      process.env.OPENROUTER_HELP_API_KEY?.trim() &&
      process.env.OPENROUTER_HELP_API_KEY.trim() !== 'MY_OPENROUTER_API_KEY'
        ? process.env.OPENROUTER_HELP_API_KEY.trim()
        : getOpenRouterKey()
    );
    const helpOpenRouterModel = (
      process.env.OPENROUTER_HELP_MODEL?.trim() || 'google/gemini-2.0-flash-001'
    );
    const geminiClient = getGeminiClient();

    if (!helpOpenRouterKey && !geminiClient) {
      res.status(503).json({
        error:
          'Help Assistant is unavailable because OPENROUTER_API_KEY or GEMINI_API_KEY is not configured.',
      });
      return;
    }

    const body = (req.body || {}) as {
      memberName?: string;
      messages?: Array<{ role?: string; content?: string }>;
    };

    const rawMessages = Array.isArray(body.messages) ? body.messages : [];
    const cleanHistory = rawMessages
      .filter(
        (m) =>
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.content === 'string' &&
          m.content.trim().length > 0
      )
      .slice(-12)
      .map((m) => ({
        role: m.role === 'assistant' ? ('model' as const) : ('user' as const),
        parts: [{ text: String(m.content).trim().slice(0, 800) }],
      }));

    if (cleanHistory.length === 0 || cleanHistory[cleanHistory.length - 1]?.role !== 'user') {
      res.status(400).json({ error: 'Please type a BeepBoop help question.' });
      return;
    }

    const uid = req.firebaseIdentity?.uid || '';
    const cached = uid ? memberCache.get(uid) : undefined;
    const memberName = (cached?.fullName || body.memberName || 'Member').trim().slice(0, 50);
    const fullSystemPrompt = `${HELP_MRBOT_SYSTEM_INSTRUCTION}\n\nActive Member Name: ${memberName}`;

    if (helpOpenRouterKey) {
      try {
        const openRouterMessages = [
          { role: 'system', content: fullSystemPrompt },
          ...cleanHistory.map((m) => ({
            role: m.role === 'model' ? 'assistant' : 'user',
            content: m.parts[0].text,
          })),
        ];

        const upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${helpOpenRouterKey}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': process.env.APP_URL || 'http://localhost:3000',
            'X-Title': 'BeepBoop Help & FAQ Assistant',
          },
          body: JSON.stringify({
            model: helpOpenRouterModel,
            messages: openRouterMessages,
            temperature: 0.4,
            max_tokens: 700,
          }),
        });

        if (upstream.ok) {
          const data = (await upstream.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const reply = (data.choices?.[0]?.message?.content || '').trim();
          if (reply) {
            res.json({ reply, provider: 'openrouter' });
            return;
          }
        }
      } catch {
        // Fall through to Gemini client if OpenRouter call fails
      }
    }

    if (!geminiClient) {
      res.status(502).json({
        error: 'OpenRouter Help Assistant could not reply right now. Please try again.',
      });
      return;
    }

    const response = await geminiClient.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: cleanHistory,
      config: {
        systemInstruction: fullSystemPrompt,
      },
    });

    const reply = (response.text || '').trim();
    if (!reply) {
      res.status(502).json({ error: 'No help response returned. Please try asking again.' });
      return;
    }

    res.json({ reply, provider: 'gemini' });
  } catch (err) {
    const message =
      err instanceof Error && err.message
        ? err.message
        : 'Unable to reach @MrBot Help Assistant right now.';
    const status = message.includes('API_KEY') ? 503 : 500;
    res.status(status).json({ error: message });
  }
});

app.post('/api/avatar/generate', requireFirebaseAuth, async (req: FirebaseAuthedRequest, res) => {
  try {
    const body = (req.body || {}) as {
      selfieDataUrl?: string;
      memberName?: string;
    };
    const selfieDataUrl =
      typeof body.selfieDataUrl === 'string' ? body.selfieDataUrl.trim() : '';
    const match = selfieDataUrl.match(
      /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/i
    );
    if (!match) {
      res.status(400).json({ error: 'Please capture a valid camera selfie image.' });
      return;
    }

    const mimeType = match[1].toLowerCase();
    const base64Data = match[2];
    if (!base64Data || base64Data.length > 2_200_000) {
      res.status(413).json({ error: 'Captured selfie image is too large. Please try again.' });
      return;
    }

    const geminiClient = getGeminiClient();
    if (!geminiClient) {
      res.status(503).json({
        error:
          'Gemini API key is required to generate your animated avatar. Please configure GEMINI_API_KEY.',
      });
      return;
    }

    const prompt = [
      'Transform the person in this selfie into a cute, stylized 3D-illustrated animated character profile avatar.',
      'Carefully preserve the person\'s natural skin tone, face shape, hairstyle, hair color, eye expression, facial hair (if any), and eyewear (if worn) so the avatar clearly resembles them while looking purely animated and charming—never photorealistic.',
      'Frame as a clean, friendly head-and-shoulders circular portrait centered in the square.',
      'Use a soft warm studio rim light and a smooth pastel lavender-violet gradient background (#EDE9FE to #C4B5FD).',
      'Strictly NO text, NO letters, NO logos, NO badges, and NO watermarks.',
    ].join(' ');

    const response = await geminiClient.models.generateContent({
      model: 'gemini-3.1-flash-lite-image',
      contents: {
        parts: [
          {
            inlineData: {
              data: base64Data,
              mimeType,
            },
          },
          { text: prompt },
        ],
      },
    });

    const parts = response.candidates?.[0]?.content?.parts ?? [];
    for (const part of parts) {
      if (part.inlineData?.data) {
        const outMime = part.inlineData.mimeType || 'image/png';
        res.json({
          avatarDataUrl: `data:${outMime};base64,${part.inlineData.data}`,
        });
        return;
      }
    }

    res.status(502).json({
      error: 'Could not generate an animated avatar from that frame. Please take a clearer selfie.',
    });
  } catch (err) {
    const rawMsg =
      err instanceof Error && err.message
        ? err.message
        : 'Unable to generate animated avatar right now.';
    const lower = rawMsg.toLowerCase();
    const status =
      lower.includes('429') || lower.includes('quota') || lower.includes('rate')
        ? 429
        : lower.includes('403') || lower.includes('permission') || lower.includes('api key')
          ? 403
          : lower.includes('400') || lower.includes('invalid')
            ? 400
            : 500;
    res.status(status).json({ error: rawMsg });
  }
});

app.post(
  '/api/community/call/audio-check',
  requireFirebaseAuth,
  async (req: FirebaseAuthedRequest, res) => {
    const uid = req.firebaseIdentity!.uid;
    const cached = memberCache.get(uid);
    if (!cached || !callParticipants.has(uid)) {
      res.json({ ok: true, isAbusive: false });
      return;
    }

    const body = (req.body || {}) as {
      audioDataUrl?: string;
      founderName?: string;
      mutedMembers?: Array<{ id?: string; fullName?: string }>;
    };
    const audioDataUrl =
      typeof body.audioDataUrl === 'string' ? body.audioDataUrl : '';
    const match = audioDataUrl.match(
      /^data:(audio\/[a-z0-9.+-]+)(?:;[a-z0-9=.-]+)*;base64,([A-Za-z0-9+/=]+)$/i
    );
    if (!match) {
      res.status(400).json({ error: 'Invalid audio payload.' });
      return;
    }

    const mimeType = match[1].toLowerCase();
    const base64Data = match[2];
    if (base64Data.length > 3_000_000) {
      res.status(413).json({ error: 'Audio clip too large.' });
      return;
    }

    // 1. Founder voice unmute command listener ("MrBot unmute <name>") — Founder is NEVER muted
    if (cached.isFounder) {
      const mutedListMap = new Map<string, { id: string; fullName: string }>();
      for (const m of memberCache.values()) {
        if (!m.isFounder && isWsMemberMutedNow(m)) {
          mutedListMap.set(m.id, { id: m.id, fullName: m.fullName });
        }
      }
      if (Array.isArray(body.mutedMembers)) {
        for (const item of body.mutedMembers) {
          if (item && typeof item.id === 'string' && typeof item.fullName === 'string' && item.id) {
            mutedListMap.set(item.id, {
              id: item.id,
              fullName: item.fullName.slice(0, 50),
            });
          }
        }
      }
      const mutedMembers = Array.from(mutedListMap.values());
      if (mutedMembers.length > 0) {
        const cmd = await detectFounderVoiceUnmuteCommand(base64Data, mimeType, mutedMembers);
        if (cmd.targetId && cmd.targetName) {
          const targetCached = memberCache.get(cmd.targetId);
          if (targetCached) {
            targetCached.isMuted = false;
            targetCached.mutedUntil = null;
          }
          const activeTargetCall = callParticipants.get(cmd.targetId);
          if (activeTargetCall) {
            activeTargetCall.muted = false;
            broadcastToAll({
              type: 'call:participants',
              participants: getCallParticipantsList(),
              callStartedAt,
            });
          }
          sendToMember(cmd.targetId, {
            type: 'call:force_unmute',
            unmutedBy: cached.fullName,
          });
          res.json({
            ok: true,
            isAbusive: false,
            unmuteTargetId: cmd.targetId,
            unmuteTargetName: cmd.targetName,
          });
          return;
        }
      }
      res.json({ ok: true, isAbusive: false });
      return;
    }

    if (isWsMemberMutedNow(cached)) {
      res.json({ ok: true, isAbusive: false });
      return;
    }

    // 2. Verified/Admin non-founder members: only muted (1 hour) if directly abusing the Founder
    const isVerifiedOrAdmin = Boolean(cached.verified || cached.isAdmin);
    const founderMember = Array.from(memberCache.values()).find((m) => m.isFounder);
    const founderName =
      (typeof body.founderName === 'string' && body.founderName.trim()) ||
      founderMember?.fullName ||
      'Founder';

    const result = await moderateCallAudioChunk(base64Data, mimeType, {
      checkFounderTarget: isVerifiedOrAdmin,
      founderName,
    });

    const shouldMute = isVerifiedOrAdmin
      ? Boolean(result.isAbusive && result.targetedFounder)
      : Boolean(result.isAbusive);

    if (shouldMute) {
      const mutedUntil = Date.now() + 3600_000;
      const muteLabel = '1 hour';
      const muteReason = isVerifiedOrAdmin
        ? 'Abusive speech directed at the Community Founder during voice call'
        : 'Abusive language detected during voice call';

      cached.isMuted = true;
      cached.mutedUntil = mutedUntil;
      const activeCall = callParticipants.get(uid);
      if (activeCall) {
        activeCall.muted = true;
        activeCall.speaking = false;
        broadcastToAll({
          type: 'call:participants',
          participants: getCallParticipantsList(),
          callStartedAt,
        });
      }
      sendToMember(uid, {
        type: 'call:force_mute',
        mutedUntil,
        muteLabel,
        reason: muteReason,
      });
      res.json({
        ok: true,
        isAbusive: true,
        mutedUntil,
        muteLabel,
        language: result.language,
        reason: muteReason,
      });
      return;
    }

    res.json({ ok: true, isAbusive: false });
  }
);

function normalizeCompareText(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

function areBankNamesEquivalent(a: string, b: string): boolean {
  const normA = normalizeCompareText(a);
  const normB = normalizeCompareText(b);
  if (!normA || !normB) return false;
  if (normA === normB || normA.includes(normB) || normB.includes(normA)) return true;
  const resolvedA = resolveIndianBank(a);
  const resolvedB = resolveIndianBank(b);
  if (resolvedA && resolvedB) {
    return resolvedA.code === resolvedB.code;
  }
  return false;
}

function resolveCashfreeMode(keyHint?: string): 'sandbox' | 'production' {
  const explicit = (process.env.CASHFREE_ENV || '').trim().toLowerCase();
  if (explicit === 'production' || explicit === 'prod') return 'production';
  if (explicit === 'sandbox' || explicit === 'test') return 'sandbox';
  if (keyHint && /^(TEST|CF)/i.test(keyHint)) return 'sandbox';
  return 'sandbox';
}

function getCashfreePgConfig(): {
  appId: string;
  secretKey: string;
  mode: 'sandbox' | 'production';
  baseUrl: string;
} | null {
  const appId = (process.env.CASHFREE_PG_APP_ID || '').trim();
  const secretKey = (process.env.CASHFREE_PG_SECRET_KEY || '').trim();
  if (
    !appId ||
    !secretKey ||
    appId === 'MY_CASHFREE_PG_APP_ID' ||
    secretKey === 'MY_CASHFREE_PG_SECRET_KEY'
  ) {
    return null;
  }
  const mode = resolveCashfreeMode(appId);
  return {
    appId,
    secretKey,
    mode,
    baseUrl:
      mode === 'production'
        ? 'https://api.cashfree.com/pg'
        : 'https://sandbox.cashfree.com/pg',
  };
}

function getCashfreePayoutConfig(): {
  clientId: string;
  clientSecret: string;
  mode: 'sandbox' | 'production';
  baseUrl: string;
} | null {
  const clientId = (process.env.CASHFREE_PAYOUT_CLIENT_ID || '').trim();
  const clientSecret = (process.env.CASHFREE_PAYOUT_CLIENT_SECRET || '').trim();
  if (
    !clientId ||
    !clientSecret ||
    clientId === 'MY_CASHFREE_PAYOUT_CLIENT_ID' ||
    clientSecret === 'MY_CASHFREE_PAYOUT_CLIENT_SECRET'
  ) {
    return null;
  }
  const mode = resolveCashfreeMode(clientId);
  return {
    clientId,
    clientSecret,
    mode,
    baseUrl:
      mode === 'production'
        ? 'https://api.cashfree.com/payout'
        : 'https://sandbox.cashfree.com/payout',
  };
}

async function verifyVpaWithCashfreePayouts(upiId: string): Promise<{
  checked: boolean;
  valid: boolean;
  nameAtBank?: string;
  reason?: string;
}> {
  const cfg = getCashfreePayoutConfig();
  if (!cfg) {
    return { checked: false, valid: true };
  }
  try {
    const transferId = `vpa_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
    const res = await fetch(`${cfg.baseUrl}/validatePayout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-version': '2024-01-01',
        'x-client-id': cfg.clientId,
        'x-client-secret': cfg.clientSecret,
      },
      body: JSON.stringify({
        transfer_id: transferId,
        vpa: upiId,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      account_status?: string;
      status?: string;
      name_at_bank?: string;
      message?: string;
    };

    if (res.ok && data.account_status === 'VALID') {
      return {
        checked: true,
        valid: true,
        nameAtBank:
          typeof data.name_at_bank === 'string' && data.name_at_bank.trim()
            ? data.name_at_bank.trim()
            : undefined,
      };
    }

    if (data.account_status === 'INVALID') {
      return {
        checked: true,
        valid: false,
        reason:
          typeof data.message === 'string' && data.message.trim()
            ? data.message.trim()
            : 'Cashfree Payouts flagged this UPI VPA as invalid or inactive.',
      };
    }

    // Do not hard-block when sandbox IP whitelist or rate limits return non-200
    return { checked: false, valid: true };
  } catch {
    return { checked: false, valid: true };
  }
}

const VIDEO_STORAGE_DIR = path.resolve(os.tmpdir(), 'beepboop_videos');
try {
  fs.mkdirSync(VIDEO_STORAGE_DIR, { recursive: true });
} catch {
  // Handled during request if needed
}

function resolveConfinedVideoFile(videoId: string, ext: '.bin' | '.json'): string | null {
  if (!/^[a-zA-Z0-9_-]{4,80}$/.test(videoId)) return null;
  const target = path.resolve(VIDEO_STORAGE_DIR, `${videoId}${ext}`);
  if (!target.startsWith(VIDEO_STORAGE_DIR + path.sep)) return null;
  return target;
}

app.post(
  '/api/media/videos',
  requireFirebaseAuth,
  express.raw({ type: '*/*', limit: '125mb' }),
  async (req: FirebaseAuthedRequest, res) => {
    try {
      const rawId = typeof req.headers['x-video-id'] === 'string' ? req.headers['x-video-id'].trim() : '';
      const videoId = rawId || makeId();
      const binPath = resolveConfinedVideoFile(videoId, '.bin');
      const metaPath = resolveConfinedVideoFile(videoId, '.json');
      if (!binPath || !metaPath) {
        res.status(400).json({ error: 'Invalid video identifier.' });
        return;
      }

      const contentTypeHeader =
        typeof req.headers['content-type'] === 'string'
          ? req.headers['content-type'].split(';')[0].trim().toLowerCase()
          : '';
      if (!contentTypeHeader.startsWith('video/')) {
        res.status(400).json({ error: 'Only video/* MIME payloads are accepted.' });
        return;
      }

      const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (buffer.length === 0 || buffer.length > 125 * 1024 * 1024) {
        res.status(400).json({ error: 'Video size must be between 1 byte and 125 MB.' });
        return;
      }

      fs.mkdirSync(VIDEO_STORAGE_DIR, { recursive: true });
      await fs.promises.writeFile(binPath, buffer);
      await fs.promises.writeFile(
        metaPath,
        JSON.stringify({
          videoId,
          mimeType: contentTypeHeader,
          size: buffer.length,
          uid: req.firebaseIdentity?.uid || '',
          createdAt: Date.now(),
        }),
        'utf8'
      );

      res.json({
        ok: true,
        videoId,
        url: `/api/media/videos/${videoId}`,
        size: buffer.length,
      });
    } catch {
      res.status(500).json({ error: 'Unable to store video file on media server.' });
    }
  }
);

app.get('/api/media/videos/:videoId', async (req: Request, res: Response) => {
  try {
    const videoId = String(req.params.videoId || '').trim();
    const binPath = resolveConfinedVideoFile(videoId, '.bin');
    const metaPath = resolveConfinedVideoFile(videoId, '.json');
    if (!binPath || !metaPath) {
      res.status(400).json({ error: 'Invalid video identifier.' });
      return;
    }

    if (!fs.existsSync(binPath)) {
      res.status(404).json({ error: 'Video not found or expired from temporary media cache.' });
      return;
    }

    let mimeType = 'video/mp4';
    try {
      const meta = JSON.parse(await fs.promises.readFile(metaPath, 'utf8')) as {
        mimeType?: string;
      };
      if (meta.mimeType && meta.mimeType.startsWith('video/')) {
        mimeType = meta.mimeType;
      }
    } catch {
      // Default to video/mp4
    }

    const stat = await fs.promises.stat(binPath);
    const total = stat.size;
    const range = req.headers.range;

    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=86400');

    if (range) {
      const match = range.match(/bytes=(\d*)-(\d*)/);
      if (match) {
        const start = match[1] ? parseInt(match[1], 10) : 0;
        const end = match[2] ? parseInt(match[2], 10) : total - 1;
        if (start >= total || end >= total || start > end) {
          res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
          return;
        }
        const chunkSize = end - start + 1;
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', chunkSize);
        res.setHeader('Content-Type', mimeType);
        fs.createReadStream(binPath, { start, end }).pipe(res);
        return;
      }
    }

    res.status(200);
    res.setHeader('Content-Length', total);
    res.setHeader('Content-Type', mimeType);
    fs.createReadStream(binPath).pipe(res);
  } catch {
    res.status(500).json({ error: 'Unable to stream video.' });
  }
});

interface CachedIfscEntry {
  status: number;
  payload: Record<string, unknown>;
  cachedAt: number;
}

const IFSC_CACHE_MAX_ENTRIES = 500;
const IFSC_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const ifscLookupCache = new Map<string, CachedIfscEntry>();

app.get('/api/payments/ifsc/:code', requireFirebaseAuth, async (req, res) => {
  try {
    const code = String(req.params.code || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');

    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(code)) {
      res.status(400).json({
        valid: false,
        error: 'Invalid IFSC format. Must be 11 characters (e.g. SBIN0001234).',
      });
      return;
    }

    const now = Date.now();
    const cached = ifscLookupCache.get(code);
    if (cached && now - cached.cachedAt < IFSC_CACHE_TTL_MS) {
      res.status(cached.status).json(cached.payload);
      return;
    }
    if (cached) {
      ifscLookupCache.delete(code);
    }

    const upstream = await fetch(`https://ifsc.razorpay.com/${encodeURIComponent(code)}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(5500),
    });

    if (upstream.status === 404) {
      const payload = {
        valid: false,
        error: 'IFSC code not found in RBI/NPCI directory.',
      };
      if (ifscLookupCache.size >= IFSC_CACHE_MAX_ENTRIES) {
        const oldestKey = ifscLookupCache.keys().next().value;
        if (oldestKey) ifscLookupCache.delete(oldestKey);
      }
      ifscLookupCache.set(code, { status: 404, payload, cachedAt: now });
      res.status(404).json(payload);
      return;
    }

    if (!upstream.ok) {
      res.status(502).json({
        valid: false,
        transient: true,
        error: 'Live RBI/NPCI IFSC directory is temporarily unavailable.',
      });
      return;
    }

    const data = (await upstream.json().catch(() => null)) as Record<string, unknown> | null;
    if (!data || typeof data.BANK !== 'string') {
      res.status(502).json({
        valid: false,
        transient: true,
        error: 'Unexpected response from IFSC directory.',
      });
      return;
    }

    const payload = {
      valid: true,
      ifsc: String(data.IFSC || code).toUpperCase(),
      bank: String(data.BANK || ''),
      bankCode: String(data.BANKCODE || code.slice(0, 4)).toUpperCase(),
      branch: String(data.BRANCH || ''),
      centre: String(data.CENTRE || ''),
      city: String(data.CITY || ''),
      district: String(data.DISTRICT || ''),
      state: String(data.STATE || ''),
      address: String(data.ADDRESS || ''),
      upi: Boolean(data.UPI),
      imps: Boolean(data.IMPS),
      neft: Boolean(data.NEFT),
      rtgs: Boolean(data.RTGS),
    };

    if (ifscLookupCache.size >= IFSC_CACHE_MAX_ENTRIES) {
      const oldestKey = ifscLookupCache.keys().next().value;
      if (oldestKey) ifscLookupCache.delete(oldestKey);
    }
    ifscLookupCache.set(code, { status: 200, payload, cachedAt: now });
    res.status(200).json(payload);
  } catch {
    res.status(502).json({
      valid: false,
      transient: true,
      error: 'Unable to reach live RBI/NPCI IFSC directory right now.',
    });
  }
});

app.get('/api/payments/cashfree/status', requireFirebaseAuth, (_req, res) => {
  const pg = getCashfreePgConfig();
  const payout = getCashfreePayoutConfig();
  res.json({
    pgConfigured: Boolean(pg),
    payoutsConfigured: Boolean(payout),
    mode: pg?.mode || payout?.mode || resolveCashfreeMode(),
  });
});

app.post(
  '/api/verify-payment-method',
  requireFirebaseAuth,
  async (req: FirebaseAuthedRequest, res) => {
    try {
      const body = (req.body || {}) as {
        accountHolderName?: string;
        upiId?: string;
        bankName?: string;
        accountLast4?: string;
        ifscCode?: string;
        preferredApp?: string;
        otherUpiApp?: string;
      };

      const accountHolderName =
        typeof body.accountHolderName === 'string'
          ? body.accountHolderName.trim().slice(0, 80)
          : '';
      const upiId =
        typeof body.upiId === 'string'
          ? body.upiId.trim().toLowerCase().slice(0, 100)
          : '';
      const bankName =
        typeof body.bankName === 'string'
          ? body.bankName.trim().slice(0, 80)
          : '';
      const accountLast4 =
        typeof body.accountLast4 === 'string'
          ? body.accountLast4.trim().slice(0, 4)
          : '';
      const ifscCode =
        typeof body.ifscCode === 'string'
          ? body.ifscCode.trim().toUpperCase().slice(0, 11)
          : '';
      const preferredApp =
        typeof body.preferredApp === 'string' ? body.preferredApp.trim() : 'any';
      const otherUpiApp =
        typeof body.otherUpiApp === 'string'
          ? body.otherUpiApp.trim().slice(0, 50)
          : '';

      const holderCheck = validateHolderNameLocal(accountHolderName);
      const upiCheck = validateUpiIdLocal(upiId);
      const bankCheck = validateBankNameLocal(bankName, ifscCode);
      const last4Valid = !accountLast4 || /^[0-9]{4}$/.test(accountLast4);
      const ifscValid =
        (!ifscCode || /^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscCode)) &&
        (!ifscCode ||
          !bankCheck.resolvedBank?.ifscPrefix ||
          ifscCode.startsWith(bankCheck.resolvedBank.ifscPrefix));
      const otherAppValid =
        preferredApp !== 'other' ||
        (otherUpiApp.length >= 2 && /[A-Za-z]{2,}/.test(otherUpiApp));

      let resolvedBankName = bankCheck.resolvedBank?.canonicalName || bankName;
      let bankCode = bankCheck.resolvedBank?.code || '';
      let themeColor = bankCheck.resolvedBank?.themeColor || '#6D28D9';
      let aiBankValid = bankCheck.valid;
      let aiHolderValid = holderCheck.valid;
      let aiUpiValid = upiCheck.valid;
      let reason =
        (!holderCheck.valid && holderCheck.reason) ||
        (!upiCheck.valid && upiCheck.reason) ||
        (!bankCheck.valid && bankCheck.reason) ||
        (!last4Valid && 'Account last 4 digits must be 4 numeric digits.') ||
        (!ifscValid && 'IFSC code does not match the selected Indian bank.') ||
        (!otherAppValid && 'Enter the name of your custom UPI app.') ||
        '';

      // Ask OpenRouter only to help resolve unfamiliar Indian bank short forms & aliases
      const openRouterKey = getOpenRouterKey();
      if (openRouterKey && !bankCheck.resolvedBank && bankName) {
        try {
          const model = process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini';
          const orRes = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${openRouterKey}`,
              'Content-Type': 'application/json',
              'HTTP-Referer': process.env.APP_URL || 'http://localhost:3000',
              'X-Title': 'BeepBoop Payment Verification',
            },
            body: JSON.stringify({
              model,
              temperature: 0,
              response_format: { type: 'json_object' },
              messages: [
                {
                  role: 'system',
                  content:
                    'You are an Indian bank alias resolver. Determine whether the given Bank Name (including Indian short forms like SBI, HDFC, ICICI, JK, JKB, PNB, BOB, IPPB, etc.) refers to a real bank in India and return its canonical name. Do NOT reject valid UPI IDs or names. Return JSON ONLY: {"bankValid": boolean, "canonicalBankName": string, "reason": string}.',
                },
                {
                  role: 'user',
                  content: JSON.stringify({
                    bankName,
                    ifscCode,
                  }),
                },
              ],
            }),
          });

          if (orRes.ok) {
            const orJson = (await orRes.json().catch(() => ({}))) as {
              choices?: Array<{ message?: { content?: string } }>;
            };
            const rawContent = orJson.choices?.[0]?.message?.content;
            if (rawContent) {
              const parsed = JSON.parse(rawContent) as {
                bankValid?: boolean;
                canonicalBankName?: string;
                reason?: string;
              };
              if (parsed.bankValid === false && !bankCheck.resolvedBank) {
                aiBankValid = false;
                if (!reason && parsed.reason) reason = parsed.reason;
              } else if (parsed.bankValid === true && parsed.canonicalBankName) {
                const postResolved = resolveIndianBank(parsed.canonicalBankName);
                if (postResolved) {
                  aiBankValid = true;
                  resolvedBankName = postResolved.canonicalName;
                  bankCode = postResolved.code;
                  themeColor = postResolved.themeColor;
                } else if (parsed.canonicalBankName.trim().length >= 3) {
                  resolvedBankName = parsed.canonicalBankName.trim().slice(0, 80);
                  aiBankValid = true;
                }
              }
            }
          }
        } catch {
          // Deterministic validation stays authoritative on transient OpenRouter network errors
        }
      }

      let cashfreeVpaVerified = false;
      let cashfreeVpaChecked = false;
      let nameAtBank = '';
      if (aiUpiValid && holderCheck.valid && bankCheck.valid) {
        const cfCheck = await verifyVpaWithCashfreePayouts(upiId);
        cashfreeVpaChecked = cfCheck.checked;
        if (cfCheck.checked) {
          if (!cfCheck.valid) {
            aiUpiValid = false;
            reason = cfCheck.reason || 'Cashfree Payouts could not verify this UPI VPA.';
          } else {
            cashfreeVpaVerified = true;
            nameAtBank = cfCheck.nameAtBank || '';
          }
        }
      }

      const valid = Boolean(
        aiHolderValid &&
          aiUpiValid &&
          aiBankValid &&
          last4Valid &&
          ifscValid &&
          otherAppValid
      );

      if (!valid && !reason) {
        reason = 'Please review your account holder name, UPI ID, and Indian bank details.';
      }

      res.json({
        valid,
        holderValid: aiHolderValid,
        upiValid: aiUpiValid,
        bankValid: aiBankValid,
        last4Valid,
        ifscValid,
        otherAppValid,
        resolvedBankName,
        bankCode,
        themeColor,
        cashfreeVpaChecked,
        cashfreeVpaVerified,
        nameAtBank,
        reason,
      });
    } catch {
      res.status(500).json({
        valid: false,
        reason: 'Unable to verify payment details right now.',
      });
    }
  }
);

app.post(
  '/api/verify-payment-gateway',
  requireFirebaseAuth,
  (req: FirebaseAuthedRequest, res) => {
    const body = (req.body || {}) as {
      submittedHolderName?: string;
      submittedUpiId?: string;
      submittedBankName?: string;
      dbHolderName?: string;
      dbUpiId?: string;
      dbBankName?: string;
    };

    const submittedHolder =
      typeof body.submittedHolderName === 'string' ? body.submittedHolderName : '';
    const submittedUpi =
      typeof body.submittedUpiId === 'string' ? body.submittedUpiId : '';
    const submittedBank =
      typeof body.submittedBankName === 'string' ? body.submittedBankName : '';

    const dbHolder = typeof body.dbHolderName === 'string' ? body.dbHolderName : '';
    const dbUpi = typeof body.dbUpiId === 'string' ? body.dbUpiId : '';
    const dbBank = typeof body.dbBankName === 'string' ? body.dbBankName : '';

    const holderCheck = validateHolderNameLocal(submittedHolder || dbHolder);
    const upiCheck = validateUpiIdLocal(submittedUpi || dbUpi);
    const bankCheck = validateBankNameLocal(submittedBank || dbBank);

    const normSubHolder = normalizeCompareText(submittedHolder);
    const normDbHolder = normalizeCompareText(dbHolder);
    const holderMatch =
      !normDbHolder ||
      !normSubHolder ||
      normSubHolder === normDbHolder ||
      normSubHolder.includes(normDbHolder) ||
      normDbHolder.includes(normSubHolder);

    const normSubUpi = normalizeCompareText(submittedUpi);
    const normDbUpi = normalizeCompareText(dbUpi);
    const upiMatch =
      !normDbUpi ||
      !normSubUpi ||
      normSubUpi === normDbUpi ||
      normSubUpi.includes(normDbUpi) ||
      normDbUpi.includes(normSubUpi);

    const bankMatch = !dbBank || !submittedBank || areBankNamesEquivalent(submittedBank, dbBank);

    const ok =
      holderCheck.valid &&
      upiCheck.valid &&
      bankCheck.valid &&
      holderMatch &&
      upiMatch &&
      bankMatch;

    if (!ok) {
      res.status(400).json({
        ok: false,
        error: 'Payment Failed: Details Mismatch',
        fieldErrors: {
          accountHolderName: !(holderCheck.valid && holderMatch),
          upiId: !(upiCheck.valid && upiMatch),
          bankName: !(bankCheck.valid && bankMatch),
        },
      });
      return;
    }

    res.json({ ok: true });
  }
);

app.post(
  '/api/payments/cashfree/create-order',
  requireFirebaseAuth,
  async (req: FirebaseAuthedRequest, res) => {
    try {
      const cfg = getCashfreePgConfig();
      if (!cfg) {
        res.status(503).json({
          ok: false,
          gatewayUnconfigured: true,
          error:
            'Cashfree Payment Gateway credentials are not configured yet. Add CASHFREE_PG_APP_ID and CASHFREE_PG_SECRET_KEY in Settings -> Secrets.',
        });
        return;
      }

      const body = (req.body || {}) as {
        amount?: number;
        note?: string;
        recipientName?: string;
        customerName?: string;
        customerEmail?: string;
      };

      const amount = Math.round(Number(body.amount || 0) * 100) / 100;
      if (!Number.isFinite(amount) || amount < 1 || amount > 500000) {
        res.status(400).json({
          ok: false,
          error: 'Order amount must be between ₹1 and ₹5,00,000.',
        });
        return;
      }

      const uid = req.firebaseIdentity?.uid || 'member';
      const orderId = `BB_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
      const customerId = uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 44) || 'bb_member';
      const rawCustomerName =
        (typeof body.customerName === 'string' && body.customerName.trim()) ||
        'BeepBoop Member';
      const customerName =
        rawCustomerName
          .replace(/[^a-zA-Z ]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 60) || 'BeepBoop Member';
      const customerEmail =
        (req.firebaseIdentity?.email && req.firebaseIdentity.email.includes('@')
          ? req.firebaseIdentity.email
          : typeof body.customerEmail === 'string' && body.customerEmail.includes('@')
            ? body.customerEmail.trim()
            : 'member@beepboop.chat');
      const recipientLabel =
        (typeof body.recipientName === 'string' && body.recipientName.trim()) ||
        'Community Member';
      const rawOrderNote =
        typeof body.note === 'string' && body.note.trim()
          ? `To ${recipientLabel} ${body.note.trim()}`
          : `BeepBoop Payment to ${recipientLabel}`;
      const orderNote =
        rawOrderNote
          .replace(/[^a-zA-Z0-9 ]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 180) || 'BeepBoop Payment';

      const cfRes = await fetch(`${cfg.baseUrl}/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-version': '2023-08-01',
          'x-client-id': cfg.appId,
          'x-client-secret': cfg.secretKey,
        },
        body: JSON.stringify({
          order_id: orderId,
          order_amount: amount,
          order_currency: 'INR',
          customer_details: {
            customer_id: customerId,
            customer_name: customerName.slice(0, 80),
            customer_email: customerEmail.slice(0, 100),
            customer_phone: '9999999999',
          },
          order_note: orderNote,
        }),
      });

      const cfData = (await cfRes.json().catch(() => ({}))) as {
        cf_order_id?: string | number;
        order_id?: string;
        payment_session_id?: string;
        order_status?: string;
        message?: string;
      };

      if (!cfRes.ok || !cfData.payment_session_id) {
        res.status(cfRes.status >= 400 ? cfRes.status : 502).json({
          ok: false,
          error:
            typeof cfData.message === 'string' && cfData.message.trim()
              ? `Cashfree Order Error: ${cfData.message.trim()}`
              : 'Unable to initialize Cashfree payment order.',
        });
        return;
      }

      res.json({
        ok: true,
        orderId: cfData.order_id || orderId,
        cfOrderId: cfData.cf_order_id ? String(cfData.cf_order_id) : '',
        paymentSessionId: cfData.payment_session_id,
        mode: cfg.mode,
      });
    } catch {
      res.status(502).json({
        ok: false,
        error: 'Unable to reach Cashfree Payment Gateway right now.',
      });
    }
  }
);

app.post(
  '/api/payments/cashfree/verify-order',
  requireFirebaseAuth,
  async (req: FirebaseAuthedRequest, res) => {
    try {
      const cfg = getCashfreePgConfig();
      if (!cfg) {
        res.status(503).json({
          ok: false,
          paid: false,
          error: 'Cashfree Payment Gateway credentials are not configured.',
        });
        return;
      }

      const body = (req.body || {}) as {
        orderId?: string;
        expectPendingOnActive?: boolean;
        isBackgroundPoll?: boolean;
        createdAtMs?: number;
      };
      const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : '';
      if (!/^[A-Za-z0-9_-]{6,64}$/.test(orderId)) {
        res.status(400).json({ ok: false, paid: false, error: 'Invalid Cashfree order ID.' });
        return;
      }

      const orderRes = await fetch(
        `${cfg.baseUrl}/orders/${encodeURIComponent(orderId)}`,
        {
          method: 'GET',
          headers: {
            'x-api-version': '2023-08-01',
            'x-client-id': cfg.appId,
            'x-client-secret': cfg.secretKey,
          },
        }
      );

      const orderData = (await orderRes.json().catch(() => ({}))) as {
        cf_order_id?: string | number;
        order_id?: string;
        order_status?: string;
        message?: string;
      };

      if (!orderRes.ok) {
        res.status(orderRes.status >= 400 ? orderRes.status : 502).json({
          ok: false,
          paid: false,
          error: orderData.message || 'Failed to verify Cashfree order status.',
        });
        return;
      }

      type CashfreePaymentAttempt = {
        cf_payment_id?: string | number;
        payment_status?: string;
        payment_group?: string;
        payment_message?: string;
        payment_time?: string;
      };

      let paymentsList: CashfreePaymentAttempt[] = [];

      try {
        const payRes = await fetch(
          `${cfg.baseUrl}/orders/${encodeURIComponent(orderId)}/payments`,
          {
            method: 'GET',
            headers: {
              'x-api-version': '2023-08-01',
              'x-client-id': cfg.appId,
              'x-client-secret': cfg.secretKey,
            },
          }
        );
        if (payRes.ok) {
          const parsed = (await payRes.json().catch(() => [])) as CashfreePaymentAttempt[];
          if (Array.isArray(parsed)) {
            paymentsList = [...parsed].sort((a, b) => {
              const ta = a.payment_time ? Date.parse(a.payment_time) : 0;
              const tb = b.payment_time ? Date.parse(b.payment_time) : 0;
              return tb - ta;
            });
          }
        }
      } catch {
        // Optional enrichment only
      }

      const orderStatus = String(orderData.order_status || 'ACTIVE').toUpperCase();
      const successItem = paymentsList.find(
        (p) => String(p.payment_status || '').toUpperCase() === 'SUCCESS'
      );
      const pendingItem = paymentsList.find((p) => {
        const st = String(p.payment_status || '').toUpperCase();
        return st === 'PENDING' || st === 'INCOMPLETE';
      });
      const latestItem = paymentsList[0];
      const latestStatus = String(latestItem?.payment_status || '').toUpperCase();

      const cfPaymentId = (successItem || pendingItem || latestItem)?.cf_payment_id
        ? String((successItem || pendingItem || latestItem)!.cf_payment_id)
        : '';
      const paymentGroup =
        (successItem || pendingItem || latestItem)?.payment_group || '';
      const paymentMessage =
        (successItem || pendingItem || latestItem)?.payment_message || '';

      if (orderStatus === 'PAID' || Boolean(successItem)) {
        res.json({
          ok: true,
          paid: true,
          pending: false,
          gatewayStatus: 'SUCCESS',
          mappedStatus: 'completed',
          orderStatus,
          orderId: orderData.order_id || orderId,
          cfOrderId: orderData.cf_order_id ? String(orderData.cf_order_id) : '',
          cfPaymentId,
          paymentGroup,
        });
        return;
      }

      const pollAgeMs =
        typeof body.createdAtMs === 'number' && Number.isFinite(body.createdAtMs)
          ? Math.max(0, Date.now() - body.createdAtMs)
          : 0;
      const keepActivePendingDuringGrace =
        Boolean(body.isBackgroundPoll) &&
        orderStatus === 'ACTIVE' &&
        paymentsList.length === 0 &&
        pollAgeMs < 180_000;

      if (
        Boolean(pendingItem) ||
        (orderStatus === 'ACTIVE' &&
          paymentsList.length === 0 &&
          (Boolean(body.expectPendingOnActive) || keepActivePendingDuringGrace))
      ) {
        res.json({
          ok: true,
          paid: false,
          pending: true,
          gatewayStatus: 'PENDING',
          mappedStatus: 'pending',
          orderStatus,
          orderId: orderData.order_id || orderId,
          cfOrderId: orderData.cf_order_id ? String(orderData.cf_order_id) : '',
          cfPaymentId,
          paymentGroup,
          message:
            paymentMessage ||
            'Payment submitted and pending bank/UPI confirmation.',
        });
        return;
      }

      const isFailedOrderOrAttempt =
        orderStatus === 'EXPIRED' ||
        orderStatus === 'TERMINATED' ||
        orderStatus === 'TERMINATION_REQUESTED' ||
        latestStatus === 'FAILED' ||
        latestStatus === 'VOID' ||
        latestStatus === 'FLAGGED';

      const gatewayStatus = isFailedOrderOrAttempt ? 'FAILED' : 'USER_DROPPED';
      const mappedStatus = isFailedOrderOrAttempt ? 'failed' : 'user_dropped';

      res.status(402).json({
        ok: false,
        paid: false,
        pending: false,
        gatewayStatus,
        mappedStatus,
        orderStatus,
        orderId: orderData.order_id || orderId,
        cfPaymentId,
        paymentGroup,
        error:
          paymentMessage ||
          (gatewayStatus === 'USER_DROPPED'
            ? 'Checkout was closed or dropped before payment completed.'
            : `Cashfree payment failed (${latestStatus || orderStatus}).`),
      });
    } catch {
      res.status(502).json({
        ok: false,
        paid: false,
        error: 'Unable to verify Cashfree payment status right now.',
      });
    }
  }
);

const BB_VERIFY_PLAN_ID = 'BB_VERIFY_MONTHLY_99';
const ONE_MONTH_MS = 30 * 24 * 60 * 60 * 1000;
const RENEWAL_GRACE_MS = 2 * 24 * 60 * 60 * 1000;

type NormalizedSubStatus =
  | 'none'
  | 'INITIALIZED'
  | 'ACTIVE'
  | 'ON_HOLD'
  | 'PAST_DUE'
  | 'PAUSED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'FAILED';

function parseCashfreeTimeMs(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return raw < 10_000_000_000 ? raw * 1000 : Math.round(raw);
  }
  if (typeof raw === 'string' && raw.trim()) {
    const ms = Date.parse(raw.trim());
    if (Number.isFinite(ms) && ms > 0) return ms;
  }
  return 0;
}

function normalizeCashfreeSubStatus(rawStatus: string): NormalizedSubStatus {
  const upper = rawStatus.toUpperCase();
  if (upper === 'ACTIVE') return 'ACTIVE';
  if (upper === 'INITIALIZED' || upper === 'BANK_APPROVAL_PENDING') return 'INITIALIZED';
  if (upper === 'ON_HOLD') return 'ON_HOLD';
  if (upper === 'PAST_DUE') return 'PAST_DUE';
  if (upper === 'PAUSED' || upper === 'CUSTOMER_PAUSED') return 'PAUSED';
  if (upper === 'CANCELLED' || upper === 'CUSTOMER_CANCELLED') return 'CANCELLED';
  if (upper === 'EXPIRED' || upper === 'COMPLETED') return 'EXPIRED';
  if (upper.includes('FAIL')) return 'FAILED';
  return 'FAILED';
}

async function fetchCashfreeSubscriptionSnapshot(
  cfg: NonNullable<ReturnType<typeof getCashfreePgConfig>>,
  subscriptionId: string
) {
  const subRes = await fetch(
    `${cfg.baseUrl}/subscriptions/${encodeURIComponent(subscriptionId)}`,
    {
      method: 'GET',
      headers: {
        'x-api-version': '2025-01-01',
        'x-client-id': cfg.appId,
        'x-client-secret': cfg.secretKey,
      },
    }
  );
  const subData = (await subRes.json().catch(() => ({}))) as {
    subscription_id?: string;
    cf_subscription_id?: string | number;
    subscription_status?: string;
    next_schedule_date?: string;
    subscription_first_charge_time?: string;
    created_at?: string;
    message?: string;
  };

  if (!subRes.ok) {
    return { ok: false as const, status: subRes.status, error: subData.message || 'Unable to inspect Cashfree subscription.' };
  }

  type CfSubPayment = {
    cf_payment_id?: string | number;
    payment_status?: string;
    payment_type?: string;
    payment_initiated_date?: string;
    payment_schedule_date?: string;
    payment_time?: string;
    payment_amount?: number;
    payment_message?: string;
  };

  let payments: CfSubPayment[] = [];
  try {
    const payRes = await fetch(
      `${cfg.baseUrl}/subscriptions/${encodeURIComponent(subscriptionId)}/payments`,
      {
        method: 'GET',
        headers: {
          'x-api-version': '2025-01-01',
          'x-client-id': cfg.appId,
          'x-client-secret': cfg.secretKey,
        },
      }
    );
    if (payRes.ok) {
      const parsed = (await payRes.json().catch(() => [])) as CfSubPayment[] | { payments?: CfSubPayment[] };
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.payments)
          ? parsed.payments
          : [];
      payments = [...list].sort((a, b) => {
        const ta = parseCashfreeTimeMs(a.payment_time || a.payment_initiated_date || a.payment_schedule_date);
        const tb = parseCashfreeTimeMs(b.payment_time || b.payment_initiated_date || b.payment_schedule_date);
        return tb - ta;
      });
    }
  } catch {
    // Payment history enrichment is best-effort
  }

  const rawStatus = String(subData.subscription_status || 'INITIALIZED').toUpperCase();
  const mappedStatus = normalizeCashfreeSubStatus(rawStatus);
  const successPayment = payments.find((p) => {
    const st = String(p.payment_status || '').toUpperCase();
    return st === 'SUCCESS' || st === 'PAID';
  });
  const latestPayment = payments[0];
  const latestPayStatus = String(latestPayment?.payment_status || '').toUpperCase();
  const latestPayFailed =
    latestPayStatus === 'FAILED' ||
    latestPayStatus === 'USER_DROPPED' ||
    latestPayStatus === 'CANCELLED';

  let lastChargedAtMs = successPayment
    ? parseCashfreeTimeMs(
        successPayment.payment_time ||
          successPayment.payment_initiated_date ||
          successPayment.payment_schedule_date
      )
    : 0;
  if (lastChargedAtMs === 0 && rawStatus === 'ACTIVE') {
    lastChargedAtMs =
      parseCashfreeTimeMs(subData.subscription_first_charge_time || subData.created_at) ||
      Date.now();
  }

  const nextScheduleMs = parseCashfreeTimeMs(subData.next_schedule_date);
  const now = Date.now();
  const maxAllowedWindowMs = now + 33 * 24 * 60 * 60 * 1000;

  let paidUntilMs = 0;
  if (lastChargedAtMs > 0) {
    const baseOneMonthMs = lastChargedAtMs + ONE_MONTH_MS;
    paidUntilMs =
      nextScheduleMs > now && nextScheduleMs <= maxAllowedWindowMs
        ? Math.max(baseOneMonthMs, nextScheduleMs)
        : baseOneMonthMs;
    if (paidUntilMs > maxAllowedWindowMs) {
      paidUntilMs = maxAllowedWindowMs;
    }
  }

  let effectiveStatus: NormalizedSubStatus = mappedStatus;
  let isVerifiedActive = false;
  let pending = false;
  let shouldRevokeBadge = false;
  let failureReason = '';

  if (mappedStatus === 'ACTIVE') {
    if (nextScheduleMs > 0 && now > nextScheduleMs + RENEWAL_GRACE_MS) {
      effectiveStatus = 'PAST_DUE';
      isVerifiedActive = false;
      shouldRevokeBadge = true;
      failureReason = 'Monthly ₹99 autopay renewal payment was missed or did not settle.';
    } else if (latestPayFailed && payments.length > 0 && now > paidUntilMs) {
      effectiveStatus = 'PAST_DUE';
      isVerifiedActive = false;
      shouldRevokeBadge = true;
      failureReason =
        latestPayment?.payment_message ||
        'Recurring ₹99 autopay payment failed. Verify badge has been removed.';
    } else {
      effectiveStatus = 'ACTIVE';
      isVerifiedActive = true;
      if (paidUntilMs <= now) {
        paidUntilMs = now + ONE_MONTH_MS;
      }
    }
  } else if (mappedStatus === 'CANCELLED') {
    if (lastChargedAtMs > 0 && paidUntilMs > now) {
      // Cancelled mid-cycle: retain verified access until the already-paid month finishes
      effectiveStatus = 'CANCELLED';
      isVerifiedActive = true;
      shouldRevokeBadge = false;
    } else {
      effectiveStatus = 'EXPIRED';
      isVerifiedActive = false;
      shouldRevokeBadge = true;
      paidUntilMs = 0;
      failureReason = 'Your cancelled ₹99/month subscription period has ended.';
    }
  } else if (mappedStatus === 'INITIALIZED') {
    pending = true;
    isVerifiedActive = false;
    shouldRevokeBadge = false;
  } else {
    isVerifiedActive = false;
    shouldRevokeBadge = true;
    failureReason =
      latestPayment?.payment_message ||
      `Autopay status is ${rawStatus}. Verified badge is inactive until ₹99/month autopay is active.`;
  }

  return {
    ok: true as const,
    subscriptionId: subData.subscription_id || subscriptionId,
    cfSubscriptionId: subData.cf_subscription_id ? String(subData.cf_subscription_id) : '',
    subscriptionStatus: effectiveStatus,
    rawStatus,
    isVerifiedActive,
    pending,
    shouldRevokeBadge,
    nextChargeAtMs: paidUntilMs,
    lastChargedAtMs,
    failureReason,
  };
}

app.post(
  '/api/subscriptions/cashfree/create',
  requireFirebaseAuth,
  async (req: FirebaseAuthedRequest, res) => {
    try {
      const cfg = getCashfreePgConfig();
      if (!cfg) {
        res.status(503).json({
          ok: false,
          gatewayUnconfigured: true,
          error:
            'Cashfree Payment Gateway credentials are not configured yet. Add CASHFREE_PG_APP_ID and CASHFREE_PG_SECRET_KEY in Settings -> Secrets.',
        });
        return;
      }

      const body = (req.body || {}) as {
        customerName?: string;
        customerEmail?: string;
        upiId?: string;
        returnUrl?: string;
      };

      const uid = req.firebaseIdentity?.uid || 'member';
      const rawCustomerName =
        (typeof body.customerName === 'string' && body.customerName.trim()) ||
        'BeepBoop Member';
      const customerName =
        rawCustomerName
          .replace(/[^a-zA-Z ]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 60) || 'BeepBoop Member';
      const customerEmail =
        (req.firebaseIdentity?.email && req.firebaseIdentity.email.includes('@')
          ? req.firebaseIdentity.email
          : typeof body.customerEmail === 'string' && body.customerEmail.includes('@')
            ? body.customerEmail.trim()
            : 'member@beepboop.chat').slice(0, 100);
      const upiId =
        typeof body.upiId === 'string' ? body.upiId.trim().toLowerCase().slice(0, 100) : '';
      if (upiId && !/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/.test(upiId)) {
        res.status(400).json({ ok: false, error: 'Connected UPI ID format is invalid.' });
        return;
      }

      const originHeader =
        typeof req.headers.origin === 'string' && /^https?:\/\//i.test(req.headers.origin)
          ? req.headers.origin
          : '';
      const rawReturnUrl =
        typeof body.returnUrl === 'string' && /^https?:\/\//i.test(body.returnUrl)
          ? body.returnUrl.slice(0, 300)
          : originHeader || 'https://cashfree.com';

      // 1. Ensure the ₹99/month BeepBoop Verified Badge Plan exists
      const planCheckRes = await fetch(
        `${cfg.baseUrl}/plans/${encodeURIComponent(BB_VERIFY_PLAN_ID)}`,
        {
          method: 'GET',
          headers: {
            'x-api-version': '2025-01-01',
            'x-client-id': cfg.appId,
            'x-client-secret': cfg.secretKey,
          },
        }
      );

      if (!planCheckRes.ok && planCheckRes.status !== 409) {
        const planCreateRes = await fetch(`${cfg.baseUrl}/plans`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-version': '2025-01-01',
            'x-client-id': cfg.appId,
            'x-client-secret': cfg.secretKey,
          },
          body: JSON.stringify({
            plan_id: BB_VERIFY_PLAN_ID,
            plan_name: 'BeepBoop Verified Badge Monthly',
            plan_type: 'PERIODIC',
            plan_currency: 'INR',
            plan_recurring_amount: 99,
            plan_max_amount: 99,
            plan_max_cycles: 60,
            plan_intervals: 1,
            plan_interval_type: 'MONTH',
            plan_note: 'BeepBoop Online ECard Verified Badge Rs 99 monthly autopay',
          }),
        });
        if (!planCreateRes.ok && planCreateRes.status !== 409) {
          const planErr = (await planCreateRes.json().catch(() => ({}))) as { message?: string };
          res.status(planCreateRes.status >= 400 ? planCreateRes.status : 502).json({
            ok: false,
            error:
              planErr.message ||
              'Unable to initialize Cashfree Subscriptions monthly plan. Verify Cashfree Subscriptions is enabled.',
          });
          return;
        }
      }

      // 2. Create Cashfree ₹99/month recurring subscription
      const subscriptionId = `BB_SUB_${Date.now().toString(36)}_${crypto
        .randomBytes(4)
        .toString('hex')}_${uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6) || 'u'}`;
      const expiryIso = new Date(Date.now() + 5 * 365 * 24 * 60 * 60 * 1000).toISOString();

      const cfRes = await fetch(`${cfg.baseUrl}/subscriptions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-version': '2025-01-01',
          'x-client-id': cfg.appId,
          'x-client-secret': cfg.secretKey,
        },
        body: JSON.stringify({
          subscription_id: subscriptionId,
          customer_details: {
            customer_name: customerName,
            customer_email: customerEmail,
            customer_phone: '9999999999',
          },
          plan_details: {
            plan_id: BB_VERIFY_PLAN_ID,
          },
          authorization_details: {
            authorization_amount: 99,
            authorization_amount_refund: false,
            payment_methods: ['upi', 'enach', 'card'],
          },
          subscription_meta: {
            return_url: `${rawReturnUrl}${rawReturnUrl.includes('?') ? '&' : '?'}verify_sub_id=${encodeURIComponent(subscriptionId)}`,
            notification_channel: ['EMAIL'],
          },
          subscription_expiry_time: expiryIso,
          subscription_note: 'BeepBoop Verify Badge Rs 99 monthly autopay',
        }),
      });

      const cfData = (await cfRes.json().catch(() => ({}))) as {
        subscription_id?: string;
        cf_subscription_id?: string | number;
        subscription_session_id?: string;
        subs_session_id?: string;
        subscription_status?: string;
        authorisation_details?: { authorization_url?: string };
        authorization_details?: { authorization_url?: string };
        auth_link?: string;
        message?: string;
      };

      const subsSessionId = cfData.subscription_session_id || cfData.subs_session_id || '';
      const authUrl =
        cfData.authorisation_details?.authorization_url ||
        cfData.authorization_details?.authorization_url ||
        cfData.auth_link ||
        '';

      if (!cfRes.ok || (!subsSessionId && !authUrl)) {
        res.status(cfRes.status >= 400 ? cfRes.status : 502).json({
          ok: false,
          error:
            typeof cfData.message === 'string' && cfData.message.trim()
              ? `Cashfree Autopay Error: ${cfData.message.trim()}`
              : 'Unable to initialize Cashfree ₹99/month autopay subscription.',
        });
        return;
      }

      res.json({
        ok: true,
        subscriptionId: cfData.subscription_id || subscriptionId,
        cfSubscriptionId: cfData.cf_subscription_id ? String(cfData.cf_subscription_id) : '',
        subsSessionId,
        authUrl,
        subscriptionStatus: String(cfData.subscription_status || 'INITIALIZED').toUpperCase(),
        mode: cfg.mode,
      });
    } catch {
      res.status(502).json({
        ok: false,
        error: 'Unable to reach Cashfree Subscriptions right now.',
      });
    }
  }
);

app.post(
  '/api/subscriptions/cashfree/verify',
  requireFirebaseAuth,
  async (req: FirebaseAuthedRequest, res) => {
    try {
      const cfg = getCashfreePgConfig();
      if (!cfg) {
        res.status(503).json({
          ok: false,
          isVerifiedActive: false,
          error: 'Cashfree Payment Gateway credentials are not configured.',
        });
        return;
      }

      const body = (req.body || {}) as { subscriptionId?: string };
      const subscriptionId =
        typeof body.subscriptionId === 'string' ? body.subscriptionId.trim() : '';
      if (!/^BB_SUB_[A-Za-z0-9_-]{4,70}$/.test(subscriptionId)) {
        res.status(400).json({ ok: false, isVerifiedActive: false, error: 'Invalid subscription ID.' });
        return;
      }

      const snapshot = await fetchCashfreeSubscriptionSnapshot(cfg, subscriptionId);
      if (!snapshot.ok) {
        res.status(snapshot.status >= 400 ? snapshot.status : 502).json({
          ok: false,
          isVerifiedActive: false,
          error: snapshot.error,
        });
        return;
      }

      res.json(snapshot);
    } catch {
      res.status(502).json({
        ok: false,
        isVerifiedActive: false,
        error: 'Unable to verify Cashfree subscription status right now.',
      });
    }
  }
);

app.post(
  '/api/subscriptions/cashfree/cancel',
  requireFirebaseAuth,
  async (req: FirebaseAuthedRequest, res) => {
    try {
      const cfg = getCashfreePgConfig();
      if (!cfg) {
        res.status(503).json({
          ok: false,
          error: 'Cashfree Payment Gateway credentials are not configured.',
        });
        return;
      }

      const body = (req.body || {}) as { subscriptionId?: string };
      const subscriptionId =
        typeof body.subscriptionId === 'string' ? body.subscriptionId.trim() : '';
      if (!/^BB_SUB_[A-Za-z0-9_-]{4,70}$/.test(subscriptionId)) {
        res.status(400).json({ ok: false, error: 'Invalid subscription ID.' });
        return;
      }

      const manageRes = await fetch(
        `${cfg.baseUrl}/subscriptions/${encodeURIComponent(subscriptionId)}/manage`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-version': '2025-01-01',
            'x-client-id': cfg.appId,
            'x-client-secret': cfg.secretKey,
          },
          body: JSON.stringify({
            subscription_id: subscriptionId,
            action: 'CANCEL',
          }),
        }
      );

      const manageData = (await manageRes.json().catch(() => ({}))) as { message?: string };
      if (!manageRes.ok) {
        res.status(manageRes.status >= 400 ? manageRes.status : 502).json({
          ok: false,
          error: manageData.message || 'Unable to cancel Cashfree autopay mandate.',
        });
        return;
      }

      const snapshot = await fetchCashfreeSubscriptionSnapshot(cfg, subscriptionId);
      if (!snapshot.ok) {
        res.json({
          ok: true,
          subscriptionId,
          subscriptionStatus: 'CANCELLED',
          isVerifiedActive: false,
          keepVerifiedUntilMs: 0,
        });
        return;
      }

      res.json({
        ...snapshot,
        keepVerifiedUntilMs: snapshot.nextChargeAtMs,
        stillVerifiedForPaidPeriod: snapshot.isVerifiedActive,
      });
    } catch {
      res.status(502).json({
        ok: false,
        error: 'Unable to cancel Cashfree autopay right now.',
      });
    }
  }
);

interface LinkPreviewMeta {
  url: string;
  domain: string;
  title?: string;
  description?: string;
  imageUrl?: string;
  siteName?: string;
}

const linkPreviewCache = new Map<
  string,
  { expiresAt: number; data: LinkPreviewMeta }
>();

function isDisallowedIpAddress(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 4) {
    const parts = ip.split('.').map((n) => parseInt(n, 10));
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (version === 6) {
    const lower = ip.toLowerCase();
    if (lower === '::' || lower === '::1') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (lower.startsWith('fe80:') || lower.startsWith('ff')) return true;
    if (lower.startsWith('::ffff:')) {
      const mappedV4 = lower.slice(7);
      if (net.isIPv4(mappedV4)) return isDisallowedIpAddress(mappedV4);
    }
    return false;
  }
  return true;
}

async function assertPublicHttpUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Unsupported protocol.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Credentials in URL are not allowed.');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal'
  ) {
    throw new Error('Restricted hostname.');
  }
  if (net.isIP(host)) {
    throw new Error('Direct IP hosts are not allowed.');
  }
  const records = await dns.lookup(host, { all: true });
  if (!records || records.length === 0) {
    throw new Error('Host could not be resolved.');
  }
  for (const rec of records) {
    if (isDisallowedIpAddress(rec.address)) {
      throw new Error('Target resolves to a private network address.');
    }
  }
  return parsed;
}

function decodeHtmlEntitiesBasic(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : '';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function extractMetaContent(html: string, keys: string[]): string | undefined {
  const metaTagRegex = /<meta\s+[^>]*>/gi;
  const tags = html.match(metaTagRegex) || [];
  for (const tag of tags) {
    const attrMatch = tag.match(/(?:property|name)=["']([^"']+)["']/i);
    if (!attrMatch) continue;
    const attrName = attrMatch[1].trim().toLowerCase();
    if (!keys.includes(attrName)) continue;
    const contentMatch = tag.match(/content=["']([^"']*)["']/i);
    if (contentMatch && contentMatch[1].trim()) {
      return decodeHtmlEntitiesBasic(contentMatch[1]).slice(0, 260);
    }
  }
  return undefined;
}

app.post(
  '/api/link-preview',
  requireFirebaseAuth,
  async (req: FirebaseAuthedRequest, res) => {
    try {
      const body = (req.body || {}) as { url?: string };
      const rawUrl = typeof body.url === 'string' ? body.url.trim().slice(0, 1000) : '';
      if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
        res.status(400).json({ ok: false, error: 'Valid http/https URL required.' });
        return;
      }

      const cached = linkPreviewCache.get(rawUrl);
      if (cached && cached.expiresAt > Date.now()) {
        res.json({ ok: true, preview: cached.data });
        return;
      }

      const validatedUrl = await assertPublicHttpUrl(rawUrl);
      const domain = validatedUrl.hostname.replace(/^www\./, '').toLowerCase();

      const resp = await fetch(validatedUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(3500),
        headers: {
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
          'User-Agent': 'Mozilla/5.0 (compatible; BeepBoopPreview/1.0)',
        },
      });

      const contentType = (resp.headers.get('content-type') || '').toLowerCase();
      let title: string | undefined;
      let description: string | undefined;
      let imageUrl: string | undefined;
      let siteName: string | undefined;

      if (resp.ok && (contentType.includes('text/html') || contentType.includes('xhtml'))) {
        const reader = resp.body?.getReader();
        let html = '';
        if (reader) {
          const decoder = new TextDecoder();
          let bytes = 0;
          while (bytes < 220_000) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) {
              bytes += value.byteLength;
              html += decoder.decode(value, { stream: true });
              if (/<\/head>/i.test(html)) break;
            }
          }
          try {
            await reader.cancel();
          } catch {
            // Ignore stream close
          }
        } else {
          html = (await resp.text()).slice(0, 220_000);
        }

        title =
          extractMetaContent(html, ['og:title', 'twitter:title']) ||
          (() => {
            const tMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
            return tMatch ? decodeHtmlEntitiesBasic(tMatch[1]).slice(0, 180) : undefined;
          })();
        description = extractMetaContent(html, [
          'og:description',
          'twitter:description',
          'description',
        ]);
        siteName = extractMetaContent(html, ['og:site_name', 'application-name']);

        const rawImage = extractMetaContent(html, ['og:image', 'og:image:url', 'twitter:image']);
        if (rawImage) {
          try {
            const resolvedImg = new URL(rawImage, validatedUrl.origin);
            if (resolvedImg.protocol === 'https:' || resolvedImg.protocol === 'http:') {
              imageUrl = resolvedImg.toString().slice(0, 800);
            }
          } catch {
            // Ignore malformed og:image
          }
        }
      }

      const data: LinkPreviewMeta = {
        url: validatedUrl.toString(),
        domain,
        ...(title ? { title } : {}),
        ...(description ? { description } : {}),
        ...(imageUrl ? { imageUrl } : {}),
        ...(siteName ? { siteName } : {}),
      };

      if (linkPreviewCache.size >= 200) {
        const firstKey = linkPreviewCache.keys().next().value;
        if (firstKey) linkPreviewCache.delete(firstKey);
      }
      linkPreviewCache.set(rawUrl, {
        expiresAt: Date.now() + 30 * 60_000,
        data,
      });

      res.json({ ok: true, preview: data });
    } catch {
      res.json({ ok: false });
    }
  }
);

async function startServer() {
  const distDir = path.resolve(__dirname, 'dist');
  const indexHtmlPath = path.join(distDir, 'index.html');
  const hasBuiltDist = fs.existsSync(indexHtmlPath);
  const isProd =
    process.env.npm_lifecycle_event !== 'dev' &&
    (process.env.NODE_ENV === 'production' ||
      process.env.npm_lifecycle_event === 'start' ||
      (process.env.NODE_ENV !== 'development' && hasBuiltDist));

  const httpServer = http.createServer(app);

  if (!isProd) {
    const allowedHosts = ['.run.app', 'localhost', '127.0.0.1'];
    try {
      const appUrlHost = process.env.APP_URL ? new URL(process.env.APP_URL).hostname : '';
      if (appUrlHost && !allowedHosts.includes(appUrlHost)) {
        allowedHosts.push(appUrlHost);
      }
    } catch {
      // Ignore malformed APP_URL
    }

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: false,
        watch: null,
        allowedHosts,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (hasBuiltDist) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(indexHtmlPath);
    });
  } else {
    app.get('*', (_req, res) => {
      res.status(200).send('<!doctype html><html><head><title>BeepBoop</title></head><body>BeepBoop server ready.</body></html>');
    });
  }

  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (req, socket, head) => {
    try {
      const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      if (reqUrl.pathname === '/ws') {
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req);
        });
        return;
      }
      const wsProtocol = String(req.headers['sec-websocket-protocol'] || '')
        .split(',')[0]
        .trim();
      if (wsProtocol === 'vite-hmr' || wsProtocol === 'vite-ping') {
        // Handled by Vite's attached WebSocket listener
        return;
      }
      socket.destroy();
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    let authedMemberId: string | null = null;

    const authTimeout = setTimeout(() => {
      if (!authedMemberId && ws.readyState === WebSocket.OPEN) {
        ws.close(4001, 'Authentication timeout');
      }
    }, 10000);

    ws.on('message', async (rawData) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(rawData.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      if (msg.type === 'auth') {
        const token = typeof msg.token === 'string' ? msg.token.trim() : '';
        const identity = await verifyFirebaseIdToken(token);
        if (!identity) {
          ws.close(4001, 'Unauthorized');
          return;
        }
        const sanitized = sanitizeWsMember(msg.member, identity.uid);
        if (!sanitized) {
          ws.close(4001, 'Member profile mismatch');
          return;
        }

        clearTimeout(authTimeout);
        authedMemberId = identity.uid;
        memberCache.set(identity.uid, sanitized);
        socketToMember.set(ws, identity.uid);
        if (!memberSockets.has(identity.uid)) {
          memberSockets.set(identity.uid, new Set());
        }
        memberSockets.get(identity.uid)!.add(ws);
        lastSeenByMember.set(identity.uid, Date.now());

        ws.send(
          JSON.stringify({
            type: 'sync',
            onlineMemberIds: getOnlineMemberIds(),
            lastSeenByMember: getLastSeenSnapshot(),
            callParticipants: getCallParticipantsList(),
            callStartedAt,
            typingMembers: getTypingMembersList(),
            groupLock: isServerGroupLockedNow()
              ? serverGroupLock
              : {
                  isLocked: false,
                  lockedUntilMs: 0,
                  lockLabel: '',
                  lockReason: '',
                  lockedByName: '',
                },
          })
        );

        broadcastToAll({
          type: 'presence:update',
          onlineMemberIds: getOnlineMemberIds(),
          lastSeenByMember: getLastSeenSnapshot(),
        });
        return;
      }

      if (!authedMemberId) {
        ws.close(4001, 'Unauthorized');
        return;
      }

      const member = memberCache.get(authedMemberId);
      if (!member) return;

      if (msg.type === 'member:refresh') {
        const updated = sanitizeWsMember(msg.member, authedMemberId);
        if (!updated) return;
        memberCache.set(authedMemberId, updated);
        const activeCall = callParticipants.get(authedMemberId);
        if (activeCall) {
          activeCall.fullName = updated.fullName;
          activeCall.roleTitle = updated.roleTitle;
          activeCall.verified = updated.verified;
          if (isWsMemberMutedNow(updated)) {
            activeCall.muted = true;
            activeCall.speaking = false;
          }
          broadcastToAll({
            type: 'call:participants',
            participants: getCallParticipantsList(),
            callStartedAt,
          });
        }
        return;
      }

      if (msg.type === 'member:kicked') {
        if (!member.isFounder && !member.isAdmin && !member.verified) return;
        const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';
        const targetCached = memberCache.get(targetId);
        if (!targetId || targetCached?.isFounder || targetId === member.id) return;

        clearMemberTyping(targetId);
        removeMemberFromCall(
          { id: targetId, fullName: targetCached?.fullName || 'Member' },
          ws
        );
        const sockets = memberSockets.get(targetId);
        if (sockets) {
          for (const targetWs of Array.from(sockets)) {
            if (targetWs.readyState === WebSocket.OPEN) {
              targetWs.close(4002, 'Removed');
            }
            socketToMember.delete(targetWs);
          }
          memberSockets.delete(targetId);
        }
        memberCache.delete(targetId);
        broadcastToAll({
          type: 'presence:update',
          onlineMemberIds: getOnlineMemberIds(),
        });
        return;
      }

      if (msg.type === 'call:mute_member') {
        if (!member.isFounder && !member.isAdmin && !member.verified) return;
        const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';
        const targetCached = memberCache.get(targetId);
        if (!targetId || targetCached?.isFounder || targetId === member.id) return;
        const nextMutedUntil =
          typeof msg.mutedUntil === 'number' && msg.mutedUntil > 0 ? msg.mutedUntil : null;
        if (targetCached) {
          targetCached.isMuted = true;
          targetCached.mutedUntil = nextMutedUntil;
        }
        const activeCall = callParticipants.get(targetId);
        if (activeCall) {
          activeCall.muted = true;
          activeCall.speaking = false;
          broadcastToAll({
            type: 'call:participants',
            participants: getCallParticipantsList(),
            callStartedAt,
          });
        }
        sendToMember(targetId, {
          type: 'call:force_mute',
          mutedUntil: nextMutedUntil,
          muteLabel: typeof msg.muteLabel === 'string' ? msg.muteLabel : undefined,
          reason:
            typeof msg.reason === 'string'
              ? msg.reason
              : 'Muted for call and chat by Community moderation.',
        });
        return;
      }

      if (msg.type === 'call:unmute_member') {
        if (!member.isFounder && !member.isAdmin && !member.verified) return;
        const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';
        if (!targetId || targetId === member.id) return;
        const targetCached = memberCache.get(targetId);
        if (targetCached) {
          targetCached.isMuted = false;
          targetCached.mutedUntil = null;
        }
        const activeCall = callParticipants.get(targetId);
        if (activeCall) {
          activeCall.muted = false;
          broadcastToAll({
            type: 'call:participants',
            participants: getCallParticipantsList(),
            callStartedAt,
          });
        }
        sendToMember(targetId, {
          type: 'call:force_unmute',
          unmutedBy: member.fullName,
        });
        return;
      }

      if (msg.type === 'group:lock_sync') {
        if (!member.isFounder) return;
        const locked = Boolean(msg.isLocked);
        const lockedUntilMs =
          locked && typeof msg.lockedUntilMs === 'number' && Number.isFinite(msg.lockedUntilMs)
            ? Math.max(0, Math.round(msg.lockedUntilMs))
            : 0;
        serverGroupLock = {
          isLocked: locked,
          lockedUntilMs,
          lockLabel: typeof msg.lockLabel === 'string' ? msg.lockLabel.slice(0, 80) : '',
          lockReason: typeof msg.lockReason === 'string' ? msg.lockReason.slice(0, 200) : '',
          lockedByName: member.fullName,
        };
        if (isServerGroupLockedNow()) {
          endCallForEveryone(member, ws);
        }
        broadcastToAll({
          type: 'group:lock',
          ...serverGroupLock,
        });
        return;
      }

      if (msg.type === 'chat:typing') {
        if (isWsMemberMutedNow(member) || isServerGroupLockedNow()) return;
        const isTyping = Boolean(msg.isTyping);
        if (isTyping) {
          const prevTimer = typingTimers.get(member.id);
          if (prevTimer) clearTimeout(prevTimer);

          const alreadyTyping = typingMembers.has(member.id);
          typingMembers.set(member.id, {
            memberId: member.id,
            fullName: member.fullName,
            avatarColor: member.avatarColor,
          });
          typingTimers.set(
            member.id,
            setTimeout(() => {
              if (clearMemberTyping(member.id)) {
                broadcastToAll({
                  type: 'chat:typing',
                  typingMembers: getTypingMembersList(),
                });
              }
            }, 3600)
          );
          if (!alreadyTyping) {
            broadcastToAll({
              type: 'chat:typing',
              typingMembers: getTypingMembersList(),
            });
          }
        } else if (clearMemberTyping(member.id)) {
          broadcastToAll({
            type: 'chat:typing',
            typingMembers: getTypingMembersList(),
          });
        }
        return;
      }

      if (msg.type === 'chat:bot_typing') {
        if (!member.verified && !member.isFounder && !member.isAdmin) return;
        const botId = '__mrbot__';
        if (msg.isTyping) {
          const prevTimer = typingTimers.get(botId);
          if (prevTimer) clearTimeout(prevTimer);
          typingMembers.set(botId, {
            memberId: botId,
            fullName: 'MrBot',
            avatarColor: 'purple',
          });
          typingTimers.set(
            botId,
            setTimeout(() => {
              if (clearMemberTyping(botId)) {
                broadcastToAll({
                  type: 'chat:typing',
                  typingMembers: getTypingMembersList(),
                });
              }
            }, 15000)
          );
          broadcastToAll({
            type: 'chat:typing',
            typingMembers: getTypingMembersList(),
          });
        } else if (clearMemberTyping(botId)) {
          broadcastToAll({
            type: 'chat:typing',
            typingMembers: getTypingMembersList(),
          });
        }
        return;
      }

      if (msg.type === 'call:join') {
        if (isServerGroupLockedNow()) {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                type: 'call:blocked_group_locked',
                message: 'Community chat is currently closed. Voice calls are disabled until reopened.',
              })
            );
          }
          return;
        }
        const isFirstInCall = callParticipants.size === 0;
        if (isFirstInCall) {
          callStartedAt = Date.now();
          callJoinedMemberIds.clear();
        }
        callJoinedMemberIds.add(member.id);

        const forcedMute = isWsMemberMutedNow(member);
        const participant: CallParticipant = {
          memberId: member.id,
          fullName: member.fullName,
          roleTitle: member.roleTitle,
          avatarColor: member.avatarColor,
          isFounder: member.isFounder,
          verified: member.verified,
          muted: forcedMute ? true : Boolean(msg.muted),
          speaking: false,
          noiseGuard: msg.noiseGuard !== false,
          joinedAt: Date.now(),
        };
        callParticipants.set(member.id, participant);
        broadcastToAll({
          type: 'call:participants',
          participants: getCallParticipantsList(),
          callStartedAt,
        });

        if (isFirstInCall) {
          dispatchSingleCallLogPrompt(ws, {
            event: 'started',
            logId: `call_start_${callStartedAt}_${makeId()}`,
            actorName: member.fullName,
          });
          sendCallRingToMembers(member);
        }
        return;
      }

      if (msg.type === 'call:ping') {
        if (!callParticipants.has(member.id)) return;
        const targetMemberId =
          typeof msg.targetMemberId === 'string' ? msg.targetMemberId : undefined;
        sendCallRingToMembers(member, targetMemberId);
        return;
      }

      if (msg.type === 'call:leave') {
        removeMemberFromCall(member, ws);
        return;
      }

      if (msg.type === 'call:end_all') {
        if (!member.isFounder) return;
        endCallForEveryone(member, ws);
        return;
      }

      if (msg.type === 'call:state') {
        const current = callParticipants.get(member.id);
        if (!current) return;
        const forcedMute = isWsMemberMutedNow(member);
        if (forcedMute) {
          current.muted = true;
          current.speaking = false;
        } else {
          if (typeof msg.muted === 'boolean') current.muted = msg.muted;
          if (typeof msg.speaking === 'boolean') current.speaking = msg.speaking;
        }
        if (typeof msg.noiseGuard === 'boolean') current.noiseGuard = msg.noiseGuard;
        broadcastToAll({
          type: 'call:participants',
          participants: getCallParticipantsList(),
          callStartedAt,
        });
        return;
      }

      if (msg.type === 'call:signal') {
        const toMemberId = typeof msg.toMemberId === 'string' ? msg.toMemberId : '';
        if (!toMemberId || !callParticipants.has(toMemberId)) return;
        sendToMember(toMemberId, {
          type: 'call:signal',
          fromMemberId: member.id,
          signal: msg.signal,
        });
        return;
      }

      // ---------------------------------------------------------------------
      // Personal 1-on-1 DM Real-Time Signaling (Typing, Receipts, Game VS, Audio/Video Calls)
      // ---------------------------------------------------------------------
      if (msg.type === 'dm:typing') {
        const toMemberId = typeof msg.toMemberId === 'string' ? msg.toMemberId : '';
        const threadId = typeof msg.threadId === 'string' ? msg.threadId : '';
        if (!toMemberId || !threadId || toMemberId === member.id) return;
        sendToMember(toMemberId, {
          type: 'dm:typing',
          threadId,
          fromMemberId: member.id,
          fullName: member.fullName,
          isTyping: Boolean(msg.isTyping),
        });
        return;
      }

      if (msg.type === 'dm:seen' || msg.type === 'dm:delivered' || msg.type === 'dm:message:notify') {
        const toMemberId = typeof msg.toMemberId === 'string' ? msg.toMemberId : '';
        const threadId = typeof msg.threadId === 'string' ? msg.threadId : '';
        if (!toMemberId || !threadId || toMemberId === member.id) return;
        sendToMember(toMemberId, {
          type: msg.type,
          threadId,
          fromMemberId: member.id,
          messageId: typeof msg.messageId === 'string' ? msg.messageId : undefined,
          lastReadAtMs: typeof msg.lastReadAtMs === 'number' ? msg.lastReadAtMs : Date.now(),
        });
        return;
      }

      if (msg.type === 'dm:gamevs:sync') {
        const toMemberId = typeof msg.toMemberId === 'string' ? msg.toMemberId : '';
        const threadId = typeof msg.threadId === 'string' ? msg.threadId : '';
        const matchId = typeof msg.matchId === 'string' ? msg.matchId : '';
        if (!toMemberId || !threadId || !matchId || toMemberId === member.id) return;
        sendToMember(toMemberId, {
          type: 'dm:gamevs:sync',
          threadId,
          matchId,
          fromMemberId: member.id,
          fromMemberName: member.fullName,
          score: typeof msg.score === 'number' && Number.isFinite(msg.score) ? Math.max(0, Math.round(msg.score)) : 0,
          coinsDelta: typeof msg.coinsDelta === 'number' && Number.isFinite(msg.coinsDelta) ? Math.max(0, Math.round(msg.coinsDelta)) : 0,
          finished: Boolean(msg.finished),
        });
        return;
      }

      if (msg.type === 'dm:call:invite') {
        const toMemberId = typeof msg.toMemberId === 'string' ? msg.toMemberId : '';
        const threadId = typeof msg.threadId === 'string' ? msg.threadId : '';
        const callId = typeof msg.callId === 'string' ? msg.callId : '';
        const mode = msg.mode === 'video' ? 'video' : 'audio';
        if (!toMemberId || !threadId || !callId || toMemberId === member.id) return;
        const peerSockets = memberSockets.get(toMemberId);
        const peerOnline = Boolean(peerSockets && peerSockets.size > 0);
        if (peerOnline) {
          sendToMember(toMemberId, {
            type: 'dm:call:invite',
            callId,
            threadId,
            fromMemberId: member.id,
            fromMemberName: member.fullName,
            fromAvatarColor: member.avatarColor,
            mode,
            startedAt: Date.now(),
          });
        }
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: 'dm:call:peer_status',
              callId,
              toMemberId,
              online: peerOnline,
            })
          );
        }
        return;
      }

      if (
        msg.type === 'dm:call:accept' ||
        msg.type === 'dm:call:decline' ||
        msg.type === 'dm:call:end' ||
        msg.type === 'dm:call:state' ||
        msg.type === 'dm:call:signal'
      ) {
        const toMemberId = typeof msg.toMemberId === 'string' ? msg.toMemberId : '';
        const callId = typeof msg.callId === 'string' ? msg.callId : '';
        if (!toMemberId || !callId || toMemberId === member.id) return;
        sendToMember(toMemberId, {
          ...msg,
          fromMemberId: member.id,
          fromMemberName: member.fullName,
        });
        return;
      }
    });

    ws.on('close', () => {
      clearTimeout(authTimeout);
      const memberId = socketToMember.get(ws);
      socketToMember.delete(ws);
      if (!memberId) return;

      const set = memberSockets.get(memberId);
      if (set) {
        set.delete(ws);
        if (set.size === 0) {
          memberSockets.delete(memberId);
          lastSeenByMember.set(memberId, Date.now());
          if (clearMemberTyping(memberId)) {
            broadcastToAll({
              type: 'chat:typing',
              typingMembers: getTypingMembersList(),
            });
          }
          const closedMember = memberCache.get(memberId);
          removeMemberFromCall(
            closedMember || { id: memberId, fullName: 'Member' },
            null
          );
          broadcastToAll({
            type: 'presence:update',
            onlineMemberIds: getOnlineMemberIds(),
            lastSeenByMember: getLastSeenSnapshot(),
          });
        }
      }
    });
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`BeepBoop Community Chat server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
