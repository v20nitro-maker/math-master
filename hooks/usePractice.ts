'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { PracticeState, Question, AppSettings } from '@/types';
import { playSound, vibrate } from '@/lib/utils';
import { FAST_ADVANCE_MS } from '@/lib/constants';

export interface GeneratedQuestion {
  subjectId: string;
  itemKey: string;
  prompt: string;
  answer: string;
  numericAnswer?: number;
  options: string[];
}

export function usePractice(
  generateFn: () => GeneratedQuestion,
  settings: AppSettings,
  onRecord: (subjectId: string, itemKey: string, isCorrect: boolean, streak: number, bestStreak: number) => void
) {
  const [practice, setPractice] = useState<PracticeState | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; type: 'correct' | 'wrong' | '' }>({ text: '', type: '' });
  const [timerPct, setTimerPct] = useState(100);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const autoRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const remainingRef = useRef(0);
  const totalRef = useRef(0);
  const pauseStartRef = useRef<number | null>(null);
  const pausedMsRef = useRef(0);
  const questionStartRef = useRef(0);
  const practiceRef = useRef<PracticeState | null>(null);

  useEffect(() => {
    practiceRef.current = practice;
  }, [practice]);

  const clearTimers = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (autoRef.current) clearTimeout(autoRef.current);
    timerRef.current = null;
    autoRef.current = null;
  }, []);

  const loadNextQuestion = useCallback((p?: PracticeState) => {
    const current = p || practice;
    if (!current) return;

    clearTimers();
    const gen = generateFn();
    const q: Question = { subjectId: gen.subjectId, itemKey: gen.itemKey, prompt: gen.prompt, answer: gen.answer, numericAnswer: gen.numericAnswer };

    const next: PracticeState = {
      ...current,
      total: current.total + 1,
      currentQuestion: q,
      answered: false,
      currentOptions: gen.options,
      correctIndex: gen.options.indexOf(gen.answer),
      paused: false,
    };

    setPractice(next);
    setFeedback({ text: '', type: '' });
    setTimerPct(100);
    questionStartRef.current = Date.now();
    pausedMsRef.current = 0;

    if (settings.timer) {
      remainingRef.current = settings.timerDuration;
      totalRef.current = settings.timerDuration;
      timerRef.current = setInterval(() => {
        remainingRef.current -= 1;
        setTimerPct((remainingRef.current / totalRef.current) * 100);
        if (remainingRef.current <= 0) {
          clearInterval(timerRef.current!);
          timerRef.current = null;
          handleTimeout(next);
        }
      }, 1000);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [generateFn, practice, settings, clearTimers]);

  const handleTimeout = useCallback((p: PracticeState) => {
    if (p.answered) return;
    const responseMs = Date.now() - questionStartRef.current - pausedMsRef.current;
    const next = { ...p, answered: true, wrong: p.wrong + 1, streak: 0, responseTimes: [...p.responseTimes, responseMs] };
    setPractice(next);
    setFeedback({ text: `Time's up! Answer: ${p.currentQuestion?.answer}`, type: 'wrong' });
    onRecord(p.currentQuestion!.subjectId, p.currentQuestion!.itemKey, false, 0, next.bestStreak);
    playSound(false, settings.sound);
    vibrate([100, 50, 100], settings.vibrate);
    autoRef.current = setTimeout(() => loadNextQuestion(next), settings.autoDelay * 1000);
  }, [settings, onRecord, loadNextQuestion]);

  const start = useCallback(() => {
    clearTimers();
    const p: PracticeState = {
      correct: 0,
      wrong: 0,
      total: 0,
      streak: 0,
      bestStreak: 0,
      currentQuestion: null,
      answered: false,
      currentOptions: [],
      correctIndex: -1,
      paused: false,
      responseTimes: [],
    };
    setPractice(p);
    setFeedback({ text: '', type: '' });
    setTimerPct(100);
    loadNextQuestion(p);
  }, [clearTimers, loadNextQuestion]);

  const pause = useCallback(() => {
    setPractice(prev => {
      if (!prev || prev.paused || prev.answered || !prev.currentQuestion) return prev;
      return { ...prev, paused: true };
    });
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    pauseStartRef.current = Date.now();
  }, []);

  const resume = useCallback(() => {
    setPractice(prev => {
      if (!prev || !prev.paused) return prev;
      return { ...prev, paused: false };
    });
    if (pauseStartRef.current !== null) {
      pausedMsRef.current += Date.now() - pauseStartRef.current;
      pauseStartRef.current = null;
    }
    if (settings.timer && remainingRef.current > 0) {
      timerRef.current = setInterval(() => {
        remainingRef.current -= 1;
        setTimerPct((remainingRef.current / totalRef.current) * 100);
        if (remainingRef.current <= 0) {
          clearInterval(timerRef.current!);
          timerRef.current = null;
          if (practiceRef.current) handleTimeout(practiceRef.current);
        }
      }, 1000);
    }
  }, [settings.timer, handleTimeout]);

  const submitAnswer = useCallback((answer: string) => {
    if (!practice || practice.answered || practice.paused) return;
    clearTimers();

    const correct = practice.currentQuestion!.answer;
    const isCorrect = answer === correct;
    const responseMs = Date.now() - questionStartRef.current - pausedMsRef.current;

    const next: PracticeState = {
      ...practice,
      answered: true,
      correct: isCorrect ? practice.correct + 1 : practice.correct,
      wrong: !isCorrect ? practice.wrong + 1 : practice.wrong,
      streak: isCorrect ? practice.streak + 1 : 0,
      bestStreak: isCorrect && practice.streak + 1 > practice.bestStreak
        ? practice.streak + 1
        : practice.bestStreak,
      responseTimes: [...practice.responseTimes, responseMs],
    };

    setPractice(next);

    if (isCorrect) {
      setFeedback({ text: 'Correct!', type: 'correct' });
      playSound(true, settings.sound);
      vibrate([50], settings.vibrate);
    } else {
      const msg = settings.showCorrect ? `Wrong! Answer: ${correct}` : 'Wrong!';
      setFeedback({ text: msg, type: 'wrong' });
      playSound(false, settings.sound);
      vibrate([100, 50, 100], settings.vibrate);
    }

    onRecord(practice.currentQuestion!.subjectId, practice.currentQuestion!.itemKey, isCorrect, next.streak, next.bestStreak);
    const delay = isCorrect ? FAST_ADVANCE_MS : settings.autoDelay * 1000;
    autoRef.current = setTimeout(() => loadNextQuestion(next), delay);
  }, [practice, settings, onRecord, loadNextQuestion, clearTimers]);

  const stop = useCallback(() => {
    clearTimers();
  }, [clearTimers]);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  return {
    practice,
    feedback,
    timerPct,
    start,
    submitAnswer,
    stop,
    pause,
    resume,
    loadNextQuestion,
  };
}
