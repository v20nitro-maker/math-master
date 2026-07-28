'use client';

import { FlashcardState } from '@/types';
import { SubjectDef } from '@/lib/subjects';

interface FlashcardViewProps {
  subject: SubjectDef;
  state: FlashcardState;
  onReveal: () => void;
  onRate: (isCorrect: boolean) => void;
}

export default function FlashcardView({ subject, state, onReveal, onRate }: FlashcardViewProps) {
  const key = state.order[state.index];
  const card = subject.getFlashcard!(key);

  return (
    <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm text-center">
      <div className="text-sm text-slate-400 mb-4">Card {state.index + 1} of {state.order.length}</div>

      <div
        onClick={!state.revealed ? onReveal : undefined}
        className={`min-h-[180px] flex items-center justify-center rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-600 p-6 mb-6 ${!state.revealed ? 'cursor-pointer' : ''}`}
      >
        {!state.revealed ? (
          <div>
            <div className="text-2xl sm:text-3xl font-extrabold mb-3">{card.prompt}</div>
            <div className="text-xs text-slate-400">Tap to reveal</div>
          </div>
        ) : (
          <div>
            <div className="text-lg font-semibold text-slate-400 mb-2">{card.prompt}</div>
            <div className="text-xl sm:text-2xl font-extrabold text-primary-500">{card.answer}</div>
          </div>
        )}
      </div>

      {state.revealed ? (
        <div className="flex gap-3">
          <button onClick={() => onRate(false)} className="flex-1 bg-danger/10 hover:bg-danger/20 text-danger font-semibold py-3 rounded-xl transition-colors active:scale-[0.98]">
            Missed It
          </button>
          <button onClick={() => onRate(true)} className="flex-1 bg-success/10 hover:bg-success/20 text-success font-semibold py-3 rounded-xl transition-colors active:scale-[0.98]">
            Got It
          </button>
        </div>
      ) : (
        <button onClick={onReveal} className="w-full bg-primary-500 hover:bg-primary-600 text-white font-semibold py-3 rounded-xl transition-colors active:scale-[0.98]">
          Reveal Answer
        </button>
      )}
    </div>
  );
}
