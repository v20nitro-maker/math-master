'use client';

import { ItemData } from '@/types';
import { getItemStatus } from '@/lib/utils';

interface ItemGridProps {
  items: string[];
  progress: Record<string, ItemData>;
  selected?: string[];
  onSelect?: (key: string) => void;
  labelFor?: (key: string) => string;
  compact?: boolean;
  interactive?: boolean;
}

export default function ItemGrid({ items, progress, selected, onSelect, labelFor, compact, interactive = true }: ItemGridProps) {
  const selectedList = selected || [];

  return (
    <div className={`grid ${compact ? 'grid-cols-3' : 'grid-cols-5'} gap-2 sm:gap-3`}>
      {items.map(key => {
        const t = progress[key];
        const s = t ? getItemStatus(t) : { status: 'new' as const, label: 'New', className: '' };
        const isSelected = interactive && selectedList.includes(key);

        let btnClass = `aspect-square rounded-xl border-2 font-bold ${compact ? 'text-xs sm:text-sm' : 'text-lg sm:text-xl'} transition-all duration-200 flex items-center justify-center px-1 text-center leading-tight ${interactive ? 'cursor-pointer active:scale-95' : 'cursor-default'} `;

        if (isSelected) {
          btnClass += 'border-primary-500 bg-primary-500 text-white shadow-lg shadow-primary-500/30';
        } else if (s.className === 'completed') {
          btnClass += `border-success/50 bg-success/10 text-success ${interactive ? 'hover:border-success' : ''}`;
        } else if (s.className === 'overdue') {
          btnClass += `border-danger/50 bg-danger/10 text-danger ${interactive ? 'hover:border-danger' : ''}`;
        } else if (s.className === 'upcoming') {
          btnClass += `border-warning/50 bg-warning/10 text-warning ${interactive ? 'hover:border-warning' : ''}`;
        } else {
          btnClass += `border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 ${interactive ? 'hover:border-primary-500 hover:text-primary-500' : ''}`;
        }

        return (
          <button
            key={key}
            className={btnClass}
            onClick={interactive && onSelect ? () => onSelect(key) : undefined}
          >
            {labelFor ? labelFor(key) : key}
          </button>
        );
      })}
    </div>
  );
}
