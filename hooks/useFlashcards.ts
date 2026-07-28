'use client';

import { useState, useCallback, useRef } from 'react';
import { FlashcardState } from '@/types';

export function useFlashcards(onRecord: (itemKey: string, isCorrect: boolean, streak: number, bestStreak: number) => void) {
  const [flashcards, setFlashcards] = useState<FlashcardState | null>(null);
  const cardStartRef = useRef(0);

  const start = useCallback((itemKeys: string[], shuffle: boolean) => {
    const order = shuffle ? [...itemKeys].sort(() => Math.random() - 0.5) : [...itemKeys];
    cardStartRef.current = Date.now();
    setFlashcards({ order, index: 0, revealed: false, correct: 0, wrong: 0, total: 0, streak: 0, bestStreak: 0, responseTimes: [] });
  }, []);

  const reveal = useCallback(() => {
    setFlashcards(prev => (prev ? { ...prev, revealed: true } : prev));
  }, []);

  const rate = useCallback((isCorrect: boolean) => {
    setFlashcards(prev => {
      if (!prev || !prev.revealed) return prev;
      const itemKey = prev.order[prev.index];
      const streak = isCorrect ? prev.streak + 1 : 0;
      const bestStreak = streak > prev.bestStreak ? streak : prev.bestStreak;
      const responseMs = Date.now() - cardStartRef.current;
      onRecord(itemKey, isCorrect, streak, bestStreak);
      cardStartRef.current = Date.now();
      return {
        ...prev,
        correct: isCorrect ? prev.correct + 1 : prev.correct,
        wrong: !isCorrect ? prev.wrong + 1 : prev.wrong,
        total: prev.total + 1,
        streak,
        bestStreak,
        index: prev.index + 1,
        revealed: false,
        responseTimes: [...prev.responseTimes, responseMs],
      };
    });
  }, [onRecord]);

  const stop = useCallback(() => {
    setFlashcards(null);
  }, []);

  return { flashcards, start, reveal, rate, stop };
}
