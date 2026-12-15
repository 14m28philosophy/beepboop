import React from 'react';
import { GameBadgeDefinition, getGameBadgeById } from '../data/gameBadges';

interface CrestPalette {
  rimLight: string;
  rimDark: string;
  bodyLight: string;
  bodyDark: string;
  coreMain: string;
  wingLight: string;
  wingMid: string;
  wingDark: string;
  wingTrim: string;
  ribbonFill: string;
  ribbonStroke: string;
  ribbonText: string;
  crownLight: string;
  crownDark: string;
  haloColor: string;
}

const CREST_PALETTES: Record<number, CrestPalette> = {
  1: {
    rimLight: '#e2e8f0',
    rimDark: '#94a3b8',
    bodyLight: '#5b21b6',
    bodyDark: '#3b0764',
    coreMain: '#ddd6fe',
    wingLight: '#c4b5fd',
    wingMid: '#8b5cf6',
    wingDark: '#5b21b6',
    wingTrim: '#ede9fe',
    ribbonFill: '#1e1b4b',
    ribbonStroke: '#a78bfa',
    ribbonText: '#ede9fe',
    crownLight: '#facc15',
    crownDark: '#ca8a04',
    haloColor: '#a78bfa',
  },
  2: {
    rimLight: '#fde68a',
    rimDark: '#d97706',
    bodyLight: '#78350f',
    bodyDark: '#451a03',
    coreMain: '#fef3c7',
    wingLight: '#fcd34d',
    wingMid: '#f59e0b',
    wingDark: '#b45309',
    wingTrim: '#fef3c7',
    ribbonFill: '#291507',
    ribbonStroke: '#fbbf24',
    ribbonText: '#fef3c7',
    crownLight: '#fde047',
    crownDark: '#b45309',
    haloColor: '#fbbf24',
  },
  3: {
    rimLight: '#bae6fd',
    rimDark: '#0284c7',
    bodyLight: '#1e40af',
    bodyDark: '#172554',
    coreMain: '#e0f2fe',
    wingLight: '#7dd3fc',
    wingMid: '#38bdf8',
    wingDark: '#0369a1',
    wingTrim: '#e0f2fe',
    ribbonFill: '#0f172a',
    ribbonStroke: '#38bdf8',
    ribbonText: '#e0f2fe',
    crownLight: '#fde047',
    crownDark: '#ca8a04',
    haloColor: '#38bdf8',
  },
  4: {
    rimLight: '#e9d5ff',
    rimDark: '#9333ea',
    bodyLight: '#6d28d9',
    bodyDark: '#3b0764',
    coreMain: '#f5d0fe',
    wingLight: '#d8b4fe',
    wingMid: '#a855f7',
    wingDark: '#6b21a8',
    wingTrim: '#fae8ff',
    ribbonFill: '#2e1065',
    ribbonStroke: '#c084fc',
    ribbonText: '#f5d0fe',
    crownLight: '#fde047',
    crownDark: '#ca8a04',
    haloColor: '#c084fc',
  },
  5: {
    rimLight: '#fde68a',
    rimDark: '#ea580c',
    bodyLight: '#9d174d',
    bodyDark: '#4c0519',
    coreMain: '#fef08a',
    wingLight: '#fbbf24',
    wingMid: '#f97316',
    wingDark: '#be123c',
    wingTrim: '#fef9c3',
    ribbonFill: '#450a0a',
    ribbonStroke: '#fbbf24',
    ribbonText: '#fef08a',
    crownLight: '#fde047',
    crownDark: '#d97706',
    haloColor: '#fbbf24',
  },
  6: {
    rimLight: '#f0abfc',
    rimDark: '#7e22ce',
    bodyLight: '#4338ca',
    bodyDark: '#1e1b4b',
    coreMain: '#bae6fd',
    wingLight: '#67e8f9',
    wingMid: '#c084fc',
    wingDark: '#4f46e5',
    wingTrim: '#f5d0fe',
    ribbonFill: '#17153b',
    ribbonStroke: '#e879f9',
    ribbonText: '#f5d0fe',
    crownLight: '#fde047',
    crownDark: '#ca8a04',
    haloColor: '#38bdf8',
  },
  7: {
    rimLight: '#fde047',
    rimDark: '#b45309',
    bodyLight: '#6d28d9',
    bodyDark: '#2e1065',
    coreMain: '#fef08a',
    wingLight: '#fde68a',
    wingMid: '#a855f7',
    wingDark: '#5b21b6',
    wingTrim: '#fef9c3',
    ribbonFill: '#1e0b36',
    ribbonStroke: '#facc15',
    ribbonText: '#fef08a',
    crownLight: '#fde047',
    crownDark: '#b45309',
    haloColor: '#facc15',
  },
  8: {
    rimLight: '#bae6fd',
    rimDark: '#0284c7',
    bodyLight: '#1d4ed8',
    bodyDark: '#1e1b4b',
    coreMain: '#e0f2fe',
    wingLight: '#a5f3fc',
    wingMid: '#38bdf8',
    wingDark: '#4338ca',
    wingTrim: '#ffffff',
    ribbonFill: '#0f172a',
    ribbonStroke: '#7dd3fc',
    ribbonText: '#e0f2fe',
    crownLight: '#fde047',
    crownDark: '#d97706',
    haloColor: '#38bdf8',
  },
  9: {
    rimLight: '#a7f3d0',
    rimDark: '#059669',
    bodyLight: '#047857',
    bodyDark: '#1e1b4b',
    coreMain: '#ecfdf5',
    wingLight: '#6ee7b7',
    wingMid: '#10b981',
    wingDark: '#3730a3',
    wingTrim: '#fef9c3',
    ribbonFill: '#062c24',
    ribbonStroke: '#34d399',
    ribbonText: '#d1fae5',
    crownLight: '#fde047',
    crownDark: '#b45309',
    haloColor: '#34d399',
  },
  10: {
    rimLight: '#fef08a',
    rimDark: '#b45309',
    bodyLight: '#047857',
    bodyDark: '#064e3b',
    coreMain: '#fef9c3',
    wingLight: '#fde047',
    wingMid: '#f59e0b',
    wingDark: '#0f766e',
    wingTrim: '#ffffff',
    ribbonFill: '#14291f',
    ribbonStroke: '#fde047',
    ribbonText: '#fde047',
    crownLight: '#fde047',
    crownDark: '#b45309',
    haloColor: '#fbbf24',
  },
  11: {
    rimLight: '#e9d5ff',
    rimDark: '#db2777',
    bodyLight: '#6b21a8',
    bodyDark: '#1e1b4b',
    coreMain: '#fae8ff',
    wingLight: '#f0abfc',
    wingMid: '#a855f7',
    wingDark: '#0891b2',
    wingTrim: '#fef08a',
    ribbonFill: '#240b42',
    ribbonStroke: '#f472b6',
    ribbonText: '#fdf4ff',
    crownLight: '#fde047',
    crownDark: '#d97706',
    haloColor: '#f472b6',
  },
  12: {
    rimLight: '#fef08a',
    rimDark: '#d97706',
    bodyLight: '#be185d',
    bodyDark: '#3b0764',
    coreMain: '#ffffff',
    wingLight: '#fde047',
    wingMid: '#f472b6',
    wingDark: '#6d28d9',
    wingTrim: '#fef9c3',
    ribbonFill: '#140b2e',
    ribbonStroke: '#fde047',
    ribbonText: '#fde047',
    crownLight: '#fef08a',
    crownDark: '#b45309',
    haloColor: '#fde047',
  },
};

const GLITTER_STARS = [
  { x: 180, y: 36, s: 5.5, delay: '-0.15s', dur: '1.05s', fill: '#ffffff' },
  { x: 132, y: 62, s: 4.5, delay: '-0.48s', dur: '1.2s', fill: '#fef08a' },
  { x: 228, y: 60, s: 4.8, delay: '-0.82s', dur: '1.1s', fill: '#ffffff' },
  { x: 94, y: 84, s: 4.2, delay: '-0.25s', dur: '1.3s', fill: '#bae6fd' },
  { x: 266, y: 82, s: 4.4, delay: '-0.66s', dur: '1.15s', fill: '#fef08a' },
  { x: 152, y: 98, s: 4, delay: '-0.95s', dur: '1.0s', fill: '#ffffff' },
  { x: 208, y: 100, s: 4.2, delay: '-0.37s', dur: '1.25s', fill: '#fbcfe8' },
  { x: 180, y: 102, s: 5, delay: '-0.55s', dur: '0.95s', fill: '#ffffff' },
  { x: 112, y: 122, s: 4, delay: '-0.12s', dur: '1.18s', fill: '#fef08a' },
  { x: 248, y: 120, s: 4.2, delay: '-0.74s', dur: '1.08s', fill: '#ffffff' },
  { x: 146, y: 148, s: 4.6, delay: '-0.41s', dur: '1.22s', fill: '#bae6fd' },
  { x: 214, y: 150, s: 4.4, delay: '-0.89s', dur: '1.12s', fill: '#fef08a' },
  { x: 70, y: 58, s: 3.6, delay: '-0.31s', dur: '1.35s', fill: '#ffffff' },
  { x: 292, y: 56, s: 3.8, delay: '-0.71s', dur: '1.28s', fill: '#fbcfe8' },
];

const GLITTER_DOTS = [
  { x: 162, y: 48, r: 2, delay: '-0.08s', dur: '0.88s', fill: '#ffffff' },
  { x: 198, y: 47, r: 1.8, delay: '-0.52s', dur: '0.96s', fill: '#fef08a' },
  { x: 116, y: 74, r: 1.9, delay: '-0.29s', dur: '1.04s', fill: '#ffffff' },
  { x: 244, y: 74, r: 2.1, delay: '-0.77s', dur: '0.92s', fill: '#bae6fd' },
  { x: 84, y: 106, r: 1.8, delay: '-0.44s', dur: '1.02s', fill: '#fef08a' },
  { x: 276, y: 108, r: 1.8, delay: '-0.91s', dur: '0.9s', fill: '#ffffff' },
  { x: 166, y: 80, r: 1.7, delay: '-0.19s', dur: '0.85s', fill: '#ffffff' },
  { x: 195, y: 82, r: 1.7, delay: '-0.63s', dur: '0.94s', fill: '#fef08a' },
  { x: 170, y: 124, r: 2, delay: '-0.35s', dur: '0.98s', fill: '#ffffff' },
  { x: 190, y: 126, r: 1.9, delay: '-0.84s', dur: '0.87s', fill: '#fbcfe8' },
  { x: 126, y: 140, r: 1.8, delay: '-0.14s', dur: '1.05s', fill: '#fef08a' },
  { x: 234, y: 140, r: 1.8, delay: '-0.59s', dur: '0.93s', fill: '#ffffff' },
  { x: 60, y: 132, r: 1.6, delay: '-0.49s', dur: '1.1s', fill: '#bae6fd' },
  { x: 300, y: 134, r: 1.6, delay: '-0.96s', dur: '1.0s', fill: '#fef08a' },
  { x: 180, y: 164, r: 2, delay: '-0.24s', dur: '0.91s', fill: '#ffffff' },
];

const CrestWings: React.FC<{ tier: number; style: CrestPalette }> = ({ tier, style }) => {
  if (tier < 2) return null;
  if (tier === 2) {
    return (
      <g>
        <polygon points="-22,-6 -48,-16 -40,0 -45,8 -21,10" fill={style.wingMid} />
        <polygon points="-22,-2 -40,-9 -34,3 -21,6" fill={style.wingLight} />
        <polygon points="22,-6 48,-16 40,0 45,8 21,10" fill={style.wingDark} />
        <polygon points="22,-2 40,-9 34,3 21,6" fill={style.wingMid} />
      </g>
    );
  }
  if (tier === 3 || tier === 4) {
    const outer = tier === 4 ? 76 : 66;
    const inner = tier === 4 ? 62 : 54;
    return (
      <g>
        <polygon points={`-22,-10 -${outer},-28 -${inner},-4 -22,6`} fill={style.wingLight} />
        <polygon points={`-22,2 -${outer - 8},8 -${inner - 6},20 -20,16`} fill={style.wingMid} />
        {tier === 4 && (
          <polygon
            points={`-22,-6 -${outer - 18},-17 -${inner - 14},-1 -22,4`}
            fill={style.wingTrim}
            opacity="0.7"
          />
        )}
        <polygon points={`22,-10 ${outer},-28 ${inner},-4 22,6`} fill={style.wingMid} />
        <polygon points={`22,2 ${outer - 8},8 ${inner - 6},20 20,16`} fill={style.wingDark} />
        {tier === 4 && (
          <polygon
            points={`22,-6 ${outer - 18},-17 ${inner - 14},-1 22,4`}
            fill={style.wingLight}
            opacity="0.65"
          />
        )}
      </g>
    );
  }
  if (tier >= 5 && tier <= 7) {
    return (
      <g>
        <polygon points="-23,-12 -86,-34 -68,-8 -22,4" fill={style.wingLight} />
        <polygon points="-22,-2 -78,-4 -60,12 -21,12" fill={style.wingMid} />
        <polygon points="-20,8 -66,14 -50,25 -18,20" fill={style.wingDark} />
        <polygon points="-23,-8 -68,-22 -56,-6 -22,1" fill={style.wingTrim} opacity="0.55" />
        <polygon points="23,-12 86,-34 68,-8 22,4" fill={style.wingMid} />
        <polygon points="22,-2 78,-4 60,12 21,12" fill={style.wingDark} />
        <polygon points="20,8 66,14 50,25 18,20" fill={style.wingDark} opacity="0.88" />
        <polygon points="23,-8 68,-22 56,-6 22,1" fill={style.wingLight} opacity="0.55" />
      </g>
    );
  }
  const span = tier >= 11 ? 114 : tier >= 9 ? 102 : 94;
  return (
    <g>
      <polygon points={`-22,-14 -${span},-44 -${span - 22},-12 -22,4`} fill={style.wingLight} />
      <polygon points={`22,-14 ${span},-44 ${span - 22},-12 22,4`} fill={style.wingMid} />
      <polygon points={`-22,-4 -${span - 10},-12 -${span - 30},8 -20,12`} fill={style.wingMid} />
      <polygon points={`22,-4 ${span - 10},-12 ${span - 30},8 20,12`} fill={style.wingDark} />
      <polygon points={`-20,6 -${span - 24},12 -${span - 40},26 -18,20`} fill={style.wingDark} />
      <polygon
        points={`20,6 ${span - 24},12 ${span - 40},26 18,20`}
        fill={style.wingDark}
        opacity="0.85"
      />
      <polygon
        points={`-23,-10 -${span - 26},-30 -${span - 40},-10 -22,0`}
        fill={style.wingTrim}
        opacity="0.72"
      />
      <polygon
        points={`23,-10 ${span - 26},-30 ${span - 40},-10 22,0`}
        fill={style.wingLight}
        opacity="0.72"
      />
      {tier >= 11 && (
        <>
          <polygon
            points={`-18,14 -${span - 38},26 -${span - 52},36 -14,25`}
            fill={style.crownLight}
            opacity="0.92"
          />
          <polygon
            points={`18,14 ${span - 38},26 ${span - 52},36 14,25`}
            fill={style.crownDark}
            opacity="0.92"
          />
        </>
      )}
    </g>
  );
};

const CrestRibbons: React.FC<{ tier: number; style: CrestPalette }> = ({ tier, style }) => {
  if (tier < 3) return null;
  if (tier === 3) {
    return (
      <g>
        <path d="M -28 28 L 28 28 L 23 41 L 0 36 L -23 41 Z" fill={style.ribbonStroke} />
        <path d="M -23 30 L 23 30 L 19 38 L 0 34 L -19 38 Z" fill={style.ribbonFill} />
      </g>
    );
  }
  return (
    <g>
      <polygon points="-28,24 -44,44 -28,41 -18,49 -10,30" fill={style.wingDark} />
      <polygon points="28,24 44,44 28,41 18,49 10,30" fill={style.wingMid} />
      {tier === 10 || tier === 12 ? (
        <>
          <rect
            x="-36"
            y="32"
            width="72"
            height="20"
            rx="10"
            fill={style.ribbonFill}
            stroke={style.ribbonStroke}
            strokeWidth="2"
          />
          <text
            x="0"
            y="46"
            textAnchor="middle"
            fill={style.ribbonText}
            fontSize="11"
            fontWeight="900"
            fontFamily="monospace"
          >
            {tier === 12 ? '+50% VIP' : '+25% COIN'}
          </text>
        </>
      ) : (
        <>
          <path d="M -30 28 L 30 28 L 24 42 L 0 38 L -24 42 Z" fill={style.ribbonStroke} />
          <path d="M -26 30 L 26 30 L 21 39 L 0 35 L -21 39 Z" fill={style.ribbonFill} />
        </>
      )}
    </g>
  );
};

const CrestShield: React.FC<{ tier: number; style: CrestPalette }> = ({ tier, style }) => (
  <g>
    <polygon points="0,-31 28,-15 24,14 0,35 -24,14 -28,-15" fill={style.rimLight} />
    <polygon points="0,-31 28,-15 24,14 0,35" fill={style.rimDark} />
    <polygon points="0,-24 21,-11 18,10 0,27 -18,10 -21,-11" fill={style.bodyLight} />
    <polygon points="0,-24 21,-11 18,10 0,27" fill={style.bodyDark} />
    <polygon points="0,-24 -21,-11 -14,-5 0,-14 14,-5 21,-11" fill="#ffffff" opacity="0.14" />
    <polygon
      points="0,-13 11,0 0,13 -11,0"
      fill={style.coreMain}
      className={tier >= 9 ? 'badge-aura-pulse' : undefined}
    />
    <polygon points="0,-13 11,0 0,0" fill="#ffffff" opacity="0.65" />
    <polygon points="0,0 11,0 0,13" fill={style.wingMid} opacity="0.4" />
  </g>
);

const CrestCrown: React.FC<{ tier: number; style: CrestPalette }> = ({ tier, style }) => {
  if (tier < 7) return null;
  return (
    <g>
      {tier >= 11 ? (
        <>
          <path
            d="M -25 -26 L -31 -50 L -16 -37 L -9 -56 L 0 -40 L 9 -56 L 16 -37 L 31 -50 L 25 -26 Z"
            fill={style.crownLight}
            stroke={style.crownDark}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M 0 -40 L 9 -56 L 16 -37 L 31 -50 L 25 -26 L 0 -26 Z"
            fill={style.crownDark}
            opacity="0.28"
          />
          <rect x="-25" y="-29" width="50" height="5" rx="2" fill={style.crownDark} />
        </>
      ) : (
        <>
          <path
            d="M -22 -26 L -26 -48 L -11 -35 L 0 -53 L 11 -35 L 26 -48 L 22 -26 Z"
            fill={style.crownLight}
            stroke={style.crownDark}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M 0 -53 L 11 -35 L 26 -48 L 22 -26 L 0 -26 Z"
            fill={style.crownDark}
            opacity="0.26"
          />
          <rect x="-22" y="-29" width="44" height="5" rx="2" fill={style.crownDark} />
        </>
      )}
    </g>
  );
};

const renderDiamond = (x: number, y: number, r: number, tint = '#e0f2fe') => (
  <g transform={`translate(${x} ${y})`}>
    <polygon
      points={`0,-${r} ${r * 0.85},0 0,${r} -${r * 0.85},0`}
      fill="#ffffff"
      stroke="#38bdf8"
      strokeWidth="0.9"
    />
    <polygon points={`0,-${r} ${r * 0.85},0 0,0`} fill={tint} />
    <polygon points={`0,0 ${r * 0.85},0 0,${r}`} fill="#bae6fd" />
  </g>
);

const renderPearl = (x: number, y: number, r: number) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r={r} fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.8" />
    <circle cx={-r * 0.28} cy={-r * 0.28} r={r * 0.36} fill="#ffffff" />
  </g>
);

const CrestJewels: React.FC<{ tier: number }> = ({ tier }) => {
  if (tier < 9) return null;
  return (
    <g>
      {tier >= 11 ? (
        <>
          {renderDiamond(-9, -57, 4.4)}
          {renderDiamond(9, -57, 4.4)}
          {renderPearl(-31, -51, 3)}
          {renderPearl(31, -51, 3)}
          {renderPearl(-12, -26.5, 2.3)}
          {renderPearl(0, -26.5, 2.6)}
          {renderPearl(12, -26.5, 2.3)}
        </>
      ) : (
        <>
          {renderDiamond(0, -54, 4.8)}
          {renderPearl(-26, -49, 2.8)}
          {renderPearl(26, -49, 2.8)}
          {renderPearl(-10, -26.5, 2.1)}
          {renderPearl(0, -26.5, 2.4)}
          {renderPearl(10, -26.5, 2.1)}
        </>
      )}
      {renderPearl(-29, -11, 3.1)}
      {renderPearl(29, -11, 3.1)}
      {renderPearl(-23, 13, 2.5)}
      {renderPearl(23, 13, 2.5)}
      {renderDiamond(0, 32, 4.2, '#fae8ff')}
      {tier >= 10 && (
        <>
          {renderDiamond(-44, -14, 3.8, '#fef08a')}
          {renderDiamond(44, -14, 3.8, '#fef08a')}
          {renderPearl(-38, 2, 2.6)}
          {renderPearl(38, 2, 2.6)}
        </>
      )}
    </g>
  );
};

interface GameBadgeCrestProps {
  badgeId?: string | null;
  badge?: GameBadgeDefinition;
  size?: 'menu' | 'chat' | 'sm' | 'preview';
  className?: string;
}

export const GameBadgeCrest: React.FC<GameBadgeCrestProps> = ({
  badgeId,
  badge: explicitBadge,
  size = 'menu',
  className = '',
}) => {
  const item = explicitBadge || getGameBadgeById(badgeId);
  if (!item) return null;

  const tier = item.tier;
  const palette = CREST_PALETTES[tier] ?? CREST_PALETTES[1];
  const isEmperor = tier === 12;

  const coreLayers = (
    <>
      <CrestWings tier={tier} style={palette} />
      <CrestRibbons tier={tier} style={palette} />
      <CrestShield tier={tier} style={palette} />
      <CrestCrown tier={tier} style={palette} />
      <CrestJewels tier={tier} />
    </>
  );

  if (size === 'preview') {
    return (
      <div
        title={`${item.name} · ${item.titleTag} (${item.rarity})`}
        className={`relative w-full h-full overflow-hidden select-none ${className}`}
        style={{ background: item.gradientBg }}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(circle at 50% 48%, ${item.accentHex}44 0%, transparent 62%)`,
          }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#090614]/80 via-[#090614]/15 to-transparent pointer-events-none"
        />
        <svg viewBox="0 0 360 200" className="relative z-10 w-full h-full block" role="img" aria-label={item.name}>
          <g transform="translate(180 102)">
            {tier >= 5 && (
              <circle
                r={tier >= 11 ? 74 : 60}
                fill={palette.haloColor}
                fillOpacity={tier >= 10 ? 0.2 : 0.14}
                className="badge-aura-pulse"
              />
            )}
            {tier >= 6 && (
              <g className={tier >= 10 ? 'badge-spin-fast' : 'badge-spin-slow'}>
                <circle
                  r={tier >= 11 ? 72 : 62}
                  fill="none"
                  stroke={palette.haloColor}
                  strokeOpacity="0.55"
                  strokeWidth="1.6"
                  strokeDasharray={tier >= 10 ? '14 8' : '10 10'}
                />
                <circle cx="0" cy={tier >= 11 ? -72 : -62} r="3.6" fill="#ffffff" />
                <circle cx="0" cy={tier >= 11 ? 72 : 62} r="3.6" fill={palette.haloColor} />
              </g>
            )}
            {tier >= 8 && (
              <g className="badge-spin-reverse">
                <circle
                  r={tier >= 11 ? 82 : 70}
                  fill="none"
                  stroke={palette.wingTrim}
                  strokeOpacity="0.38"
                  strokeWidth="1.3"
                  strokeDasharray="6 11"
                />
                {tier >= 10 && (
                  <>
                    <polygon points="0,-78 3,-72 9,-70 3,-68 0,-62 -3,-68 -9,-70 -3,-72" fill="#fde047" />
                    <polygon points="0,62 3,68 9,70 3,72 0,78 -3,72 -9,70 -3,68" fill="#38bdf8" />
                  </>
                )}
              </g>
            )}
            {tier >= 11 && (
              <>
                <polygon
                  points="0,-58 58,0 0,58 -58,0"
                  fill="none"
                  stroke="#ffffff"
                  strokeOpacity="0.38"
                  strokeWidth="1.5"
                  className="badge-spin-slow"
                />
                {isEmperor && (
                  <g className="badge-spin-fast">
                    <circle cx="0" cy="-76" r="4.5" fill="#fde047" stroke="#ffffff" strokeWidth="1.1" />
                    <circle cx="66" cy="-38" r="4" fill="#f472b6" stroke="#ffffff" strokeWidth="1.1" />
                    <circle cx="66" cy="38" r="4.5" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.1" />
                    <circle cx="0" cy="76" r="4" fill="#fde047" stroke="#ffffff" strokeWidth="1.1" />
                    <circle cx="-66" cy="38" r="4.5" fill="#f472b6" stroke="#ffffff" strokeWidth="1.1" />
                    <circle cx="-66" cy="-38" r="4" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.1" />
                  </g>
                )}
              </>
            )}
            {isEmperor ? (
              <g className="badge-front-pulse">{coreLayers}</g>
            ) : tier >= 8 ? (
              <g className="badge-float">{coreLayers}</g>
            ) : (
              <g>{coreLayers}</g>
            )}
          </g>
          {isEmperor && (
            <g className="badge-glitter-envelope" pointerEvents="none">
              {GLITTER_STARS.map((s, idx) => (
                <polygon
                  key={`gs-${idx}`}
                  points={`${s.x},${s.y - s.s} ${s.x + s.s * 0.28},${s.y - s.s * 0.28} ${s.x + s.s},${s.y} ${s.x + s.s * 0.28},${s.y + s.s * 0.28} ${s.x},${s.y + s.s} ${s.x - s.s * 0.28},${s.y + s.s * 0.28} ${s.x - s.s},${s.y} ${s.x - s.s * 0.28},${s.y - s.s * 0.28}`}
                  fill={s.fill}
                  className="badge-glitter-star"
                  style={{ animationDelay: s.delay, animationDuration: s.dur }}
                />
              ))}
              {GLITTER_DOTS.map((d, idx) => (
                <circle
                  key={`gd-${idx}`}
                  cx={d.x}
                  cy={d.y}
                  r={d.r}
                  fill={d.fill}
                  className="badge-glitter-dot"
                  style={{ animationDelay: d.delay, animationDuration: d.dur }}
                />
              ))}
            </g>
          )}
        </svg>
        {tier >= 7 && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-0 z-20 w-16 badge-shimmer ${
              isEmperor
                ? 'bg-gradient-to-r from-transparent via-amber-200/35 to-transparent'
                : 'bg-gradient-to-r from-transparent via-purple-100/20 to-transparent'
            }`}
          />
        )}
      </div>
    );
  }

  // Compact corner medallion for avatar (menu = top-right of avatar, chat = bottom-right of avatar)
  const sizeClass =
    size === 'sm'
      ? 'w-[17px] h-[17px]'
      : size === 'chat'
        ? 'w-[18px] h-[18px]'
        : 'w-[19px] h-[19px]';

  const hasExplicitPosition = /\b(absolute|fixed|sticky|static)\b/.test(className);

  // Tightly frame the 360x200 canvas around the crest (center 180,102) so wings, crown, halos & shimmer look sharp
  const compactViewBox = tier >= 11 ? '62 16 236 172' : tier >= 7 ? '74 22 212 160' : '84 30 192 144';

  return (
    <span
      title={`${item.name} · ${item.titleTag} (${item.rarity})`}
      aria-label={`${item.name} (${item.titleTag})`}
      className={`${hasExplicitPosition ? '' : 'relative '}inline-flex items-center justify-center rounded-full overflow-hidden select-none shrink-0 ring-1 ring-white/55 dark:ring-[#180C30] ${sizeClass} ${className}`}
      style={{
        background: item.gradientBg,
        boxShadow: `0 0 9px ${item.accentHex}88, 0 1px 4px rgba(0,0,0,0.55)`,
      }}
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `radial-gradient(circle at 50% 48%, ${item.accentHex}55 0%, transparent 70%)`,
        }}
      />
      <svg
        viewBox={compactViewBox}
        className="relative z-10 w-full h-full block overflow-visible"
        role="img"
        aria-hidden="true"
      >
        <g transform="translate(180 102)">
          {tier >= 5 && (
            <circle
              r={tier >= 11 ? 74 : 60}
              fill={palette.haloColor}
              fillOpacity={tier >= 10 ? 0.24 : 0.16}
              className="badge-aura-pulse"
            />
          )}
          {tier >= 6 && (
            <g className={tier >= 10 ? 'badge-spin-fast' : 'badge-spin-slow'}>
              <circle
                r={tier >= 11 ? 72 : 62}
                fill="none"
                stroke={palette.haloColor}
                strokeOpacity="0.68"
                strokeWidth="2.4"
                strokeDasharray={tier >= 10 ? '14 8' : '10 10'}
              />
              <circle cx="0" cy={tier >= 11 ? -72 : -62} r="4.2" fill="#ffffff" />
              <circle cx="0" cy={tier >= 11 ? 72 : 62} r="4.2" fill={palette.haloColor} />
            </g>
          )}
          {tier >= 8 && (
            <g className="badge-spin-reverse">
              <circle
                r={tier >= 11 ? 82 : 70}
                fill="none"
                stroke={palette.wingTrim}
                strokeOpacity="0.45"
                strokeWidth="2"
                strokeDasharray="6 11"
              />
              {tier >= 10 && (
                <>
                  <polygon points="0,-78 3,-72 9,-70 3,-68 0,-62 -3,-68 -9,-70 -3,-72" fill="#fde047" />
                  <polygon points="0,62 3,68 9,70 3,72 0,78 -3,72 -9,70 -3,68" fill="#38bdf8" />
                </>
              )}
            </g>
          )}
          {tier >= 11 && (
            <>
              <polygon
                points="0,-58 58,0 0,58 -58,0"
                fill="none"
                stroke="#ffffff"
                strokeOpacity="0.45"
                strokeWidth="2"
                className="badge-spin-slow"
              />
              {isEmperor && (
                <g className="badge-spin-fast">
                  <circle cx="0" cy="-76" r="5" fill="#fde047" stroke="#ffffff" strokeWidth="1.2" />
                  <circle cx="66" cy="-38" r="4.5" fill="#f472b6" stroke="#ffffff" strokeWidth="1.2" />
                  <circle cx="66" cy="38" r="5" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.2" />
                  <circle cx="0" cy="76" r="4.5" fill="#fde047" stroke="#ffffff" strokeWidth="1.2" />
                  <circle cx="-66" cy="38" r="5" fill="#f472b6" stroke="#ffffff" strokeWidth="1.2" />
                  <circle cx="-66" cy="-38" r="4.5" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.2" />
                </g>
              )}
            </>
          )}
          {isEmperor ? (
            <g className="badge-front-pulse">{coreLayers}</g>
          ) : tier >= 8 ? (
            <g className="badge-float">{coreLayers}</g>
          ) : (
            <g>{coreLayers}</g>
          )}
        </g>
        {isEmperor && (
          <g className="badge-glitter-envelope" pointerEvents="none">
            {GLITTER_STARS.map((s, idx) => (
              <polygon
                key={`cgs-${idx}`}
                points={`${s.x},${s.y - s.s} ${s.x + s.s * 0.28},${s.y - s.s * 0.28} ${s.x + s.s},${s.y} ${s.x + s.s * 0.28},${s.y + s.s * 0.28} ${s.x},${s.y + s.s} ${s.x - s.s * 0.28},${s.y + s.s * 0.28} ${s.x - s.s},${s.y} ${s.x - s.s * 0.28},${s.y - s.s * 0.28}`}
                fill={s.fill}
                className="badge-glitter-star"
                style={{ animationDelay: s.delay, animationDuration: s.dur }}
              />
            ))}
            {GLITTER_DOTS.map((d, idx) => (
              <circle
                key={`cgd-${idx}`}
                cx={d.x}
                cy={d.y}
                r={d.r}
                fill={d.fill}
                className="badge-glitter-dot"
                style={{ animationDelay: d.delay, animationDuration: d.dur }}
              />
            ))}
          </g>
        )}
      </svg>
      {tier >= 7 && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 z-20 w-3 badge-shimmer ${
            isEmperor
              ? 'bg-gradient-to-r from-transparent via-amber-200/50 to-transparent'
              : 'bg-gradient-to-r from-transparent via-purple-100/35 to-transparent'
          }`}
        />
      )}
    </span>
  );
};
