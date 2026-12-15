export interface GameBadgeDefinition {
  id: string;
  tier: number;
  name: string;
  category: string;
  rarity: string;
  cost: number;
  accentHex: string;
  secondaryHex: string;
  gradientBg: string;
  titleTag: string;
  perks: string;
  coinMultiplierBonus?: number;
}

export const GAME_BADGES: ReadonlyArray<GameBadgeDefinition> = [
  {
    id: 'badge_starter_spark',
    tier: 1,
    name: 'Novice Crest Badge',
    category: 'Tier 1 Badge',
    rarity: 'Basic',
    cost: 50,
    accentHex: '#a78bfa',
    secondaryHex: '#ddd6fe',
    gradientBg: 'linear-gradient(135deg, #3b2d66 0%, #241942 55%, #140b2e 100%)',
    titleTag: 'Rookie',
    perks: 'Clean starter core crest awarding the Rookie title on your player profile.',
  },
  {
    id: 'badge_bronze_token',
    tier: 2,
    name: 'Mini-Wing Crest Badge',
    category: 'Tier 2 Badge',
    rarity: 'Basic',
    cost: 200,
    accentHex: '#f59e0b',
    secondaryHex: '#fde68a',
    gradientBg: 'linear-gradient(135deg, #78350f 0%, #4c1d95 58%, #1a1033 100%)',
    titleTag: 'Challenger',
    perks: 'Core crest sprouting twin mini side-wings & unlocking the Challenger rank.',
  },
  {
    id: 'badge_azure_crest',
    tier: 3,
    name: 'Twin-Feather Crest Badge',
    category: 'Tier 3 Badge',
    rarity: 'Basic',
    cost: 700,
    accentHex: '#38bdf8',
    secondaryHex: '#bae6fd',
    gradientBg: 'linear-gradient(135deg, #0369a1 0%, #4338ca 56%, #170d36 100%)',
    titleTag: 'Arcade Ace',
    perks: 'Expanded dual-feathered wings & base ribbon giving your profile the Arcade Ace tag.',
  },
  {
    id: 'trail_purple',
    tier: 4,
    name: 'Lavender Wing Crest',
    category: 'Tier 4 Badge',
    rarity: 'Starter',
    cost: 1500,
    accentHex: '#c084fc',
    secondaryHex: '#e9d5ff',
    gradientBg: 'linear-gradient(135deg, #6d28d9 0%, #4c1d95 55%, #1e1b4b 100%)',
    titleTag: 'Neon Striker',
    perks: 'Full swept wings, crossed ribbons & glowing crystal heart with Neon Striker rank.',
  },
  {
    id: 'trail_gold',
    tier: 5,
    name: 'Solar Halo Crest',
    category: 'Tier 5 Badge',
    rarity: 'Rare',
    cost: 2500,
    accentHex: '#fbbf24',
    secondaryHex: '#fb7185',
    gradientBg: 'linear-gradient(135deg, #ea580c 0%, #9d174d 54%, #2e1065 100%)',
    titleTag: 'Solar Ace',
    perks: 'Golden-trimmed winged crest with subtle breathing aura pulse & Solar Ace title.',
  },
  {
    id: 'badge_flame',
    tier: 6,
    name: 'Prism Orbit Crest',
    category: 'Tier 6 Badge',
    rarity: 'Rare',
    cost: 3500,
    accentHex: '#e879f9',
    secondaryHex: '#38bdf8',
    gradientBg: 'linear-gradient(135deg, #0284c7 0%, #7c3aed 52%, #1e1b4b 100%)',
    titleTag: 'Prism Pro',
    perks: 'Winged crystal crest framed by a slow-orbiting prism halo ring.',
  },
  {
    id: 'badge_crown',
    tier: 7,
    name: 'Crowned Crest Badge',
    category: 'Tier 7 Badge',
    rarity: 'Epic',
    cost: 5000,
    accentHex: '#facc15',
    secondaryHex: '#c084fc',
    gradientBg: 'linear-gradient(135deg, #b45309 0%, #6d28d9 52%, #170d36 100%)',
    titleTag: 'Grandmaster',
    perks: 'Royal golden crown mounted atop the winged crest with shimmer sweep & avatar crown.',
  },
  {
    id: 'avatar_starfighter',
    tier: 8,
    name: 'Sky Valkyrie Crest',
    category: 'Tier 8 Badge',
    rarity: 'Epic',
    cost: 7000,
    accentHex: '#38bdf8',
    secondaryHex: '#c084fc',
    gradientBg: 'linear-gradient(135deg, #2563eb 0%, #0891b2 48%, #2e1065 100%)',
    titleTag: 'Ace Pilot',
    perks: 'Levitating crowned crest with dual swept sky-wings & counter-rotating halos.',
  },
  {
    id: 'badge_shield',
    tier: 9,
    name: 'Pearl & Diamond Crest',
    category: 'Tier 9 Badge',
    rarity: 'Legendary',
    cost: 9500,
    accentHex: '#34d399',
    secondaryHex: '#c084fc',
    gradientBg: 'linear-gradient(135deg, #059669 0%, #4338ca 54%, #140b2e 100%)',
    titleTag: 'Cyber Legend',
    perks: 'Crowned emerald-gold crest encrusted with gleaming diamonds & glowing pearls.',
  },
  {
    id: 'perk_coin_boost',
    tier: 10,
    name: 'Golden Jewel Crest',
    category: 'Tier 10 Badge',
    rarity: 'Legendary',
    cost: 12000,
    accentHex: '#fbbf24',
    secondaryHex: '#34d399',
    gradientBg: 'linear-gradient(135deg, #d97706 0%, #0d9488 52%, #1e1b4b 100%)',
    titleTag: 'Coin Hunter',
    coinMultiplierBonus: 0.25,
    perks: 'Diamond & pearl sovereign crest with +25% coin payout boost & orbiting stars.',
  },
  {
    id: 'theme_royal_aurora',
    tier: 11,
    name: 'Royal Aurora VIP Crest',
    category: 'Tier 11 Badge',
    rarity: 'Mythic',
    cost: 16000,
    accentHex: '#a78bfa',
    secondaryHex: '#facc15',
    gradientBg: 'linear-gradient(135deg, #7e22ce 0%, #ec4899 48%, #0e7490 100%)',
    titleTag: 'Aurora VIP',
    perks: 'Triple-winged VIP crest studded with diamonds, pearls, fast aurora rings & avatar halo.',
  },
  {
    id: 'vault_cosmic_emperor',
    tier: 12,
    name: 'Cosmic Emperor Crest',
    category: 'Tier 12 Badge',
    rarity: 'Ultimate',
    cost: 22000,
    accentHex: '#f472b6',
    secondaryHex: '#fde047',
    gradientBg: 'linear-gradient(135deg, #f59e0b 0%, #db2777 45%, #4c1d95 100%)',
    titleTag: 'Emperor',
    coinMultiplierBonus: 0.5,
    perks: 'Flagship foreground-animated Emperor Crest with cascading star glitter & +50% coin boost.',
  },
];

export const VALID_GAME_BADGE_IDS = new Set(GAME_BADGES.map((b) => b.id));

export function getGameBadgeById(badgeId?: string | null): GameBadgeDefinition | undefined {
  if (!badgeId) return undefined;
  const clean = badgeId.trim();
  return GAME_BADGES.find((b) => b.id === clean);
}

export function resolveGameBadgeId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (VALID_GAME_BADGE_IDS.has(trimmed)) return trimmed;
  const lower = trimmed.toLowerCase();
  const byNameOrTitle = GAME_BADGES.find(
    (b) =>
      b.id.toLowerCase() === lower ||
      b.name.toLowerCase() === lower ||
      b.titleTag.toLowerCase() === lower
  );
  return byNameOrTitle ? byNameOrTitle.id : '';
}
