'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { FlashcardState, AppSettings } from '@/types';

export function useFlashcards(settings: AppSettings) {
  const [flashcards, setFlashcards] = useState<FlashcardState | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
  }, []);

  const start = useCallback((itemKeys: string[], shuffle: boolean) => {
    const order = shuffle ? [...itemKeys].sort(() => Math.random() - 0.5) : [...itemKeys];
    setFlashcards({ order, index: 0, revealed: false, autoPlay: false });
  }, []);

  const reveal = useCallback(() => {
    setFlashcards(prev => (prev && !prev.revealed ? { ...prev, revealed: true } : prev));
  }, []);

  const next = useCallback(() => {
    setFlashcards(prev => {
      if (!prev || prev.index + 1 >= prev.order.length) return prev;
      return { ...prev, index: prev.index + 1, revealed: false };
    });
  }, []);

  const prev = useCallback(() => {
    setFlashcards(p => (p && p.index > 0 ? { ...p, index: p.index - 1, revealed: false } : p));
  }, []);

  const toggleAutoPlay = useCallback(() => {
    setFlashcards(p => (p ? { ...p, autoPlay: !p.autoPlay } : p));
  }, []);

  const stop = useCallback(() => {
    clearTimer();
    setFlashcards(null);
  }, [clearTimer]);

  // Auto-play: reveal the answer after one pace interval, then advance to the
  // next card after another — a hands-free, user-controlled-speed slideshow.
  useEffect(() => {
    if (!flashcards || !flashcards.autoPlay) return;
    clearTimer();
    const isLastCard = flashcards.index >= flashcards.order.length - 1;
    if (flashcards.revealed && isLastCard) return;

    timerRef.current = setTimeout(() => {
      setFlashcards(prev => {
        if (!prev || !prev.autoPlay) return prev;
        if (!prev.revealed) return { ...prev, revealed: true };
        if (prev.index + 1 >= prev.order.length) return { ...prev, autoPlay: false };
        return { ...prev, index: prev.index + 1, revealed: false };
      });
    }, settings.flashcardPaceSeconds * 1000);

    return clearTimer;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flashcards?.autoPlay, flashcards?.index, flashcards?.revealed, settings.flashcardPaceSeconds]);

  useEffect(() => clearTimer, [clearTimer]);

  return { flashcards, start, reveal, next, prev, toggleAutoPlay, stop };
}
