'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { PracticeState, Question, AppSettings } from '@/types';
import { generateQuestion, generateDistractors, playSound, vibrate } from '@/lib/utils';

export function usePractice(tableNums: number[], settings: AppSettings, onRecord: (tableNum: number, isCorrect: boolean, streak: number, bestStreak: number) => void) {
  const [practice, setPractice] = useState<PracticeState | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; type: 'correct' | 'wrong' | '' }>({ text: '', type: '' });
  const [timerPct, setTimerPct] = useState(100);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const autoRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (autoRef.current) clearTimeout(autoRef.current);
    timerRef.current = null;
    autoRef.current = null;
  }, []);

  const start = useCallback(() => {
    clearTimers();
    const p: PracticeState = {
      tableNum: tableNums[0],
      correct: 0,
      wrong: 0,
      total: 0,
      streak: 0,
      bestStreak: 0,
      currentQuestion: null,
      answered: false,
      currentOptions: [],
      correctIndex: -1,
    };
    setPractice(p);
    setFeedback({ text: '', type: '' });
    setTimerPct(100);
    loadNextQuestion(p);
  }, [tableNums, clearTimers]);

  const loadNextQuestion = useCallback((p?: PracticeState) => {
    const current = p || practice;
    if (!current) return;

    clearTimers();
    const q = generateQuestion(tableNums, settings.excludedMultipliers);
    const options = [q.answer, ...generateDistractors(q.answer, q.tableNum, q.multiplier)];
    const shuffled = options.sort(() => Math.random() - 0.5);

    const next: PracticeState = {
      ...current,
      total: current.total + 1,
      currentQuestion: q,
      answered: false,
      currentOptions: shuffled,
      correctIndex: shuffled.indexOf(q.answer),
    };

    setPractice(next);
    setFeedback({ text: '', type: '' });
    setTimerPct(100);

    if (settings.timer) {
      let remaining = settings.timerDuration;
      const total = remaining;
      timerRef.current = setInterval(() => {
        remaining--;
        setTimerPct((remaining / total) * 100);
        if (remaining <= 0) {
          clearInterval(timerRef.current!);
          handleTimeout(next);
        }
      }, 1000);
    }
  }, [tableNums, settings.excludedMultipliers, practice, settings.timer, settings.timerDuration, clearTimers]);

  const handleTimeout = useCallback((p: PracticeState) => {
    if (p.answered) return;
    const next = { ...p, answered: true, wrong: p.wrong + 1, streak: 0 };
    setPractice(next);
    setFeedback({ text: `Time's up! Answer: ${p.currentQuestion?.answer}`, type: 'wrong' });
    onRecord(p.currentQuestion!.tableNum, false, 0, next.bestStreak);
    playSound(false, settings.sound);
    vibrate([100, 50, 100], settings.vibrate);
    autoRef.current = setTimeout(() => loadNextQuestion(next), settings.autoDelay * 1000);
  }, [settings, onRecord, loadNextQuestion]);

  const submitAnswer = useCallback((answer: number) => {
    if (!practice || practice.answered) return;
    clearTimers();

    const correct = practice.currentQuestion!.answer;
    const isCorrect = answer === correct;

    const next: PracticeState = {
      ...practice,
      answered: true,
      correct: isCorrect ? practice.correct + 1 : practice.correct,
      wrong: !isCorrect ? practice.wrong + 1 : practice.wrong,
      streak: isCorrect ? practice.streak + 1 : 0,
      bestStreak: isCorrect && practice.streak + 1 > practice.bestStreak 
        ? practice.streak + 1 
        : practice.bestStreak,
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

    onRecord(practice.currentQuestion!.tableNum, isCorrect, next.streak, next.bestStreak);
    autoRef.current = setTimeout(() => loadNextQuestion(next), settings.autoDelay * 1000);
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
    loadNextQuestion,
  };
}
