import { GAME_BADGES, resolveGameBadgeId } from '../data/gameBadges';

export type ArcadeGameMode = 'starfighter' | 'cyber_dodge' | 'neon_breaker';
export type ArcadeDifficulty = 'chill' | 'arcade' | 'overdrive';
export type ShipModelId = 'valkyrie' | 'phantom' | 'solaris' | 'alien_saucer';
export type TrailColorId = 'violet' | 'cyan' | 'amber' | 'emerald' | 'rose';
export type ArenaBackdropId = 'sync' | 'deep_nebula' | 'crystal_silk' | 'cyber_grid';
export type ControlSensitivity = 'smooth' | 'snappy' | 'turbo';

export interface ArcadeCustomization {
  selectedGame: ArcadeGameMode;
  difficulty: ArcadeDifficulty;
  shipModel: ShipModelId;
  trailColor: TrailColorId;
  arenaBackdrop: ArenaBackdropId;
  autoFire: boolean;
  soundEnabled: boolean;
  screenShake: boolean;
  sensitivity: ControlSensitivity;
}

export interface ArcadeGameOption {
  id: ArcadeGameMode;
  title: string;
  subtitle: string;
  controlHint: string;
  coinRateLabel: string;
}

export const ARCADE_GAMES: ReadonlyArray<ArcadeGameOption> = [
  {
    id: 'starfighter',
    title: 'Starfighter Blitz',
    subtitle: 'Blast neon drones, dodge meteors, and grab magnet & shield boosts.',
    controlHint: 'Move with mouse, touch drag, or Arrow / WASD keys · Space to fire',
    coinRateLabel: 'High Coin Yield',
  },
  {
    id: 'cyber_dodge',
    title: 'Cyber Grid Dodge',
    subtitle: '360° arena survival — weave past sweep beams and collect pulse orbs.',
    controlHint: 'Steer freely across the arena · Near-misses build combo multipliers',
    coinRateLabel: 'Combo Rush',
  },
  {
    id: 'neon_breaker',
    title: 'Neon Core Breaker',
    subtitle: 'Deflect the plasma core, shatter prism bricks, and catch falling coins.',
    controlHint: 'Slide paddle via mouse, touch, or Left / Right keys',
    coinRateLabel: 'Precision Play',
  },
];

export const SHIP_MODELS: ReadonlyArray<{
  id: ShipModelId;
  name: string;
  tagline: string;
}> = [
  { id: 'valkyrie', name: 'Valkyrie Delta', tagline: 'Twin-swept interceptors' },
  { id: 'phantom', name: 'Phantom Dart', tagline: 'Razor stealth profile' },
  { id: 'solaris', name: 'Solaris Cruiser', tagline: 'Armored ring hull' },
  { id: 'alien_saucer', name: 'Alien Craft', tagline: 'Holographic disc hull' },
];

export const TRAIL_PALETTES: Record<
  TrailColorId,
  { label: string; primary: string; secondary: string; glow: string }
> = {
  violet: {
    label: 'Violet Aurora',
    primary: '#a855f7',
    secondary: '#e879f9',
    glow: 'rgba(168, 85, 247, 0.55)',
  },
  cyan: {
    label: 'Cyan Pulse',
    primary: '#38bdf8',
    secondary: '#67e8f9',
    glow: 'rgba(56, 189, 248, 0.55)',
  },
  amber: {
    label: 'Solar Gold',
    primary: '#f59e0b',
    secondary: '#fde047',
    glow: 'rgba(245, 158, 11, 0.55)',
  },
  emerald: {
    label: 'Emerald Plasma',
    primary: '#10b981',
    secondary: '#6ee7b7',
    glow: 'rgba(16, 185, 129, 0.55)',
  },
  rose: {
    label: 'Crimson Nova',
    primary: '#f43f5e',
    secondary: '#fda4af',
    glow: 'rgba(244, 63, 94, 0.55)',
  },
};

export const ARENA_BACKDROPS: ReadonlyArray<{
  id: ArenaBackdropId;
  label: string;
  description: string;
}> = [
  {
    id: 'sync',
    label: 'Match App Theme',
    description: 'Adapts automatically to BeepBoop Light or Dark mode',
  },
  {
    id: 'deep_nebula',
    label: 'Deep Nebula',
    description: 'Obsidian violet space starfield',
  },
  {
    id: 'crystal_silk',
    label: 'Crystal Silk',
    description: 'Bright lavender studio arena',
  },
  {
    id: 'cyber_grid',
    label: 'Cyber Grid',
    description: 'Tactical indigo radar matrix',
  },
];

export const DEFAULT_ARCADE_CUSTOMIZATION: ArcadeCustomization = {
  selectedGame: 'starfighter',
  difficulty: 'arcade',
  shipModel: 'valkyrie',
  trailColor: 'violet',
  arenaBackdrop: 'sync',
  autoFire: true,
  soundEnabled: true,
  screenShake: true,
  sensitivity: 'snappy',
};

const CUSTOMIZATION_KEY_PREFIX = 'beepboop_arcade_custom_v1_';
const UNLOCKED_BADGES_KEY_PREFIX = 'beepboop_arcade_unlocked_badges_v1_';
const HIGH_SCORES_KEY_PREFIX = 'beepboop_arcade_highscores_v1_';

export function readArcadeCustomization(memberId: string): ArcadeCustomization {
  try {
    const raw = localStorage.getItem(`${CUSTOMIZATION_KEY_PREFIX}${memberId}`);
    if (!raw) return DEFAULT_ARCADE_CUSTOMIZATION;
    const parsed = JSON.parse(raw) as Partial<ArcadeCustomization>;
    return {
      selectedGame:
        parsed.selectedGame === 'cyber_dodge' || parsed.selectedGame === 'neon_breaker'
          ? parsed.selectedGame
          : 'starfighter',
      difficulty:
        parsed.difficulty === 'chill' || parsed.difficulty === 'overdrive'
          ? parsed.difficulty
          : 'arcade',
      shipModel:
        parsed.shipModel === 'phantom' ||
        parsed.shipModel === 'solaris' ||
        parsed.shipModel === 'alien_saucer'
          ? parsed.shipModel
          : 'valkyrie',
      trailColor:
        parsed.trailColor && parsed.trailColor in TRAIL_PALETTES
          ? (parsed.trailColor as TrailColorId)
          : 'violet',
      arenaBackdrop:
        parsed.arenaBackdrop === 'deep_nebula' ||
        parsed.arenaBackdrop === 'crystal_silk' ||
        parsed.arenaBackdrop === 'cyber_grid'
          ? parsed.arenaBackdrop
          : 'sync',
      autoFire: typeof parsed.autoFire === 'boolean' ? parsed.autoFire : true,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      screenShake: typeof parsed.screenShake === 'boolean' ? parsed.screenShake : true,
      sensitivity:
        parsed.sensitivity === 'smooth' || parsed.sensitivity === 'turbo'
          ? parsed.sensitivity
          : 'snappy',
    };
  } catch {
    return DEFAULT_ARCADE_CUSTOMIZATION;
  }
}

export function writeArcadeCustomization(
  memberId: string,
  next: ArcadeCustomization
): void {
  try {
    localStorage.setItem(`${CUSTOMIZATION_KEY_PREFIX}${memberId}`, JSON.stringify(next));
  } catch {
    // Ignore storage failures
  }
}

export function readUnlockedBadgeIds(
  memberId: string,
  equippedBadgeId?: string | null
): string[] {
  const set = new Set<string>();
  try {
    const raw = localStorage.getItem(`${UNLOCKED_BADGES_KEY_PREFIX}${memberId}`);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          const valid = resolveGameBadgeId(item);
          if (valid) set.add(valid);
        }
      }
    }
  } catch {
    // Ignore storage failures
  }

  // Always preserve already-equipped badge and lower tiers if earned from prior sessions
  const equipped = resolveGameBadgeId(equippedBadgeId);
  if (equipped) {
    set.add(equipped);
    const equippedDef = GAME_BADGES.find((b) => b.id === equipped);
    if (equippedDef) {
      // Ensure the user never loses access to their currently equipped crest
      set.add(equippedDef.id);
    }
  }

  return Array.from(set);
}

export function writeUnlockedBadgeIds(memberId: string, badgeIds: string[]): void {
  try {
    const clean = Array.from(
      new Set(badgeIds.map((id) => resolveGameBadgeId(id)).filter(Boolean))
    );
    localStorage.setItem(`${UNLOCKED_BADGES_KEY_PREFIX}${memberId}`, JSON.stringify(clean));
  } catch {
    // Ignore storage failures
  }
}

export type ArcadeHighScores = Record<ArcadeGameMode, number>;

export function readArcadeHighScores(memberId: string): ArcadeHighScores {
  const defaults: ArcadeHighScores = {
    starfighter: 0,
    cyber_dodge: 0,
    neon_breaker: 0,
  };
  try {
    const raw = localStorage.getItem(`${HIGH_SCORES_KEY_PREFIX}${memberId}`);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<Record<ArcadeGameMode, unknown>>;
    return {
      starfighter:
        typeof parsed.starfighter === 'number' && parsed.starfighter > 0
          ? Math.round(parsed.starfighter)
          : 0,
      cyber_dodge:
        typeof parsed.cyber_dodge === 'number' && parsed.cyber_dodge > 0
          ? Math.round(parsed.cyber_dodge)
          : 0,
      neon_breaker:
        typeof parsed.neon_breaker === 'number' && parsed.neon_breaker > 0
          ? Math.round(parsed.neon_breaker)
          : 0,
    };
  } catch {
    return defaults;
  }
}

export function saveArcadeHighScore(
  memberId: string,
  mode: ArcadeGameMode,
  score: number
): ArcadeHighScores {
  const current = readArcadeHighScores(memberId);
  const safeScore = Math.max(0, Math.round(score));
  if (safeScore <= current[mode]) return current;
  const next: ArcadeHighScores = {
    ...current,
    [mode]: safeScore,
  };
  try {
    localStorage.setItem(`${HIGH_SCORES_KEY_PREFIX}${memberId}`, JSON.stringify(next));
  } catch {
    // Ignore storage failures
  }
  return next;
}
