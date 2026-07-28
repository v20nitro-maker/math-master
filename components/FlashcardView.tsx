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
        className="min-h-[180px] mb-6 [perspective:1200px] cursor-pointer"
        onClick={!state.revealed ? onReveal : undefined}
      >
        <div
          className="relative w-full min-h-[180px] transition-transform duration-500 ease-in-out [transform-style:preserve-3d]"
          style={{ transform: state.revealed ? 'rotateY(180deg)' : 'rotateY(0deg)' }}
        >
          <div className="absolute inset-0 flex items-center justify-center rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-600 p-6 [backface-visibility:hidden]">
            <div>
              <div className="text-2xl sm:text-3xl font-extrabold mb-3">{card.prompt}</div>
              <div className="text-xs text-slate-400">Tap to reveal</div>
            </div>
          </div>
          <div
            className="absolute inset-0 flex items-center justify-center rounded-xl border-2 border-primary-200 dark:border-primary-500/30 bg-primary-50 dark:bg-primary-500/10 p-6 [backface-visibility:hidden]"
            style={{ transform: 'rotateY(180deg)' }}
          >
            <div>
              <div className="text-lg font-semibold text-slate-400 mb-2">{card.prompt}</div>
              <div className="text-xl sm:text-2xl font-extrabold text-primary-500">{card.answer}</div>
            </div>
          </div>
        </div>
      </div>

      {state.revealed ? (
        <div className="flex gap-3 animate-fade-in">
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
