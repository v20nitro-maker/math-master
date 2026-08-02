const NAMES = ['vedavyas', 'vyas', 'RJ', 'RJ-182', '182', '82', 'phoenix', 'sir'];

const SUBTITLES = [
  "Here's where you stand",
  "Let's sharpen those math facts",
  "Your progress at a glance",
  "Ready to level up today?",
  "Keep the streak alive",
  "Small reps, big gains",
  "Today's a good day to practice",
  "Your brain's favorite gym",
  "Consistency beats intensity",
  "One more round?",
];

interface GreetingCache {
  intervalKey: string;
  name: string;
  showPrefix: boolean;
  subtitle: string;
}

const CACHE_KEY = 'mathmaster_greeting_cache';
const REFRESH_MINUTES = 5;

function currentIntervalKey(): string {
  const d = new Date();
  const bucket = Math.floor(d.getMinutes() / REFRESH_MINUTES);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${d.getHours()}-${bucket}`;
}

export interface Greeting {
  timeOfDay: string;
  name: string;
  showPrefix: boolean;
  subtitle: string;
}

/** Always-prefixed form used for notifications ("Mr. <random name>"), distinct from
 *  the dashboard greeting's rare 10%-chance prefix. */
export function getAddressedName(): string {
  return `Mr. ${NAMES[Math.floor(Math.random() * NAMES.length)]}`;
}

export function getGreeting(): Greeting {
  const hour = new Date().getHours();
  const timeOfDay =
    hour < 5 ? 'Good night'
    : hour < 12 ? 'Good morning'
    : hour < 17 ? 'Good afternoon'
    : hour < 21 ? 'Good evening'
    : 'Good night';

  const intervalKey = currentIntervalKey();
  let cache: GreetingCache | null = null;
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) cache = JSON.parse(raw);
  } catch {
    cache = null;
  }

  if (cache && cache.intervalKey === intervalKey) {
    return { timeOfDay, name: cache.name, showPrefix: cache.showPrefix, subtitle: cache.subtitle };
  }

  const name = NAMES[Math.floor(Math.random() * NAMES.length)];
  const showPrefix = Math.random() < 0.1;
  const subtitle = SUBTITLES[Math.floor(Math.random() * SUBTITLES.length)];
  const next: GreetingCache = { intervalKey, name, showPrefix, subtitle };
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return { timeOfDay, name, showPrefix, subtitle };
}
