'use client';

import { TableData } from '@/types';
import { getTableStatus } from '@/lib/utils';

interface TableGridProps {
  tables: Record<number, TableData>;
  selected?: number | number[] | null;
  onSelect: (num: number) => void;
  rangeMax?: number;
}

export default function TableGrid({ tables, selected, onSelect, rangeMax = 20 }: TableGridProps) {
  const tableNumbers = Array.from({ length: rangeMax - 1 }, (_, i) => i + 2);
  const selectedList = Array.isArray(selected) ? selected : selected != null ? [selected] : [];

  return (
    <div className="grid grid-cols-5 gap-2 sm:gap-3">
      {tableNumbers.map(num => {
        const t = tables[num];
        const s = t ? getTableStatus(t) : { status: 'new' as const, label: 'New', className: '' };
        const isSelected = selectedList.includes(num);

        let btnClass = 'aspect-square rounded-xl border-2 font-bold text-lg sm:text-xl transition-all duration-200 flex items-center justify-center cursor-pointer active:scale-95 ';

        if (isSelected) {
          btnClass += 'border-primary-500 bg-primary-500 text-white shadow-lg shadow-primary-500/30';
        } else if (s.className === 'completed') {
          btnClass += 'border-success/50 bg-success/10 text-success hover:border-success';
        } else if (s.className === 'overdue') {
          btnClass += 'border-danger/50 bg-danger/10 text-danger hover:border-danger';
        } else if (s.className === 'upcoming') {
          btnClass += 'border-warning/50 bg-warning/10 text-warning hover:border-warning';
        } else {
          btnClass += 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-primary-500 hover:text-primary-500';
        }

        return (
          <button
            key={num}
            className={btnClass}
            onClick={() => onSelect(num)}
          >
            {num}
          </button>
        );
      })}
    </div>
  );
}
