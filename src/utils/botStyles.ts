import type { CSSProperties } from 'react';
import type {
  BotChartColorTheme,
  BotColorPreset,
  BotFontStyle,
  BotMessageStyle,
} from '../types/chat.ts';

export const BOT_COLOR_PRESETS: BotColorPreset[] = [
  'default',
  'purple',
  'red',
  'rose',
  'pink',
  'orange',
  'amber',
  'emerald',
  'teal',
  'sky',
  'blue',
  'indigo',
  'slate',
  'rainbow',
  'mix',
  'sunset',
  'neon',
  'gold',
  'ocean',
  'aurora',
];

export const BOT_FONT_STYLES: BotFontStyle[] = [
  'default',
  'serif',
  'mono',
  'handwritten',
  'bold',
  'italic',
];

const HEX_COLOR_REGEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

const NAMED_HEX_MAP: Record<string, string> = {
  red: '#EF4444',
  lal: '#EF4444',
  crimson: '#DC2626',
  scarlet: '#EF4444',
  rose: '#F43F5E',
  pink: '#EC4899',
  gulabi: '#EC4899',
  hotpink: '#EC4899',
  magenta: '#D946EF',
  fuchsia: '#D946EF',
  purple: '#8B5CF6',
  violet: '#7C3AED',
  lavender: '#A78BFA',
  indigo: '#6366F1',
  blue: '#3B82F6',
  royal: '#2563EB',
  navy: '#1E40AF',
  sky: '#0EA5E9',
  neela: '#0EA5E9',
  cyan: '#06B6D4',
  aqua: '#06B6D4',
  teal: '#14B8A6',
  turquoise: '#14B8A6',
  emerald: '#10B981',
  green: '#22C55E',
  hara: '#22C55E',
  lime: '#84CC16',
  mint: '#34D399',
  yellow: '#EAB308',
  peela: '#EAB308',
  gold: '#F59E0B',
  golden: '#F59E0B',
  amber: '#F59E0B',
  orange: '#F97316',
  coral: '#FB7185',
  peach: '#FDBA74',
  brown: '#B45309',
  black: '#1E293B',
  dark: '#334155',
  slate: '#64748B',
  gray: '#6B7280',
  grey: '#6B7280',
  silver: '#94A3B8',
  white: '#F8FAFC',
};

export function resolveCssColor(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const val = raw.trim().toLowerCase();
  if (!val) return undefined;
  if (HEX_COLOR_REGEX.test(val)) return val;
  if (NAMED_HEX_MAP[val]) return NAMED_HEX_MAP[val];
  return undefined;
}

export function normalizeBotColorPreset(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const val = trimmed.toLowerCase();

  if (val === 'default' || val === 'normal') return 'default';
  if (
    val === 'rainbow' ||
    val === 'satrangi' ||
    val === 'vibgyor' ||
    val === '7color' ||
    val === '7colors' ||
    val.includes('rainbow')
  ) {
    return 'rainbow';
  }
  if (
    val === 'mix' ||
    val === 'mixed' ||
    val === 'multicolor' ||
    val === 'multi-color' ||
    val === 'multi' ||
    val === 'colorful' ||
    val === 'colourful' ||
    val === 'all' ||
    val === 'allcolors' ||
    val === 'gradient' ||
    val === 'rangbirangi'
  ) {
    return 'mix';
  }
  if (val === 'sunset' || val === 'neon' || val === 'gold' || val === 'ocean' || val === 'aurora') {
    return val;
  }
  if (val === 'violet' || val === 'lavender') return 'purple';
  if (val === 'crimson' || val === 'scarlet' || val === 'lal') return 'red';
  if (val === 'magenta' || val === 'fuchsia' || val === 'gulabi' || val === 'hotpink') return 'pink';
  if (val === 'golden' || val === 'yellow' || val === 'peela') return 'gold';
  if (val === 'green' || val === 'hara' || val === 'mint' || val === 'lime') return 'emerald';
  if (val === 'cyan' || val === 'aqua' || val === 'neela') return 'sky';
  if (val === 'navy' || val === 'royal') return 'blue';
  if (val === 'black' || val === 'dark' || val === 'gray' || val === 'grey' || val === 'silver' || val === 'white') {
    return 'slate';
  }
  if ((BOT_COLOR_PRESETS as string[]).includes(val)) {
    return val;
  }

  // Allow custom hex or comma-separated multi-color mix (e.g. "#ff0080,#7928ca,#00dfd8")
  if (HEX_COLOR_REGEX.test(val)) {
    return val.slice(0, 16);
  }
  if (val.includes(',')) {
    const parts = val
      .split(',')
      .map((p) => resolveCssColor(p))
      .filter((c): c is string => Boolean(c));
    if (parts.length >= 2) {
      return parts.slice(0, 6).join(',').slice(0, 72);
    }
    if (parts.length === 1) {
      return parts[0];
    }
  }
  return undefined;
}

export function normalizeBotFontStyle(raw: unknown): BotFontStyle | undefined {
  if (typeof raw !== 'string') return undefined;
  const val = raw.trim().toLowerCase();
  if (!val || val === 'default' || val === 'normal') return 'default';
  if (val === 'handwriting' || val === 'handwritten' || val === 'cursive' || val === 'script') {
    return 'handwritten';
  }
  if (val === 'serif' || val === 'editorial' || val === 'classic' || val === 'book') {
    return 'serif';
  }
  if (val === 'mono' || val === 'monospace' || val === 'code' || val === 'typewriter') {
    return 'mono';
  }
  if (val === 'bold' || val === 'strong' || val === 'heavy') {
    return 'bold';
  }
  if (val === 'italic' || val === 'slanted') {
    return 'italic';
  }
  return undefined;
}

export function normalizeChartColorTheme(raw: unknown): BotChartColorTheme | undefined {
  if (typeof raw !== 'string') return undefined;
  const val = raw.trim().toLowerCase();
  if (!val || val === 'default' || val === 'normal') return 'default';
  if (val.includes('rainbow') || val === 'satrangi' || val === 'vibgyor') return 'rainbow';
  if (
    val === 'mix' ||
    val === 'mixed' ||
    val === 'multicolor' ||
    val === 'multi-color' ||
    val === 'multi' ||
    val === 'colorful' ||
    val === 'all' ||
    val === 'allcolors'
  ) {
    return 'mix';
  }
  if (
    val === 'sunset' ||
    val === 'neon' ||
    val === 'ocean' ||
    val === 'forest' ||
    val === 'gold' ||
    val === 'pastel' ||
    val === 'custom'
  ) {
    return val;
  }
  return undefined;
}

const BUBBLE_COLOR_CLASS_MAP: Record<BotColorPreset, string> = {
  default:
    'border-purple-400/30 dark:border-purple-300/20 bg-[#EAE2FB] dark:bg-[#2C1C4C]',
  purple:
    'border-purple-500/45 dark:border-purple-400/35 bg-[#E6D6FC] dark:bg-[#331B5E]',
  red: 'border-red-400/45 dark:border-red-400/30 bg-red-100/95 dark:bg-red-950/70',
  rose: 'border-rose-400/45 dark:border-rose-400/30 bg-rose-100/95 dark:bg-rose-950/70',
  pink: 'border-pink-400/45 dark:border-pink-400/30 bg-pink-100/95 dark:bg-pink-950/70',
  orange:
    'border-orange-400/45 dark:border-orange-400/30 bg-orange-100/95 dark:bg-orange-950/70',
  amber:
    'border-amber-400/50 dark:border-amber-400/30 bg-amber-100/95 dark:bg-amber-950/65',
  emerald:
    'border-emerald-400/45 dark:border-emerald-400/30 bg-emerald-100/95 dark:bg-emerald-950/65',
  teal: 'border-teal-400/45 dark:border-teal-400/30 bg-teal-100/95 dark:bg-teal-950/65',
  sky: 'border-sky-400/45 dark:border-sky-400/30 bg-sky-100/95 dark:bg-sky-950/70',
  blue: 'border-blue-400/45 dark:border-blue-400/30 bg-blue-100/95 dark:bg-blue-950/70',
  indigo:
    'border-indigo-400/45 dark:border-indigo-400/30 bg-indigo-100/95 dark:bg-indigo-950/70',
  slate:
    'border-slate-400/45 dark:border-slate-400/30 bg-slate-200/95 dark:bg-slate-900/85',
  rainbow: 'bot-rainbow-bubble',
  mix: 'bot-mix-bubble',
  sunset:
    'border-orange-400/45 dark:border-rose-400/30 bg-gradient-to-br from-rose-100 via-orange-100 to-amber-100 dark:from-rose-950/80 dark:via-orange-950/70 dark:to-amber-950/70',
  neon:
    'border-cyan-400/55 dark:border-fuchsia-400/40 bg-gradient-to-br from-cyan-100 via-fuchsia-100 to-lime-100 dark:from-[#0f172a] dark:via-[#2e1065] dark:to-[#064e3b]',
  gold:
    'border-amber-400/60 dark:border-yellow-400/35 bg-gradient-to-br from-amber-100 via-yellow-100 to-orange-100 dark:from-amber-950/80 dark:via-yellow-950/65 dark:to-orange-950/70',
  ocean:
    'border-cyan-400/45 dark:border-sky-400/30 bg-gradient-to-br from-sky-100 via-cyan-100 to-teal-100 dark:from-sky-950/80 dark:via-cyan-950/75 dark:to-teal-950/75',
  aurora:
    'border-emerald-400/45 dark:border-indigo-400/35 bg-gradient-to-br from-emerald-100 via-cyan-100 to-violet-100 dark:from-emerald-950/75 dark:via-teal-950/70 dark:to-violet-950/75',
};

const TEXT_COLOR_CLASS_MAP: Record<BotColorPreset, string> = {
  default: 'text-[#210F3F] dark:text-[#F5EEFF]',
  purple: 'text-purple-900 dark:text-purple-200',
  red: 'text-red-700 dark:text-red-300',
  rose: 'text-rose-700 dark:text-rose-300',
  pink: 'text-pink-700 dark:text-pink-300',
  orange: 'text-orange-700 dark:text-orange-300',
  amber: 'text-amber-800 dark:text-amber-200',
  emerald: 'text-emerald-800 dark:text-emerald-200',
  teal: 'text-teal-800 dark:text-teal-200',
  sky: 'text-sky-800 dark:text-sky-200',
  blue: 'text-blue-800 dark:text-blue-200',
  indigo: 'text-indigo-800 dark:text-indigo-200',
  slate: 'text-slate-900 dark:text-slate-100',
  rainbow: 'bot-rainbow-text font-semibold',
  mix: 'bot-mix-text font-semibold',
  sunset:
    'bg-gradient-to-r from-rose-600 via-orange-500 to-amber-600 dark:from-rose-300 dark:via-orange-300 dark:to-amber-200 bg-clip-text text-transparent font-semibold',
  neon:
    'bg-gradient-to-r from-cyan-600 via-fuchsia-600 to-emerald-600 dark:from-cyan-300 dark:via-fuchsia-300 dark:to-lime-300 bg-clip-text text-transparent font-semibold',
  gold: 'text-amber-700 dark:text-yellow-300 font-semibold',
  ocean:
    'bg-gradient-to-r from-blue-700 via-cyan-600 to-teal-600 dark:from-sky-300 dark:via-cyan-300 dark:to-emerald-300 bg-clip-text text-transparent font-semibold',
  aurora:
    'bg-gradient-to-r from-emerald-600 via-sky-600 to-purple-600 dark:from-emerald-300 dark:via-cyan-300 dark:to-purple-300 bg-clip-text text-transparent font-semibold',
};

const FONT_STYLE_CLASS_MAP: Record<BotFontStyle, string> = {
  default: '',
  serif: 'font-display text-[17px] sm:text-[18px] leading-relaxed tracking-wide',
  mono: 'font-mono text-[12.5px] sm:text-[13px] leading-relaxed',
  handwritten:
    'font-[family-name:var(--font-handwritten)] text-[19px] sm:text-[21px] leading-snug tracking-wide',
  bold: 'font-bold tracking-tight',
  italic: 'italic',
};

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return `rgba(124, 58, 237, ${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getBotBubbleThemeClasses(botStyle?: BotMessageStyle): {
  bubbleClass: string;
  textClass: string;
  fontClass: string;
  bubbleInlineStyle?: CSSProperties;
  textInlineStyle?: CSSProperties;
} {
  const rawBubble = normalizeBotColorPreset(botStyle?.bubbleColor) || 'default';
  const rawText = normalizeBotColorPreset(botStyle?.textColor) || 'default';
  const fontKey = normalizeBotFontStyle(botStyle?.fontStyle) || 'default';

  let bubbleClass = BUBBLE_COLOR_CLASS_MAP[rawBubble as BotColorPreset] || '';
  let bubbleInlineStyle: CSSProperties | undefined;
  if (!bubbleClass) {
    if (rawBubble.includes(',')) {
      const stops = rawBubble
        .split(',')
        .map((c) => resolveCssColor(c))
        .filter((c): c is string => Boolean(c));
      if (stops.length >= 2) {
        bubbleClass = 'border-purple-400/40 dark:border-white/20';
        bubbleInlineStyle = {
          backgroundImage: `linear-gradient(135deg, ${stops
            .map((c) => hexToRgba(c, 0.24))
            .join(', ')})`,
          borderColor: hexToRgba(stops[0], 0.5),
        };
      } else {
        bubbleClass = BUBBLE_COLOR_CLASS_MAP.default;
      }
    } else if (HEX_COLOR_REGEX.test(rawBubble)) {
      bubbleClass = 'border';
      bubbleInlineStyle = {
        backgroundColor: hexToRgba(rawBubble, 0.22),
        borderColor: hexToRgba(rawBubble, 0.48),
      };
    } else {
      bubbleClass = BUBBLE_COLOR_CLASS_MAP.default;
    }
  }

  let textClass = TEXT_COLOR_CLASS_MAP[rawText as BotColorPreset] || '';
  let textInlineStyle: CSSProperties | undefined;
  if (!textClass) {
    if (rawText.includes(',')) {
      const stops = rawText
        .split(',')
        .map((c) => resolveCssColor(c))
        .filter((c): c is string => Boolean(c));
      if (stops.length >= 2) {
        textClass = 'bg-clip-text text-transparent font-semibold';
        textInlineStyle = {
          backgroundImage: `linear-gradient(90deg, ${stops.join(', ')})`,
        };
      } else {
        textClass = TEXT_COLOR_CLASS_MAP.default;
      }
    } else if (HEX_COLOR_REGEX.test(rawText)) {
      textClass = '';
      textInlineStyle = { color: rawText };
    } else {
      textClass = TEXT_COLOR_CLASS_MAP.default;
    }
  }

  return {
    bubbleClass,
    textClass,
    fontClass: FONT_STYLE_CLASS_MAP[fontKey],
    ...(bubbleInlineStyle ? { bubbleInlineStyle } : {}),
    ...(textInlineStyle ? { textInlineStyle } : {}),
  };
}

const CHART_THEME_PALETTES: Record<BotChartColorTheme, string[]> = {
  default: ['#7C3AED', '#6366F1', '#10B981', '#F43F5E', '#0EA5E9', '#F59E0B'],
  rainbow: [
    '#EF4444',
    '#F97316',
    '#FACC15',
    '#22C55E',
    '#06B6D4',
    '#3B82F6',
    '#8B5CF6',
    '#EC4899',
  ],
  mix: [
    '#EC4899',
    '#8B5CF6',
    '#06B6D4',
    '#10B981',
    '#F59E0B',
    '#EF4444',
    '#3B82F6',
    '#84CC16',
  ],
  sunset: ['#FB7185', '#F43F5E', '#F97316', '#F59E0B', '#FACC15', '#EC4899'],
  neon: ['#00F5D4', '#00BBF9', '#F15BB5', '#9B5DE5', '#FEE440', '#38B000'],
  ocean: ['#0284C7', '#06B6D4', '#14B8A6', '#3B82F6', '#0EA5E9', '#6366F1'],
  forest: ['#15803D', '#10B981', '#22C55E', '#84CC16', '#14B8A6', '#059669'],
  gold: ['#F59E0B', '#D97706', '#FBBF24', '#EA580C', '#CA8A04', '#FDE047'],
  pastel: ['#F9A8D4', '#C4B5FD', '#93C5FD', '#6EE7B7', '#FDE68A', '#FDBA74'],
  custom: ['#7C3AED', '#EC4899', '#0EA5E9', '#10B981', '#F59E0B', '#EF4444'],
};

export function getPaletteForChartTheme(
  theme?: BotChartColorTheme,
  customColors?: string[]
): string[] {
  const cleanedCustom = Array.isArray(customColors)
    ? customColors
        .map((c) => resolveCssColor(c))
        .filter((c): c is string => Boolean(c))
    : [];
  if (cleanedCustom.length > 0) {
    return cleanedCustom;
  }
  return CHART_THEME_PALETTES[theme || 'default'] || CHART_THEME_PALETTES.default;
}
