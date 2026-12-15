import type {
  AlienEventKey,
  AlienPollKind,
  AlienPromptKind,
  AlienTabId,
  AlienThemeKey,
  AlienTopicId,
} from '../types/chat';

export const ALIEN_BOT_ID = '__alien__';
export const ALIEN_BOT_NAME = 'Cadet Zorp-07';
export const ALIEN_BOT_ROLE = 'Alien Wingman';

export interface AlienWeeklyThemeMeta {
  key: AlienThemeKey;
  dayIndex: number; // 0 = Sunday .. 6 = Saturday
  dayShort: string;
  title: string;
  tagline: string;
  challengePrompt: string;
  accentHex: string;
  secondaryHex: string;
}

export const ALIEN_WEEKLY_THEMES: AlienWeeklyThemeMeta[] = [
  {
    key: 'nebula_monday',
    dayIndex: 1,
    dayShort: 'Mon',
    title: 'Nebula Monday',
    tagline: 'Fresh energy, weekend recaps & chaotic plans for the week.',
    challengePrompt:
      'Drop one random goal or hilarious thing you already procrastinated on today.',
    accentHex: '#8B5CF6',
    secondaryHex: '#38BDF8',
  },
  {
    key: 'discovery_tuesday',
    dayIndex: 2,
    dayShort: 'Tue',
    title: 'Discovery Tuesday',
    tagline: 'Hidden song gems, bizarre facts & midnight rabbit holes.',
    challengePrompt:
      'Share a song, movie, or weird trick nobody else here probably knows.',
    accentHex: '#6366F1',
    secondaryHex: '#2DD4BF',
  },
  {
    key: 'scifi_wednesday',
    dayIndex: 3,
    dayShort: 'Wed',
    title: 'Midweek Madness',
    tagline: 'Wednesday Night Madness (8 PM – 11 PM) — Truth or Dare & hot takes.',
    challengePrompt:
      'Spin Truth or Dare tonight or drop an unpopular opinion everyone will debate.',
    accentHex: '#A855F7',
    secondaryHex: '#EC4899',
  },
  {
    key: 'orbit_thursday',
    dayIndex: 4,
    dayShort: 'Thu',
    title: 'Orbit Thursday',
    tagline: 'Vibe check, About Me cards & crew shoutouts.',
    challengePrompt:
      'Post your About Me card or shout out a member who made this week funnier.',
    accentHex: '#7C3AED',
    secondaryHex: '#C084FC',
  },
  {
    key: 'stargazer_friday',
    dayIndex: 5,
    dayShort: 'Fri',
    title: 'Stargazer Friday',
    tagline: 'Weekend playlists, late-night snacks & zero-filter banter.',
    challengePrompt:
      'What snack + playlist combo is carrying your Friday night right now?',
    accentHex: '#C084FC',
    secondaryHex: '#F472B6',
  },
  {
    key: 'alien_saturday',
    dayIndex: 6,
    dayShort: 'Sat',
    title: 'Alien Saturday',
    tagline: 'Saturday Night Alien Party (9 PM – 12 AM) — games, polls & chaos.',
    challengePrompt:
      'Party check-in: describe your Saturday night mood in 3 emojis or 3 words.',
    accentHex: '#8B5CF6',
    secondaryHex: '#38BDF8',
  },
  {
    key: 'cosmic_sunday',
    dayIndex: 0,
    dayShort: 'Sun',
    title: 'Cosmic Sunday',
    tagline: 'Sunday Cosmic Chill (7 PM – 10 PM) — slow stories & cozy hangs.',
    challengePrompt:
      'What was your funniest or nicest moment from this entire week?',
    accentHex: '#7C3AED',
    secondaryHex: '#A78BFA',
  },
];

export interface AlienScheduledEventSlot {
  eventKey: AlienEventKey;
  dayIndex: number; // 0 = Sunday .. 6 = Saturday
  startHour: number; // 24h local time inclusive
  endHour: number; // 24h local time exclusive (e.g. 24 = midnight)
  title: string;
  subtitle: string;
  scheduleLabel: string;
  dayWindowLabel: string;
  ctaLabel: string;
  targetTab: AlienTabId;
  chatIntroLine: string;
  themeKey: AlienThemeKey;
}

export const ALIEN_SCHEDULED_EVENTS: AlienScheduledEventSlot[] = [
  {
    eventKey: 'saturday_party',
    dayIndex: 6,
    startHour: 21,
    endHour: 24,
    title: 'Saturday Night Alien Party',
    subtitle:
      'Truth or Dare spinner, This-or-That live battles, About Me spotlights & party lounge — come hang out!',
    scheduleLabel: '9:00 PM – 12:00 AM',
    dayWindowLabel: 'Saturday Night',
    ctaLabel: 'Join Saturday Party',
    targetTab: 'games',
    chatIntroLine:
      'Saturday Night Alien Party is LIVE! Spin Truth or Dare, vote in live battles, and vibe with the crew in Alien Mode.',
    themeKey: 'alien_saturday',
  },
  {
    eventKey: 'wednesday_madness',
    dayIndex: 3,
    startHour: 20,
    endHour: 23,
    title: 'Wednesday Midweek Madness',
    subtitle:
      'Midweek stress reset! Spin Truth or Dare, drop confessions or hot takes, and stir up live polls.',
    scheduleLabel: '8:00 PM – 11:00 PM',
    dayWindowLabel: 'Wednesday Night',
    ctaLabel: 'Open Midweek Madness',
    targetTab: 'games',
    chatIntroLine:
      'Wednesday Midweek Madness has landed! Jump into Alien Mode for Truth or Dare, hot takes & quick games.',
    themeKey: 'scifi_wednesday',
  },
  {
    eventKey: 'sunday_chill',
    dayIndex: 0,
    startHour: 19,
    endHour: 22,
    title: 'Sunday Cosmic Chill',
    subtitle:
      'Slow Sunday session — share your About Me card, unwind in the Chill Lounge & vote on weekly polls.',
    scheduleLabel: '7:00 PM – 10:00 PM',
    dayWindowLabel: 'Sunday Evening',
    ctaLabel: 'Chill in Alien Mode',
    targetTab: 'hangouts',
    chatIntroLine:
      'Sunday Cosmic Chill is open! Pull up in Alien Mode to share your About Me card and unwind with everyone.',
    themeKey: 'cosmic_sunday',
  },
];

export function getActiveScheduledAlienEvent(
  now = new Date()
): AlienScheduledEventSlot | null {
  const day = now.getDay();
  const hour = now.getHours();
  return (
    ALIEN_SCHEDULED_EVENTS.find(
      (slot) =>
        slot.dayIndex === day && hour >= slot.startHour && hour < slot.endHour
    ) || null
  );
}

export function getNextScheduledAlienEvent(now = new Date()): {
  slot: AlienScheduledEventSlot;
  statusLabel: string;
  isLive: boolean;
} {
  const live = getActiveScheduledAlienEvent(now);
  if (live) {
    return {
      slot: live,
      statusLabel: `Live now until ${formatHour12(live.endHour)}`,
      isLive: true,
    };
  }

  const currentDay = now.getDay();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  let bestSlot = ALIEN_SCHEDULED_EVENTS[0];
  let bestDeltaMinutes = Number.POSITIVE_INFINITY;

  for (const slot of ALIEN_SCHEDULED_EVENTS) {
    let dayDiff = (slot.dayIndex - currentDay + 7) % 7;
    const slotStartMin = slot.startHour * 60;
    if (dayDiff === 0 && currentMinutes >= slotStartMin) {
      dayDiff = 7;
    }
    const delta = dayDiff * 24 * 60 + (slotStartMin - currentMinutes);
    if (delta < bestDeltaMinutes) {
      bestDeltaMinutes = delta;
      bestSlot = slot;
    }
  }

  const daysAway = Math.floor(bestDeltaMinutes / (24 * 60));
  const hoursAway = Math.floor((bestDeltaMinutes % (24 * 60)) / 60);
  const minsAway = bestDeltaMinutes % 60;

  let statusLabel = `${bestSlot.dayWindowLabel} · ${bestSlot.scheduleLabel}`;
  if (daysAway === 0) {
    statusLabel =
      hoursAway > 0
        ? `Starts today in ${hoursAway}h ${minsAway}m`
        : `Starts in ${minsAway}m`;
  } else if (daysAway === 1) {
    statusLabel = `Tomorrow · ${bestSlot.scheduleLabel}`;
  }

  return { slot: bestSlot, statusLabel, isLive: false };
}

function formatHour12(hour24: number): string {
  const normalized = hour24 % 24;
  if (normalized === 0) return '12:00 AM';
  if (normalized === 12) return '12:00 PM';
  return normalized > 12 ? `${normalized - 12}:00 PM` : `${normalized}:00 AM`;
}

export interface AlienTopicMeta {
  id: AlienTopicId;
  title: string;
  subtitle: string;
  welcomePrompt: string;
}

export const ALIEN_HANGOUT_TOPICS: AlienTopicMeta[] = [
  {
    id: 'cosmic_lounge',
    title: 'Chill Lounge',
    subtitle: 'Free-flow hangout for banter, playlists & daily moods',
    welcomePrompt:
      'Welcome to the Chill Lounge! Drop how your day is going, a meme vibe, or a track on repeat.',
  },
  {
    id: 'late_night_theories',
    title: 'Hot Takes & Midnight Chat',
    subtitle: 'Unpopular opinions, weird questions & spicy debates',
    welcomePrompt:
      'Zero-filter zone (keep it friendly!): drop an unpopular opinion or midnight thought right here.',
  },
  {
    id: 'mini_games',
    title: 'Game Feed',
    subtitle: 'Truth or Dare answers, riddles & About Me spotlights',
    welcomePrompt:
      'All game results, Truth or Dare answers, and About Me spotlights land right here!',
  },
  {
    id: 'icebreakers',
    title: 'Confessions & Vibes',
    subtitle: 'Lighthearted confessions, stories & crew icebreakers',
    welcomePrompt:
      'Share a harmless funny confession or weird habit you swear nobody else does.',
  },
  {
    id: 'weekly_theme',
    title: 'Night Party Feed',
    subtitle: 'Drops, party check-ins & theme shoutouts',
    welcomePrompt:
      'Party check-in deck! Share your vibe for tonight’s hangout or theme.',
  },
];

export interface TruthOrDarePrompt {
  id: string;
  kind: 'truth' | 'dare';
  prompt: string;
}

export const TRUTH_OR_DARE_PROMPTS: TruthOrDarePrompt[] = [
  {
    id: 'td_truth_1',
    kind: 'truth',
    prompt: 'What is the weirdest food combo you secretly love that other people judge?',
  },
  {
    id: 'td_truth_2',
    kind: 'truth',
    prompt: 'What song is on your playlist that you’d be slightly embarrassed if the aux cord played out loud?',
  },
  {
    id: 'td_truth_3',
    kind: 'truth',
    prompt: 'What is the petty reason you’ve ever stopped watching a show or movie?',
  },
  {
    id: 'td_truth_4',
    kind: 'truth',
    prompt: 'If everyone here looked at your recent search history, what would take the longest to explain?',
  },
  {
    id: 'td_truth_5',
    kind: 'truth',
    prompt: 'What is a tiny harmless lie you told as a kid that you kept going way too long?',
  },
  {
    id: 'td_truth_6',
    kind: 'truth',
    prompt: 'Who in this group would survive longest on a deserted island—and who would try to negotiate with a crab?',
  },
  {
    id: 'td_dare_1',
    kind: 'dare',
    prompt: 'Describe your current life story using ONLY 4 emojis—no words allowed.',
  },
  {
    id: 'td_dare_2',
    kind: 'dare',
    prompt: 'Give an overly dramatic movie-trailer voiceover review of the last thing you ate.',
  },
  {
    id: 'td_dare_3',
    kind: 'dare',
    prompt: 'Drop an unpopular opinion about pizza, chai/coffee, or movies and defend it in 2 lines.',
  },
  {
    id: 'td_dare_4',
    kind: 'dare',
    prompt: 'Say something genuinely hilarious or chaotic about the battery % on your phone right now.',
  },
  {
    id: 'td_dare_5',
    kind: 'dare',
    prompt: 'Pitch a terrible movie sequel title using only things sitting within arm’s reach of you.',
  },
  {
    id: 'td_dare_6',
    kind: 'dare',
    prompt: 'Drop a genuine compliment or funny nickname for the last person who posted before you.',
  },
];

export interface ThisOrThatStarter {
  topicTag: string;
  question: string;
  description: string;
  optionA: string;
  optionB: string;
}

export const THIS_OR_THAT_STARTERS: ThisOrThatStarter[] = [
  {
    topicTag: 'This or That',
    question: 'Free unlimited travel for life OR never needing sleep again with full energy?',
    description: 'Pick a side and defend it in the lounge.',
    optionA: 'Unlimited Free Travel ✈️',
    optionB: 'Zero Need for Sleep ⚡',
  },
  {
    topicTag: 'This or That',
    question: 'Always speak your thoughts out loud OR never be allowed to use emojis again?',
    description: 'Galactic Social Dilemma #02.',
    optionA: 'Speak Every Thought 🗣️',
    optionB: 'Ban All Emojis 🚫',
  },
  {
    topicTag: 'This or That',
    question: '2 AM roadside chai + deep talks OR 2 AM spicy pizza + gaming marathon?',
    description: 'Settle the ultimate late-night debate.',
    optionA: '2 AM Chai & Deep Talks ☕',
    optionB: '2 AM Pizza & Gaming 🍕',
  },
  {
    topicTag: 'This or That',
    question: 'Delete every photo on your phone OR let the group read your last 5 sent DMs?',
    description: 'Be honest—which one hurts less?',
    optionA: 'Wipe Photo Gallery 📸',
    optionB: 'Expose Last 5 Texts 👀',
  },
];

export interface RiddleDecodeItem {
  id: string;
  category: 'Emoji Decode' | 'Brain Teaser';
  prompt: string;
  hint: string;
  answer: string;
}

export const RIDDLE_DECODE_GAMES: RiddleDecodeItem[] = [
  {
    id: 'riddle_1',
    category: 'Emoji Decode',
    prompt: '🌌🚀🕳️⏳📚',
    hint: 'A famous sci-fi movie where time bends inside a bookshelf.',
    answer: 'Interstellar',
  },
  {
    id: 'riddle_2',
    category: 'Brain Teaser',
    prompt: 'I have cities, but no houses. I have mountains, but no trees. I have water, but no fish. What am I?',
    hint: 'You probably used one on your phone this week.',
    answer: 'A Map',
  },
  {
    id: 'riddle_3',
    category: 'Emoji Decode',
    prompt: '🕷️🧑🏻🕸️🌆🤟',
    hint: 'Friendly neighborhood hero swinging between skyscrapers.',
    answer: 'Spider-Man',
  },
  {
    id: 'riddle_4',
    category: 'Brain Teaser',
    prompt: 'The more of me you take away, the larger I grow. What am I?',
    hint: 'Think digging in the ground.',
    answer: 'A Hole',
  },
  {
    id: 'riddle_5',
    category: 'Emoji Decode',
    prompt: '🦁👑🌅🐾🐗',
    hint: 'Classic animated tale of a young prince returning home.',
    answer: 'The Lion King',
  },
];

export interface FunPollStarter {
  label: string;
  kind: AlienPollKind;
  question: string;
  description: string;
  options: string[];
  allowMultiple: boolean;
}

export const FUN_POLL_STARTERS: FunPollStarter[] = [
  {
    label: 'Who stays up latest?',
    kind: 'poll',
    question: 'Honest check-in: what time do you ACTUALLY go to sleep?',
    description: 'Let’s see how many night owls are hiding here.',
    options: ['Before 11 PM (rare human)', '11 PM – 1 AM', '1 AM – 3 AM', 'Sleep is optional 👽'],
    allowMultiple: false,
  },
  {
    label: 'Best hangout fuel',
    kind: 'poll',
    question: 'Best late-night craving when chilling online?',
    description: 'Pick your ride-or-die snack.',
    options: ['Masala Chai / Iced Coffee', 'Hot Pizza / Momos', 'Ice Cream / Chocolate', 'Midnight Noodles'],
    allowMultiple: false,
  },
  {
    label: 'Weekend vibe check',
    kind: 'survey',
    question: 'What should we do together during Saturday Night Alien Party?',
    description: 'Vote for all activities you want to join!',
    options: ['Truth or Dare Rounds', 'Emoji & Riddle Speedrun', 'Hot Takes & Confessions', '14M28 VS Mini Tournament'],
    allowMultiple: true,
  },
];

export interface AutoPollTemplate {
  kind: AlienPollKind;
  topicTag: string;
  question: string;
  description: string;
  allowMultiple: boolean;
  options: string[];
}

export const AUTO_ALIEN_POLL_TEMPLATES: AutoPollTemplate[] = [
  {
    kind: 'this_or_that',
    topicTag: 'This or That',
    question: '2 AM roadside chai + deep talks OR 2 AM spicy pizza + gaming marathon?',
    description: 'Settle the late-night crew debate.',
    allowMultiple: false,
    options: ['2 AM Chai & Deep Talks ☕', '2 AM Pizza & Gaming 🍕'],
  },
  {
    kind: 'poll',
    topicTag: 'Night Owl Check',
    question: 'Honest check-in: what time do you usually knock out?',
    description: 'Cadet Zorp-07 is logging crew sleep schedules.',
    allowMultiple: false,
    options: [
      'Before 11:30 PM',
      '12 AM – 1:30 AM',
      '2 AM – 4 AM',
      'What is sleep?',
    ],
  },
  {
    kind: 'survey',
    topicTag: 'Party Survey',
    question: 'What makes a night hangout session genuinely fun for you?',
    description: 'Pick as many as you want!',
    allowMultiple: true,
    options: [
      'Truth or Dare & Hot Takes',
      'Getting to know members (About Me)',
      'Fast Emoji / Riddle Battles',
      '14M28 VS Challenges & Banter',
    ],
  },
  {
    kind: 'poll',
    topicTag: 'UFO Protocol',
    question: 'A friendly UFO lands outside at 2 AM and offers a ride. Your first move?',
    description: 'Honest answers only.',
    allowMultiple: false,
    options: [
      'Ask for Andromeda Wi-Fi password',
      'Offer them chai / coffee first',
      'Selfie first or nobody believes me',
      'Hop in — Earth traffic is crazy anyway',
    ],
  },
  {
    kind: 'this_or_that',
    topicTag: 'This or That',
    question: 'Always know when someone is bluffing OR teleport once every 24 hours?',
    description: 'Pick your superpower!',
    allowMultiple: false,
    options: ['Human Lie Detector 🕵️', 'Daily Teleportation 🌀'],
  },
];

export interface AutoIcebreakerPrompt {
  promptKind: Exclude<AlienPromptKind, 'chat' | 'welcome'>;
  topic: AlienTopicId;
  text: string;
}

export const AUTO_ALIEN_ICEBREAKERS: AutoIcebreakerPrompt[] = [
  {
    promptKind: 'icebreaker',
    topic: 'cosmic_lounge',
    text: 'Icebreaker: What is one tiny random thing that instantly fixes your mood?',
  },
  {
    promptKind: 'confession',
    topic: 'icebreakers',
    text: 'Harmless Confession: What weird habit do you do when nobody is watching?',
  },
  {
    promptKind: 'would_you_rather',
    topic: 'late_night_theories',
    text: 'Hot Take Check: What movie, food, or trend does everyone hype up that you secretly think is overrated?',
  },
  {
    promptKind: 'icebreaker',
    topic: 'cosmic_lounge',
    text: 'Playlist Drop: Name one song you have on repeat right now that deserves more love.',
  },
  {
    promptKind: 'trivia',
    topic: 'mini_games',
    text: 'Word Chain: Drop ONE random word — the next person has to turn it into a funny space excuse!',
  },
];

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

export function getIsoWeekKey(date = new Date()): string {
  const target = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((target.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${target.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getScheduledAlienTheme(date = new Date()): AlienWeeklyThemeMeta {
  const day = date.getDay();
  return (
    ALIEN_WEEKLY_THEMES.find((t) => t.dayIndex === day) ||
    ALIEN_WEEKLY_THEMES.find((t) => t.key === 'alien_saturday')!
  );
}

export function getAlienThemeByKey(key?: string | null): AlienWeeklyThemeMeta {
  return (
    ALIEN_WEEKLY_THEMES.find((t) => t.key === key) || getScheduledAlienTheme()
  );
}

export function getDailyDayIndexSeed(date = new Date()): number {
  return Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000
  );
}
