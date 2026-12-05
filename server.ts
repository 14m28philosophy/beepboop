import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import http from 'http';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { Content, FunctionDeclaration, Part } from '@google/genai';
import type {
  AvatarColorId,
  BotChartData,
  BotChartPoint,
  CallParticipant,
  MemberProfile,
  MrBotAction,
  MrBotMemberActionKind,
  TypingMember,
} from './src/types/chat';
import {
  resolveIndianBank,
  validateBankNameLocal,
  validateHolderNameLocal,
  validateUpiIdLocal,
} from './src/data/indianBanks';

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
  const key = process.env.OPENROUTER_API_KEY?.trim();
  if (!key || key === 'MY_OPENROUTER_API_KEY') return null;
  return key;
}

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
    appStructureAndFeatures: string[];
  };
  memberStats: MemberChatStat[];
  dailyMessageCounts: Array<{ date: string; messageCount: number }>;
  recentConversation: RecentConversationEntry[];
  callLogHistory?: CallLogHistoryEntry[];
  pinnedMessagesSummary?: PinnedMessageSummary[];
}

function redactSensitiveBotOutput(raw: string): string {
  let clean = raw;
  clean = clean.replace(/\bBB-[A-Z0-9]{2,8}-[A-Z0-9]{2,8}\b/gi, '[PROTECTED]');
  clean = clean.replace(/\b(?:GEMINI_API_KEY|OPENROUTER_API_KEY)\b/gi, '[PROTECTED]');
  clean = clean.replace(/\b[a-f0-9]{32,}\b/gi, '[PROTECTED]');
  return clean;
}

function buildDeterministicMrBotFallback(
  queryText: string,
  snapshot: CommunityAnalyticsSnapshot
): { reply: string; chart?: BotChartData } {
  const lower = queryText.toLowerCase();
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
    'Attach a visual interactive chart card when the user asks for community stats, comparisons, rankings, or daily activity trends.',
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
      chartType: {
        type: Type.STRING,
        description: 'Chart type: `bar`, `donut`, or `line`.',
      },
      unitLabel: {
        type: Type.STRING,
        description: 'Unit label such as "messages", "words", or "voice notes".',
      },
      dataPoints: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            label: { type: Type.STRING },
            value: { type: Type.NUMBER },
            detail: { type: Type.STRING },
          },
          required: ['label', 'value'],
        },
        description: 'Exact numeric data points strictly grounded in the live snapshot.',
      },
    },
    required: ['title', 'chartType', 'dataPoints'],
  },
};

const MRBOT_FUNCTION_DECLARATIONS: FunctionDeclaration[] = [
  deleteMessagesTool,
  moderateMemberTool,
  createAnalyticsChartTool,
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
  queuedActions: MrBotAction[];
  demotedAdminIds: Set<string>;
  chart?: BotChartData;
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

  if (name === 'create_analytics_chart') {
    const rawPoints = Array.isArray(args.dataPoints) ? args.dataPoints : [];
    const safeType: BotChartData['type'] =
      args.chartType === 'donut' || args.chartType === 'line'
        ? args.chartType
        : 'bar';

    const cleanPoints: BotChartPoint[] = [];
    for (const pt of rawPoints.slice(0, 16)) {
      if (!pt || typeof pt !== 'object') continue;
      const item = pt as { label?: unknown; value?: unknown; detail?: unknown };
      if (typeof item.label !== 'string' || !item.label.trim()) continue;
      const val =
        typeof item.value === 'number' && Number.isFinite(item.value)
          ? Math.max(0, Math.round(item.value * 100) / 100)
          : 0;
      cleanPoints.push({
        label: redactSensitiveBotOutput(item.label.trim().slice(0, 60)),
        value: val,
        detail:
          typeof item.detail === 'string' && item.detail.trim()
            ? redactSensitiveBotOutput(item.detail.trim().slice(0, 80))
            : undefined,
      });
    }

    if (cleanPoints.length === 0) {
      return { ok: false, error: 'Chart requires at least one valid dataPoint.' };
    }

    const chart: BotChartData = {
      title: redactSensitiveBotOutput(
        (typeof args.title === 'string' ? args.title : 'Community Activity Chart')
          .trim()
          .slice(0, 80)
      ),
      subtitle:
        typeof args.subtitle === 'string' && args.subtitle.trim()
          ? redactSensitiveBotOutput(args.subtitle.trim().slice(0, 100))
          : undefined,
      type: safeType,
      unitLabel:
        typeof args.unitLabel === 'string' && args.unitLabel.trim()
          ? redactSensitiveBotOutput(args.unitLabel.trim().slice(0, 32))
          : undefined,
      data: cleanPoints,
    };

    ctx.chart = chart;
    return { ok: true, attachedChartTitle: chart.title };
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
          chartType: {
            type: 'string',
            enum: ['bar', 'donut', 'line'],
            description: 'Chart type: `bar`, `donut`, or `line`.',
          },
          unitLabel: { type: 'string', description: 'Unit label such as "messages" or "words".' },
          dataPoints: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                label: { type: 'string' },
                value: { type: 'number' },
                detail: { type: 'string' },
              },
              required: ['label', 'value'],
            },
          },
        },
        required: ['title', 'chartType', 'dataPoints'],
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

  for (let round = 0; round < 4; round++) {
    const upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openRouterKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.APP_URL || 'http://localhost:3000',
        'X-Title': 'BeepBoop Community Chat',
      },
      body: JSON.stringify({
        model,
        messages,
        tools: OPENROUTER_MRBOT_TOOLS,
        tool_choice: 'auto',
      }),
    });

    if (!upstream.ok) {
      throw new Error(`OpenRouter request failed with status ${upstream.status}`);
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
  replyTarget?: MrBotReplyTarget
): Promise<{ reply: string; chart?: BotChartData; actions?: MrBotAction[] }> {
  const openRouterKey = getOpenRouterKey();
  const geminiClient = getGeminiClient();

  if (!openRouterKey && !geminiClient) {
    if (audioClips.length > 0) {
      throw new Error(
        'Voice transcription requires an AI API key configured on the server.'
      );
    }
    return buildDeterministicMrBotFallback(queryText, snapshot);
  }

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
   - \`create_analytics_chart\`: Use ONLY when the user asks for stats visuals, rankings, comparisons, or activity graphs/charts.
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
8. VOICE MESSAGES: If audio or \`voiceTranscripts\` are provided, listen carefully in any language and respond naturally in that same vibe.`;

  const effectiveQuestion =
    queryText.trim() ||
    (hasAudio
      ? 'The requester sent a voice message directly to @MrBot. Listen to the attached audio / voiceTranscripts and respond naturally in their language.'
      : 'Hey MrBot, what is going on in the community right now?');

  const userPayload = JSON.stringify({
    requester,
    messageFromRequester: effectiveQuestion,
    ...(replyTarget ? { replyTarget } : {}),
    ...(hasAudio ? { voiceTranscripts } : {}),
    liveCommunitySnapshot: snapshot,
  });

  const ctx: MrBotExecutionContext = {
    requester,
    snapshot,
    replyTarget,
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
      if (openRouterReply || ctx.queuedActions.length > 0 || ctx.chart) {
        const fallbackText =
          ctx.queuedActions.length > 0
            ? 'Done! Ho gaya.'
            : ctx.chart
              ? `Ye raha "${ctx.chart.title}".`
              : buildDeterministicMrBotFallback(effectiveQuestion, snapshot).reply;
        return {
          reply: redactSensitiveBotOutput(openRouterReply || fallbackText),
          ...(ctx.chart ? { chart: ctx.chart } : {}),
          ...(ctx.queuedActions.length > 0 ? { actions: ctx.queuedActions } : {}),
        };
      }
    } catch (orErr) {
      console.warn('[MrBot] OpenRouter generation failed, falling back:', orErr);
      ctx.queuedActions = [];
      ctx.chart = undefined;
    }
  }

  if (!geminiClient) {
    return buildDeterministicMrBotFallback(effectiveQuestion, snapshot);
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
    if (!rawText && ctx.queuedActions.length === 0 && !ctx.chart) {
      if (hasAudio) {
        throw new Error('AI returned an empty response while processing your voice message.');
      }
      return buildDeterministicMrBotFallback(effectiveQuestion, snapshot);
    }

    const fallbackText =
      ctx.queuedActions.length > 0
        ? 'Done! Ho gaya.'
        : ctx.chart
          ? `Ye raha "${ctx.chart.title}".`
          : buildDeterministicMrBotFallback(effectiveQuestion, snapshot).reply;

    const reply = redactSensitiveBotOutput(rawText || fallbackText);

    return {
      reply,
      ...(ctx.chart ? { chart: ctx.chart } : {}),
      ...(ctx.queuedActions.length > 0 ? { actions: ctx.queuedActions } : {}),
    };
  } catch (err) {
    console.warn('[MrBot] Gemini generation failed:', err);
    if (hasAudio) {
      throw err;
    }
    return buildDeterministicMrBotFallback(effectiveQuestion, snapshot);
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
    hasGemini: Boolean(getGeminiClient()),
  });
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

    const fallbackSnapshot: CommunityAnalyticsSnapshot = {
      generatedAt: new Date().toISOString(),
      appOverview: {
        appName: 'BeepBoop',
        totalMembers: 0,
        verifiedMembersCount: 0,
        unverifiedMembersCount: 0,
        onlineMembersCount: getOnlineMemberIds().length,
        onlineMemberNames: [],
        mutedMembersCount: 0,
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
      replyTarget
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

      // Ask OpenRouter to verify Indian bank short forms, holder plausibility, and UPI coherence
      const openRouterKey = getOpenRouterKey();
      if (openRouterKey && accountHolderName && upiId && bankName) {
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
                    'You are an Indian UPI & Banking verification engine. Validate whether the given Account Holder Name looks like a real human/entity name (not gibberish/dummy), whether the UPI ID has a valid Indian VPA syntax and PSP handle, and whether the Bank Name (including Indian short forms like SBI, HDFC, ICICI, JK, JKB, PNB, BOB, IPPB, etc.) refers to a legitimate bank in India. Return JSON ONLY: {"holderValid": boolean, "upiValid": boolean, "bankValid": boolean, "canonicalBankName": string, "reason": string}.',
                },
                {
                  role: 'user',
                  content: JSON.stringify({
                    accountHolderName,
                    upiId,
                    bankName,
                    ifscCode,
                    preferredApp,
                    otherUpiApp,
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
                holderValid?: boolean;
                upiValid?: boolean;
                bankValid?: boolean;
                canonicalBankName?: string;
                reason?: string;
              };
              if (parsed.holderValid === false) {
                aiHolderValid = false;
                if (!reason && parsed.reason) reason = parsed.reason;
              }
              if (parsed.upiValid === false) {
                aiUpiValid = false;
                if (!reason && parsed.reason) reason = parsed.reason;
              }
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
                } else if (!bankCheck.resolvedBank && parsed.canonicalBankName.trim().length >= 3) {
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
      !normDbHolder || !normSubHolder || normSubHolder === normDbHolder || normSubHolder.includes(normDbHolder) || normDbHolder.includes(normSubHolder);

    const normSubUpi = normalizeCompareText(submittedUpi);
    const normDbUpi = normalizeCompareText(dbUpi);
    const upiMatch =
      !normDbUpi || !normSubUpi || normSubUpi === normDbUpi || normSubUpi.includes(normDbUpi) || normDbUpi.includes(normSubUpi);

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

async function startServer() {
  const distDir = path.resolve(__dirname, 'dist');
  const indexHtmlPath = path.join(distDir, 'index.html');
  const hasBuiltDist = fs.existsSync(indexHtmlPath);
  const isProd =
    process.env.NODE_ENV === 'production' ||
    process.env.npm_lifecycle_event === 'start' ||
    (process.env.NODE_ENV !== 'development' && hasBuiltDist);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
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

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (req, socket, head) => {
    try {
      const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      if (reqUrl.pathname === '/ws') {
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req);
        });
      } else {
        socket.destroy();
      }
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

        ws.send(
          JSON.stringify({
            type: 'sync',
            onlineMemberIds: getOnlineMemberIds(),
            callParticipants: getCallParticipantsList(),
            callStartedAt,
            typingMembers: getTypingMembersList(),
          })
        );

        broadcastToAll({
          type: 'presence:update',
          onlineMemberIds: getOnlineMemberIds(),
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

      if (msg.type === 'chat:typing') {
        if (isWsMemberMutedNow(member)) return;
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
