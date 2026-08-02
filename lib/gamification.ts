import { Grade } from '@/types';

export interface GradeResult {
  grade: Grade;
  accuracyScore: number;
  speedScore: number;
  combined: number;
}

/**
 * Speed score rewards answers under ~3s per question at full credit, then
 * decays 1 point per 100ms beyond that, floored at 0.
 */
export function gradeTest(accuracy: number, avgResponseMs: number): GradeResult {
  const speedScore = Math.max(0, Math.min(100, 100 - Math.max(0, avgResponseMs - 3000) / 100));
  const combined = accuracy * 0.7 + speedScore * 0.3;
  let grade: Grade = 'E';
  if (combined >= 95) grade = 'S';
  else if (combined >= 85) grade = 'A';
  else if (combined >= 70) grade = 'B';
  else if (combined >= 55) grade = 'C';
  else if (combined >= 35) grade = 'D';
  return { grade, accuracyScore: accuracy, speedScore, combined };
}

/** Fraction of a category's maxPoints awarded per grade — a perfect, fast test earns the full max. */
const GRADE_FRACTION: Record<Grade, number> = { S: 1, A: 0.8, B: 0.6, C: 0.4, D: 0.2, E: 0 };

/** Worst-case penalty for a single test — a completely missed test (0% accuracy) loses 10, regardless of category. */
const MAX_TEST_PENALTY = 10;

export const MIN_CATEGORY_POINTS = 5;
export const MAX_CATEGORY_POINTS = 15;

/**
 * Points are capped per test, not per question, and the cap itself varies by
 * category: a simple memorization drill (maxPoints near 5) tops out low,
 * while a complex-formula category (maxPoints near 15) can earn more for the
 * same perfect performance. Penalty stays a flat scale of how wrong the test
 * was — up to 10 at 0% accuracy — so a bad test nets negative regardless of
 * category, but never runs away.
 */
export function computeTestPoints(grade: Grade, accuracy: number, maxPoints: number): number {
  const cappedMax = Math.min(MAX_CATEGORY_POINTS, Math.max(MIN_CATEGORY_POINTS, maxPoints));
  const gained = Math.round(cappedMax * GRADE_FRACTION[grade]);
  const penalty = Math.round((100 - accuracy) / 100 * MAX_TEST_PENALTY);
  return gained - penalty;
}

export const OVERDUE_PENALTY = 20;

export interface RankTier {
  rank: Grade;
  min: number;
}

/**
 * Deliberately steep: E→D alone takes 1,000 points, and every rank above
 * that requires a bigger jump than the last.
 */
export const RANK_TIERS: RankTier[] = [
  { rank: 'E', min: 0 },
  { rank: 'D', min: 1000 },
  { rank: 'C', min: 2500 },
  { rank: 'B', min: 5000 },
  { rank: 'A', min: 15000 },
  { rank: 'S', min: 30000 },
];

export interface RankInfo {
  rank: Grade;
  min: number;
  max: number | null;
  progress: number;
  pointsToNext: number | null;
}

export function computeRank(points: number): RankInfo {
  const clamped = Math.max(0, points);
  let idx = 0;
  for (let i = 0; i < RANK_TIERS.length; i++) {
    if (clamped >= RANK_TIERS[i].min) idx = i;
  }
  const current = RANK_TIERS[idx];
  const next = RANK_TIERS[idx + 1] || null;
  const max = next ? next.min : null;
  const progress = max ? (clamped - current.min) / (max - current.min) : 1;
  return {
    rank: current.rank,
    min: current.min,
    max,
    progress: Math.max(0, Math.min(1, progress)),
    pointsToNext: max ? max - clamped : null,
  };
}
