'use client';

import { Flame } from 'lucide-react';
import { Grade } from '@/types';
import { RankInfo } from '@/lib/gamification';

const RANK_STYLES: Record<Grade, { gradient: string; glow: string; label: string }> = {
  E: { gradient: 'from-slate-400 to-slate-600', glow: 'shadow-slate-500/30', label: 'Novice' },
  D: { gradient: 'from-emerald-400 to-emerald-600', glow: 'shadow-emerald-500/30', label: 'Apprentice' },
  C: { gradient: 'from-sky-400 to-blue-600', glow: 'shadow-blue-500/30', label: 'Adept' },
  B: { gradient: 'from-violet-400 to-purple-600', glow: 'shadow-purple-500/30', label: 'Expert' },
  A: { gradient: 'from-amber-400 to-orange-600', glow: 'shadow-orange-500/30', label: 'Master' },
  S: { gradient: 'from-rose-400 via-fuchsia-500 to-amber-400', glow: 'shadow-fuchsia-500/40', label: 'Legend' },
};

interface RankStoneProps {
  rankInfo: RankInfo;
  points: number;
  streak: number;
}

export default function RankStone({ rankInfo, points, streak }: RankStoneProps) {
  const style = RANK_STYLES[rankInfo.rank];

  return (
    <div className={`relative bg-gradient-to-br ${style.gradient} rounded-2xl p-5 text-white shadow-lg ${style.glow} mb-4 overflow-hidden`}>
      <div className="absolute -right-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-xl" />
      <div className="flex items-center gap-4">
        <div className="w-16 h-16 shrink-0 rounded-2xl bg-white/15 border border-white/30 flex items-center justify-center rotate-45">
          <span className="text-3xl font-black -rotate-45">{rankInfo.rank}</span>
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-xs uppercase tracking-wider opacity-80 font-semibold">{style.label} Rank</div>
          <div className="text-2xl font-extrabold leading-tight">{points.toLocaleString()} pts</div>
        </div>
        <div className="flex flex-col items-center shrink-0 pl-3 ml-1 border-l border-white/25">
          <Flame className="w-4 h-4 mb-0.5" />
          <div className="text-lg font-extrabold leading-none">{streak}</div>
          <div className="text-[9px] uppercase tracking-wide opacity-80">streak</div>
        </div>
      </div>
      <div className="mt-4">
        <div className="h-2 bg-black/20 rounded-full overflow-hidden">
          <div className="h-full bg-white rounded-full transition-all duration-500" style={{ width: `${Math.round(rankInfo.progress * 100)}%` }} />
        </div>
        <div className="text-[11px] opacity-80 mt-1.5">
          {rankInfo.pointsToNext !== null
            ? `${rankInfo.pointsToNext.toLocaleString()} pts to next rank`
            : 'Maximum rank reached'}
        </div>
      </div>
    </div>
  );
}
