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

/** Points awarded per completed test, capped at 5 regardless of test length. */
const GRADE_POINTS: Record<Grade, number> = { S: 5, A: 4, B: 3, C: 2, D: 1, E: 0 };

/** Worst-case penalty for a single test — a completely missed test (0% accuracy) loses 10. */
const MAX_TEST_PENALTY = 10;

/**
 * Points are capped per test, not per question: a perfect, fast test earns at
 * most 5. Penalty scales with how wrong the test was — up to 10 at 0%
 * accuracy — so a bad test still nets negative, but never runs away.
 */
export function computeTestPoints(grade: Grade, accuracy: number): number {
  const gained = GRADE_POINTS[grade];
  const penalty = Math.round((100 - accuracy) / 100 * MAX_TEST_PENALTY);
  return gained - penalty;
}

export const OVERDUE_PENALTY = 20;

export interface RankTier {
  rank: Grade;
  min: number;
}

/**
 * Deliberately steep: E→D alone takes 500 points, and every rank above that
 * requires a bigger jump than the last (roughly 2.3-2.6x the previous gap).
 */
export const RANK_TIERS: RankTier[] = [
  { rank: 'E', min: 0 },
  { rank: 'D', min: 500 },
  { rank: 'C', min: 1500 },
  { rank: 'B', min: 4000 },
  { rank: 'A', min: 10000 },
  { rank: 'S', min: 25000 },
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
