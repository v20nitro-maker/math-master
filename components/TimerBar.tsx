'use client';

interface TimerBarProps {
  percentage: number;
  totalSeconds?: number;
}

export default function TimerBar({ percentage, totalSeconds = 30 }: TimerBarProps) {
  let colorClass = 'bg-primary-500';
  if (percentage < 30) colorClass = 'bg-danger';
  else if (percentage < 60) colorClass = 'bg-warning';

  return (
    <div className="w-full">
      <div className="h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-1000 ease-linear ${colorClass}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
      <div className="text-center text-xs text-slate-400 mt-1">
        {Math.ceil(percentage / 100 * totalSeconds)}s
      </div>
    </div>
  );
}
