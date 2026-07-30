'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { AddersState, AppSettings } from '@/types';
import { AddersOp, generateAddersQuestion } from '@/lib/adders';
import { playSound, vibrate } from '@/lib/utils';
import { FAST_ADVANCE_MS } from '@/lib/constants';

export function useAdders(operations: AddersOp[], operandDigits: number[], settings: AppSettings) {
  const [state, setState] = useState<AddersState | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; type: 'correct' | 'wrong' | '' }>({ text: '', type: '' });
  const [timerPct, setTimerPct] = useState(100);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const autoRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const questionStartRef = useRef(0);
  const remainingRef = useRef(0);
  const totalRef = useRef(0);
  const pauseStartRef = useRef<number | null>(null);
  const pausedMsRef = useRef(0);
  const stateRef = useRef<AddersState | null>(null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const clearTimers = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (autoRef.current) clearTimeout(autoRef.current);
    timerRef.current = null;
    autoRef.current = null;
  }, []);

  const loadNextQuestion = useCallback((current: AddersState) => {
    clearTimers();
    const q = generateAddersQuestion(operations, operandDigits);
    const next: AddersState = {
      ...current,
      total: current.total + 1,
      currentQuestion: { prompt: q.prompt, answer: q.answer, options: q.options, correctIndex: q.correctIndex },
      answered: false,
      paused: false,
    };
    setState(next);
    setFeedback({ text: '', type: '' });
    setTimerPct(100);
    questionStartRef.current = Date.now();
    pausedMsRef.current = 0;

    remainingRef.current = settings.addersInterval * 10;
    totalRef.current = settings.addersInterval * 10;
    timerRef.current = setInterval(() => {
      remainingRef.current -= 1;
      setTimerPct(Math.max(0, (remainingRef.current / totalRef.current) * 100));
      if (remainingRef.current <= 0) {
        clearInterval(timerRef.current!);
        timerRef.current = null;
        handleTimeout(next);
      }
    }, 100);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [operations, operandDigits, settings.addersInterval, clearTimers]);

  const handleTimeout = useCallback((current: AddersState) => {
    setState(prev => {
      const p = prev || current;
      if (p.answered) return p;
      const responseMs = Date.now() - questionStartRef.current - pausedMsRef.current;
      const next = { ...p, answered: true, wrong: p.wrong + 1, streak: 0, responseTimes: [...p.responseTimes, responseMs] };
      setFeedback({ text: `Time's up! Answer: ${p.currentQuestion?.answer}`, type: 'wrong' });
      playSound(false, settings.sound);
      vibrate([100, 50, 100], settings.vibrate);
      autoRef.current = setTimeout(() => loadNextQuestion(next), settings.autoDelay * 1000);
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.sound, settings.vibrate, settings.autoDelay, loadNextQuestion]);

  const start = useCallback(() => {
    clearTimers();
    const p: AddersState = {
      correct: 0, wrong: 0, total: 0, streak: 0, bestStreak: 0,
      currentQuestion: null, answered: false, paused: false, responseTimes: [],
    };
    setState(p);
    setFeedback({ text: '', type: '' });
    loadNextQuestion(p);
  }, [clearTimers, loadNextQuestion]);

  const pause = useCallback(() => {
    setState(prev => {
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
    setState(prev => {
      if (!prev || !prev.paused) return prev;
      return { ...prev, paused: false };
    });
    if (pauseStartRef.current !== null) {
      pausedMsRef.current += Date.now() - pauseStartRef.current;
      pauseStartRef.current = null;
    }
    if (remainingRef.current > 0) {
      timerRef.current = setInterval(() => {
        remainingRef.current -= 1;
        setTimerPct(Math.max(0, (remainingRef.current / totalRef.current) * 100));
        if (remainingRef.current <= 0) {
          clearInterval(timerRef.current!);
          timerRef.current = null;
          if (stateRef.current) handleTimeout(stateRef.current);
        }
      }, 100);
    }
  }, [handleTimeout]);

  const submitAnswer = useCallback((answer: number) => {
    setState(prev => {
      if (!prev || prev.answered || prev.paused || !prev.currentQuestion) return prev;
      clearTimers();
      const isCorrect = answer === prev.currentQuestion.answer;
      const responseMs = Date.now() - questionStartRef.current - pausedMsRef.current;
      const next: AddersState = {
        ...prev,
        answered: true,
        correct: isCorrect ? prev.correct + 1 : prev.correct,
        wrong: !isCorrect ? prev.wrong + 1 : prev.wrong,
        streak: isCorrect ? prev.streak + 1 : 0,
        bestStreak: isCorrect && prev.streak + 1 > prev.bestStreak ? prev.streak + 1 : prev.bestStreak,
        responseTimes: [...prev.responseTimes, responseMs],
      };
      if (isCorrect) {
        setFeedback({ text: 'Correct!', type: 'correct' });
        playSound(true, settings.sound);
        vibrate([50], settings.vibrate);
      } else {
        const msg = settings.showCorrect ? `Wrong! Answer: ${prev.currentQuestion.answer}` : 'Wrong!';
        setFeedback({ text: msg, type: 'wrong' });
        playSound(false, settings.sound);
        vibrate([100, 50, 100], settings.vibrate);
      }
      const delay = isCorrect ? FAST_ADVANCE_MS : settings.autoDelay * 1000;
      autoRef.current = setTimeout(() => loadNextQuestion(next), delay);
      return next;
    });
  }, [settings, loadNextQuestion, clearTimers]);

  const stop = useCallback(() => {
    clearTimers();
  }, [clearTimers]);

  useEffect(() => () => clearTimers(), [clearTimers]);

  return { adders: state, feedback, timerPct, start, submitAnswer, stop, pause, resume };
}
