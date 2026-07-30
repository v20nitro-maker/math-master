import { AppState, ItemData, AppSettings, GamificationState } from '@/types';
import { STORAGE_KEY, REVIEW_SCHEDULE } from './constants';

export const defaultSettings: AppSettings = {
  mode: 'multiple',
  timer: false,
  timerDuration: 30,
  autoDelay: 1.5,
  flashcardPaceSeconds: 5,
  sound: false,
  vibrate: false,
  showCorrect: true,
  shuffle: false,
  darkMode: false,
  tableRangeMax: 20,
  excludedMultipliers: [],
  addersOperations: ['add', 'sub'],
  addersOperandCount: 2,
  addersDigits: [1, 1],
  addersInterval: 8,
  dailyReminderEnabled: false,
  dailyReminderTime: '18:00',
  lastDailyReminderDate: null,
  recallDigestEnabled: false,
  recallDigestTime: '19:00',
  lastRecallDigestDate: null,
};

export const defaultGamification: GamificationState = {
  points: 0,
  history: [],
  penalizedOverdue: {},
};

export function loadState(): AppState {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      // Legacy single-subject saves stored `tables` directly; migrate into progress.tables.
      const progress = parsed.progress || (parsed.tables ? { tables: parsed.tables } : {});
      return {
        progress,
        settings: { ...defaultSettings, ...parsed.settings },
        gamification: { ...defaultGamification, ...parsed.gamification },
      };
    }
  } catch {
    // ignore
  }
  return { progress: {}, settings: { ...defaultSettings }, gamification: { ...defaultGamification } };
}

export function saveState(state: AppState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function getItem(progress: Record<string, Record<string, ItemData>>, subjectId: string, key: string): ItemData {
  if (!progress[subjectId]) progress[subjectId] = {};
  if (!progress[subjectId][key]) {
    progress[subjectId][key] = {
      key,
      learnedDate: null,
      reviewHistory: [],
      nextReview: null,
      currentStage: -1,
      correctAnswers: 0,
      wrongAnswers: 0,
      totalQuestions: 0,
      accuracy: 0,
      bestStreak: 0,
    };
  }
  return progress[subjectId][key];
}

export function initializeItem(progress: Record<string, Record<string, ItemData>>, subjectId: string, key: string): ItemData {
  const t = getItem(progress, subjectId, key);
  if (!t.learnedDate) {
    const now = new Date().toISOString();
    t.learnedDate = now;
    t.currentStage = 0;
    const next = new Date();
    next.setDate(next.getDate() + REVIEW_SCHEDULE[1]);
    t.nextReview = next.toISOString();
  }
  return t;
}
