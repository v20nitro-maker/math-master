'use client';

import { useState, useEffect, useCallback } from 'react';
import { AppState, AppSettings, TableData } from '@/types';
import { loadState, saveState, getTable, initializeTable } from '@/lib/storage';
import { REVIEW_SCHEDULE } from '@/lib/constants';

export function useAppState() {
  const [state, setState] = useState<AppState>({ tables: {}, settings: {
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

  const getTableData = useCallback((num: number): TableData => {
    return getTable(state.tables, num);
  }, [state.tables]);

  const initTable = useCallback((num: number): TableData => {
    const t = initializeTable(state.tables, num);
    setState(prev => ({ ...prev }));
    return t;
  }, [state.tables]);

  const updateTable = useCallback((num: number, updates: Partial<TableData>) => {
    setState(prev => {
      const tables = { ...prev.tables };
      tables[num] = { ...getTable(tables, num), ...updates };
      return { ...prev, tables };
    });
  }, []);

  const markReviewed = useCallback((num: number) => {
    setState(prev => {
      const tables = { ...prev.tables };
      const t = { ...getTable(tables, num) };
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
        tables[num] = t;
      }
      return { ...prev, tables };
    });
  }, []);

  const recordAnswer = useCallback((num: number, isCorrect: boolean, streak: number, bestStreak: number) => {
    setState(prev => {
      const tables = { ...prev.tables };
      const t = { ...getTable(tables, num) };
      t.totalQuestions++;
      if (isCorrect) t.correctAnswers++;
      else t.wrongAnswers++;
      t.accuracy = Math.round(t.correctAnswers / t.totalQuestions * 100);
      if (bestStreak > t.bestStreak) t.bestStreak = bestStreak;
      tables[num] = t;
      return { ...prev, tables };
    });
  }, []);

  const resetAll = useCallback(() => {
    setState(prev => ({ ...prev, tables: {} }));
  }, []);

  return {
    state,
    settings: state.settings,
    tables: state.tables,
    mounted,
    updateSettings,
    getTableData,
    initTable,
    updateTable,
    markReviewed,
    recordAnswer,
    resetAll,
  };
}
