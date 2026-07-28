'use client';

import { ItemData } from '@/types';
import { getItemStatus } from '@/lib/utils';
import { Check } from 'lucide-react';

interface FlashcardPickerProps {
  items: string[];
  labelFor: (key: string) => string;
  progress: Record<string, ItemData>;
  selected: string[];
  onToggle?: (key: string) => void;
  interactive?: boolean;
}

export default function FlashcardPicker({ items, labelFor, progress, selected, onToggle, interactive = true }: FlashcardPickerProps) {
  return (
    <div className="space-y-2">
      {items.map(key => {
        const t = progress[key];
        const s = t ? getItemStatus(t) : { status: 'new' as const, label: 'New', className: '' };
        const isSelected = interactive && selected.includes(key);
        return (
          <button
            key={key}
            onClick={interactive && onToggle ? () => onToggle(key) : undefined}
            className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border-2 transition-colors text-left ${interactive ? 'cursor-pointer' : 'cursor-default'} ${
              isSelected
                ? 'border-primary-500 bg-primary-500/10'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
            }`}
          >
            <span className="font-semibold text-sm">{labelFor(key)}</span>
            <div className="flex items-center gap-2 shrink-0">
              {t?.learnedDate && <span className="text-[10px] text-slate-400">{s.label}</span>}
              {interactive && (
                <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center ${isSelected ? 'bg-primary-500 border-primary-500' : 'border-slate-300 dark:border-slate-600'}`}>
                  {isSelected && <Check className="w-3.5 h-3.5 text-white" />}
                </div>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}
