export interface TableData {
  number: number;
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

export interface PracticeState {
  tableNum: number;
  correct: number;
  wrong: number;
  total: number;
  streak: number;
  bestStreak: number;
  currentQuestion: Question | null;
  answered: boolean;
  currentOptions: number[];
  correctIndex: number;
}

export interface Question {
  tableNum: number;
  multiplier: number;
  answer: number;
  text: string;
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
}

export interface AppState {
  tables: Record<number, TableData>;
  settings: AppSettings;
}

export type TableStatus = 'new' | 'ontrack' | 'upcoming' | 'due' | 'overdue' | 'completed';

export interface StatusInfo {
  status: TableStatus;
  label: string;
  className: string;
}
