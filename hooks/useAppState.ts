'use client';

import { useState, useEffect, useCallback } from 'react';
import { AppState, AppSettings, ItemData, SessionKind, TestRecord } from '@/types';
import { loadState, saveState, getItem, initializeItem, defaultSettings, defaultGamification } from '@/lib/storage';
import { REVIEW_SCHEDULE, ADDERS_TEST_SUBJECT, MIXED_TEST_SUBJECT, ADDERS_MAX_POINTS, MIXED_MAX_POINTS } from '@/lib/constants';
import { gradeTest, computeTestPoints, OVERDUE_PENALTY } from '@/lib/gamification';
import { getSubject } from '@/lib/subjects';

const MAX_HISTORY = 50;

function resolveMaxPoints(subjectId: string): number {
  if (subjectId === ADDERS_TEST_SUBJECT) return ADDERS_MAX_POINTS;
  if (subjectId === MIXED_TEST_SUBJECT) return MIXED_MAX_POINTS;
  return getSubject(subjectId).maxPoints;
}

export function useAppState() {
  const [state, setState] = useState<AppState>({ progress: {}, settings: { ...defaultSettings }, gamification: { ...defaultGamification } });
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

  const recordTest = useCallback((input: { subjectId: string; kind: SessionKind; correct: number; wrong: number; total: number; responseTimes: number[] }) => {
    if (input.total === 0) return;
    setState(prev => {
      const accuracy = Math.round(input.correct / input.total * 100);
      const avgResponseMs = input.responseTimes.length > 0
        ? Math.round(input.responseTimes.reduce((a, b) => a + b, 0) / input.responseTimes.length)
        : 0;
      const { grade, combined } = gradeTest(accuracy, avgResponseMs);
      const pointsEarned = computeTestPoints(grade, accuracy, resolveMaxPoints(input.subjectId));
      const record: TestRecord = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        date: new Date().toISOString(),
        subjectId: input.subjectId,
        kind: input.kind,
        correct: input.correct,
        wrong: input.wrong,
        total: input.total,
        avgResponseMs,
        accuracy,
        grade,
        combinedScore: Math.round(combined),
        pointsEarned,
      };
      const history = [...prev.gamification.history, record].slice(-MAX_HISTORY);
      const points = Math.max(0, prev.gamification.points + pointsEarned);
      return { ...prev, gamification: { ...prev.gamification, points, history } };
    });
  }, []);

  const applyOverduePenalty = useCallback((subjectId: string, key: string, nextReviewIso: string) => {
    setState(prev => {
      const penaltyKey = `${subjectId}:${key}`;
      if (prev.gamification.penalizedOverdue[penaltyKey] === nextReviewIso) return prev;
      const points = Math.max(0, prev.gamification.points - OVERDUE_PENALTY);
      return {
        ...prev,
        gamification: {
          ...prev.gamification,
          points,
          penalizedOverdue: { ...prev.gamification.penalizedOverdue, [penaltyKey]: nextReviewIso },
        },
      };
    });
  }, []);

  const resetSettings = useCallback(() => {
    setState(prev => ({ ...prev, settings: { ...defaultSettings } }));
  }, []);

  const resetAppData = useCallback(() => {
    setState(prev => ({ ...prev, progress: {}, gamification: { ...defaultGamification } }));
  }, []);

  return {
    state,
    settings: state.settings,
    progress: state.progress,
    gamification: state.gamification,
    mounted,
    updateSettings,
    getItemData,
    initItem,
    markReviewed,
    recordAnswer,
    recordTest,
    applyOverduePenalty,
    resetSettings,
    resetAppData,
  };
}
