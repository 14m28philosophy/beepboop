import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { resolveGameBadgeId } from '../data/gameBadges';
import { MemberProfile } from '../types/chat';
import { PoweredByEcoFooter } from './PoweredByEcoFooter';

interface GameWorldModalProps {
  member: MemberProfile;
  userEmail?: string;
  onBackToChat: () => void;
  onUpdateGameBadge?: (badgeId: string) => void;
  onUpdateGameCoins?: (coins: number) => void;
}

const GAME_WORLD_ORIGIN = 'https://14m28gameworld.ai.studio';

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function parseIncomingMessageData(raw: unknown): Record<string, unknown> | null {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed.startsWith('{')) return null;
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      return asRecord(parsed);
    } catch {
      return null;
    }
  }
  return asRecord(raw);
}

function collectContainers(data: Record<string, unknown>): Record<string, unknown>[] {
  const nestedKeys = [
    'payload',
    'state',
    'data',
    'wallet',
    'stats',
    'user',
    'profile',
    'player',
    'vault',
    'account',
    'inventory',
    'meta',
    'detail',
  ];
  const list: Record<string, unknown>[] = [data];
  for (const key of nestedKeys) {
    const rec = asRecord(data[key]);
    if (rec) {
      list.push(rec);
      for (const subKey of ['state', 'wallet', 'user', 'profile', 'account']) {
        const inner = asRecord(rec[subKey]);
        if (inner) list.push(inner);
      }
    }
  }
  return list;
}

function parseNumericCoinValue(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
    return Math.min(100_000_000, Math.round(val));
  }
  if (typeof val === 'string') {
    const cleaned = val.trim().replace(/,/g, '');
    if (/^\d+(\.\d+)?$/.test(cleaned)) {
      const parsed = Math.round(Number(cleaned));
      if (Number.isFinite(parsed) && parsed >= 0) {
        return Math.min(100_000_000, parsed);
      }
    }
  }
  return null;
}

function extractCoinsValue(data: Record<string, unknown>): number | null {
  const containers = collectContainers(data);
  const explicitCoinKeys = [
    'coins',
    'coinBalance',
    'totalCoins',
    'goldCoins',
    'gameCoins',
    'neonCoins',
    'userCoins',
    'coinsCount',
    'currentCoins',
  ];
  // Check explicit coin keys across all containers before falling back to generic balance/points
  for (const key of explicitCoinKeys) {
    for (const container of containers) {
      if (!(key in container)) continue;
      const parsed = parseNumericCoinValue(container[key]);
      if (parsed !== null) return parsed;
    }
  }
  for (const key of ['balance', 'points']) {
    for (const container of containers) {
      if (!(key in container)) continue;
      const parsed = parseNumericCoinValue(container[key]);
      if (parsed !== null) return parsed;
    }
  }
  return null;
}

function extractBadgeCandidate(data: Record<string, unknown>): { found: boolean; value: unknown } {
  const containers = collectContainers(data);
  const badgeKeys = [
    'badgeId',
    'equippedBadge',
    'equippedBadgeId',
    'activeBadge',
    'activeBadgeId',
    'selectedBadge',
    'selectedBadgeId',
    'equipped',
    'gameBadgeId',
    'badge',
  ];
  for (const container of containers) {
    for (const key of badgeKeys) {
      if (!(key in container)) continue;
      const raw = container[key];
      if (raw === '' || raw === null) {
        return { found: true, value: '' };
      }
      if (typeof raw === 'string') {
        return { found: true, value: raw };
      }
      const badgeObj = asRecord(raw);
      if (badgeObj) {
        const innerId = badgeObj.id ?? badgeObj.badgeId ?? badgeObj.name ?? badgeObj.titleTag;
        if (innerId !== undefined) {
          return { found: true, value: innerId };
        }
      }
    }
  }
  return { found: false, value: undefined };
}

export const GameWorldModal: React.FC<GameWorldModalProps> = ({
  member,
  userEmail,
  onBackToChat,
  onUpdateGameBadge,
  onUpdateGameCoins,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const hasGameWalletSyncRef = useRef(false);

  const resolvedEmail = (userEmail || member.email || '').trim();
  const httpPhotoUrl =
    member.avatarUrl && /^https?:\/\//i.test(member.avatarUrl) ? member.avatarUrl : '';

  const latestSyncRef = useRef({
    id: member.id,
    email: resolvedEmail,
    fullName: member.fullName,
    httpPhotoUrl,
    gameBadgeId: member.gameBadgeId || '',
    gameCoins: member.gameCoins ?? 0,
    onBackToChat,
    onUpdateGameBadge,
    onUpdateGameCoins,
  });

  useEffect(() => {
    latestSyncRef.current = {
      id: member.id,
      email: resolvedEmail,
      fullName: member.fullName,
      httpPhotoUrl,
      gameBadgeId: member.gameBadgeId || '',
      gameCoins: member.gameCoins ?? 0,
      onBackToChat,
      onUpdateGameBadge,
      onUpdateGameCoins,
    };
  }, [
    httpPhotoUrl,
    member.fullName,
    member.gameBadgeId,
    member.gameCoins,
    member.id,
    onBackToChat,
    onUpdateGameBadge,
    onUpdateGameCoins,
    resolvedEmail,
  ]);

  const gameUrlWithParams = useMemo(() => {
    const params = new URLSearchParams();
    params.set('uid', member.id);
    if (resolvedEmail) {
      params.set('email', resolvedEmail);
      params.set('userEmail', resolvedEmail);
      params.set('sso_email', resolvedEmail);
    }
    params.set('displayName', member.fullName);
    params.set('name', member.fullName);
    if (httpPhotoUrl) {
      params.set('photoURL', httpPhotoUrl);
    }
    params.set('integrated', '1');
    params.set('dismissUpdate', '1');
    params.set('autoLogin', '1');
    return `${GAME_WORLD_ORIGIN}?${params.toString()}`;
  }, [httpPhotoUrl, member.fullName, member.id, resolvedEmail]);

  const postAuthSync = useCallback(() => {
    const targetWindow = iframeRef.current?.contentWindow;
    if (!targetWindow) return;
    const current = latestSyncRef.current;
    const payload = {
      type: '14M28_AUTH_SYNC',
      host: 'beepboop',
      user: {
        uid: current.id,
        email: current.email,
        displayName: current.fullName,
        ...(current.httpPhotoUrl ? { photoURL: current.httpPhotoUrl } : {}),
        currentBadgeId: current.gameBadgeId,
        currentCoins: current.gameCoins,
      },
    };
    try {
      targetWindow.postMessage(payload, GAME_WORLD_ORIGIN);
      targetWindow.postMessage({ type: '14M28_REQUEST_STATE' }, GAME_WORLD_ORIGIN);
    } catch {
      // Ignore cross-origin post error while iframe initializes
    }
  }, []);

  const requestStateSync = useCallback(() => {
    const targetWindow = iframeRef.current?.contentWindow;
    if (!targetWindow) return;
    try {
      targetWindow.postMessage({ type: '14M28_REQUEST_STATE' }, GAME_WORLD_ORIGIN);
    } catch {
      // Ignore cross-origin post error
    }
  }, []);

  useEffect(() => {
    hasGameWalletSyncRef.current = false;

    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== GAME_WORLD_ORIGIN) return;
      const data = parseIncomingMessageData(event.data);
      if (!data) return;

      const msgType = typeof data.type === 'string' ? data.type.toUpperCase() : '';
      if (msgType === '14M28_READY' || msgType === 'REQUEST_AUTH_SYNC') {
        postAuthSync();
      }

      const current = latestSyncRef.current;

      if (current.onUpdateGameCoins) {
        const parsedCoins = extractCoinsValue(data);
        if (parsedCoins !== null) {
          const isPreAuthZeroReady =
            parsedCoins === 0 &&
            current.gameCoins > 0 &&
            !hasGameWalletSyncRef.current &&
            (msgType === '14M28_READY' || msgType === 'REQUEST_AUTH_SYNC');
          if (!isPreAuthZeroReady) {
            hasGameWalletSyncRef.current = true;
            current.onUpdateGameCoins(parsedCoins);
          }
        }
      }

      if (current.onUpdateGameBadge) {
        const badgeResult = extractBadgeCandidate(data);
        if (badgeResult.found) {
          if (badgeResult.value === '') {
            current.onUpdateGameBadge('');
          } else {
            const matchedId = resolveGameBadgeId(badgeResult.value);
            if (matchedId) {
              current.onUpdateGameBadge(matchedId);
            }
          }
        }
      }

      if (
        msgType === '14M28_RETURN_TO_HOST' ||
        msgType === 'RETURN_TO_HOST' ||
        msgType === 'BACK_TO_CHAT' ||
        msgType === 'BACK_TO_COMMUNITY' ||
        msgType === '14M28_BACK_TO_CHAT'
      ) {
        current.onBackToChat();
      }
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        requestStateSync();
      }
    };

    window.addEventListener('message', handleMessage);
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    const pollInterval = window.setInterval(requestStateSync, 1500);
    return () => {
      window.removeEventListener('message', handleMessage);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.clearInterval(pollInterval);
    };
  }, [postAuthSync, requestStateSync]);

  const handleIframeLoad = () => {
    postAuthSync();
    window.setTimeout(postAuthSync, 400);
    window.setTimeout(postAuthSync, 1200);
  };

  return (
    <div className="relative z-10 flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden bg-[#130628] text-white">
      {/* Full-Width & Full-Height Embedded Game (uses 14M28 Neon World's built-in back arrow via 14M28_RETURN_TO_HOST) */}
      <iframe
        ref={iframeRef}
        src={gameUrlWithParams}
        title="14M28 Neon World"
        onLoad={handleIframeLoad}
        className="w-full flex-1 min-h-0 border-0 block bg-[#130628]"
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"
        allow="camera; microphone; fullscreen; autoplay"
      />
      <PoweredByEcoFooter
        tone="on-dark"
        className="pointer-events-none absolute inset-x-0 bottom-0.5 z-20 py-0 opacity-55"
      />
    </div>
  );
};
