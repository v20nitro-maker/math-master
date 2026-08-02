'use client';

import { Grade } from '@/types';
import { RankTier, RankInfo } from '@/lib/gamification';

interface RankPathProps {
  tiers: RankTier[];
  points: number;
  rankInfo: RankInfo;
}

const RANK_COLOR: Record<Grade, string> = {
  E: '#94a3b8',
  D: '#34d399',
  C: '#38bdf8',
  B: '#a78bfa',
  A: '#fb923c',
  S: '#f472b6',
};

export default function RankPath({ tiers, points, rankInfo }: RankPathProps) {
  const ordered = [...tiers].reverse(); // S at top (goal) down to E at bottom (start)

  return (
    <div className="relative pl-2">
      <div className="absolute left-[39px] top-8 bottom-8 w-1 bg-slate-200 dark:bg-slate-700 rounded-full" />
      {ordered.map((tier, i) => {
        const next = ordered[i + 1];
        if (!next) return null;
        const segmentAchieved = points >= next.min;
        return (
          <div
            key={`seg-${tier.rank}`}
            className="absolute left-[39px] w-1 rounded-full transition-colors"
            style={{
              top: `${32 + i * 112}px`,
              height: '112px',
              backgroundColor: segmentAchieved ? RANK_COLOR[next.rank] : undefined,
            }}
          />
        );
      })}

      <div className="relative space-y-[48px]">
        {ordered.map(tier => {
          const achieved = points >= tier.min;
          const isCurrent = tier.rank === rankInfo.rank;
          const color = RANK_COLOR[tier.rank];
          const delta = tier.min - points;

          return (
            <div key={tier.rank} className="flex items-center gap-5 relative min-h-[64px]">
              <div
                className={`relative w-16 h-16 rounded-full flex items-center justify-center font-black text-xl shrink-0 border-4 z-10 ${!achieved ? 'bg-white dark:bg-slate-800' : ''}`}
                style={
                  achieved
                    ? { backgroundColor: color, borderColor: color, color: '#fff' }
                    : { borderColor: '#cbd5e1', color: '#94a3b8' }
                }
              >
                {isCurrent && (
                  <span
                    className="absolute -inset-2 rounded-full animate-pulse-ring pointer-events-none"
                    style={{ boxShadow: `0 0 0 4px ${color}55, 0 0 28px 10px ${color}99` }}
                  />
                )}
                <span className="relative">{tier.rank}</span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-bold text-lg text-slate-900 dark:text-white">{tier.rank} Rank</div>
                <div className="text-sm text-slate-400">{tier.min.toLocaleString()} pts</div>
                {isCurrent ? (
                  <div className="text-xs font-bold text-primary-500 mt-1">You are here</div>
                ) : achieved ? (
                  <div className="text-xs font-semibold text-success mt-1">Achieved</div>
                ) : (
                  <div className="text-xs font-semibold text-slate-400 mt-1">+{delta.toLocaleString()} pts needed</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
