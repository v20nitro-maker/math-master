'use client';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'green' | 'yellow' | 'red' | 'blue' | 'gray';
}

export default function Badge({ children, variant = 'blue' }: BadgeProps) {
  const variants = {
    green: 'bg-success/15 text-success border-success/30',
    yellow: 'bg-warning/15 text-warning border-warning/30',
    red: 'bg-danger/15 text-danger border-danger/30',
    blue: 'bg-primary-500/15 text-primary-600 border-primary-500/30',
    gray: 'bg-slate-100 text-slate-600 border-slate-200',
  };

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider border ${variants[variant]}`}>
      {children}
    </span>
  );
}
