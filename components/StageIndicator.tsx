'use client';

import { REVIEW_SCHEDULE } from '@/lib/constants';

interface StageIndicatorProps {
  currentStage: number;
}

export default function StageIndicator({ currentStage }: StageIndicatorProps) {
  return (
    <div className="flex gap-1.5 flex-wrap">
      {REVIEW_SCHEDULE.map((day, i) => {
        let className = 'w-2.5 h-2.5 rounded-full transition-colors ';
        if (i < currentStage) className += 'bg-success';
        else if (i === currentStage) className += 'bg-primary-500 animate-pulse-ring';
        else if (i === currentStage + 1) className += 'bg-warning';
        else className += 'bg-slate-200 dark:bg-slate-700';

        return (
          <div key={day} className={className} title={`Day ${day}`} />
        );
      })}
    </div>
  );
}
