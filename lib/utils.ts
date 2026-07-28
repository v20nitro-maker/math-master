import { ItemData, StatusInfo } from '@/types';
import { REVIEW_SCHEDULE } from './constants';

export function getItemStatus(t: ItemData): StatusInfo {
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

export function calculateStreak(progress: Record<string, Record<string, ItemData>>): number {
  let streak = 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const allItems = Object.values(progress).flatMap(subj => Object.values(subj));

  for (let i = 0; i < 365; i++) {
    const checkDate = new Date(today);
    checkDate.setDate(checkDate.getDate() - i);

    const hasActivity = allItems.some(t => {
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

export function formatDateTime(dateStr: string): string {
  const d = new Date(dateStr);
  const date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${date}, ${time}`;
}

export function daysSince(dateStr: string): number {
  const then = new Date(dateStr);
  const now = new Date();
  return Math.floor((now.getTime() - then.getTime()) / (1000 * 60 * 60 * 24));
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
