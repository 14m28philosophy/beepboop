export interface NoteGradientStop {
  offset: string;
  color: string;
}

export interface NoteColorOption {
  id: string;
  label: string;
  hex: string;
  previewSolid: string;
  isGradient?: boolean;
  gradientCss?: string;
  stops?: NoteGradientStop[];
  glowColor: string;
  isPremium?: boolean;
}

export interface NoteFontOption {
  id: string;
  label: string;
  fontFamily: string;
  sample: string;
  badge: string;
  fontWeight?: string;
  letterSpacing?: string;
  textTransform?: 'uppercase' | 'none';
  isAnimated?: boolean;
  isPremium?: boolean;
}

export const NOTE_COLOR_PALETTE: NoteColorOption[] = [
  {
    id: 'jet',
    label: 'Jet Black',
    hex: '#111827',
    previewSolid: '#111827',
    glowColor: 'rgba(17, 24, 39, 0.45)',
  },
  {
    id: 'gold',
    label: 'Golden Honey',
    hex: '#B45309',
    previewSolid: '#B45309',
    glowColor: 'rgba(217, 119, 6, 0.55)',
  },
  {
    id: 'purple',
    label: 'Royal Purple',
    hex: '#7C3AED',
    previewSolid: '#7C3AED',
    glowColor: 'rgba(139, 92, 246, 0.6)',
  },
  {
    id: 'emerald',
    label: 'Emerald Green',
    hex: '#059669',
    previewSolid: '#059669',
    glowColor: 'rgba(16, 185, 129, 0.55)',
  },
  {
    id: 'rose',
    label: 'Sunset Rose',
    hex: '#E11D48',
    previewSolid: '#E11D48',
    glowColor: 'rgba(244, 63, 94, 0.55)',
  },
  {
    id: 'cyan',
    label: 'Ocean Blue',
    hex: '#0284C7',
    previewSolid: '#0284C7',
    glowColor: 'rgba(56, 189, 248, 0.55)',
  },
  {
    id: 'amber',
    label: 'Warm Amber',
    hex: '#D97706',
    previewSolid: '#D97706',
    glowColor: 'rgba(245, 158, 11, 0.6)',
  },
  {
    id: 'coral',
    label: 'Vibrant Magenta',
    hex: '#DB2777',
    previewSolid: '#DB2777',
    glowColor: 'rgba(236, 72, 153, 0.6)',
  },

  // Premium / Special Shine Color Shades (Last 4) — zero emojis, crisp on both light and dark surfaces
  {
    id: 'gold_shimmer',
    label: 'Golden Silver Shine',
    hex: 'linear-gradient(135deg, #B45309 0%, #F59E0B 35%, #E2E8F0 55%, #92400E 100%)',
    previewSolid: '#D97706',
    isGradient: true,
    gradientCss:
      'linear-gradient(135deg, #B45309 0%, #F59E0B 32%, #FEF08A 52%, #D97706 78%, #92400E 100%)',
    stops: [
      { offset: '0%', color: '#B45309' },
      { offset: '28%', color: '#F59E0B' },
      { offset: '52%', color: '#FDE047' },
      { offset: '78%', color: '#D97706' },
      { offset: '100%', color: '#92400E' },
    ],
    glowColor: 'rgba(245, 158, 11, 0.72)',
    isPremium: true,
  },
  {
    id: 'yellow_orange_shine',
    label: 'Neon Sunburst',
    hex: 'linear-gradient(135deg, #EAB308 0%, #F97316 50%, #DC2626 100%)',
    previewSolid: '#F97316',
    isGradient: true,
    gradientCss: 'linear-gradient(135deg, #EAB308 0%, #FB923C 50%, #DC2626 100%)',
    stops: [
      { offset: '0%', color: '#FACC15' },
      { offset: '38%', color: '#FB923C' },
      { offset: '75%', color: '#F97316' },
      { offset: '100%', color: '#DC2626' },
    ],
    glowColor: 'rgba(251, 146, 60, 0.72)',
    isPremium: true,
  },
  {
    id: 'rainbow_colorful',
    label: 'Rainbow Spectrum',
    hex: 'linear-gradient(135deg, #EC4899 0%, #8B5CF6 35%, #3B82F6 70%, #10B981 100%)',
    previewSolid: '#8B5CF6',
    isGradient: true,
    gradientCss:
      'linear-gradient(135deg, #EC4899 0%, #9333EA 32%, #0284C7 64%, #059669 86%, #D97706 100%)',
    stops: [
      { offset: '0%', color: '#EC4899' },
      { offset: '26%', color: '#A855F7' },
      { offset: '52%', color: '#38BDF8' },
      { offset: '78%', color: '#10B981' },
      { offset: '100%', color: '#F59E0B' },
    ],
    glowColor: 'rgba(192, 132, 252, 0.75)',
    isPremium: true,
  },
  {
    id: 'silver_chrome',
    label: 'Platinum Chrome',
    hex: 'linear-gradient(135deg, #475569 0%, #94A3B8 50%, #334155 100%)',
    previewSolid: '#64748B',
    isGradient: true,
    gradientCss:
      'linear-gradient(135deg, #334155 0%, #64748B 32%, #CBD5E1 52%, #64748B 76%, #1E293B 100%)',
    stops: [
      { offset: '0%', color: '#475569' },
      { offset: '34%', color: '#CBD5E1' },
      { offset: '54%', color: '#F8FAFC' },
      { offset: '76%', color: '#94A3B8' },
      { offset: '100%', color: '#334155' },
    ],
    glowColor: 'rgba(148, 163, 184, 0.8)',
    isPremium: true,
  },
];

export const NOTE_FONT_STYLES: NoteFontOption[] = [
  {
    id: 'sans',
    label: 'Modern Sans',
    fontFamily: '"Plus Jakarta Sans", sans-serif',
    fontWeight: '700',
    letterSpacing: '0.04em',
    textTransform: 'none',
    sample: 'Ag Clean Vibe',
    badge: 'Clean',
  },
  {
    id: 'script',
    label: 'Handwritten Script',
    fontFamily: '"Caveat", cursive',
    fontWeight: '700',
    letterSpacing: '0.03em',
    textTransform: 'none',
    sample: 'Ag Handwritten notes',
    badge: 'Handwritten',
  },
  {
    id: 'serif',
    label: 'Elegant Serif',
    fontFamily: '"Cormorant Garamond", serif',
    fontWeight: '700',
    letterSpacing: '0.05em',
    textTransform: 'none',
    sample: 'Ag Timeless Editorial',
    badge: 'Classic',
  },
  {
    id: 'mono',
    label: 'Tech Monospace',
    fontFamily: '"JetBrains Mono", monospace',
    fontWeight: '700',
    letterSpacing: '0.04em',
    textTransform: 'none',
    sample: 'Ag Terminal Code',
    badge: 'Terminal',
  },
  {
    id: 'display',
    label: 'Bold Display',
    fontFamily: '"Plus Jakarta Sans", sans-serif',
    fontWeight: '900',
    letterSpacing: '0.09em',
    textTransform: 'uppercase',
    sample: 'AG LOUD & CLEAR',
    badge: 'Display',
  },
  {
    id: 'neon_glow',
    label: 'Snake Crawl (Animated)',
    fontFamily: '"Plus Jakarta Sans", sans-serif',
    fontWeight: '900',
    letterSpacing: '0.07em',
    textTransform: 'uppercase',
    sample: 'AG SNAKE CRAWL',
    badge: 'Animated',
    isAnimated: true,
    isPremium: true,
  },
  {
    id: 'shimmer_wave',
    label: 'Eiffel Glitter (Animated)',
    fontFamily: '"Caveat", cursive',
    fontWeight: '700',
    letterSpacing: '0.04em',
    textTransform: 'none',
    sample: 'Ag Eiffel Glitter',
    badge: 'Animated',
    isAnimated: true,
    isPremium: true,
  },
];

function normalizeStyleString(val: string): string {
  return val.replace(/\s+/g, '').toLowerCase();
}

export function resolveNoteColorSpec(raw?: string): NoteColorOption {
  const cleaned = typeof raw === 'string' ? raw.trim() : '';
  if (!cleaned) {
    return NOTE_COLOR_PALETTE[1];
  }
  const normalized = normalizeStyleString(cleaned);
  const matched = NOTE_COLOR_PALETTE.find(
    (c) =>
      c.id.toLowerCase() === cleaned.toLowerCase() ||
      normalizeStyleString(c.hex) === normalized ||
      (c.gradientCss ? normalizeStyleString(c.gradientCss) === normalized : false)
  );
  if (matched) return matched;

  if (/^#[0-9a-f]{3,8}$/i.test(cleaned)) {
    return {
      id: cleaned,
      label: 'Custom Color',
      hex: cleaned,
      previewSolid: cleaned,
      glowColor: 'rgba(168, 85, 247, 0.55)',
    };
  }

  return NOTE_COLOR_PALETTE[1];
}

export function resolveNoteFontSpec(id?: string): NoteFontOption {
  const cleaned = typeof id === 'string' ? id.trim().toLowerCase() : '';
  return NOTE_FONT_STYLES.find((f) => f.id === cleaned) || NOTE_FONT_STYLES[0];
}

const EMOJI_STRIP_REGEX =
  /(\p{Extended_Pictographic}|\p{Emoji_Presentation}|\uD83C[\uDDE6-\uDDFF]{2}|\uFE0F|\u200D)+/gu;

export function stripNoteEmojisLive(raw: string): string {
  return raw.replace(EMOJI_STRIP_REGEX, '');
}

export function stripNoteEmojis(raw: string): string {
  return raw.replace(EMOJI_STRIP_REGEX, '').trim();
}

/**
 * Generates a multi-turn smooth sinusoidal open spline around (cx, cy) with integer lobes
 * so animating <textPath startOffset="0%" -> "33.3333%"> glides letters smoothly up and
 * down across every wave crest like a slithering snake with zero seam jump.
 */
export function buildSnakeOrbitPathD(
  cx: number,
  cy: number,
  radius: number,
  waveAmplitude: number,
  lobes: number = 6,
  turns: number = 3
): string {
  const stepsPerTurn = 72;
  const totalSteps = Math.max(stepsPerTurn, Math.round(stepsPerTurn * turns));
  const safeLobes = Math.max(2, Math.round(lobes));
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= totalSteps; i++) {
    const theta = (i / stepsPerTurn) * Math.PI * 2;
    const r = radius + waveAmplitude * Math.sin(safeLobes * theta);
    pts.push({
      x: cx + r * Math.cos(theta),
      y: cy + r * Math.sin(theta),
    });
  }
  const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  });
  const parts: string[] = [`M ${pts[0].x.toFixed(2)},${pts[0].y.toFixed(2)}`];
  for (let i = 1; i < pts.length - 1; i++) {
    const m = mid(pts[i], pts[i + 1]);
    parts.push(`Q ${pts[i].x.toFixed(2)},${pts[i].y.toFixed(2)} ${m.x.toFixed(2)},${m.y.toFixed(2)}`);
  }
  const last = pts[pts.length - 1];
  parts.push(`L ${last.x.toFixed(2)},${last.y.toFixed(2)}`);
  return parts.join(' ');
}

export interface EiffelSparklePoint {
  cx: number;
  cy: number;
  size: number;
  delay: string;
  dur: string;
  isStar: boolean;
}

/**
 * Places sparkling 4-point diamond stars & micro glitter points along the orbit ring
 * for the Eiffel Tower illumination cycle (slow wake -> brilliant glitter -> fade off).
 */
export function buildEiffelSparkleRing(
  center: number,
  radius: number,
  starScale: number = 1
): EiffelSparklePoint[] {
  const count = 12;
  const points: EiffelSparklePoint[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (i % 2 === 0 ? 0.08 : -0.05);
    const radialOffset = (i % 3 === 0 ? 1.8 : i % 3 === 1 ? -1.4 : 0.4) * starScale;
    const r = radius + radialOffset;
    points.push({
      cx: center + r * Math.cos(angle),
      cy: center + r * Math.sin(angle),
      size: (i % 2 === 0 ? 2.8 : 1.7) * starScale,
      delay: `${((i * 0.23) % 1.4).toFixed(2)}s`,
      dur: `${(0.75 + (i % 4) * 0.14).toFixed(2)}s`,
      isStar: i % 2 === 0,
    });
  }
  return points;
}
