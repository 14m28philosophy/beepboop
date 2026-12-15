import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Swords, Trophy } from 'lucide-react';
import type { GameVsBattleData, MemberProfile } from '../types/chat';
import { getFirstLetter } from '../data/communityProfiles';

interface GameVsModalProps {
  battle: GameVsBattleData;
  currentMember: MemberProfile;
  peerMember: MemberProfile;
  userEmail?: string;
  onSyncScore: (score: number, coinsDelta: number, finished: boolean) => void;
  onClose: () => void;
}

const GAME_WORLD_ORIGIN = 'https://14m28gameworld.ai.studio';

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function parseIncomingData(raw: unknown): Record<string, unknown> | null {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed.startsWith('{')) return null;
    try {
      return asRecord(JSON.parse(trimmed));
    } catch {
      return null;
    }
  }
  return asRecord(raw);
}

function parseNumber(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
    return Math.min(100_000_000, Math.round(val));
  }
  if (typeof val === 'string') {
    const cleaned = val.trim().replace(/,/g, '');
    if (/^\d+(\.\d+)?$/.test(cleaned)) {
      const n = Math.round(Number(cleaned));
      if (Number.isFinite(n) && n >= 0) return Math.min(100_000_000, n);
    }
  }
  return null;
}

function collectContainers(data: Record<string, unknown>): Record<string, unknown>[] {
  const keys = ['payload', 'state', 'data', 'wallet', 'stats', 'user', 'profile', 'player', 'meta', 'detail'];
  const list: Record<string, unknown>[] = [data];
  for (const key of keys) {
    const rec = asRecord(data[key]);
    if (rec) list.push(rec);
  }
  return list;
}

function extractCoins(data: Record<string, unknown>): number | null {
  const containers = collectContainers(data);
  for (const key of ['coins', 'coinBalance', 'totalCoins', 'goldCoins', 'gameCoins', 'neonCoins', 'currentCoins']) {
    for (const c of containers) {
      if (key in c) {
        const parsed = parseNumber(c[key]);
        if (parsed !== null) return parsed;
      }
    }
  }
  return null;
}

function extractMatchScore(data: Record<string, unknown>): number | null {
  const containers = collectContainers(data);
  for (const key of ['score', 'matchScore', 'points', 'highScore', 'currentScore', 'bestScore']) {
    for (const c of containers) {
      if (key in c) {
        const parsed = parseNumber(c[key]);
        if (parsed !== null) return parsed;
      }
    }
  }
  return null;
}

export const GameVsModal: React.FC<GameVsModalProps> = ({
  battle,
  currentMember,
  peerMember,
  userEmail,
  onSyncScore,
  onClose,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const initialCoinsRef = useRef<number | null>(null);
  const lastReportedScoreRef = useRef<number>(
    currentMember.id === battle.challengerId ? battle.challengerScore : battle.opponentScore
  );
  const lastCoinsDeltaRef = useRef<number>(0);
  const [liveScore, setLiveScore] = useState<number>(lastReportedScoreRef.current);

  const resolvedEmail = (userEmail || currentMember.email || '').trim();
  const httpPhotoUrl =
    currentMember.avatarUrl && /^https?:\/\//i.test(currentMember.avatarUrl)
      ? currentMember.avatarUrl
      : '';

  const gameUrl = useMemo(() => {
    const params = new URLSearchParams();
    params.set('uid', currentMember.id);
    if (resolvedEmail) {
      params.set('email', resolvedEmail);
      params.set('userEmail', resolvedEmail);
      params.set('sso_email', resolvedEmail);
    }
    params.set('displayName', currentMember.fullName);
    params.set('name', currentMember.fullName);
    if (httpPhotoUrl) params.set('photoURL', httpPhotoUrl);
    params.set('integrated', '1');
    params.set('dismissUpdate', '1');
    params.set('autoLogin', '1');
    params.set('vsMatchId', battle.matchId);
    params.set('vsOpponentName', peerMember.fullName);
    return `${GAME_WORLD_ORIGIN}?${params.toString()}`;
  }, [battle.matchId, currentMember.fullName, currentMember.id, httpPhotoUrl, peerMember.fullName, resolvedEmail]);

  const postAuthSync = useCallback(() => {
    const targetWindow = iframeRef.current?.contentWindow;
    if (!targetWindow) return;
    try {
      targetWindow.postMessage(
        {
          type: '14M28_AUTH_SYNC',
          host: 'beepboop',
          vsMatchId: battle.matchId,
          user: {
            uid: currentMember.id,
            email: resolvedEmail,
            displayName: currentMember.fullName,
            ...(httpPhotoUrl ? { photoURL: httpPhotoUrl } : {}),
            currentBadgeId: currentMember.gameBadgeId || '',
            currentCoins: currentMember.gameCoins ?? 0,
          },
        },
        GAME_WORLD_ORIGIN
      );
      targetWindow.postMessage({ type: '14M28_REQUEST_STATE' }, GAME_WORLD_ORIGIN);
    } catch {
      // Ignore cross-origin timing error
    }
  }, [battle.matchId, currentMember.fullName, currentMember.gameBadgeId, currentMember.gameCoins, currentMember.id, httpPhotoUrl, resolvedEmail]);

  const requestStateSync = useCallback(() => {
    const targetWindow = iframeRef.current?.contentWindow;
    if (!targetWindow) return;
    try {
      targetWindow.postMessage({ type: '14M28_REQUEST_STATE' }, GAME_WORLD_ORIGIN);
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== GAME_WORLD_ORIGIN) return;
      const data = parseIncomingData(event.data);
      if (!data) return;
      const msgType = typeof data.type === 'string' ? data.type.toUpperCase() : '';
      if (msgType === '14M28_READY' || msgType === 'REQUEST_AUTH_SYNC') {
        postAuthSync();
      }

      const reportedScore = extractMatchScore(data);
      const parsedCoins = extractCoins(data);
      if (parsedCoins !== null) {
        if (initialCoinsRef.current === null && parsedCoins > 0) {
          initialCoinsRef.current = parsedCoins;
        }
        if (initialCoinsRef.current !== null && parsedCoins > initialCoinsRef.current) {
          lastCoinsDeltaRef.current = Math.max(
            lastCoinsDeltaRef.current,
            parsedCoins - initialCoinsRef.current
          );
        }
      }

      const derivedScore = Math.max(
        reportedScore ?? 0,
        lastCoinsDeltaRef.current * 10
      );
      if (derivedScore > lastReportedScoreRef.current) {
        lastReportedScoreRef.current = derivedScore;
        setLiveScore(derivedScore);
        onSyncScore(derivedScore, lastCoinsDeltaRef.current, false);
      }

      if (
        msgType === '14M28_RETURN_TO_HOST' ||
        msgType === 'RETURN_TO_HOST' ||
        msgType === 'BACK_TO_CHAT' ||
        msgType === '14M28_BACK_TO_CHAT'
      ) {
        onSyncScore(lastReportedScoreRef.current, lastCoinsDeltaRef.current, true);
        onClose();
      }
    };

    window.addEventListener('message', onMessage);
    const poll = window.setInterval(requestStateSync, 1400);
    return () => {
      window.removeEventListener('message', onMessage);
      window.clearInterval(poll);
    };
  }, [onClose, onSyncScore, postAuthSync, requestStateSync]);

  const isChallenger = currentMember.id === battle.challengerId;
  const peerScore = isChallenger ? battle.opponentScore : battle.challengerScore;

  return (
    <div className="fixed inset-0 z-[72] flex flex-col bg-[#120624] text-white">
      {/* Neon VS Arena HUD */}
      <header className="px-3 sm:px-5 py-2.5 border-b border-fuchsia-400/25 bg-[#190933]/95 backdrop-blur-xl flex items-center justify-between gap-3 shrink-0">
        <button
          type="button"
          onClick={() => {
            onSyncScore(lastReportedScoreRef.current, lastCoinsDeltaRef.current, false);
            onClose();
          }}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/18 text-xs font-semibold transition-colors cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="hidden sm:inline">Back to Chat</span>
        </button>

        {/* Live VS Scoreboard */}
        <div className="flex items-center gap-2 sm:gap-4 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="w-7 h-7 rounded-full overflow-hidden ring-2 ring-cyan-400 bg-purple-700 flex items-center justify-center text-[11px] font-bold shrink-0">
              {currentMember.avatarUrl ? (
                <img
                  src={currentMember.avatarUrl}
                  alt={currentMember.fullName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                getFirstLetter(currentMember.fullName)
              )}
            </div>
            <div className="leading-tight min-w-0">
              <div className="text-[10px] text-cyan-300 font-bold truncate max-w-[75px] sm:max-w-[110px]">
                {currentMember.fullName}
              </div>
              <div className="font-mono text-xs font-black tabular-nums">
                {Math.max(
                  liveScore,
                  isChallenger ? battle.challengerScore : battle.opponentScore
                ).toLocaleString()}
              </div>
            </div>
          </div>

          <Swords className="w-4 h-4 text-fuchsia-300 shrink-0" />

          <div className="flex items-center gap-1.5 min-w-0">
            <div className="leading-tight text-right min-w-0">
              <div className="text-[10px] text-fuchsia-300 font-bold truncate max-w-[75px] sm:max-w-[110px]">
                {peerMember.fullName}
              </div>
              <div className="font-mono text-xs font-black tabular-nums">
                {peerScore.toLocaleString()}
              </div>
            </div>
            <div className="w-7 h-7 rounded-full overflow-hidden ring-2 ring-fuchsia-400 bg-purple-700 flex items-center justify-center text-[11px] font-bold shrink-0">
              {peerMember.avatarUrl ? (
                <img
                  src={peerMember.avatarUrl}
                  alt={peerMember.fullName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                getFirstLetter(peerMember.fullName)
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onSyncScore(lastReportedScoreRef.current, lastCoinsDeltaRef.current, true);
            onClose();
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-fuchsia-600 hover:brightness-110 text-white text-xs font-bold shadow-md transition-all cursor-pointer shrink-0"
        >
          <Trophy className="w-3.5 h-3.5" />
          <span>Finish &amp; Submit</span>
        </button>
      </header>

      <iframe
        ref={iframeRef}
        src={gameUrl}
        title="14M28 Neon World VS Battle"
        onLoad={() => {
          postAuthSync();
          window.setTimeout(postAuthSync, 400);
        }}
        className="w-full flex-1 min-h-0 border-0 block bg-[#120624]"
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"
        allow="camera; microphone; fullscreen; autoplay"
      />
    </div>
  );
};
