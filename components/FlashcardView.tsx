'use client';

import { useMemo } from 'react';
import { FlashcardState, AppSettings } from '@/types';
import { SubjectDef } from '@/lib/subjects';
import { ChevronLeft, ChevronRight, Play, Pause } from 'lucide-react';

interface FlashcardViewProps {
  subject: SubjectDef;
  state: FlashcardState;
  settings: AppSettings;
  paceSeconds: AppSettings['flashcardPaceSeconds'];
  onFlip: () => void;
  onNext: () => void;
  onPrev: () => void;
  onToggleAutoPlay: () => void;
}

export default function FlashcardView({ subject, state, settings, paceSeconds, onFlip, onNext, onPrev, onToggleAutoPlay }: FlashcardViewProps) {
  const key = state.order[state.index];
  // Some subjects (e.g. Times Tables) pick a random specific fact per card,
  // just like a Practice Test question — memoized per card so flipping back
  // and forth doesn't regenerate a mismatched answer mid-flip.
  const card = useMemo(() => subject.getFlashcard(key, settings), [subject, key, settings]);
  const isLast = state.index >= state.order.length - 1;

  return (
    <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm text-center">
      <div className="flex items-center justify-between mb-4">
        <div className="text-sm text-slate-400">Card {state.index + 1} of {state.order.length}</div>
        {state.autoPlay && (
          <div className="text-[10px] font-semibold uppercase tracking-wide text-primary-500">Auto-Playing</div>
        )}
      </div>

      {state.autoPlay && (
        <div className="h-1 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden mb-4">
          <div
            key={`${state.index}-${state.revealed}`}
            className="h-full bg-primary-500 rounded-full animate-flashcard-pace"
            style={{ animationDuration: `${paceSeconds}s` }}
          />
        </div>
      )}

      <div
        className="min-h-[180px] mb-6 [perspective:1200px] cursor-pointer"
        onClick={onFlip}
      >
        <div
          key={state.index}
          className="relative w-full min-h-[180px] transition-transform duration-[600ms] [transition-timing-function:cubic-bezier(0.4,0,0.2,1)] [transform-style:preserve-3d]"
          style={{ transform: state.revealed ? 'rotateY(-180deg)' : 'rotateY(0deg)' }}
        >
          <div className="absolute inset-0 flex items-center justify-center rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-600 p-6 [backface-visibility:hidden]">
            <div>
              <div className="text-2xl sm:text-3xl font-extrabold mb-3">{card.prompt}</div>
              <div className="text-xs text-slate-400">Tap to flip</div>
            </div>
          </div>
          <div
            className="absolute inset-0 flex items-center justify-center rounded-xl border-2 border-primary-200 dark:border-primary-500/30 bg-primary-50 dark:bg-primary-500/10 p-6 [backface-visibility:hidden]"
            style={{ transform: 'rotateY(-180deg)' }}
          >
            <div>
              <div className="text-lg font-semibold text-slate-400 mb-2">{card.prompt}</div>
              <div className="text-xl sm:text-2xl font-extrabold text-primary-500 mb-2">{card.answer}</div>
              <div className="text-xs text-slate-400">Tap to flip back</div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={onPrev}
          disabled={state.index === 0}
          className="w-12 h-12 shrink-0 flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors disabled:opacity-30 active:scale-95"
          aria-label="Previous card"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        {state.revealed ? (
          <button
            onClick={onNext}
            disabled={isLast}
            className="flex-1 bg-primary-500 hover:bg-primary-600 text-white font-semibold py-3 rounded-xl transition-colors active:scale-[0.98] disabled:opacity-40"
          >
            {isLast ? 'Last Card' : 'Next Card'}
          </button>
        ) : (
          <button onClick={onFlip} className="flex-1 bg-primary-500 hover:bg-primary-600 text-white font-semibold py-3 rounded-xl transition-colors active:scale-[0.98]">
            Reveal Answer
          </button>
        )}

        <button
          onClick={onToggleAutoPlay}
          className={`w-12 h-12 shrink-0 flex items-center justify-center rounded-xl transition-colors active:scale-95 ${
            state.autoPlay ? 'bg-primary-500 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
          }`}
          aria-label={state.autoPlay ? 'Pause auto-play' : 'Start auto-play'}
        >
          {state.autoPlay ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
        </button>
      </div>
    </div>
  );
}
