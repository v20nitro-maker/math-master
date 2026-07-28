'use client';

interface StatsCardProps {
  value: string | number;
  label: string;
  color?: 'blue' | 'green' | 'red' | 'yellow';
  onClick?: () => void;
}

export default function StatsCard({ value, label, color = 'blue', onClick }: StatsCardProps) {
  const colorMap = {
    blue: 'text-primary-500',
    green: 'text-success',
    red: 'text-danger',
    yellow: 'text-warning',
  };

  const className = `w-full bg-white dark:bg-slate-800 rounded-xl p-4 text-center border border-slate-100 dark:border-slate-700 shadow-sm ${onClick ? 'cursor-pointer hover:border-primary-500 active:scale-95 transition-transform' : ''}`;
  const content = (
    <>
      <div className={`text-2xl sm:text-3xl font-extrabold ${colorMap[color]}`}>{value}</div>
      <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 uppercase tracking-wide font-semibold">{label}</div>
    </>
  );

  if (onClick) {
    return (
      <button onClick={onClick} className={className}>
        {content}
      </button>
    );
  }

  return <div className={className}>{content}</div>;
}
