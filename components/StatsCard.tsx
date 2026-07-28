'use client';

interface StatsCardProps {
  value: string | number;
  label: string;
  color?: 'blue' | 'green' | 'red' | 'yellow';
}

export default function StatsCard({ value, label, color = 'blue' }: StatsCardProps) {
  const colorMap = {
    blue: 'text-primary-500',
    green: 'text-success',
    red: 'text-danger',
    yellow: 'text-warning',
  };

  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl p-4 text-center border border-slate-100 dark:border-slate-700 shadow-sm">
      <div className={`text-2xl sm:text-3xl font-extrabold ${colorMap[color]}`}>{value}</div>
      <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 uppercase tracking-wide font-semibold">{label}</div>
    </div>
  );
}
