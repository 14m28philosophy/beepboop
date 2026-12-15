export type ReactionAnimKind =
  | 'rxn-heartbeat'
  | 'rxn-laugh'
  | 'rxn-dazzle'
  | 'rxn-party'
  | 'rxn-flame'
  | 'rxn-zap'
  | 'rxn-sparkle'
  | 'rxn-thumbsup'
  | 'rxn-thumbsdown'
  | 'rxn-clap'
  | 'rxn-flex'
  | 'rxn-pray'
  | 'rxn-gasp'
  | 'rxn-peek'
  | 'rxn-shiver'
  | 'rxn-sleep'
  | 'rxn-rocket'
  | 'rxn-trophy'
  | 'rxn-steam'
  | 'rxn-cool'
  | 'rxn-huff'
  | 'rxn-rattle'
  | 'rxn-idea'
  | 'rxn-pin';

export interface ReactionVisualSpec {
  animClass: ReactionAnimKind;
  label: string;
  /** Soft light-mode glossy surface gradient */
  lightSurface: string;
  /** Rich dark-mode glossy surface gradient */
  darkSurface: string;
  /** Border ring color */
  borderClass: string;
  /** Shadow / colored aura */
  glowShadow: string;
  /** Accent color dot or highlight */
  accentHex: string;
}

export interface PlushEmojiAsset {
  emoji: string;
  peClass: string;
  src: string;
  label: string;
  category: 'Expressions' | 'Hearts & Vibes' | 'Gestures & Work';
  hasSparkleOverlay?: boolean;
}

export const PLUSH_EMOJI_CATALOG: PlushEmojiAsset[] = [
  // Expressions (15)
  { emoji: '😄', peClass: 'pe-1f604', src: '/assets/plush-emojis/pe-1f604.webp', label: 'Happy', category: 'Expressions' },
  { emoji: '😘', peClass: 'pe-1f618', src: '/assets/plush-emojis/pe-1f618.webp', label: 'Kiss', category: 'Expressions' },
  { emoji: '😅', peClass: 'pe-1f605', src: '/assets/plush-emojis/pe-1f605.webp', label: 'Relieved', category: 'Expressions' },
  { emoji: '😜', peClass: 'pe-1f61c', src: '/assets/plush-emojis/pe-1f61c.webp', label: 'Playful', category: 'Expressions' },
  { emoji: '😏', peClass: 'pe-1f60f', src: '/assets/plush-emojis/pe-1f60f.webp', label: 'Smirk', category: 'Expressions' },
  { emoji: '🙂', peClass: 'pe-1f642', src: '/assets/plush-emojis/pe-1f642.webp', label: 'Smile', category: 'Expressions' },
  { emoji: '😎', peClass: 'pe-1f60e', src: '/assets/plush-emojis/pe-1f60e.webp', label: 'Cool', category: 'Expressions' },
  { emoji: '😠', peClass: 'pe-1f620', src: '/assets/plush-emojis/pe-1f620.webp', label: 'Angry', category: 'Expressions' },
  { emoji: '😮', peClass: 'pe-1f62e', src: '/assets/plush-emojis/pe-1f62e.webp', label: 'Whoa', category: 'Expressions' },
  { emoji: '🤔', peClass: 'pe-1f914', src: '/assets/plush-emojis/pe-1f914.webp', label: 'Thinking', category: 'Expressions' },
  { emoji: '😭', peClass: 'pe-1f62d', src: '/assets/plush-emojis/pe-1f62d.webp', label: 'Sobbing', category: 'Expressions' },
  { emoji: '😔', peClass: 'pe-1f614', src: '/assets/plush-emojis/pe-1f614.webp', label: 'Pensive', category: 'Expressions' },
  { emoji: '😒', peClass: 'pe-1f612', src: '/assets/plush-emojis/pe-1f612.webp', label: 'Unamused', category: 'Expressions' },
  { emoji: '🤗', peClass: 'pe-1f917', src: '/assets/plush-emojis/pe-1f917.webp', label: 'Hug', category: 'Expressions' },
  { emoji: '😂', peClass: 'pe-1f602', src: '/assets/plush-emojis/pe-1f602.webp', label: 'Laugh', category: 'Expressions' },
  { emoji: '💀', peClass: 'pe-1f480', src: '/assets/plush-emojis/pe-1f480.webp', label: 'Dead Funny', category: 'Expressions' },

  // Hearts & Vibes (17)
  { emoji: '❤️', peClass: 'pe-2764', src: '/assets/plush-emojis/pe-2764.webp', label: 'Love', category: 'Hearts & Vibes' },
  { emoji: '💜', peClass: 'pe-1f49c', src: '/assets/plush-emojis/pe-1f49c.webp', label: 'Purple Heart', category: 'Hearts & Vibes' },
  { emoji: '🩵', peClass: 'pe-1fa75', src: '/assets/plush-emojis/pe-1fa75.webp', label: 'Sky Heart', category: 'Hearts & Vibes' },
  { emoji: '💚', peClass: 'pe-1f49a', src: '/assets/plush-emojis/pe-1f49a.webp', label: 'Green Heart', category: 'Hearts & Vibes' },
  { emoji: '💛', peClass: 'pe-1f49b', src: '/assets/plush-emojis/pe-1f49b.webp', label: 'Gold Heart', category: 'Hearts & Vibes' },
  { emoji: '🧡', peClass: 'pe-1f9e1', src: '/assets/plush-emojis/pe-1f9e1.webp', label: 'Orange Heart', category: 'Hearts & Vibes' },
  { emoji: '🖤', peClass: 'pe-1f5a4', src: '/assets/plush-emojis/pe-1f5a4.webp', label: 'Black Heart', category: 'Hearts & Vibes' },
  { emoji: '💯', peClass: 'pe-1f4af', src: '/assets/plush-emojis/pe-1f4af.webp', label: 'Hundred', category: 'Hearts & Vibes' },
  { emoji: '🔥', peClass: 'pe-1f525', src: '/assets/plush-emojis/pe-1f525.webp', label: 'Fire', category: 'Hearts & Vibes' },
  { emoji: '✨', peClass: 'pe-2728', src: '/assets/plush-emojis/pe-2728.webp', label: 'Sparkle', category: 'Hearts & Vibes' },
  { emoji: '⚡', peClass: 'pe-26a1', src: '/assets/plush-emojis/pe-26a1.webp', label: 'Electric', category: 'Hearts & Vibes' },
  { emoji: '🌟', peClass: 'pe-1f31f', src: '/assets/plush-emojis/pe-1f31f.webp', label: 'Star', category: 'Hearts & Vibes' },
  { emoji: '🎉', peClass: 'pe-1f389', src: '/assets/plush-emojis/pe-1f389.webp', label: 'Party', category: 'Hearts & Vibes' },
  { emoji: '🪩', peClass: 'pe-1faa9', src: '/assets/plush-emojis/pe-1faa9.webp', label: 'Disco', category: 'Hearts & Vibes', hasSparkleOverlay: true },
  { emoji: '💫', peClass: 'pe-1f4ab', src: '/assets/plush-emojis/pe-1f4ab.webp', label: 'Dizzy Spark', category: 'Hearts & Vibes' },
  { emoji: '👽', peClass: 'pe-1f47d', src: '/assets/plush-emojis/pe-1f47d.webp', label: 'Alien', category: 'Hearts & Vibes' },
  { emoji: '🛸', peClass: 'pe-1f6f8', src: '/assets/plush-emojis/pe-1f6f8.webp', label: 'UFO', category: 'Hearts & Vibes', hasSparkleOverlay: true },

  // Gestures & Work (15)
  { emoji: '👍', peClass: 'pe-1f44d', src: '/assets/plush-emojis/pe-1f44d.webp', label: 'Approve', category: 'Gestures & Work' },
  { emoji: '👎', peClass: 'pe-1f44e', src: '/assets/plush-emojis/pe-1f44e.webp', label: 'Dislike', category: 'Gestures & Work' },
  { emoji: '🙏', peClass: 'pe-1f64f', src: '/assets/plush-emojis/pe-1f64f.webp', label: 'Thank You', category: 'Gestures & Work' },
  { emoji: '🙌', peClass: 'pe-1f64c', src: '/assets/plush-emojis/pe-1f64c.webp', label: 'Celebrate', category: 'Gestures & Work' },
  { emoji: '🤝', peClass: 'pe-1f91d', src: '/assets/plush-emojis/pe-1f91d.webp', label: 'Agreed', category: 'Gestures & Work' },
  { emoji: '💪', peClass: 'pe-1f4aa', src: '/assets/plush-emojis/pe-1f4aa.webp', label: 'Strong', category: 'Gestures & Work' },
  { emoji: '✌️', peClass: 'pe-270c', src: '/assets/plush-emojis/pe-270c.webp', label: 'Peace', category: 'Gestures & Work' },
  { emoji: '👌', peClass: 'pe-1f44c', src: '/assets/plush-emojis/pe-1f44c.webp', label: 'Perfect', category: 'Gestures & Work' },
  { emoji: '🫶', peClass: 'pe-1faf6', src: '/assets/plush-emojis/pe-1faf6.webp', label: 'Heart Hands', category: 'Gestures & Work' },
  { emoji: '👀', peClass: 'pe-1f440', src: '/assets/plush-emojis/pe-1f440.webp', label: 'Looking', category: 'Gestures & Work' },
  { emoji: '💡', peClass: 'pe-1f4a1', src: '/assets/plush-emojis/pe-1f4a1.webp', label: 'Bright Idea', category: 'Gestures & Work' },
  { emoji: '📌', peClass: 'pe-1f4cc', src: '/assets/plush-emojis/pe-1f4cc.webp', label: 'Noted', category: 'Gestures & Work' },
  { emoji: '🚀', peClass: 'pe-1f680', src: '/assets/plush-emojis/pe-1f680.webp', label: 'Launch', category: 'Gestures & Work' },
  { emoji: '🏆', peClass: 'pe-1f3c6', src: '/assets/plush-emojis/pe-1f3c6.webp', label: 'Champion', category: 'Gestures & Work' },
  { emoji: '☕', peClass: 'pe-2615', src: '/assets/plush-emojis/pe-2615.webp', label: 'Chill Brew', category: 'Gestures & Work' },
];

export const OFFICIAL_PLUSH_REACTION_CATEGORIES: Array<{
  label: 'Expressions' | 'Hearts & Vibes' | 'Gestures & Work';
  emojis: string[];
}> = [
  {
    label: 'Expressions',
    emojis: PLUSH_EMOJI_CATALOG.filter((e) => e.category === 'Expressions').map((e) => e.emoji),
  },
  {
    label: 'Hearts & Vibes',
    emojis: PLUSH_EMOJI_CATALOG.filter((e) => e.category === 'Hearts & Vibes').map((e) => e.emoji),
  },
  {
    label: 'Gestures & Work',
    emojis: PLUSH_EMOJI_CATALOG.filter((e) => e.category === 'Gestures & Work').map((e) => e.emoji),
  },
];

export const DEFAULT_QUICK_PLUSH_EMOJIS = ['👍', '❤️', '😄', '😮', '🔥', '🙏'];

export function normalizeEmojiKey(emoji: string): string {
  return emoji.trim().replace(/[\uFE0E\uFE0F]/g, '');
}

const PLUSH_BY_NORMALIZED_EMOJI: Record<string, PlushEmojiAsset> = Object.fromEntries(
  PLUSH_EMOJI_CATALOG.map((item) => [normalizeEmojiKey(item.emoji), item])
);

export function getPlushEmojiAsset(emoji: string): PlushEmojiAsset | null {
  return PLUSH_BY_NORMALIZED_EMOJI[normalizeEmojiKey(emoji)] || null;
}

export function isOfficialPlushEmoji(emoji: string): boolean {
  return Boolean(getPlushEmojiAsset(emoji));
}

const LOVE_SPEC = (
  accentHex: string,
  lightSurface: string,
  darkSurface: string,
  borderClass: string,
  glowShadow: string,
  label: string
): ReactionVisualSpec => ({
  animClass: 'rxn-heartbeat',
  label,
  lightSurface,
  darkSurface,
  borderClass,
  glowShadow,
  accentHex,
});

export const REACTION_VISUAL_MAP: Record<string, ReactionVisualSpec> = {
  // Expressions (15 official plush pack + legacy fallbacks)
  '😄': {
    animClass: 'rxn-laugh',
    label: 'Happy',
    lightSurface: 'from-amber-100 via-yellow-50 to-orange-100',
    darkSurface: 'from-amber-500/32 via-yellow-500/22 to-orange-500/25',
    borderClass: 'border-amber-400/65 dark:border-amber-300/50',
    glowShadow: '0 4px 15px -3px rgba(245, 158, 11, 0.58)',
    accentHex: '#D97706',
  },
  '😘': {
    animClass: 'rxn-dazzle',
    label: 'Kiss',
    lightSurface: 'from-rose-100 via-pink-50 to-fuchsia-100',
    darkSurface: 'from-rose-500/32 via-pink-500/25 to-fuchsia-500/25',
    borderClass: 'border-rose-400/65 dark:border-rose-300/50',
    glowShadow: '0 4px 15px -3px rgba(244, 63, 94, 0.58)',
    accentHex: '#F43F5E',
  },
  '😅': {
    animClass: 'rxn-laugh',
    label: 'Relieved',
    lightSurface: 'from-sky-100 via-amber-50 to-yellow-100',
    darkSurface: 'from-sky-500/30 via-amber-500/22 to-yellow-500/25',
    borderClass: 'border-sky-400/60 dark:border-sky-300/45',
    glowShadow: '0 4px 14px -3px rgba(56, 189, 248, 0.52)',
    accentHex: '#0284C7',
  },
  '😜': {
    animClass: 'rxn-party',
    label: 'Playful',
    lightSurface: 'from-fuchsia-100 via-pink-50 to-amber-100',
    darkSurface: 'from-fuchsia-500/32 via-pink-500/25 to-amber-400/25',
    borderClass: 'border-fuchsia-400/65 dark:border-fuchsia-300/50',
    glowShadow: '0 4px 15px -3px rgba(217, 70, 239, 0.58)',
    accentHex: '#C026D3',
  },
  '😏': {
    animClass: 'rxn-cool',
    label: 'Smirk',
    lightSurface: 'from-violet-100 via-amber-50 to-purple-100',
    darkSurface: 'from-violet-500/32 via-amber-500/20 to-purple-500/28',
    borderClass: 'border-violet-400/60 dark:border-violet-300/45',
    glowShadow: '0 4px 14px -3px rgba(139, 92, 246, 0.52)',
    accentHex: '#7C3AED',
  },
  '🙂': {
    animClass: 'rxn-dazzle',
    label: 'Smile',
    lightSurface: 'from-amber-100 via-yellow-50 to-rose-100',
    darkSurface: 'from-amber-500/30 via-yellow-500/22 to-rose-500/22',
    borderClass: 'border-amber-400/60 dark:border-amber-300/45',
    glowShadow: '0 4px 14px -3px rgba(251, 146, 60, 0.52)',
    accentHex: '#EA580C',
  },
  '😎': {
    animClass: 'rxn-cool',
    label: 'Cool',
    lightSurface: 'from-cyan-100 via-indigo-50 to-purple-100',
    darkSurface: 'from-cyan-500/32 via-indigo-500/25 to-purple-500/28',
    borderClass: 'border-cyan-400/60 dark:border-cyan-300/45',
    glowShadow: '0 4px 14px -3px rgba(6, 182, 212, 0.55)',
    accentHex: '#0891B2',
  },
  '😠': {
    animClass: 'rxn-huff',
    label: 'Angry',
    lightSurface: 'from-red-100 via-rose-50 to-orange-100',
    darkSurface: 'from-red-500/35 via-rose-500/25 to-orange-500/25',
    borderClass: 'border-red-400/65 dark:border-red-300/50',
    glowShadow: '0 4px 15px -3px rgba(239, 68, 68, 0.58)',
    accentHex: '#DC2626',
  },
  '😮': {
    animClass: 'rxn-gasp',
    label: 'Whoa',
    lightSurface: 'from-amber-100 via-orange-50 to-pink-100',
    darkSurface: 'from-amber-500/30 via-orange-500/22 to-pink-500/25',
    borderClass: 'border-amber-400/60 dark:border-amber-300/45',
    glowShadow: '0 4px 14px -3px rgba(245, 158, 11, 0.52)',
    accentHex: '#D97706',
  },
  '🤔': {
    animClass: 'rxn-peek',
    label: 'Thinking',
    lightSurface: 'from-indigo-100 via-sky-50 to-amber-100',
    darkSurface: 'from-indigo-500/30 via-sky-500/22 to-amber-500/22',
    borderClass: 'border-indigo-400/60 dark:border-indigo-300/45',
    glowShadow: '0 4px 14px -3px rgba(99, 102, 241, 0.5)',
    accentHex: '#4F46E5',
  },
  '😭': {
    animClass: 'rxn-shiver',
    label: 'Sobbing',
    lightSurface: 'from-blue-100 via-sky-50 to-cyan-100',
    darkSurface: 'from-blue-500/32 via-sky-500/25 to-cyan-500/28',
    borderClass: 'border-blue-400/65 dark:border-blue-300/45',
    glowShadow: '0 4px 14px -3px rgba(59, 130, 246, 0.55)',
    accentHex: '#2563EB',
  },
  '😔': {
    animClass: 'rxn-sleep',
    label: 'Pensive',
    lightSurface: 'from-indigo-100 via-purple-50 to-slate-100',
    darkSurface: 'from-indigo-500/30 via-purple-500/22 to-slate-500/25',
    borderClass: 'border-indigo-400/55 dark:border-indigo-300/40',
    glowShadow: '0 4px 14px -3px rgba(129, 140, 248, 0.45)',
    accentHex: '#6366F1',
  },
  '😒': {
    animClass: 'rxn-peek',
    label: 'Unamused',
    lightSurface: 'from-slate-100 via-purple-50 to-zinc-200',
    darkSurface: 'from-slate-500/30 via-purple-500/22 to-zinc-600/25',
    borderClass: 'border-slate-400/55 dark:border-slate-300/40',
    glowShadow: '0 4px 14px -3px rgba(100, 116, 139, 0.45)',
    accentHex: '#64748B',
  },
  '🤗': {
    animClass: 'rxn-party',
    label: 'Hug',
    lightSurface: 'from-amber-100 via-rose-50 to-pink-100',
    darkSurface: 'from-amber-500/32 via-rose-500/22 to-pink-500/25',
    borderClass: 'border-rose-400/60 dark:border-rose-300/45',
    glowShadow: '0 4px 14px -3px rgba(244, 63, 94, 0.52)',
    accentHex: '#F43F5E',
  },
  '💀': {
    animClass: 'rxn-rattle',
    label: 'Dead Funny',
    lightSurface: 'from-zinc-200 via-slate-100 to-purple-100',
    darkSurface: 'from-zinc-500/32 via-slate-600/25 to-purple-500/25',
    borderClass: 'border-zinc-400/60 dark:border-zinc-300/45',
    glowShadow: '0 4px 14px -3px rgba(113, 113, 122, 0.5)',
    accentHex: '#52525B',
  },

  // Hearts & Vibes (15)
  '❤️': LOVE_SPEC('#E11D48', 'from-rose-100 via-red-50 to-pink-100', 'from-rose-500/35 via-red-500/22 to-pink-500/30', 'border-rose-400/65 dark:border-rose-300/50', '0 4px 16px -3px rgba(244, 63, 94, 0.6)', 'Love'),
  '❤': LOVE_SPEC('#E11D48', 'from-rose-100 via-red-50 to-pink-100', 'from-rose-500/35 via-red-500/22 to-pink-500/30', 'border-rose-400/65 dark:border-rose-300/50', '0 4px 16px -3px rgba(244, 63, 94, 0.6)', 'Love'),
  '💜': LOVE_SPEC('#9333EA', 'from-purple-100 via-violet-50 to-fuchsia-100', 'from-purple-500/35 via-violet-500/22 to-fuchsia-500/30', 'border-purple-400/65 dark:border-purple-300/50', '0 4px 16px -3px rgba(168, 85, 247, 0.6)', 'Purple Heart'),
  '🩵': LOVE_SPEC('#0EA5E9', 'from-cyan-100 via-sky-50 to-blue-100', 'from-cyan-500/35 via-sky-500/22 to-blue-500/30', 'border-cyan-400/65 dark:border-cyan-300/50', '0 4px 16px -3px rgba(56, 189, 248, 0.58)', 'Sky Heart'),
  '💚': LOVE_SPEC('#10B981', 'from-emerald-100 via-green-50 to-teal-100', 'from-emerald-500/35 via-green-500/22 to-teal-500/30', 'border-emerald-400/65 dark:border-emerald-300/50', '0 4px 16px -3px rgba(16, 185, 129, 0.58)', 'Green Heart'),
  '💛': LOVE_SPEC('#EAB308', 'from-yellow-100 via-amber-50 to-orange-100', 'from-yellow-500/35 via-amber-500/22 to-orange-500/30', 'border-yellow-400/65 dark:border-yellow-300/50', '0 4px 16px -3px rgba(250, 204, 21, 0.58)', 'Gold Heart'),
  '🧡': LOVE_SPEC('#F97316', 'from-orange-100 via-amber-50 to-red-100', 'from-orange-500/35 via-amber-500/22 to-red-500/30', 'border-orange-400/65 dark:border-orange-300/50', '0 4px 16px -3px rgba(249, 115, 22, 0.58)', 'Orange Heart'),
  '🖤': LOVE_SPEC('#475569', 'from-zinc-200 via-slate-100 to-neutral-200', 'from-zinc-600/40 via-slate-700/30 to-neutral-600/40', 'border-zinc-400/60 dark:border-zinc-400/45', '0 4px 14px -3px rgba(71, 85, 105, 0.55)', 'Black Heart'),
  '💯': {
    animClass: 'rxn-trophy',
    label: 'Hundred',
    lightSurface: 'from-rose-100 via-orange-50 to-amber-100',
    darkSurface: 'from-rose-500/32 via-red-500/25 to-amber-500/28',
    borderClass: 'border-rose-400/65 dark:border-rose-300/50',
    glowShadow: '0 4px 16px -2px rgba(225, 29, 72, 0.58)',
    accentHex: '#E11D48',
  },
  '🔥': {
    animClass: 'rxn-flame',
    label: 'Fire',
    lightSurface: 'from-orange-100 via-amber-50 to-red-100',
    darkSurface: 'from-orange-500/35 via-red-500/25 to-amber-500/35',
    borderClass: 'border-orange-400/70 dark:border-orange-300/50',
    glowShadow: '0 4px 16px -2px rgba(249, 115, 22, 0.65)',
    accentHex: '#F97316',
  },
  '✨': {
    animClass: 'rxn-sparkle',
    label: 'Sparkle',
    lightSurface: 'from-fuchsia-100 via-purple-50 to-amber-100',
    darkSurface: 'from-fuchsia-500/32 via-purple-500/25 to-amber-400/25',
    borderClass: 'border-fuchsia-400/65 dark:border-fuchsia-300/50',
    glowShadow: '0 4px 16px -2px rgba(217, 70, 239, 0.58)',
    accentHex: '#C026D3',
  },
  '⚡': {
    animClass: 'rxn-zap',
    label: 'Electric',
    lightSurface: 'from-yellow-100 via-amber-50 to-sky-100',
    darkSurface: 'from-yellow-400/35 via-amber-500/25 to-sky-500/25',
    borderClass: 'border-yellow-400/70 dark:border-yellow-300/55',
    glowShadow: '0 4px 16px -2px rgba(250, 204, 21, 0.65)',
    accentHex: '#EAB308',
  },
  '🌟': {
    animClass: 'rxn-sparkle',
    label: 'Star',
    lightSurface: 'from-amber-100 via-yellow-50 to-purple-100',
    darkSurface: 'from-amber-400/35 via-yellow-500/25 to-purple-500/25',
    borderClass: 'border-amber-400/65 dark:border-amber-300/50',
    glowShadow: '0 4px 16px -2px rgba(245, 158, 11, 0.62)',
    accentHex: '#F59E0B',
  },
  '🎉': {
    animClass: 'rxn-party',
    label: 'Party',
    lightSurface: 'from-pink-100 via-amber-50 to-cyan-100',
    darkSurface: 'from-pink-500/32 via-purple-500/25 to-cyan-500/28',
    borderClass: 'border-pink-400/65 dark:border-pink-300/50',
    glowShadow: '0 4px 16px -2px rgba(236, 72, 153, 0.58)',
    accentHex: '#EC4899',
  },
  '🪩': {
    animClass: 'rxn-party',
    label: 'Disco',
    lightSurface: 'from-cyan-100 via-fuchsia-50 to-violet-100',
    darkSurface: 'from-cyan-400/32 via-fuchsia-500/25 to-violet-500/32',
    borderClass: 'border-cyan-400/65 dark:border-cyan-300/50',
    glowShadow: '0 4px 16px -2px rgba(34, 211, 238, 0.58)',
    accentHex: '#06B6D4',
  },
  '💫': {
    animClass: 'rxn-sparkle',
    label: 'Dizzy Spark',
    lightSurface: 'from-indigo-100 via-violet-50 to-amber-100',
    darkSurface: 'from-indigo-500/32 via-violet-500/25 to-amber-400/25',
    borderClass: 'border-indigo-400/65 dark:border-indigo-300/50',
    glowShadow: '0 4px 16px -2px rgba(129, 140, 248, 0.58)',
    accentHex: '#6366F1',
  },

  // Gestures & Work (15)
  '👍': {
    animClass: 'rxn-thumbsup',
    label: 'Approve',
    lightSurface: 'from-sky-100 via-blue-50 to-indigo-100',
    darkSurface: 'from-sky-500/30 via-blue-600/20 to-indigo-500/30',
    borderClass: 'border-sky-400/60 dark:border-sky-300/45',
    glowShadow: '0 4px 14px -3px rgba(56, 189, 248, 0.55)',
    accentHex: '#0284C7',
  },
  '👎': {
    animClass: 'rxn-thumbsdown',
    label: 'Dislike',
    lightSurface: 'from-slate-100 via-zinc-50 to-slate-200',
    darkSurface: 'from-slate-500/30 via-zinc-600/20 to-slate-500/30',
    borderClass: 'border-slate-400/55 dark:border-slate-300/35',
    glowShadow: '0 4px 14px -3px rgba(148, 163, 184, 0.45)',
    accentHex: '#64748B',
  },
  '🙏': {
    animClass: 'rxn-pray',
    label: 'Thank You',
    lightSurface: 'from-amber-100 via-orange-50 to-yellow-100',
    darkSurface: 'from-amber-500/30 via-orange-500/20 to-yellow-500/30',
    borderClass: 'border-amber-400/60 dark:border-amber-300/45',
    glowShadow: '0 4px 14px -3px rgba(245, 158, 11, 0.52)',
    accentHex: '#D97706',
  },
  '🙌': {
    animClass: 'rxn-clap',
    label: 'Celebrate',
    lightSurface: 'from-emerald-100 via-teal-50 to-cyan-100',
    darkSurface: 'from-emerald-500/30 via-teal-500/20 to-cyan-500/30',
    borderClass: 'border-emerald-400/60 dark:border-emerald-300/45',
    glowShadow: '0 4px 14px -3px rgba(16, 185, 129, 0.52)',
    accentHex: '#059669',
  },
  '🤝': {
    animClass: 'rxn-pray',
    label: 'Agreed',
    lightSurface: 'from-indigo-100 via-blue-50 to-violet-100',
    darkSurface: 'from-indigo-500/30 via-blue-500/20 to-violet-500/30',
    borderClass: 'border-indigo-400/60 dark:border-indigo-300/45',
    glowShadow: '0 4px 14px -3px rgba(99, 102, 241, 0.5)',
    accentHex: '#4F46E5',
  },
  '💪': {
    animClass: 'rxn-flex',
    label: 'Strong',
    lightSurface: 'from-orange-100 via-amber-50 to-rose-100',
    darkSurface: 'from-orange-500/30 via-amber-500/20 to-rose-500/30',
    borderClass: 'border-orange-400/60 dark:border-orange-300/45',
    glowShadow: '0 4px 14px -3px rgba(249, 115, 22, 0.55)',
    accentHex: '#EA580C',
  },
  '✌️': {
    animClass: 'rxn-thumbsup',
    label: 'Peace',
    lightSurface: 'from-teal-100 via-emerald-50 to-sky-100',
    darkSurface: 'from-teal-500/30 via-emerald-500/20 to-sky-500/30',
    borderClass: 'border-teal-400/60 dark:border-teal-300/45',
    glowShadow: '0 4px 14px -3px rgba(20, 184, 166, 0.52)',
    accentHex: '#0D9488',
  },
  '✌': {
    animClass: 'rxn-thumbsup',
    label: 'Peace',
    lightSurface: 'from-teal-100 via-emerald-50 to-sky-100',
    darkSurface: 'from-teal-500/30 via-emerald-500/20 to-sky-500/30',
    borderClass: 'border-teal-400/60 dark:border-teal-300/45',
    glowShadow: '0 4px 14px -3px rgba(20, 184, 166, 0.52)',
    accentHex: '#0D9488',
  },
  '👌': {
    animClass: 'rxn-thumbsup',
    label: 'Perfect',
    lightSurface: 'from-lime-100 via-emerald-50 to-green-100',
    darkSurface: 'from-lime-500/30 via-emerald-500/20 to-green-500/30',
    borderClass: 'border-lime-400/60 dark:border-lime-300/45',
    glowShadow: '0 4px 14px -3px rgba(132, 204, 22, 0.5)',
    accentHex: '#65A30D',
  },
  '🫶': LOVE_SPEC('#EC4899', 'from-pink-100 via-rose-50 to-fuchsia-100', 'from-pink-500/30 via-rose-500/20 to-fuchsia-500/30', 'border-pink-400/60 dark:border-pink-300/45', '0 4px 14px -3px rgba(236, 72, 153, 0.58)', 'Heart Hands'),
  '👀': {
    animClass: 'rxn-peek',
    label: 'Looking',
    lightSurface: 'from-cyan-100 via-sky-50 to-teal-100',
    darkSurface: 'from-cyan-500/32 via-sky-500/22 to-teal-500/25',
    borderClass: 'border-cyan-400/60 dark:border-cyan-300/45',
    glowShadow: '0 4px 14px -3px rgba(6, 182, 212, 0.52)',
    accentHex: '#0891B2',
  },
  '💡': {
    animClass: 'rxn-idea',
    label: 'Bright Idea',
    lightSurface: 'from-yellow-100 via-amber-50 to-lime-100',
    darkSurface: 'from-yellow-400/35 via-amber-500/25 to-lime-400/20',
    borderClass: 'border-yellow-400/70 dark:border-yellow-300/50',
    glowShadow: '0 4px 15px -3px rgba(250, 204, 21, 0.62)',
    accentHex: '#CA8A04',
  },
  '📌': {
    animClass: 'rxn-pin',
    label: 'Noted',
    lightSurface: 'from-rose-100 via-pink-50 to-red-100',
    darkSurface: 'from-rose-500/32 via-pink-500/22 to-red-500/28',
    borderClass: 'border-rose-400/60 dark:border-rose-300/45',
    glowShadow: '0 4px 14px -3px rgba(244, 63, 94, 0.52)',
    accentHex: '#E11D48',
  },
  '🚀': {
    animClass: 'rxn-rocket',
    label: 'Launch',
    lightSurface: 'from-violet-100 via-sky-50 to-orange-100',
    darkSurface: 'from-violet-500/35 via-sky-500/25 to-orange-500/30',
    borderClass: 'border-violet-400/65 dark:border-violet-300/50',
    glowShadow: '0 4px 16px -2px rgba(139, 92, 246, 0.6)',
    accentHex: '#7C3AED',
  },
  '🏆': {
    animClass: 'rxn-trophy',
    label: 'Champion',
    lightSurface: 'from-amber-100 via-yellow-50 to-orange-100',
    darkSurface: 'from-amber-500/35 via-yellow-500/25 to-orange-500/30',
    borderClass: 'border-amber-400/70 dark:border-amber-300/55',
    glowShadow: '0 4px 16px -2px rgba(245, 158, 11, 0.65)',
    accentHex: '#D97706',
  },
  '☕': {
    animClass: 'rxn-steam',
    label: 'Chill Brew',
    lightSurface: 'from-amber-100 via-orange-50 to-stone-100',
    darkSurface: 'from-amber-600/32 via-orange-500/20 to-stone-500/25',
    borderClass: 'border-amber-400/55 dark:border-amber-300/40',
    glowShadow: '0 4px 14px -3px rgba(217, 119, 6, 0.48)',
    accentHex: '#B45309',
  },

  '👽': {
    animClass: 'rxn-dazzle',
    label: 'Alien',
    lightSurface: 'from-emerald-100 via-teal-50 to-cyan-100',
    darkSurface: 'from-emerald-500/32 via-teal-500/24 to-cyan-500/28',
    borderClass: 'border-emerald-400/65 dark:border-emerald-300/50',
    glowShadow: '0 4px 15px -3px rgba(16, 185, 129, 0.58)',
    accentHex: '#10B981',
  },
  '🛸': {
    animClass: 'rxn-rocket',
    label: 'UFO',
    lightSurface: 'from-violet-100 via-cyan-50 to-emerald-100',
    darkSurface: 'from-violet-500/34 via-cyan-500/24 to-emerald-500/28',
    borderClass: 'border-cyan-400/65 dark:border-cyan-300/50',
    glowShadow: '0 4px 16px -3px rgba(34, 211, 238, 0.6)',
    accentHex: '#06B6D4',
  },

  // Legacy Unicode emoji specs preserved for rendering older message reactions gracefully
  '😂': {
    animClass: 'rxn-laugh',
    label: 'Laugh',
    lightSurface: 'from-amber-100 via-yellow-50 to-sky-100',
    darkSurface: 'from-amber-500/32 via-yellow-500/22 to-sky-500/25',
    borderClass: 'border-amber-400/65 dark:border-amber-300/50',
    glowShadow: '0 4px 15px -3px rgba(245, 158, 11, 0.58)',
    accentHex: '#D97706',
  },
  '😱': {
    animClass: 'rxn-gasp',
    label: 'Shocked',
    lightSurface: 'from-sky-100 via-indigo-50 to-purple-100',
    darkSurface: 'from-sky-500/32 via-indigo-500/25 to-purple-500/28',
    borderClass: 'border-sky-400/65 dark:border-sky-300/50',
    glowShadow: '0 4px 15px -3px rgba(56, 189, 248, 0.58)',
    accentHex: '#0284C7',
  },
  '👏': {
    animClass: 'rxn-clap',
    label: 'Applause',
    lightSurface: 'from-amber-100 via-yellow-50 to-orange-100',
    darkSurface: 'from-amber-500/30 via-yellow-500/20 to-orange-500/30',
    borderClass: 'border-amber-400/60 dark:border-amber-300/45',
    glowShadow: '0 4px 14px -3px rgba(245, 158, 11, 0.55)',
    accentHex: '#D97706',
  },
};

const DEFAULT_REACTION_SPEC: ReactionVisualSpec = {
  animClass: 'rxn-dazzle',
  label: 'React',
  lightSurface: 'from-purple-100 via-fuchsia-50 to-indigo-100',
  darkSurface: 'from-purple-500/30 via-fuchsia-500/22 to-indigo-500/28',
  borderClass: 'border-purple-400/55 dark:border-purple-300/40',
  glowShadow: '0 4px 14px -3px rgba(168, 85, 247, 0.5)',
  accentHex: '#7C3AED',
};

export function getReactionVisualSpec(emoji: string): ReactionVisualSpec {
  return (
    REACTION_VISUAL_MAP[emoji] ||
    REACTION_VISUAL_MAP[normalizeEmojiKey(emoji)] ||
    DEFAULT_REACTION_SPEC
  );
}
