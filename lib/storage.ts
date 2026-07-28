import { AppState, TableData, AppSettings } from '@/types';
import { STORAGE_KEY, TABLES, REVIEW_SCHEDULE } from './constants';

const defaultSettings: AppSettings = {
  mode: 'multiple',
  timer: false,
  timerDuration: 30,
  autoDelay: 1.5,
  sound: false,
  vibrate: false,
  showCorrect: true,
  shuffle: false,
  darkMode: false,
  tableRangeMax: 20,
  excludedMultipliers: [],
};

export function loadState(): AppState {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      return {
        tables: parsed.tables || {},
        settings: { ...defaultSettings, ...parsed.settings },
      };
    }
  } catch {
    // ignore
  }
  return { tables: {}, settings: { ...defaultSettings } };
}

export function saveState(state: AppState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function getTable(tables: Record<number, TableData>, num: number): TableData {
  if (!tables[num]) {
    tables[num] = {
      number: num,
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
  return tables[num];
}

export function initializeTable(tables: Record<number, TableData>, num: number): TableData {
  const t = getTable(tables, num);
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
