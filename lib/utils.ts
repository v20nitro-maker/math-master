import { TableData, StatusInfo, TableStatus } from '@/types';
import { REVIEW_SCHEDULE } from './constants';

export function getTableStatus(t: TableData): StatusInfo {
  if (!t.learnedDate) return { status: 'new', label: 'New', className: '' };

  const now = new Date();
  const next = t.nextReview ? new Date(t.nextReview) : null;

  if (!next) return { status: 'completed', label: 'Mastered', className: 'completed' };

  const diffMs = next.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return { status: 'overdue', label: `${Math.abs(diffDays)}d overdue`, className: 'overdue' };
  if (diffDays === 0) return { status: 'due', label: 'Due today', className: 'overdue' };
  if (diffDays <= 2) return { status: 'upcoming', label: `In ${diffDays}d`, className: 'upcoming' };
  return { status: 'ontrack', label: `In ${diffDays}d`, className: 'completed' };
}

export function calculateStreak(tables: Record<number, TableData>): number {
  let streak = 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let i = 0; i < 365; i++) {
    const checkDate = new Date(today);
    checkDate.setDate(checkDate.getDate() - i);

    const hasActivity = Object.values(tables).some(t => {
      if (!t.learnedDate) return false;
      const ld = new Date(t.learnedDate);
      ld.setHours(0, 0, 0, 0);
      if (ld.getTime() === checkDate.getTime()) return true;
      return t.reviewHistory.some(rh => {
        const r = new Date(rh);
        r.setHours(0, 0, 0, 0);
        return r.getTime() === checkDate.getTime();
      });
    });

    if (hasActivity) streak++;
    else if (i > 0) break;
  }
  return streak;
}

export function formatDate(dateStr: string | null): string {
  if (!dateStr) return '-';
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function daysSince(dateStr: string): number {
  const then = new Date(dateStr);
  const now = new Date();
  return Math.floor((now.getTime() - then.getTime()) / (1000 * 60 * 60 * 24));
}

export function generateQuestion(tableNums: number[], excludedMultipliers: number[] = []) {
  const tableNum = tableNums[Math.floor(Math.random() * tableNums.length)];
  const fullPool = Array.from({ length: 20 }, (_, i) => i + 1);
  const pool = fullPool.filter(m => !excludedMultipliers.includes(m));
  const usablePool = pool.length > 0 ? pool : fullPool;
  const multiplier = usablePool[Math.floor(Math.random() * usablePool.length)];
  const answer = tableNum * multiplier;
  return { tableNum, multiplier, answer, text: `${tableNum} \u00d7 ${multiplier}` };
}

export function generateDistractors(correct: number, tableNum: number, multiplier: number): number[] {
  const dists = new Set<number>();

  // Common multiplication mistakes
  dists.add(tableNum * (multiplier + 1));
  dists.add(tableNum * (multiplier - 1));
  dists.add((tableNum + 1) * multiplier);
  dists.add((tableNum - 1) * multiplier);
  dists.add(correct + tableNum);
  dists.add(correct - tableNum);
  dists.add(correct + 10);
  dists.add(correct - 10);

  // Digit swap (if applicable)
  const reversed = parseInt(String(correct).split('').reverse().join(''));
  if (!isNaN(reversed) && reversed !== correct) dists.add(reversed);

  // Off-by-table-number
  dists.add(correct + 1);
  dists.add(correct - 1);

  const filtered = Array.from(dists).filter(d => 
    d !== correct && d > 0 && d < 1000 && d !== tableNum
  );

  return filtered.sort(() => Math.random() - 0.5).slice(0, 3);
}

export function playSound(isCorrect: boolean, enabled: boolean): void {
  if (!enabled) return;
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = isCorrect ? 880 : 220;
    gain.gain.value = 0.1;
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
    osc.stop(ctx.currentTime + 0.3);
  } catch {
    // ignore
  }
}

export function vibrate(pattern: number[], enabled: boolean): void {
  if (enabled && navigator.vibrate) {
    navigator.vibrate(pattern);
  }
}
