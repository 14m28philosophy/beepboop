import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { GameBadgeDefinition } from '../data/gameBadges';
import {
  ARCADE_GAMES,
  ArcadeCustomization,
  ArcadeGameMode,
  TRAIL_PALETTES,
} from '../utils/gameCustomization';
import {
  playGameBrickHitFx,
  playGameCoinFx,
  playGameDamageFx,
  playGameLaserFx,
  playGameOverFx,
  playGamePowerupFx,
  playGameVictoryFx,
} from '../utils/gameAudio';
import { NeonWorldCoinIcon } from './GameWorldIcon';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

interface NeonArcadeCanvasProps {
  customization: ArcadeCustomization;
  equippedBadge?: GameBadgeDefinition;
  highScore?: number;
  themeMode: 'dark' | 'light';
  vsMode?: boolean;
  vsDurationSec?: number;
  onSelectGame?: (mode: ArcadeGameMode) => void;
  onToggleSound?: () => void;
  onScoreUpdate?: (score: number, coinsEarned: number) => void;
  onRoundComplete?: (finalScore: number, coinsEarned: number) => void;
  onOpenCustomize?: () => void;
}

interface StarParticle {
  x: number;
  y: number;
  z: number;
  size: number;
}

interface FloatingParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface ArcadeBullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
}

interface ArcadeEnemy {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  kind: 'drone' | 'meteor' | 'ace';
  spin: number;
}

interface ArcadePickup {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  kind: 'coin' | 'shield' | 'magnet' | 'rapid' | 'wide';
  spin: number;
}

interface DodgeHazard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  kind: 'orb' | 'seeker';
  grazed?: boolean;
}

interface DodgeBeam {
  axis: 'h' | 'v';
  pos: number;
  thickness: number;
  warnTimer: number;
  activeTimer: number;
}

interface BreakerBrick {
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  color: string;
  isCoinBrick?: boolean;
}

interface BreakerBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

interface BackdropColors {
  bgTop: string;
  bgBottom: string;
  gridColor: string;
  starColor: string;
  isLight: boolean;
  hudText: string;
}

function resolveBackdropColors(
  backdrop: ArcadeCustomization['arenaBackdrop'],
  themeMode: 'dark' | 'light'
): BackdropColors {
  const effective =
    backdrop === 'sync' ? (themeMode === 'light' ? 'crystal_silk' : 'deep_nebula') : backdrop;

  if (effective === 'crystal_silk') {
    return {
      bgTop: '#F3EEFC',
      bgBottom: '#E3D5FA',
      gridColor: 'rgba(109, 40, 217, 0.11)',
      starColor: 'rgba(91, 33, 182, 0.45)',
      isLight: true,
      hudText: '#210F3F',
    };
  }
  if (effective === 'cyber_grid') {
    return {
      bgTop: '#070F24',
      bgBottom: '#101B3B',
      gridColor: 'rgba(56, 189, 248, 0.16)',
      starColor: 'rgba(186, 230, 253, 0.72)',
      isLight: false,
      hudText: '#F8FAFC',
    };
  }
  return {
    bgTop: '#110626',
    bgBottom: '#1E0E42',
    gridColor: 'rgba(192, 132, 252, 0.12)',
    starColor: 'rgba(233, 213, 255, 0.75)',
    isLight: false,
    hudText: '#FFFFFF',
  };
}

function drawPlayerShip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  model: ArcadeCustomization['shipModel'],
  primary: string,
  secondary: string,
  badge: GameBadgeDefinition | undefined,
  invulnTimer: number,
  shieldOrbActive: boolean,
  timeSec: number
): void {
  ctx.save();
  ctx.translate(x, y);

  if (invulnTimer > 0 && Math.floor(invulnTimer * 16) % 2 === 0) {
    ctx.globalAlpha = 0.48;
  }

  // Equipped Crest Halo Aura
  if (badge) {
    ctx.save();
    ctx.strokeStyle = badge.accentHex;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.55 + Math.sin(timeSec * 5) * 0.2;
    ctx.beginPath();
    ctx.arc(0, 2, 26, 0, Math.PI * 2);
    ctx.stroke();

    if (badge.tier >= 5) {
      ctx.setLineDash([6, 6]);
      ctx.rotate(timeSec * 1.4);
      ctx.strokeStyle = badge.secondaryHex;
      ctx.beginPath();
      ctx.arc(0, 2, 31, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Shield bubble
  if (shieldOrbActive) {
    ctx.save();
    ctx.strokeStyle = '#38bdf8';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 29, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Thruster glow
  const flameH = 11 + Math.sin(timeSec * 28) * 3.5;
  const grad = ctx.createLinearGradient(0, 12, 0, 12 + flameH);
  grad.addColorStop(0, secondary);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-6, 12);
  ctx.lineTo(6, 12);
  ctx.lineTo(0, 12 + flameH);
  ctx.closePath();
  ctx.fill();

  ctx.shadowBlur = 16;
  ctx.shadowColor = primary;
  ctx.strokeStyle = secondary;
  ctx.lineWidth = 1.8;

  if (model === 'alien_saucer') {
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.ellipse(0, 3, 21, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.arc(0, -2, 10, Math.PI, 0);
    ctx.fill();

    ctx.fillStyle = '#22d3ee';
    for (const dx of [-11, 0, 11]) {
      ctx.beginPath();
      ctx.arc(dx, 3.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (model === 'phantom') {
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(15, 14);
    ctx.lineTo(4, 9);
    ctx.lineTo(0, 15);
    ctx.lineTo(-4, 9);
    ctx.lineTo(-15, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, -4, 3.2, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (model === 'solaris') {
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.moveTo(0, -21);
    ctx.lineTo(7, -8);
    ctx.lineTo(-7, -8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, 1, 5.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Valkyrie Delta
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(8, -3);
    ctx.lineTo(21, 10);
    ctx.lineTo(8, 12);
    ctx.lineTo(4, 16);
    ctx.lineTo(-4, 16);
    ctx.lineTo(-8, 12);
    ctx.lineTo(-21, 10);
    ctx.lineTo(-8, -3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.ellipse(0, -2, 3.8, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export const NeonArcadeCanvas: React.FC<NeonArcadeCanvasProps> = ({
  customization,
  equippedBadge,
  highScore = 0,
  themeMode,
  vsMode = false,
  vsDurationSec = 60,
  onSelectGame,
  onToggleSound,
  onScoreUpdate,
  onRoundComplete,
  onOpenCustomize,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [hudScore, setHudScore] = useState(0);
  const [hudCoins, setHudCoins] = useState(0);
  const [hudLives, setHudLives] = useState(3);
  const [hudCombo, setHudCombo] = useState(1);
  const [hudWave, setHudWave] = useState(1);
  const [hudTimeLeft, setHudTimeLeft] = useState(vsDurationSec);
  const [activeBoostLabel, setActiveBoostLabel] = useState<string | null>(null);

  const customRef = useRef(customization);
  const badgeRef = useRef(equippedBadge);
  const themeRef = useRef(themeMode);
  const onScoreUpdateRef = useRef(onScoreUpdate);
  const onRoundCompleteRef = useRef(onRoundComplete);

  useEffect(() => {
    customRef.current = customization;
  }, [customization]);

  useEffect(() => {
    badgeRef.current = equippedBadge;
  }, [equippedBadge]);

  useEffect(() => {
    themeRef.current = themeMode;
  }, [themeMode]);

  useEffect(() => {
    onScoreUpdateRef.current = onScoreUpdate;
  }, [onScoreUpdate]);

  useEffect(() => {
    onRoundCompleteRef.current = onRoundComplete;
  }, [onRoundComplete]);

  const gameMeta = useMemo(
    () =>
      ARCADE_GAMES.find((g) => g.id === customization.selectedGame) || ARCADE_GAMES[0],
    [customization.selectedGame]
  );

  // Mutable live engine ref so 60fps loop runs smoothly without React re-render churn
  const engineRef = useRef<{
    state: GameState;
    width: number;
    height: number;
    playerX: number;
    playerY: number;
    targetX: number | null;
    targetY: number | null;
    paddleW: number;
    keys: Set<string>;
    stars: StarParticle[];
    particles: FloatingParticle[];
    trail: Array<{ x: number; y: number; life: number }>;
    bullets: ArcadeBullet[];
    enemies: ArcadeEnemy[];
    pickups: ArcadePickup[];
    hazards: DodgeHazard[];
    beams: DodgeBeam[];
    bricks: BreakerBrick[];
    balls: BreakerBall[];
    score: number;
    coinsEarned: number;
    lives: number;
    combo: number;
    comboTimer: number;
    wave: number;
    elapsed: number;
    timeLeft: number;
    fireCooldown: number;
    enemySpawnTimer: number;
    beamSpawnTimer: number;
    orbSpawnTimer: number;
    invulnTimer: number;
    magnetTimer: number;
    rapidTimer: number;
    wideTimer: number;
    shakeTimer: number;
    lastHudSyncAt: number;
    lastCallbackScore: number;
    lastCallbackCoins: number;
  }>({
    state: 'TITLE_MENU',
    width: 720,
    height: 480,
    playerX: 360,
    playerY: 400,
    targetX: null,
    targetY: null,
    paddleW: 112,
    keys: new Set(),
    stars: [],
    particles: [],
    trail: [],
    bullets: [],
    enemies: [],
    pickups: [],
    hazards: [],
    beams: [],
    bricks: [],
    balls: [],
    score: 0,
    coinsEarned: 0,
    lives: 3,
    combo: 1,
    comboTimer: 0,
    wave: 1,
    elapsed: 0,
    timeLeft: vsDurationSec,
    fireCooldown: 0,
    enemySpawnTimer: 0.4,
    beamSpawnTimer: 1.8,
    orbSpawnTimer: 0.6,
    invulnTimer: 0,
    magnetTimer: 0,
    rapidTimer: 0,
    wideTimer: 0,
    shakeTimer: 0,
    lastHudSyncAt: 0,
    lastCallbackScore: 0,
    lastCallbackCoins: 0,
  });

  const buildBreakerWall = useCallback((w: number, wave: number): BreakerBrick[] => {
    const cols = Math.max(6, Math.min(9, Math.floor((w - 48) / 76)));
    const gap = 8;
    const totalW = w - 48;
    const brickW = (totalW - gap * (cols - 1)) / cols;
    const brickH = 22;
    const rows = Math.min(5, 3 + Math.floor((wave - 1) / 2));
    const colors = ['#a855f7', '#38bdf8', '#f59e0b', '#ec4899', '#10b981'];
    const list: BreakerBrick[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const hp = r === 0 && wave > 1 ? 2 : 1;
        list.push({
          x: 24 + c * (brickW + gap),
          y: 54 + r * (brickH + gap),
          w: brickW,
          h: brickH,
          hp,
          maxHp: hp,
          color: colors[(r + wave) % colors.length],
          isCoinBrick: (r + c + wave) % 5 === 0,
        });
      }
    }
    return list;
  }, []);

  const startRound = useCallback(() => {
    const eng = engineRef.current;
    const w = eng.width || 720;
    const h = eng.height || 480;
    const mode = customRef.current.selectedGame;

    eng.state = 'PLAYING';
    eng.playerX = w * 0.5;
    eng.playerY = mode === 'cyber_dodge' ? h * 0.5 : h - 56;
    eng.targetX = null;
    eng.targetY = null;
    eng.paddleW = 116;
    eng.particles = [];
    eng.trail = [];
    eng.bullets = [];
    eng.enemies = [];
    eng.pickups = [];
    eng.hazards = [];
    eng.beams = [];
    eng.bricks = [];
    eng.balls = [];
    eng.score = 0;
    eng.coinsEarned = 0;
    eng.lives = 3;
    eng.combo = 1;
    eng.comboTimer = 0;
    eng.wave = 1;
    eng.elapsed = 0;
    eng.timeLeft = vsDurationSec;
    eng.fireCooldown = 0;
    eng.enemySpawnTimer = 0.45;
    eng.beamSpawnTimer = 1.6;
    eng.orbSpawnTimer = 0.25;
    eng.invulnTimer = 1.2;
    eng.magnetTimer = 0;
    eng.rapidTimer = 0;
    eng.wideTimer = 0;
    eng.shakeTimer = 0;
    eng.lastCallbackScore = 0;
    eng.lastCallbackCoins = 0;

    if (mode === 'cyber_dodge') {
      eng.hazards = [
        { x: 60, y: 60, vx: 135, vy: 110, r: 12, kind: 'orb' },
        { x: w - 60, y: 70, vx: -125, vy: 130, r: 12, kind: 'orb' },
      ];
      eng.pickups = [
        {
          x: w * 0.28,
          y: h * 0.35,
          vx: 0,
          vy: 0,
          r: 12,
          kind: 'coin',
          spin: 0,
        },
        {
          x: w * 0.72,
          y: h * 0.65,
          vx: 0,
          vy: 0,
          r: 12,
          kind: 'coin',
          spin: 1.5,
        },
      ];
    } else if (mode === 'neon_breaker') {
      eng.bricks = buildBreakerWall(w, 1);
      eng.balls = [
        {
          x: w * 0.5,
          y: h - 82,
          vx: 195 * (Math.random() > 0.5 ? 1 : -1),
          vy: -275,
          r: 8.5,
        },
      ];
    }

    setHudScore(0);
    setHudCoins(0);
    setHudLives(3);
    setHudCombo(1);
    setHudWave(1);
    setHudTimeLeft(vsDurationSec);
    setActiveBoostLabel(null);
    setGameState('PLAYING');
    playGamePowerupFx(customRef.current.soundEnabled);
  }, [buildBreakerWall, vsDurationSec]);

  const finishRound = useCallback(
    (wonByTimer = false) => {
      const eng = engineRef.current;
      if (eng.state === 'GAME_OVER') return;
      eng.state = 'GAME_OVER';
      setHudScore(eng.score);
      setHudCoins(eng.coinsEarned);
      setGameState('GAME_OVER');
      if (wonByTimer) {
        playGameVictoryFx(customRef.current.soundEnabled);
      } else {
        playGameOverFx(customRef.current.soundEnabled);
      }
      onScoreUpdateRef.current?.(eng.score, eng.coinsEarned);
      onRoundCompleteRef.current?.(eng.score, eng.coinsEarned);
    },
    []
  );

  // Keep TITLE_MENU cleanly if game switches while not actively playing
  useEffect(() => {
    const eng = engineRef.current;
    if (eng.state !== 'PLAYING' && eng.state !== 'PAUSED') {
      eng.state = 'TITLE_MENU';
      setGameState('TITLE_MENU');
      setHudScore(0);
      setHudCoins(0);
      setHudLives(3);
      setHudCombo(1);
      setHudWave(1);
      setHudTimeLeft(vsDurationSec);
    }
  }, [customization.selectedGame, vsDurationSec]);

  // ResizeObserver for crisp high-DPI canvas rendering
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(300, Math.floor(rect.width));
      const h = Math.max(320, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      const eng = engineRef.current;
      eng.width = w;
      eng.height = h;
      eng.playerX = Math.max(24, Math.min(w - 24, eng.playerX));
      eng.playerY = Math.max(28, Math.min(h - 28, eng.playerY));

      if (eng.stars.length === 0) {
        eng.stars = Array.from({ length: 58 }, () => ({
          x: Math.random() * w,
          y: Math.random() * h,
          z: 0.4 + Math.random() * 1.4,
          size: 0.8 + Math.random() * 1.8,
        }));
      }
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(container);
    window.addEventListener('resize', updateSize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, []);

  // Keyboard listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const eng = engineRef.current;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key)) {
        if (eng.state === 'PLAYING') {
          e.preventDefault();
        }
      }
      if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && eng.state === 'PLAYING') {
        eng.state = 'PAUSED';
        setGameState('PAUSED');
        return;
      }
      if ((e.key === 'p' || e.key === 'P') && eng.state === 'PAUSED') {
        eng.state = 'PLAYING';
        setGameState('PLAYING');
        return;
      }
      eng.keys.add(e.key.toLowerCase());
      eng.targetX = null;
      eng.targetY = null;
    };

    const onKeyUp = (e: KeyboardEvent) => {
      engineRef.current.keys.delete(e.key.toLowerCase());
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Main 60FPS Game Loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const spawnBurst = (x: number, y: number, color: string, count = 12) => {
      const eng = engineRef.current;
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const spd = 45 + Math.random() * 150;
        eng.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
          color,
          size: 2 + Math.random() * 2.8,
        });
      }
    };

    const awardCoin = (baseCoins: number) => {
      const eng = engineRef.current;
      const bonus = badgeRef.current?.coinMultiplierBonus || 0;
      const gained = Math.max(1, Math.round(baseCoins * (1 + bonus)));
      eng.coinsEarned += gained;
      eng.score += 35 * eng.combo;
      eng.combo = Math.min(8, eng.combo + 1);
      eng.comboTimer = 3.2;
      playGameCoinFx(customRef.current.soundEnabled);
    };

    const takeHit = () => {
      const eng = engineRef.current;
      if (eng.invulnTimer > 0) return;
      eng.lives -= 1;
      eng.combo = 1;
      eng.comboTimer = 0;
      eng.invulnTimer = 1.4;
      eng.shakeTimer = customRef.current.screenShake ? 0.26 : 0;
      spawnBurst(eng.playerX, eng.playerY, '#f43f5e', 18);
      playGameDamageFx(customRef.current.soundEnabled);
      if (eng.lives <= 0) {
        finishRound(false);
      }
    };

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      const eng = engineRef.current;
      const custom = customRef.current;
      const trailPalette = TRAIL_PALETTES[custom.trailColor];
      const backdrop = resolveBackdropColors(custom.arenaBackdrop, themeRef.current);

      if (canvas && ctx) {
        const dpr = canvas.width / Math.max(1, eng.width);
        ctx.save();
        ctx.scale(dpr, dpr);

        if (eng.shakeTimer > 0 && eng.state === 'PLAYING') {
          eng.shakeTimer = Math.max(0, eng.shakeTimer - dt);
          const mag = 5 * (eng.shakeTimer / 0.26);
          ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
        }

        // Background Gradient + Grid
        const bgGrad = ctx.createLinearGradient(0, 0, 0, eng.height);
        bgGrad.addColorStop(0, backdrop.bgTop);
        bgGrad.addColorStop(1, backdrop.bgBottom);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, eng.width, eng.height);

        // Tactical Grid
        ctx.strokeStyle = backdrop.gridColor;
        ctx.lineWidth = 1;
        const gridSpacing = 44;
        const gridOffset = ((now * 0.025) % gridSpacing);
        ctx.beginPath();
        for (let gx = 0; gx < eng.width; gx += gridSpacing) {
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, eng.height);
        }
        for (let gy = gridOffset; gy < eng.height; gy += gridSpacing) {
          ctx.moveTo(0, gy);
          ctx.lineTo(eng.width, gy);
        }
        ctx.stroke();

        // Moving Starfield
        ctx.fillStyle = backdrop.starColor;
        for (const s of eng.stars) {
          s.y += dt * 32 * s.z;
          if (s.y > eng.height) {
            s.y = -4;
            s.x = Math.random() * eng.width;
          }
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
          ctx.fill();
        }

        // Simulation Update when PLAYING
        if (eng.state === 'PLAYING') {
          eng.elapsed += dt;
          eng.invulnTimer = Math.max(0, eng.invulnTimer - dt);
          eng.magnetTimer = Math.max(0, eng.magnetTimer - dt);
          eng.rapidTimer = Math.max(0, eng.rapidTimer - dt);
          eng.wideTimer = Math.max(0, eng.wideTimer - dt);
          if (eng.comboTimer > 0) {
            eng.comboTimer = Math.max(0, eng.comboTimer - dt);
            if (eng.comboTimer === 0) eng.combo = 1;
          }

          if (vsMode) {
            eng.timeLeft = Math.max(0, eng.timeLeft - dt);
            if (eng.timeLeft <= 0) {
              finishRound(true);
            }
          }

          const diffSpeed =
            custom.difficulty === 'chill' ? 0.78 : custom.difficulty === 'overdrive' ? 1.28 : 1;
          const moveSpeed =
            custom.sensitivity === 'smooth' ? 320 : custom.sensitivity === 'turbo' ? 540 : 420;

          // Keyboard steering
          let kx = 0;
          let ky = 0;
          if (eng.keys.has('arrowleft') || eng.keys.has('a')) kx -= 1;
          if (eng.keys.has('arrowright') || eng.keys.has('d')) kx += 1;
          if (eng.keys.has('arrowup') || eng.keys.has('w')) ky -= 1;
          if (eng.keys.has('arrowdown') || eng.keys.has('s')) ky += 1;

          if (kx !== 0 || ky !== 0) {
            const len = Math.hypot(kx, ky) || 1;
            eng.playerX += (kx / len) * moveSpeed * dt;
            if (custom.selectedGame !== 'neon_breaker') {
              eng.playerY += (ky / len) * moveSpeed * dt;
            }
          } else if (eng.targetX !== null) {
            const lerp =
              custom.sensitivity === 'smooth' ? 10 : custom.sensitivity === 'turbo' ? 24 : 16;
            eng.playerX += (eng.targetX - eng.playerX) * Math.min(1, dt * lerp);
            if (custom.selectedGame !== 'neon_breaker' && eng.targetY !== null) {
              eng.playerY += (eng.targetY - eng.playerY) * Math.min(1, dt * lerp);
            }
          }

          const padMargin = custom.selectedGame === 'neon_breaker' ? eng.paddleW * 0.5 + 8 : 24;
          eng.playerX = Math.max(padMargin, Math.min(eng.width - padMargin, eng.playerX));
          eng.playerY = Math.max(36, Math.min(eng.height - 34, eng.playerY));

          // Engine trail
          eng.trail.push({ x: eng.playerX, y: eng.playerY + 12, life: 0.3 });
          eng.trail = eng.trail
            .map((t) => ({ ...t, life: t.life - dt }))
            .filter((t) => t.life > 0);

          // MODE 1: STARFIGHTER BLITZ
          if (custom.selectedGame === 'starfighter') {
            eng.wave = 1 + Math.floor(eng.elapsed / 16);
            const wantsFire = custom.autoFire || eng.keys.has(' ') || eng.targetX !== null;
            eng.fireCooldown = Math.max(0, eng.fireCooldown - dt);
            if (wantsFire && eng.fireCooldown <= 0) {
              const rapid = eng.rapidTimer > 0;
              eng.fireCooldown = rapid ? 0.1 : 0.19;
              if (rapid) {
                eng.bullets.push(
                  { x: eng.playerX - 10, y: eng.playerY - 16, vx: -18, vy: -560, color: trailPalette.secondary },
                  { x: eng.playerX + 10, y: eng.playerY - 16, vx: 18, vy: -560, color: trailPalette.secondary }
                );
              } else {
                eng.bullets.push({
                  x: eng.playerX,
                  y: eng.playerY - 18,
                  vx: 0,
                  vy: -540,
                  color: trailPalette.secondary,
                });
              }
              playGameLaserFx(custom.soundEnabled);
            }

            eng.enemySpawnTimer -= dt;
            if (eng.enemySpawnTimer <= 0) {
              const rate = Math.max(0.28, (0.95 - eng.wave * 0.05) / diffSpeed);
              eng.enemySpawnTimer = rate;
              const roll = Math.random();
              const kind: ArcadeEnemy['kind'] =
                roll < 0.2 && eng.wave >= 2 ? 'ace' : roll < 0.55 ? 'drone' : 'meteor';
              const r = kind === 'meteor' ? 18 + Math.random() * 8 : kind === 'ace' ? 17 : 14;
              const hp = kind === 'ace' ? 2 + Math.floor(eng.wave / 3) : kind === 'meteor' ? 2 : 1;
              eng.enemies.push({
                x: 28 + Math.random() * (eng.width - 56),
                y: -r - 8,
                vx: kind === 'drone' ? (Math.random() - 0.5) * 90 : (Math.random() - 0.5) * 35,
                vy: (115 + Math.random() * 90 + eng.wave * 14) * diffSpeed,
                r,
                hp,
                maxHp: hp,
                kind,
                spin: Math.random() * Math.PI * 2,
              });

              if (Math.random() < 0.48) {
                eng.pickups.push({
                  x: 28 + Math.random() * (eng.width - 56),
                  y: -16,
                  vx: 0,
                  vy: 120 * diffSpeed,
                  r: 12,
                  kind: 'coin',
                  spin: 0,
                });
              }
            }

            // Update Bullets
            for (const b of eng.bullets) {
              b.x += b.vx * dt;
              b.y += b.vy * dt;
            }
            eng.bullets = eng.bullets.filter((b) => b.y > -20 && b.x > -20 && b.x < eng.width + 20);

            // Update Enemies + Collisions
            const nextEnemies: ArcadeEnemy[] = [];
            for (const en of eng.enemies) {
              en.x += en.vx * dt;
              en.y += en.vy * dt;
              en.spin += dt * 2.5;
              if (en.x < en.r + 6 || en.x > eng.width - en.r - 6) en.vx *= -1;

              let destroyed = false;
              for (let bi = eng.bullets.length - 1; bi >= 0; bi--) {
                const b = eng.bullets[bi];
                if (Math.hypot(en.x - b.x, en.y - b.y) <= en.r + 6) {
                  eng.bullets.splice(bi, 1);
                  en.hp -= 1;
                  spawnBurst(b.x, b.y, trailPalette.secondary, 5);
                  if (en.hp <= 0) {
                    destroyed = true;
                    eng.score += (en.kind === 'ace' ? 80 : 40) * eng.combo;
                    spawnBurst(en.x, en.y, en.kind === 'ace' ? '#f59e0b' : trailPalette.primary, 14);
                    playGameBrickHitFx(custom.soundEnabled);
                    const dropRoll = Math.random();
                    if (dropRoll < 0.55) {
                      eng.pickups.push({
                        x: en.x,
                        y: en.y,
                        vx: (Math.random() - 0.5) * 40,
                        vy: 115,
                        r: 12,
                        kind: 'coin',
                        spin: 0,
                      });
                    } else if (dropRoll < 0.68) {
                      const pKind: ArcadePickup['kind'] =
                        Math.random() < 0.35 ? 'shield' : Math.random() < 0.7 ? 'magnet' : 'rapid';
                      eng.pickups.push({
                        x: en.x,
                        y: en.y,
                        vx: 0,
                        vy: 105,
                        r: 13,
                        kind: pKind,
                        spin: 0,
                      });
                    }
                    break;
                  }
                }
              }
              if (destroyed) continue;

              if (Math.hypot(en.x - eng.playerX, en.y - eng.playerY) <= en.r + 17) {
                takeHit();
                continue;
              }

              if (en.y < eng.height + 40) {
                nextEnemies.push(en);
              }
            }
            eng.enemies = nextEnemies;
          }

          // MODE 2: CYBER GRID DODGE
          if (custom.selectedGame === 'cyber_dodge') {
            eng.wave = 1 + Math.floor(eng.elapsed / 15);
            eng.score += Math.round(dt * 18 * eng.combo);

            eng.orbSpawnTimer -= dt;
            if (eng.orbSpawnTimer <= 0 && eng.hazards.length < 7 + eng.wave) {
              eng.orbSpawnTimer = Math.max(1.8, 3.8 / diffSpeed);
              const fromLeft = Math.random() > 0.5;
              eng.hazards.push({
                x: fromLeft ? 16 : eng.width - 16,
                y: 50 + Math.random() * (eng.height - 100),
                vx: (fromLeft ? 1 : -1) * (120 + eng.wave * 14) * diffSpeed,
                vy: (Math.random() - 0.5) * 200 * diffSpeed,
                r: 11,
                kind: Math.random() < 0.25 ? 'seeker' : 'orb',
              });
            }

            eng.beamSpawnTimer -= dt;
            if (eng.beamSpawnTimer <= 0) {
              eng.beamSpawnTimer = Math.max(1.3, (2.6 - eng.wave * 0.12) / diffSpeed);
              const axis = Math.random() > 0.5 ? 'h' : 'v';
              eng.beams.push({
                axis,
                pos:
                  axis === 'h'
                    ? 56 + Math.random() * (eng.height - 112)
                    : 56 + Math.random() * (eng.width - 112),
                thickness: 14,
                warnTimer: 0.95,
                activeTimer: 0.42,
              });
            }

            if (eng.pickups.filter((p) => p.kind === 'coin').length < 3) {
              eng.pickups.push({
                x: 44 + Math.random() * (eng.width - 88),
                y: 56 + Math.random() * (eng.height - 112),
                vx: 0,
                vy: 0,
                r: 12.5,
                kind: Math.random() < 0.12 ? 'shield' : 'coin',
                spin: 0,
              });
            }

            for (const hz of eng.hazards) {
              if (hz.kind === 'seeker') {
                const dx = eng.playerX - hz.x;
                const dy = eng.playerY - hz.y;
                const d = Math.hypot(dx, dy) || 1;
                hz.vx += (dx / d) * 85 * dt;
                hz.vy += (dy / d) * 85 * dt;
                const maxS = 185 * diffSpeed;
                const curS = Math.hypot(hz.vx, hz.vy);
                if (curS > maxS) {
                  hz.vx = (hz.vx / curS) * maxS;
                  hz.vy = (hz.vy / curS) * maxS;
                }
              }
              hz.x += hz.vx * dt;
              hz.y += hz.vy * dt;
              if (hz.x < hz.r || hz.x > eng.width - hz.r) {
                hz.vx *= -1;
                hz.x = Math.max(hz.r, Math.min(eng.width - hz.r, hz.x));
              }
              if (hz.y < hz.r + 36 || hz.y > eng.height - hz.r) {
                hz.vy *= -1;
                hz.y = Math.max(hz.r + 36, Math.min(eng.height - hz.r, hz.y));
              }

              const dist = Math.hypot(hz.x - eng.playerX, hz.y - eng.playerY);
              if (dist <= hz.r + 15) {
                takeHit();
              } else if (dist < hz.r + 34 && !hz.grazed) {
                hz.grazed = true;
                eng.score += 25 * eng.combo;
              }
            }

            const nextBeams: DodgeBeam[] = [];
            for (const bm of eng.beams) {
              if (bm.warnTimer > 0) {
                bm.warnTimer = Math.max(0, bm.warnTimer - dt);
                nextBeams.push(bm);
              } else if (bm.activeTimer > 0) {
                bm.activeTimer -= dt;
                const hit =
                  bm.axis === 'h'
                    ? Math.abs(eng.playerY - bm.pos) <= bm.thickness * 0.5 + 13
                    : Math.abs(eng.playerX - bm.pos) <= bm.thickness * 0.5 + 13;
                if (hit) takeHit();
                if (bm.activeTimer > 0) nextBeams.push(bm);
              }
            }
            eng.beams = nextBeams;
          }

          // MODE 3: NEON CORE BREAKER
          if (custom.selectedGame === 'neon_breaker') {
            eng.paddleW = eng.wideTimer > 0 ? 156 : 114;
            const paddleY = eng.height - 46;
            eng.playerY = paddleY;

            const nextBalls: BreakerBall[] = [];
            for (const ball of eng.balls) {
              ball.x += ball.vx * dt * diffSpeed;
              ball.y += ball.vy * dt * diffSpeed;

              if (ball.x - ball.r < 0) {
                ball.x = ball.r;
                ball.vx = Math.abs(ball.vx);
              } else if (ball.x + ball.r > eng.width) {
                ball.x = eng.width - ball.r;
                ball.vx = -Math.abs(ball.vx);
              }
              if (ball.y - ball.r < 34) {
                ball.y = 34 + ball.r;
                ball.vy = Math.abs(ball.vy);
              }

              // Paddle bounce
              if (
                ball.vy > 0 &&
                ball.y + ball.r >= paddleY - 8 &&
                ball.y - ball.r <= paddleY + 10 &&
                Math.abs(ball.x - eng.playerX) <= eng.paddleW * 0.5 + ball.r
              ) {
                const offset = (ball.x - eng.playerX) / (eng.paddleW * 0.5);
                const speed = Math.min(440, Math.hypot(ball.vx, ball.vy) * 1.018);
                const angle = offset * 1.05;
                ball.vx = Math.sin(angle) * speed;
                ball.vy = -Math.cos(angle) * speed;
                ball.y = paddleY - 9 - ball.r;
                playGameBrickHitFx(custom.soundEnabled);
                spawnBurst(ball.x, paddleY - 6, trailPalette.secondary, 6);
              }

              // Brick collisions
              for (let i = eng.bricks.length - 1; i >= 0; i--) {
                const br = eng.bricks[i];
                const closestX = Math.max(br.x, Math.min(ball.x, br.x + br.w));
                const closestY = Math.max(br.y, Math.min(ball.y, br.y + br.h));
                if (Math.hypot(ball.x - closestX, ball.y - closestY) <= ball.r) {
                  const overlapX = Math.min(
                    Math.abs(ball.x - br.x),
                    Math.abs(ball.x - (br.x + br.w))
                  );
                  const overlapY = Math.min(
                    Math.abs(ball.y - br.y),
                    Math.abs(ball.y - (br.y + br.h))
                  );
                  if (overlapX < overlapY) ball.vx *= -1;
                  else ball.vy *= -1;

                  br.hp -= 1;
                  playGameBrickHitFx(custom.soundEnabled);
                  if (br.hp <= 0) {
                    eng.bricks.splice(i, 1);
                    eng.score += 55 * eng.combo;
                    eng.combo = Math.min(8, eng.combo + 1);
                    eng.comboTimer = 3.0;
                    spawnBurst(br.x + br.w * 0.5, br.y + br.h * 0.5, br.color, 12);
                    if (br.isCoinBrick || Math.random() < 0.34) {
                      eng.pickups.push({
                        x: br.x + br.w * 0.5,
                        y: br.y + br.h * 0.5,
                        vx: 0,
                        vy: 135,
                        r: 12,
                        kind: Math.random() < 0.18 ? 'wide' : 'coin',
                        spin: 0,
                      });
                    }
                  }
                  break;
                }
              }

              if (ball.y < eng.height + 24) {
                nextBalls.push(ball);
              }
            }
            eng.balls = nextBalls;

            if (eng.balls.length === 0) {
              eng.lives -= 1;
              eng.combo = 1;
              playGameDamageFx(custom.soundEnabled);
              if (eng.lives <= 0) {
                finishRound(false);
              } else {
                eng.balls.push({
                  x: eng.playerX,
                  y: paddleY - 22,
                  vx: 185 * (Math.random() > 0.5 ? 1 : -1),
                  vy: -275,
                  r: 8.5,
                });
              }
            }

            if (eng.bricks.length === 0 && eng.state === 'PLAYING') {
              eng.wave += 1;
              eng.score += 300;
              eng.coinsEarned += 6;
              playGameVictoryFx(custom.soundEnabled);
              eng.bricks = buildBreakerWall(eng.width, eng.wave);
              if (eng.balls.length < 2) {
                eng.balls.push({
                  x: eng.playerX,
                  y: paddleY - 22,
                  vx: -200,
                  vy: -285,
                  r: 8.5,
                });
              }
            }
          }

          // Shared Pickups Update & Collect
          const nextPickups: ArcadePickup[] = [];
          for (const p of eng.pickups) {
            p.spin += dt * 4.5;
            if (eng.magnetTimer > 0 && p.kind === 'coin') {
              const dx = eng.playerX - p.x;
              const dy = eng.playerY - p.y;
              const dist = Math.hypot(dx, dy) || 1;
              if (dist < 240) {
                p.x += (dx / dist) * 320 * dt;
                p.y += (dy / dist) * 320 * dt;
              }
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;

            const catchRadius =
              custom.selectedGame === 'neon_breaker' ? eng.paddleW * 0.52 + p.r : 24 + p.r;
            const hitPlayer =
              custom.selectedGame === 'neon_breaker'
                ? Math.abs(p.x - eng.playerX) <= catchRadius && Math.abs(p.y - eng.playerY) <= 22
                : Math.hypot(p.x - eng.playerX, p.y - eng.playerY) <= catchRadius;

            if (hitPlayer) {
              if (p.kind === 'coin') {
                awardCoin(custom.selectedGame === 'cyber_dodge' ? 3 : 2);
                spawnBurst(p.x, p.y, '#fbbf24', 10);
              } else if (p.kind === 'shield') {
                eng.lives = Math.min(4, eng.lives + 1);
                eng.invulnTimer = 1.8;
                playGamePowerupFx(custom.soundEnabled);
                spawnBurst(p.x, p.y, '#38bdf8', 12);
              } else if (p.kind === 'magnet') {
                eng.magnetTimer = 6.5;
                playGamePowerupFx(custom.soundEnabled);
                spawnBurst(p.x, p.y, '#a855f7', 12);
              } else if (p.kind === 'rapid') {
                eng.rapidTimer = 5.5;
                playGamePowerupFx(custom.soundEnabled);
                spawnBurst(p.x, p.y, '#f43f5e', 12);
              } else if (p.kind === 'wide') {
                eng.wideTimer = 8.0;
                playGamePowerupFx(custom.soundEnabled);
                spawnBurst(p.x, p.y, '#10b981', 12);
              }
              continue;
            }

            if (p.y < eng.height + 30) {
              nextPickups.push(p);
            }
          }
          eng.pickups = nextPickups;
        }

        // Particles update (animate smoothly even on pause/summary)
        eng.particles = eng.particles
          .map((pt) => ({
            ...pt,
            x: pt.x + pt.vx * dt,
            y: pt.y + pt.vy * dt,
            life: pt.life - dt,
          }))
          .filter((pt) => pt.life > 0);

        // RENDER GAME ENTITIES
        // 1. Cyber Dodge Beams & Hazards
        for (const bm of eng.beams) {
          ctx.save();
          if (bm.warnTimer > 0) {
            ctx.strokeStyle = 'rgba(244, 63, 94, 0.55)';
            ctx.setLineDash([8, 8]);
            ctx.lineWidth = 2;
            ctx.beginPath();
            if (bm.axis === 'h') {
              ctx.moveTo(0, bm.pos);
              ctx.lineTo(eng.width, bm.pos);
            } else {
              ctx.moveTo(bm.pos, 0);
              ctx.lineTo(bm.pos, eng.height);
            }
            ctx.stroke();
          } else {
            ctx.fillStyle = 'rgba(244, 63, 94, 0.85)';
            ctx.shadowBlur = 16;
            ctx.shadowColor = '#f43f5e';
            if (bm.axis === 'h') {
              ctx.fillRect(0, bm.pos - bm.thickness * 0.5, eng.width, bm.thickness);
            } else {
              ctx.fillRect(bm.pos - bm.thickness * 0.5, 0, bm.thickness, eng.height);
            }
          }
          ctx.restore();
        }

        for (const hz of eng.hazards) {
          ctx.save();
          ctx.shadowBlur = 14;
          ctx.shadowColor = hz.kind === 'seeker' ? '#f97316' : '#f43f5e';
          ctx.fillStyle = hz.kind === 'seeker' ? '#fb923c' : '#fb7185';
          ctx.beginPath();
          ctx.arc(hz.x, hz.y, hz.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(hz.x, hz.y, hz.r * 0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // 2. Bricks & Balls (Neon Breaker)
        for (const br of eng.bricks) {
          ctx.save();
          ctx.fillStyle = br.color;
          ctx.globalAlpha = br.hp > 1 ? 1 : 0.86;
          ctx.beginPath();
          ctx.roundRect(br.x, br.y, br.w, br.h, 6);
          ctx.fill();
          if (br.isCoinBrick) {
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(br.x + br.w * 0.5, br.y + br.h * 0.5, 4, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        for (const ball of eng.balls) {
          ctx.save();
          ctx.shadowBlur = 14;
          ctx.shadowColor = trailPalette.secondary;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = trailPalette.primary;
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.restore();
        }

        // 3. Pickups (Coins & Powerups)
        for (const p of eng.pickups) {
          ctx.save();
          ctx.translate(p.x, p.y);
          if (p.kind === 'coin') {
            const scaleX = 0.65 + Math.abs(Math.cos(p.spin)) * 0.35;
            ctx.scale(scaleX, 1);
            ctx.shadowBlur = 12;
            ctx.shadowColor = 'rgba(251, 191, 36, 0.75)';
            ctx.fillStyle = '#fbbf24';
            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.arc(0, 0, p.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#78350f';
            ctx.font = 'bold 11px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('+', 0, 0.5);
          } else {
            const colMap: Record<string, string> = {
              shield: '#38bdf8',
              magnet: '#a855f7',
              rapid: '#f43f5e',
              wide: '#10b981',
            };
            const labelMap: Record<string, string> = {
              shield: 'S',
              magnet: 'M',
              rapid: 'R',
              wide: 'W',
            };
            const c = colMap[p.kind] || '#38bdf8';
            ctx.shadowBlur = 14;
            ctx.shadowColor = c;
            ctx.fillStyle = c;
            ctx.beginPath();
            ctx.arc(0, 0, p.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 11px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(labelMap[p.kind] || '★', 0, 0.5);
          }
          ctx.restore();
        }

        // 4. Bullets
        for (const b of eng.bullets) {
          ctx.save();
          ctx.shadowBlur = 10;
          ctx.shadowColor = b.color;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.roundRect(b.x - 2.2, b.y - 9, 4.4, 15, 2.2);
          ctx.fill();
          ctx.restore();
        }

        // 5. Enemies
        for (const en of eng.enemies) {
          ctx.save();
          ctx.translate(en.x, en.y);
          ctx.rotate(en.spin);
          if (en.kind === 'meteor') {
            ctx.fillStyle = backdrop.isLight ? '#475569' : '#64748b';
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 2;
            ctx.beginPath();
            for (let i = 0; i < 7; i++) {
              const a = (Math.PI * 2 * i) / 7;
              const rad = en.r * (i % 2 === 0 ? 1 : 0.78);
              if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
              else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
            }
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else {
            ctx.shadowBlur = 12;
            ctx.shadowColor = en.kind === 'ace' ? '#f59e0b' : '#ec4899';
            ctx.fillStyle = en.kind === 'ace' ? '#ea580c' : '#db2777';
            ctx.beginPath();
            ctx.moveTo(0, en.r);
            ctx.lineTo(-en.r, -en.r * 0.7);
            ctx.lineTo(en.r, -en.r * 0.7);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }

        // 6. Player Trail + Ship / Paddle
        for (const tr of eng.trail) {
          ctx.save();
          ctx.globalAlpha = (tr.life / 0.3) * 0.45;
          ctx.fillStyle = trailPalette.primary;
          ctx.beginPath();
          ctx.arc(tr.x, tr.y, 6 * (tr.life / 0.3), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        if (custom.selectedGame === 'neon_breaker') {
          ctx.save();
          ctx.shadowBlur = 16;
          ctx.shadowColor = trailPalette.primary;
          const pGrad = ctx.createLinearGradient(
            eng.playerX - eng.paddleW * 0.5,
            eng.playerY,
            eng.playerX + eng.paddleW * 0.5,
            eng.playerY
          );
          pGrad.addColorStop(0, trailPalette.primary);
          pGrad.addColorStop(0.5, trailPalette.secondary);
          pGrad.addColorStop(1, trailPalette.primary);
          ctx.fillStyle = pGrad;
          ctx.beginPath();
          ctx.roundRect(
            eng.playerX - eng.paddleW * 0.5,
            eng.playerY - 7,
            eng.paddleW,
            14,
            7
          );
          ctx.fill();
          ctx.restore();
        } else {
          drawPlayerShip(
            ctx,
            eng.playerX,
            eng.playerY,
            custom.shipModel,
            trailPalette.primary,
            trailPalette.secondary,
            badgeRef.current,
            eng.invulnTimer,
            eng.invulnTimer > 0 && eng.lives > 0,
            now / 1000
          );
        }

        // 7. Particles
        for (const pt of eng.particles) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        ctx.restore();
      }

      // Sync React HUD at ~10Hz while playing
      if (eng.state === 'PLAYING' && now - eng.lastHudSyncAt > 100) {
        eng.lastHudSyncAt = now;
        setHudScore(eng.score);
        setHudCoins(eng.coinsEarned);
        setHudLives(eng.lives);
        setHudCombo(eng.combo);
        setHudWave(eng.wave);
        if (vsMode) {
          setHudTimeLeft(Math.ceil(eng.timeLeft));
        }
        if (eng.rapidTimer > 0) setActiveBoostLabel(`Rapid Fire · ${Math.ceil(eng.rapidTimer)}s`);
        else if (eng.magnetTimer > 0) setActiveBoostLabel(`Magnet · ${Math.ceil(eng.magnetTimer)}s`);
        else if (eng.wideTimer > 0) setActiveBoostLabel(`Wide Paddle · ${Math.ceil(eng.wideTimer)}s`);
        else setActiveBoostLabel(null);

        if (
          eng.score !== eng.lastCallbackScore ||
          eng.coinsEarned !== eng.lastCallbackCoins
        ) {
          eng.lastCallbackScore = eng.score;
          eng.lastCallbackCoins = eng.coinsEarned;
          onScoreUpdateRef.current?.(eng.score, eng.coinsEarned);
        }
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [buildBreakerWall, finishRound, vsMode]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const eng = engineRef.current;
    if (eng.state !== 'PLAYING') return;
    const rect = e.currentTarget.getBoundingClientRect();
    eng.targetX = e.clientX - rect.left;
    eng.targetY = e.clientY - rect.top;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const eng = engineRef.current;
    if (eng.state !== 'PLAYING') return;
    const rect = e.currentTarget.getBoundingClientRect();
    eng.targetX = e.clientX - rect.left;
    eng.targetY = e.clientY - rect.top;
  };

  const isLightBackdrop =
    customization.arenaBackdrop === 'crystal_silk' ||
    (customization.arenaBackdrop === 'sync' && themeMode === 'light');

  return (
    <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden select-none">
      {/* Unobtrusive Top Game HUD */}
      <div
        className={`relative z-20 px-3 sm:px-4 py-2 border-b flex items-center justify-between gap-2 shrink-0 ${
          isLightBackdrop
            ? 'border-purple-400/25 bg-white/75 text-[#210F3F]'
            : 'border-purple-300/15 bg-[#190933]/85 text-white'
        } backdrop-blur-md`}
      >
        <div className="flex items-center gap-3 sm:gap-4 min-w-0 text-xs">
          <div className="font-mono font-bold tabular-nums">
            <span className="opacity-70 mr-1">Score</span>
            <span>{hudScore.toLocaleString()}</span>
          </div>
          <div className="inline-flex items-center gap-1 font-mono font-bold tabular-nums text-amber-500 dark:text-amber-300">
            <NeonWorldCoinIcon className="w-4 h-4" />
            <span>+{hudCoins}</span>
          </div>
          <div className="hidden sm:inline-flex items-center gap-1 font-semibold tabular-nums">
            <Shield className="w-3.5 h-3.5 text-sky-500" />
            <span>
              Shield: {hudLives}/3
            </span>
          </div>
          {hudCombo > 1 && (
            <span className="font-mono font-bold text-fuchsia-500 dark:text-fuchsia-300 tabular-nums">
              {hudCombo}x Combo
            </span>
          )}
          {vsMode ? (
            <span className="font-mono font-bold tabular-nums text-cyan-500 dark:text-cyan-300">
              {Math.floor(hudTimeLeft / 60)}:{String(hudTimeLeft % 60).padStart(2, '0')}
            </span>
          ) : (
            <span className="hidden md:inline opacity-75 tabular-nums">
              Wave {hudWave}
            </span>
          )}
          {activeBoostLabel && (
            <span className="hidden lg:inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-300 font-semibold tabular-nums">
              <Zap className="w-3.5 h-3.5" />
              <span>{activeBoostLabel}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={customization.soundEnabled ? 'Mute sound' : 'Enable sound'}
              title={customization.soundEnabled ? 'Mute sound' : 'Enable sound'}
              className="p-1.5 rounded-lg hover:bg-purple-500/15 transition-colors cursor-pointer"
            >
              {customization.soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4 opacity-60" />
              )}
            </button>
          )}
          {gameState === 'PLAYING' && (
            <button
              type="button"
              onClick={() => {
                engineRef.current.state = 'PAUSED';
                setGameState('PAUSED');
              }}
              aria-label="Pause game"
              title="Pause"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Pause</span>
            </button>
          )}
        </div>
      </div>

      {/* Interactive 2D Canvas */}
      <div ref={containerRef} className="relative flex-1 min-h-[320px] w-full overflow-hidden">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          className="block w-full h-full touch-none cursor-crosshair"
        />

        {/* TITLE MENU OVERLAY */}
        {gameState === 'TITLE_MENU' && (
          <div className="absolute inset-0 z-10 flex items-center justify-center p-4 bg-black/25 backdrop-blur-[2px]">
            <div className="w-full max-w-md rounded-2xl border border-purple-400/35 bg-white/90 dark:bg-[#190B33]/92 backdrop-blur-xl p-5 sm:p-6 text-[#210F3F] dark:text-white shadow-2xl space-y-4">
              {onSelectGame && (
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-purple-500/10 dark:bg-white/8">
                  {ARCADE_GAMES.map((g) => {
                    const active = g.id === customization.selectedGame;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => onSelectGame(g.id)}
                        className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-colors truncate cursor-pointer ${
                          active
                            ? 'bg-purple-700 text-white dark:bg-purple-500 shadow-xs'
                            : 'text-[#442874] dark:text-purple-200 hover:bg-purple-500/10'
                        }`}
                      >
                        {g.title.split(' ')[0]}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs text-purple-700 dark:text-purple-300 font-medium">
                  <span>{vsMode ? `VS Duel · ${vsDurationSec}s Blitz` : gameMeta.coinRateLabel}</span>
                  {highScore > 0 && !vsMode && (
                    <span className="font-mono tabular-nums">Best: {highScore.toLocaleString()}</span>
                  )}
                </div>
                <h2 className="text-xl font-bold tracking-tight">{gameMeta.title}</h2>
                <p className="text-xs leading-relaxed text-[#442874] dark:text-purple-200/85">
                  {gameMeta.subtitle}
                </p>
              </div>

              <div className="text-[11px] text-[#442874] dark:text-purple-200/80 border-t border-purple-400/20 pt-2.5 space-y-1">
                <div>{gameMeta.controlHint}</div>
                {equippedBadge && (
                  <div className="font-semibold text-amber-600 dark:text-amber-300">
                    Active Crest: {equippedBadge.name}
                    {equippedBadge.coinMultiplierBonus
                      ? ` (+${Math.round(equippedBadge.coinMultiplierBonus * 100)}% Coins)`
                      : ''}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={startRound}
                  className="flex-1 h-10 px-4 rounded-xl bg-purple-700 hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{vsMode ? 'Start VS Match' : 'Start Game'}</span>
                </button>
                {onOpenCustomize && (
                  <button
                    type="button"
                    onClick={onOpenCustomize}
                    className="h-10 px-3.5 rounded-xl border border-purple-400/35 dark:border-purple-300/25 hover:bg-purple-500/12 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Customize</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* PAUSED OVERLAY */}
        {gameState === 'PAUSED' && (
          <div className="absolute inset-0 z-10 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
            <div className="w-full max-w-xs rounded-2xl border border-purple-400/35 bg-white/92 dark:bg-[#190B33]/94 p-5 text-center text-[#210F3F] dark:text-white shadow-2xl space-y-4">
              <h3 className="text-lg font-bold">Game Paused</h3>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    engineRef.current.state = 'PLAYING';
                    setGameState('PLAYING');
                  }}
                  className="h-10 px-4 rounded-xl bg-purple-700 hover:bg-purple-800 dark:bg-purple-500 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  <span>Resume</span>
                </button>
                <button
                  type="button"
                  onClick={startRound}
                  className="h-9 px-4 rounded-xl border border-purple-400/35 text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-purple-500/12 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restart</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* GAME OVER / ROUND SUMMARY OVERLAY */}
        {gameState === 'GAME_OVER' && (
          <div className="absolute inset-0 z-10 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs">
            <div className="w-full max-w-sm rounded-2xl border border-purple-400/40 bg-white/92 dark:bg-[#190B33]/94 p-5 sm:p-6 text-[#210F3F] dark:text-white shadow-2xl space-y-4 text-center">
              <div className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-amber-500/18 text-amber-500 mx-auto">
                <Trophy className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold">
                  {vsMode ? 'Round Complete' : 'Run Complete'}
                </h3>
                <p className="text-xs text-[#442874] dark:text-purple-200/80">
                  {vsMode
                    ? 'Your score has been synced to the live VS match.'
                    : 'Coins earned have been added directly to your Neon Wallet.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-left">
                <div className="rounded-xl border border-purple-400/25 bg-purple-500/8 px-3 py-2.5">
                  <div className="text-[11px] text-[#442874] dark:text-purple-200/80">
                    Final Score
                  </div>
                  <div className="font-mono text-base font-bold tabular-nums">
                    {hudScore.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2.5">
                  <div className="text-[11px] text-amber-700 dark:text-amber-300">
                    Coins Earned
                  </div>
                  <div className="font-mono text-base font-bold tabular-nums inline-flex items-center gap-1.5">
                    <NeonWorldCoinIcon className="w-4 h-4" />
                    <span>+{hudCoins}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={startRound}
                  className="flex-1 h-10 px-4 rounded-xl bg-purple-700 hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Play Again</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
