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
}

export interface FlashcardState {
  order: string[];
  index: number;
  revealed: boolean;
  correct: number;
  wrong: number;
  total: number;
  streak: number;
  bestStreak: number;
}

export interface AddersQuestionState {
  prompt: string;
  answer: number;
}

export interface AddersState {
  correct: number;
  wrong: number;
  total: number;
  streak: number;
  bestStreak: number;
  currentQuestion: AddersQuestionState | null;
  answered: boolean;
}

export interface AppSettings {
  mode: 'multiple' | 'input';
  timer: boolean;
  timerDuration: number;
  autoDelay: number;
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
  recallDigestEnabled: boolean;
  recallDigestTime: string;
  lastRecallDigestDate: string | null;
}

export interface AppState {
  progress: Record<string, Record<string, ItemData>>;
  settings: AppSettings;
}

export type ItemStatus = 'new' | 'ontrack' | 'upcoming' | 'due' | 'overdue' | 'completed';

export interface StatusInfo {
  status: ItemStatus;
  label: string;
  className: string;
}
