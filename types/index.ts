export interface ItemData {
  key: string;
  learnedDate: string | null;
  reviewHistory: string[];
  nextReview: string | null;
  currentStage: number;
  correctAnswers: number;
  wrongAnswers: number;
  totalQuestions: number;
  accuracy: number;
  bestStreak: number;
}

export interface Question {
  subjectId: string;
  itemKey: string;
  prompt: string;
  answer: string;
  numericAnswer?: number;
}

export interface PracticeState {
  correct: number;
  wrong: number;
  total: number;
  streak: number;
  bestStreak: number;
  currentQuestion: Question | null;
  answered: boolean;
  currentOptions: string[];
  correctIndex: number;
  paused: boolean;
  responseTimes: number[];
}

export interface FlashcardState {
  order: string[];
  index: number;
  revealed: boolean;
  autoPlay: boolean;
}

export interface AddersQuestionState {
  prompt: string;
  answer: number;
  options: number[];
  correctIndex: number;
}

export interface AddersState {
  correct: number;
  wrong: number;
  total: number;
  streak: number;
  bestStreak: number;
  currentQuestion: AddersQuestionState | null;
  answered: boolean;
  paused: boolean;
  responseTimes: number[];
}

export interface AppSettings {
  mode: 'multiple' | 'input';
  timer: boolean;
  timerDuration: number;
  autoDelay: number;
  flashcardPaceSeconds: number;
  sound: boolean;
  vibrate: boolean;
  showCorrect: boolean;
  shuffle: boolean;
  darkMode: boolean;
  tableRangeMax: number;
  excludedMultipliers: number[];
  addersOperations: ('add' | 'sub' | 'mul' | 'div')[];
  addersOperandCount: number;
  addersDigits: number[];
  addersInterval: number;
  dailyReminderEnabled: boolean;
  dailyReminderTime: string;
  lastDailyReminderDate: string | null;
  /** Nags every hour, for as long as any item is due/overdue, since a web notification can't be pinned so it can't be dismissed until you actually recall the item. */
  forgettingCurveNudgeEnabled: boolean;
  lastForgettingCurveNudgeAt: string | null;
}

export type Grade = 'S' | 'A' | 'B' | 'C' | 'D' | 'E';
export type SessionKind = 'quiz' | 'flashcard' | 'adders';

export interface TestRecord {
  id: string;
  date: string;
  subjectId: string;
  kind: SessionKind;
  correct: number;
  wrong: number;
  total: number;
  avgResponseMs: number;
  accuracy: number;
  grade: Grade;
  combinedScore: number;
  pointsEarned: number;
}

export interface GamificationState {
  points: number;
  history: TestRecord[];
  penalizedOverdue: Record<string, string>;
}

export interface AppState {
  progress: Record<string, Record<string, ItemData>>;
  settings: AppSettings;
  gamification: GamificationState;
}

export type ItemStatus = 'new' | 'ontrack' | 'upcoming' | 'due' | 'overdue' | 'completed';

export interface StatusInfo {
  status: ItemStatus;
  label: string;
  className: string;
}
