import React, { useEffect, useRef } from 'react';
import {
  COLLECTION_SPECS,
  createCollectionRunner,
  getChatThemeById,
} from '../utils/chatThemes';

interface ChatThemeBackdropProps {
  themeId: string;
  themeMode: 'dark' | 'light';
  silkDarkSrc: string;
  silkLightSrc: string;
}

const STAR_SEEDS = Array.from({ length: 48 }, (_, i) => {
  const s1 = Math.sin(i * 127.1 + 31.7) * 43758.5453;
  const s2 = Math.sin(i * 269.5 + 183.3) * 43758.5453;
  const s3 = Math.sin(i * 419.2 + 97.1) * 43758.5453;
  return {
    x: (s1 - Math.floor(s1)) * 100,
    y: (s2 - Math.floor(s2)) * 100,
    size: 1.5 + (s3 - Math.floor(s3)) * 2.2,
    delay: ((i * 0.37) % 4).toFixed(2),
    duration: (2.8 + (i % 5) * 0.7).toFixed(2),
  };
});

export const ChatThemeBackdrop: React.FC<ChatThemeBackdropProps> = ({
  themeId,
  themeMode,
  silkDarkSrc,
  silkLightSrc,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const themeDef = getChatThemeById(themeId);

  useEffect(() => {
    if (themeDef.engineKind !== 'collection') return;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const specIdx = themeDef.collectionIndex ?? 0;
    const spec = COLLECTION_SPECS[specIdx];
    const isLive = spec ? spec.mode !== 'neon' : true;

    const rect = container.getBoundingClientRect();
    canvas.width = Math.max(200, Math.round(rect.width));
    canvas.height = Math.max(200, Math.round(rect.height));

    const runner = createCollectionRunner(canvas, specIdx, themeMode);
    runner.step();

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(200, Math.round(entry.contentRect.width));
        const h = Math.max(200, Math.round(entry.contentRect.height));
        if (w > 0 && h > 0) {
          runner.updateSize(w, h);
          runner.step();
        }
      }
    });
    resizeObserver.observe(container);

    let rafId = 0;
    let active = true;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (isLive && !prefersReducedMotion) {
      const tick = () => {
        if (!active) return;
        runner.step();
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      active = false;
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
    };
  }, [themeDef.engineKind, themeDef.collectionIndex, themeMode]);

  if (themeDef.engineKind === 'silk') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
      >
        <img
          src={themeMode === 'dark' ? silkDarkSrc : silkLightSrc}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center opacity-85 dark:opacity-90 transition-opacity duration-500"
        />
        <div className="absolute inset-0 chat-backdrop-texture bg-gradient-to-b from-[#EDE6FC]/26 via-[#E4DAF9]/16 to-[#D7C7F5]/30 dark:from-[#1B1032]/28 dark:via-[#1E1336]/18 dark:to-[#140B26]/36" />
      </div>
    );
  }

  if (themeDef.engineKind === 'preset' && themeDef.presetConfig) {
    const { darkGradient, lightGradient, accentDark, accentLight, stars, aurora } =
      themeDef.presetConfig;
    const cols = themeMode === 'dark' ? darkGradient : lightGradient;
    const accent = themeMode === 'dark' ? accentDark : accentLight;

    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none transition-colors duration-500"
        style={{
          background: `linear-gradient(155deg, ${cols[0]} 0%, ${cols[1]} 52%, ${cols[2]} 100%)`,
        }}
      >
        {/* Ambient Accent Glow */}
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(circle at 76% 18%, ${accent}38 0%, transparent 55%), radial-gradient(circle at 20% 82%, ${accent}2a 0%, transparent 60%)`,
          }}
        />

        {aurora && (
          <div
            className="absolute -inset-12 opacity-60 animate-pulse"
            style={{
              animationDuration: '7s',
              background: `conic-gradient(from 140deg at 50% 45%, transparent 0deg, ${accent}33 75deg, transparent 155deg, ${accent}26 240deg, transparent 340deg)`,
              filter: 'blur(42px)',
            }}
          />
        )}

        {stars && (
          <div className="absolute inset-0">
            {STAR_SEEDS.map((s, idx) => (
              <span
                key={idx}
                className="absolute rounded-full animate-pulse"
                style={{
                  left: `${s.x}%`,
                  top: `${s.y}%`,
                  width: `${s.size}px`,
                  height: `${s.size}px`,
                  backgroundColor: themeMode === 'dark' ? '#ffffff' : accent,
                  opacity: themeMode === 'dark' ? 0.65 : 0.38,
                  animationDelay: `${s.delay}s`,
                  animationDuration: `${s.duration}s`,
                }}
              />
            ))}
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-b from-white/10 via-transparent to-black/15 dark:from-black/15 dark:via-transparent dark:to-black/30" />
      </div>
    );
  }

  // Collection animated / still canvas theme
  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
      {/* Gentle optical scrim so chat messages & controls remain readable */}
      <div
        className={`absolute inset-0 transition-colors duration-300 ${
          themeMode === 'dark'
            ? 'bg-gradient-to-b from-[#0C0618]/22 via-transparent to-[#0C0618]/32'
            : 'bg-gradient-to-b from-[#F4EEFD]/18 via-transparent to-[#E9DDFC]/24'
        }`}
      />
    </div>
  );
};
