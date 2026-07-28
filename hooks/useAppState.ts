'use client';

import { useState, useEffect, useCallback } from 'react';
import { AppState, AppSettings, ItemData } from '@/types';
import { loadState, saveState, getItem, initializeItem } from '@/lib/storage';
import { REVIEW_SCHEDULE } from '@/lib/constants';

export function useAppState() {
  const [state, setState] = useState<AppState>({ progress: {}, settings: {
    mode: 'multiple',
    timer: false,
    timerDuration: 30,
    autoDelay: 1.5,
    sound: false,
    vibrate: false,
    showCorrect: true,
    shuffle: false,
    darkMode: false,
    tableRangeMax: 20,
    excludedMultipliers: [],
  }});
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setState(loadState());
    setMounted(true);
  }, []);

  useEffect(() => {
    if (mounted) saveState(state);
  }, [state, mounted]);

  const updateSettings = useCallback((settings: Partial<AppSettings>) => {
    setState(prev => ({ ...prev, settings: { ...prev.settings, ...settings } }));
  }, []);

  const getItemData = useCallback((subjectId: string, key: string): ItemData => {
    return getItem(state.progress, subjectId, key);
  }, [state.progress]);

  const initItem = useCallback((subjectId: string, key: string): ItemData => {
    const t = initializeItem(state.progress, subjectId, key);
    setState(prev => ({ ...prev }));
    return t;
  }, [state.progress]);

  const markReviewed = useCallback((subjectId: string, key: string) => {
    setState(prev => {
      const progress = { ...prev.progress, [subjectId]: { ...(prev.progress[subjectId] || {}) } };
      const t = { ...getItem(progress, subjectId, key) };
      if (t.currentStage < REVIEW_SCHEDULE.length - 1) {
        t.reviewHistory = [...t.reviewHistory, new Date().toISOString()];
        t.currentStage++;
        const nextDay = REVIEW_SCHEDULE[t.currentStage + 1];
        if (nextDay !== undefined) {
          const next = new Date();
          next.setDate(next.getDate() + nextDay);
          t.nextReview = next.toISOString();
        } else {
          t.nextReview = null;
        }
        progress[subjectId][key] = t;
      }
      return { ...prev, progress };
    });
  }, []);

  const recordAnswer = useCallback((subjectId: string, key: string, isCorrect: boolean, streak: number, bestStreak: number) => {
    setState(prev => {
      const progress = { ...prev.progress, [subjectId]: { ...(prev.progress[subjectId] || {}) } };
      const t = { ...getItem(progress, subjectId, key) };
      t.totalQuestions++;
      if (isCorrect) t.correctAnswers++;
      else t.wrongAnswers++;
      t.accuracy = Math.round(t.correctAnswers / t.totalQuestions * 100);
      if (bestStreak > t.bestStreak) t.bestStreak = bestStreak;
      progress[subjectId][key] = t;
      return { ...prev, progress };
    });
  }, []);

  const resetAll = useCallback(() => {
    setState(prev => ({ ...prev, progress: {} }));
  }, []);

  return {
    state,
    settings: state.settings,
    progress: state.progress,
    mounted,
    updateSettings,
    getItemData,
    initItem,
    markReviewed,
    recordAnswer,
    resetAll,
  };
}
