'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { useAppState } from '@/hooks/useAppState';
import { usePractice, GeneratedQuestion } from '@/hooks/usePractice';
import { useFlashcards } from '@/hooks/useFlashcards';
import { useAdders } from '@/hooks/useAdders';
import ItemGrid from '@/components/ItemGrid';
import FlashcardPicker from '@/components/FlashcardPicker';
import FlashcardView from '@/components/FlashcardView';
import StatsCard from '@/components/StatsCard';
import TimerBar from '@/components/TimerBar';
import Toast from '@/components/Toast';
import Badge from '@/components/Badge';
import StageIndicator from '@/components/StageIndicator';
import ForgettingCurveChart from '@/components/ForgettingCurveChart';
import TopBar from '@/components/TopBar';
import SettingsDrawer from '@/components/SettingsDrawer';
import RankStone from '@/components/RankStone';
import RankPath from '@/components/RankPath';
import PerformanceGraph from '@/components/PerformanceGraph';
import { REVIEW_SCHEDULE, TABLE_RANGE_OPTIONS, APP_VERSION, ADDERS_TEST_SUBJECT, MIXED_TEST_SUBJECT } from '@/lib/constants';
import { getItemStatus, calculateStreak, formatDate, formatDateTime, daysSince } from '@/lib/utils';
import { SUBJECTS, getSubject } from '@/lib/subjects';
import { AddersOp, ADDERS_OP_LABELS, ADDERS_OP_SYMBOLS } from '@/lib/adders';
import { generateMixedQuestion, MixedPoolEntry } from '@/lib/mixedPractice';
import { todayStr, isPastScheduledTime, showNotification } from '@/lib/notifications';
import { FORGETTING_CURVE_NUDGE_INTERVAL_MS } from '@/lib/constants';
import { computeRank, RANK_TIERS } from '@/lib/gamification';
import { getGreeting, getAddressedName } from '@/lib/greetings';
import { Home, Play, FileText, TrendingUp, ChevronRight, Zap, Flame, Pause, PlayCircle, Layers, AlertTriangle } from 'lucide-react';

type Page =
  | 'dashboard' | 'browse' | 'subject' | 'adders-config' | 'active' | 'results'
  | 'log' | 'curve' | 'items-folder' | 'item-detail' | 'review' | 'rank-path';
type ActiveKind = 'quiz' | 'flashcard' | 'adders';

const LOG_VISIBLE_COUNT = 6;

const GRADE_STYLES: Record<string, string> = {
  S: 'bg-fuchsia-500/15 text-fuchsia-500',
  A: 'bg-orange-500/15 text-orange-500',
  B: 'bg-violet-500/15 text-violet-500',
  C: 'bg-blue-500/15 text-blue-500',
  D: 'bg-emerald-500/15 text-emerald-500',
  E: 'bg-slate-400/15 text-slate-400',
};

export default function MathMaster() {
  const {
    settings, progress, gamification, mounted, updateSettings, initItem,
    markReviewed, recordAnswer, recordTest, applyOverduePenalty, resetSettings, resetAppData,
  } = useAppState();

  const [pageStack, setPageStack] = useState<Page[]>(['dashboard']);
  const page = pageStack[pageStack.length - 1];
  const rootPage = pageStack[0];

  // Browser/phone back-button parity: one history entry per stack depth
  // beyond the root, reconciled after every pageStack change (see effects
  // below), so a hardware/gesture back press mirrors the in-app back arrow.
  const historyDepthRef = useRef(0);
  const suppressedPopsRef = useRef(0);

  const [subjectId, setSubjectId] = useState<string>('tables');
  const [subjectMode, setSubjectMode] = useState<'quiz' | 'flashcard'>('quiz');
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [customSelect, setCustomSelect] = useState(false);
  const [activeKind, setActiveKind] = useState<ActiveKind>('quiz');
  const [isMixedMode, setIsMixedMode] = useState(false);
  const [sessionCompromised, setSessionCompromised] = useState(false);
  const [lastTestDiscarded, setLastTestDiscarded] = useState(false);
  const [logExpanded, setLogExpanded] = useState(false);
  const [detailKey, setDetailKey] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pendingReviewStart, setPendingReviewStart] = useState<string | null>(null);

  const [toast, setToast] = useState<{ title: string; message: string; show: boolean }>({ title: '', message: '', show: false });
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [showInstall, setShowInstall] = useState(false);

  const subject = getSubject(subjectId);
  const subjectItems = subject.getItems(settings);
  const subjectProgress = progress[subjectId] || {};

  const showToast = useCallback((title: string, message: string) => {
    setToast({ title, message, show: true });
  }, []);
  const closeToast = useCallback(() => setToast(prev => ({ ...prev, show: false })), []);

  // Navigation stack: push drills in, replace swaps the top page, pop goes back,
  // and jumping to a bottom-nav tab resets the whole stack.
  const navigate = useCallback((p: Page) => {
    setPageStack(prev => [...prev, p]);
    window.scrollTo(0, 0);
  }, []);
  const replacePage = useCallback((p: Page) => {
    setPageStack(prev => [...prev.slice(0, -1), p]);
    window.scrollTo(0, 0);
  }, []);
  const goBack = useCallback(() => {
    setPageStack(prev => (prev.length > 1 ? prev.slice(0, -1) : prev));
    window.scrollTo(0, 0);
  }, []);
  const navigateRoot = useCallback((p: Page) => {
    setPageStack([p]);
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
      setShowInstall(true);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  useEffect(() => {
    if (settings.darkMode) document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  }, [settings.darkMode]);

  useEffect(() => {
    if (page === 'log') setLogExpanded(false);
  }, [page]);

  // Checkup engine: if the app is backgrounded for a real stretch (not a
  // momentary blip like a quick notification-shade peek or keyboard resize)
  // or closed mid-test, the test is flagged and — win or lose — no points
  // or penalties are applied. Only reacts to a genuine visible->hidden
  // transition that happens *during* the session — a tab that was already
  // hidden when the session started (e.g. an unfocused preview window) is
  // never treated as "the user left", since it never really arrived.
  useEffect(() => {
    if (page !== 'active') return;
    let hiddenAt: number | null = null;
    let everVisible = !document.hidden;
    const handleVisibility = () => {
      if (!document.hidden) {
        everVisible = true;
        if (hiddenAt !== null) {
          const awayMs = Date.now() - hiddenAt;
          hiddenAt = null;
          if (awayMs > 5000) setSessionCompromised(true);
        }
      } else if (everVisible) {
        hiddenAt = Date.now();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [page]);

  const handleRecord = useCallback((subjId: string, itemKey: string, isCorrect: boolean, streak: number, bestStreak: number) => {
    recordAnswer(subjId, itemKey, isCorrect, streak, bestStreak);
  }, [recordAnswer]);

  const quizItemKeys = customSelect ? selectedItems : subjectItems;

  // Cross-subject summaries, used by Dashboard, Browse, Log, Curve, and the Mixed Test pool.
  const subjectSummaries = SUBJECTS.map(s => {
    const items = s.getItems(settings);
    const prog = progress[s.id] || {};
    const learnedKeys = items.filter(k => prog[k]?.learnedDate);
    const learned = learnedKeys.length;
    const dueCount = learnedKeys.filter(k => {
      const st = getItemStatus(prog[k]);
      return st.status === 'due' || st.status === 'overdue';
    }).length;
    const avgAccuracy = learned > 0 ? Math.round(learnedKeys.reduce((sum, k) => sum + prog[k].accuracy, 0) / learned) : 0;
    return { subject: s, items, prog, learnedKeys, learned, dueCount, avgAccuracy };
  });

  const mixedPool: MixedPoolEntry[] = subjectSummaries
    .flatMap(s => s.learnedKeys.map(key => ({ subjectId: s.subject.id, key })));

  const generateFn = useCallback((): GeneratedQuestion => {
    if (isMixedMode) return generateMixedQuestion(mixedPool, settings);
    const gen = subject.generateQuestion!(quizItemKeys.length > 0 ? quizItemKeys : ['_none'], settings);
    return { subjectId, itemKey: gen.itemKey, prompt: gen.prompt, answer: gen.answer, numericAnswer: gen.numericAnswer, options: gen.options };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMixedMode, mixedPool, settings, subject, quizItemKeys, subjectId]);

  const {
    practice, feedback, timerPct, start: quizStart, submitAnswer, stop: quizStop,
    pause: quizPause, resume: quizResume,
  } = usePractice(generateFn, settings, handleRecord);

  const { flashcards, start: flashStart, flip: flashFlip, next: flashNext, prev: flashPrev, toggleAutoPlay: flashToggleAutoPlay, stop: flashStop } = useFlashcards(settings);

  const {
    adders, feedback: addersFeedback, timerPct: addersTimerPct, start: addersStart,
    submitAnswer: addersSubmit, stop: addersStop, pause: addersPause, resume: addersResume,
  } = useAdders(settings.addersOperations, settings.addersDigits, settings);

  const openSubject = useCallback((id: string) => {
    setSubjectId(id);
    setSubjectMode(getSubject(id).kind);
    setSelectedItems([]);
    setCustomSelect(false);
    navigate('subject');
  }, [navigate]);

  const openItemsFolder = useCallback((id: string) => {
    setSubjectId(id);
    navigate('items-folder');
  }, [navigate]);

  const openItemDetail = useCallback((id: string, key: string) => {
    setSubjectId(id);
    setDetailKey(key);
    navigate('item-detail');
  }, [navigate]);

  const toggleItem = useCallback((key: string) => {
    setSelectedItems(prev => prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]);
  }, []);

  const enterCustomSelect = useCallback(() => {
    setCustomSelect(true);
    setSelectedItems([]);
  }, []);
  const exitCustomSelect = useCallback(() => {
    setCustomSelect(false);
    setSelectedItems([]);
  }, []);
  const allSelected = selectedItems.length === subjectItems.length && subjectItems.length > 0;
  const toggleSelectAll = useCallback(() => {
    setSelectedItems(allSelected ? [] : [...subjectItems]);
  }, [allSelected, subjectItems]);

  const handleAddLearned = useCallback(() => {
    if (selectedItems.length === 0) return;
    selectedItems.forEach(key => initItem(subjectId, key));
    showToast('Marked as Learned', `${selectedItems.length} item${selectedItems.length > 1 ? 's' : ''} added to your learning log.`);
    exitCustomSelect();
  }, [selectedItems, subjectId, initItem, showToast, exitCustomSelect]);

  const startQuizSession = useCallback(() => {
    const items = customSelect ? selectedItems : subjectItems;
    if (items.length === 0) return;
    setIsMixedMode(false);
    setSessionCompromised(false);
    setActiveKind('quiz');
    quizStart();
  }, [customSelect, selectedItems, subjectItems, quizStart]);

  const startFlashcardSession = useCallback(() => {
    const items = customSelect ? selectedItems : subjectItems;
    if (items.length === 0) return;
    setSessionCompromised(false);
    setActiveKind('flashcard');
    flashStart(items, settings.shuffle);
  }, [customSelect, selectedItems, subjectItems, flashStart, settings.shuffle]);

  const startAddersSession = useCallback(() => {
    setSessionCompromised(false);
    setActiveKind('adders');
    addersStart();
  }, [addersStart]);

  const startMixedSession = useCallback(() => {
    if (mixedPool.length === 0) return;
    setIsMixedMode(true);
    setSessionCompromised(false);
    setActiveKind('quiz');
    quizStart();
  }, [mixedPool, quizStart]);

  const startSubjectReview = useCallback((subjId: string, keys: string[]) => {
    setSubjectId(subjId);
    setSelectedItems(keys);
    setCustomSelect(true);
    setPendingReviewStart(subjId);
  }, []);

  useEffect(() => {
    if (!pendingReviewStart || subjectId !== pendingReviewStart) return;
    // Spaced-repetition review is always a scored Practice Test — Learning
    // Flashcards don't record results, so they can't drive the review schedule.
    startQuizSession();
    navigate('active');
    setPendingReviewStart(null);
  }, [pendingReviewStart, subjectId, startQuizSession, navigate]);

  const stopActiveSession = useCallback(() => {
    const discarded = sessionCompromised;
    if (activeKind === 'quiz') {
      quizStop();
      if (practice && practice.total > 0) {
        if (!discarded) {
          recordTest({
            subjectId: isMixedMode ? MIXED_TEST_SUBJECT : subjectId,
            kind: 'quiz', correct: practice.correct, wrong: practice.wrong, total: practice.total, responseTimes: practice.responseTimes,
          });
        }
        setLastTestDiscarded(discarded);
        replacePage('results');
      } else {
        goBack();
      }
    } else if (activeKind === 'flashcard') {
      // Learning Flashcards are study-only — nothing is scored or recorded, just stop and go back.
      flashStop();
      goBack();
    } else {
      addersStop();
      if (adders && adders.total > 0) {
        if (!discarded) {
          recordTest({ subjectId: ADDERS_TEST_SUBJECT, kind: 'adders', correct: adders.correct, wrong: adders.wrong, total: adders.total, responseTimes: adders.responseTimes });
        }
        setLastTestDiscarded(discarded);
        replacePage('results');
      } else {
        goBack();
      }
    }
  }, [activeKind, quizStop, practice, flashStop, adders, addersStop, replacePage, goBack, recordTest, subjectId, isMixedMode, sessionCompromised]);

  // Establish a clean baseline history entry once, on first mount.
  useEffect(() => {
    if (!mounted) return;
    window.history.replaceState({ mmDepth: 0 }, '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted]);

  // A genuine hardware/gesture back press consumes one real history entry —
  // mirror whatever the in-app back arrow would do for the page being left.
  // Pops we triggered ourselves (via history.go, below) are counted in
  // suppressedPopsRef and just bookkept, not re-acted on.
  useEffect(() => {
    const onPopState = () => {
      if (suppressedPopsRef.current > 0) {
        suppressedPopsRef.current -= 1;
        historyDepthRef.current -= 1;
        return;
      }
      historyDepthRef.current -= 1;
      if (page === 'active') stopActiveSession();
      else goBack();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [page, stopActiveSession, goBack]);

  // Keep real history depth matched to pageStack depth after any change,
  // however it happened — an in-app back tap, forward navigation, or a
  // same-depth swap like an active session resolving into its results page.
  useEffect(() => {
    if (!mounted) return;
    const targetDepth = pageStack.length - 1;
    const diff = targetDepth - historyDepthRef.current;
    if (diff > 0) {
      for (let i = 0; i < diff; i++) {
        window.history.pushState({ mmDepth: historyDepthRef.current + i + 1 }, '');
      }
      historyDepthRef.current = targetDepth;
    } else if (diff < 0) {
      suppressedPopsRef.current += -diff;
      window.history.go(diff);
    } else {
      window.history.replaceState({ mmDepth: targetDepth }, '');
    }
  }, [pageStack, mounted]);

  const handleOptionClick = useCallback((idx: number) => {
    if (!practice) return;
    submitAnswer(practice.currentOptions[idx]);
  }, [practice, submitAnswer]);

  const handleTypedSubmit = useCallback(() => {
    const input = document.getElementById('answerInput') as HTMLInputElement;
    if (input && input.value.trim() !== '') submitAnswer(input.value.trim());
  }, [submitAnswer]);

  const handleAddersOptionClick = useCallback((idx: number) => {
    if (!adders || !adders.currentQuestion) return;
    addersSubmit(adders.currentQuestion.options[idx]);
  }, [adders, addersSubmit]);

  const handleMarkReviewed = useCallback((subjId: string, key: string, label: string) => {
    markReviewed(subjId, key);
    showToast('Recalled!', `${label} advanced to the next stage.`);
  }, [markReviewed, showToast]);

  const setAddersOperandCount = useCallback((count: number) => {
    const digits = Array.from({ length: count }, (_, i) => settings.addersDigits[i] || 1);
    const operations = count > 2 ? settings.addersOperations.filter(o => o !== 'div') : settings.addersOperations;
    updateSettings({ addersOperandCount: count, addersDigits: digits, addersOperations: operations });
  }, [settings.addersDigits, settings.addersOperations, updateSettings]);

  const setAddersDigit = useCallback((i: number, delta: number) => {
    const next = [...settings.addersDigits];
    next[i] = Math.max(1, Math.min(4, (next[i] || 1) + delta));
    updateSettings({ addersDigits: next });
  }, [settings.addersDigits, updateSettings]);

  const toggleAddersOperation = useCallback((op: AddersOp) => {
    const has = settings.addersOperations.includes(op);
    if (has && settings.addersOperations.length === 1) return;
    const next = has ? settings.addersOperations.filter(o => o !== op) : [...settings.addersOperations, op];
    updateSettings({ addersOperations: next });
  }, [settings.addersOperations, updateSettings]);

  const handleInstall = useCallback(async () => {
    if (installPrompt) {
      (installPrompt as any).prompt();
      const result = await (installPrompt as any).userChoice;
      if (result.outcome === 'accepted') setShowInstall(false);
    }
  }, [installPrompt]);

  const learnedCount = subjectSummaries.reduce((sum, s) => sum + s.learned, 0);
  const totalItemsCount = subjectSummaries.reduce((sum, s) => sum + s.items.length, 0);
  let totalCorrect = 0, totalWrong = 0;
  const dueList: { subjectId: string; subjectLabel: string; key: string; label: string; status: ReturnType<typeof getItemStatus>; nextReview: string | null }[] = [];
  subjectSummaries.forEach(({ subject: s, prog, learnedKeys }) => {
    learnedKeys.forEach(key => {
      const t = prog[key];
      totalCorrect += t.correctAnswers;
      totalWrong += t.wrongAnswers;
      const st = getItemStatus(t);
      if (st.status === 'overdue' || st.status === 'due') {
        dueList.push({ subjectId: s.id, subjectLabel: s.label, key, label: s.itemLabel(key), status: st, nextReview: t.nextReview });
      }
    });
  });
  const totalAccuracy = totalCorrect + totalWrong > 0 ? Math.round(totalCorrect / (totalCorrect + totalWrong) * 100) : 0;
  const streak = calculateStreak(progress);
  const continueLearning = subjectSummaries.filter(s => s.learned > 0 && s.learned < s.items.length);
  const notStarted = subjectSummaries.filter(s => s.learned === 0);

  const dueGroups = Object.values(
    dueList.reduce((acc, d) => {
      if (!acc[d.subjectId]) acc[d.subjectId] = { subjectId: d.subjectId, subjectLabel: d.subjectLabel, items: [] as typeof dueList };
      acc[d.subjectId].items.push(d);
      return acc;
    }, {} as Record<string, { subjectId: string; subjectLabel: string; items: typeof dueList }>)
  );

  // Best-effort local notifications (only fire while the app is open/running),
  // plus the ruthless overdue-item penalty scan.
  useEffect(() => {
    const check = () => {
      dueList.forEach(d => {
        if (d.status.status === 'overdue' && d.nextReview) {
          applyOverduePenalty(d.subjectId, d.key, d.nextReview);
        }
      });

      const today = todayStr();
      if (settings.dailyReminderEnabled && settings.lastDailyReminderDate !== today && isPastScheduledTime(settings.dailyReminderTime)) {
        showNotification('Time to practice!', 'Keep your streak going with a few minutes of MathMaster.');
        updateSettings({ lastDailyReminderDate: today });
      }

      // Forgetting-curve nudge: fires the moment something becomes due, then
      // keeps resending every hour for as long as anything is still
      // unrecalled. A web notification can't be pinned so the user can't
      // truly be stopped from swiping it away — resending on a timer is the
      // fallback for that, and it stops the moment everything is recalled.
      if (settings.forgettingCurveNudgeEnabled) {
        if (dueList.length > 0) {
          const now = Date.now();
          const lastAt = settings.lastForgettingCurveNudgeAt ? new Date(settings.lastForgettingCurveNudgeAt).getTime() : 0;
          if (now - lastAt >= FORGETTING_CURVE_NUDGE_INTERVAL_MS) {
            const bySubject = new Map<string, number>();
            dueList.forEach(d => bySubject.set(d.subjectLabel, (bySubject.get(d.subjectLabel) || 0) + 1));
            const summary = Array.from(bySubject.entries()).map(([label, count]) => `${label} (${count})`).join(', ');
            showNotification(
              `${getAddressedName()}, time to recall!`,
              `${dueList.length} fact${dueList.length > 1 ? 's' : ''} waiting: ${summary}. Mark them recalled in the app or this'll buzz again in an hour.`,
              { tag: 'forgetting-curve-due', requireInteraction: true }
            );
            updateSettings({ lastForgettingCurveNudgeAt: new Date().toISOString() });
          }
        } else if (settings.lastForgettingCurveNudgeAt !== null) {
          updateSettings({ lastForgettingCurveNudgeAt: null });
        }
      }
    };
    check();
    const interval = setInterval(check, 60000);
    return () => clearInterval(interval);
  }, [settings.dailyReminderEnabled, settings.dailyReminderTime, settings.lastDailyReminderDate, settings.forgettingCurveNudgeEnabled, settings.lastForgettingCurveNudgeAt, dueList, updateSettings, applyOverduePenalty]);

  if (!mounted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <div className="text-slate-500 dark:text-slate-400 font-medium">Loading MathMaster...</div>
        </div>
      </div>
    );
  }

  const greeting = getGreeting();
  const rankInfo = computeRank(gamification.points);

  return (
    <div className="min-h-screen pb-24 bg-slate-50 dark:bg-slate-950">
      {showInstall && (
        <div className="fixed top-0 left-0 right-0 bg-primary-600 text-white px-4 py-3 flex justify-between items-center z-40 animate-fade-in">
          <span className="text-sm font-medium">Install MathMaster for offline use</span>
          <button onClick={handleInstall} className="bg-white/20 hover:bg-white/30 px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors">
            Install
          </button>
        </div>
      )}

      <Toast {...toast} onClose={closeToast} />
      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        updateSettings={updateSettings}
        onResetSettings={() => { resetSettings(); showToast('Settings Reset', 'All preferences restored to defaults.'); }}
        onResetAppData={() => { resetAppData(); showToast('App Data Reset', 'All learned facts, history, and rank have been cleared.'); }}
        onOpenRankPath={() => { setSettingsOpen(false); navigate('rank-path'); }}
        points={gamification.points}
      />

      <main className="max-w-lg mx-auto px-4 pt-4">
        {/* DASHBOARD */}
        {page === 'dashboard' && (
          <div className="animate-fade-in">
            <TopBar
              title={`${greeting.timeOfDay}, ${greeting.showPrefix ? 'Mr. ' : ''}${greeting.name}`}
              subtitle={greeting.subtitle}
              onMenu={() => setSettingsOpen(true)}
              versionLabel={`v${APP_VERSION}`}
            />

            <RankStone rankInfo={rankInfo} points={gamification.points} streak={streak} />

            <div className="grid grid-cols-3 gap-3 mb-4">
              <StatsCard value={dueList.length} label="Reviews Due" color={dueList.length > 0 ? 'red' : 'green'} onClick={() => navigate('review')} />
              <StatsCard value={learnedCount} label="Facts Learned" color="blue" />
              <StatsCard value={`${totalAccuracy}%`} label="Accuracy" color={totalAccuracy >= 80 ? 'green' : totalAccuracy >= 50 ? 'yellow' : 'red'} />
            </div>

            <button
              onClick={() => navigate('adders-config')}
              className="w-full flex items-center gap-3 bg-gradient-to-r from-amber-400 to-orange-500 text-white rounded-2xl p-4 mb-3 shadow-lg shadow-orange-500/20 active:scale-[0.98] transition-transform"
            >
              <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <Zap className="w-5 h-5" />
              </div>
              <div className="text-left">
                <div className="font-bold">Quick Math Drill</div>
                <div className="text-xs opacity-90">Rapid addition, subtraction, multiplication & division</div>
              </div>
            </button>

            <button
              onClick={() => { if (mixedPool.length > 0) { startMixedSession(); navigate('active'); } }}
              disabled={mixedPool.length === 0}
              className="w-full flex items-center gap-3 bg-gradient-to-r from-violet-500 to-indigo-600 text-white rounded-2xl p-4 mb-4 shadow-lg shadow-indigo-500/20 active:scale-[0.98] transition-transform disabled:opacity-50 disabled:active:scale-100"
            >
              <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <Layers className="w-5 h-5" />
              </div>
              <div className="text-left">
                <div className="font-bold">Comprehensive Review</div>
                <div className="text-xs opacity-90">
                  {mixedPool.length > 0 ? `A mixed test across everything you've learned (${mixedPool.length} facts)` : 'Mark some facts as learned first'}
                </div>
              </div>
            </button>

            {dueList.length > 0 && (
              <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm mb-4">
                <div className="flex justify-between items-center mb-3">
                  <h2 className="font-bold text-lg">Due for Review</h2>
                  <button onClick={() => navigate('review')} className="text-xs font-semibold text-primary-500">See All</button>
                </div>
                <div className="space-y-2">
                  {dueList.slice(0, 6).map(d => (
                    <button
                      key={`${d.subjectId}-${d.key}`}
                      onClick={() => openSubject(d.subjectId)}
                      className="w-full flex justify-between items-center p-3 rounded-xl bg-slate-50 dark:bg-slate-700/50 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors text-left"
                    >
                      <div>
                        <div className="font-bold">{d.label}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{d.subjectLabel}</div>
                      </div>
                      <Badge variant={d.status.status === 'overdue' ? 'red' : 'yellow'}>
                        {d.status.status === 'overdue' ? 'Overdue' : 'Due'}
                      </Badge>
                    </button>
                  ))}
                </div>
                {dueList.length > 6 && (
                  <div className="text-xs text-primary-500 font-semibold mt-3">+{dueList.length - 6} more due</div>
                )}
              </div>
            )}

            {continueLearning.length > 0 && (
              <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm mb-4">
                <h2 className="font-bold text-lg mb-3">Continue Learning</h2>
                <div className="space-y-3">
                  {continueLearning.map(({ subject: s, learned, items }) => (
                    <button key={s.id} onClick={() => openSubject(s.id)} className="w-full text-left">
                      <div className="flex justify-between items-center mb-1.5">
                        <span className="font-semibold text-sm">{s.label}</span>
                        <span className="text-xs text-slate-400">{learned}/{items.length}</span>
                      </div>
                      <div className="h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div className="h-full bg-primary-500 rounded-full" style={{ width: `${Math.round(learned / items.length * 100)}%` }} />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {notStarted.length > 0 && (
              <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm mb-4">
                <h2 className="font-bold text-lg mb-3">Not Started Yet</h2>
                <div className="flex flex-wrap gap-2">
                  {notStarted.map(({ subject: s }) => (
                    <button
                      key={s.id}
                      onClick={() => openSubject(s.id)}
                      className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-700/50 hover:bg-slate-100 dark:hover:bg-slate-700 text-sm font-semibold transition-colors"
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* REVIEW */}
        {page === 'review' && (
          <div className="animate-fade-in">
            <TopBar
              title="Review"
              subtitle={dueList.length > 0 ? `${dueList.length} item${dueList.length === 1 ? '' : 's'} due across ${dueGroups.length} subject${dueGroups.length === 1 ? '' : 's'}` : 'Nothing due right now'}
              onBack={goBack}
            />
            {dueList.length === 0 ? (
              <div className="text-center py-16 text-slate-400">
                <Flame className="w-16 h-16 mx-auto mb-4 opacity-50" />
                <div className="text-lg font-semibold text-slate-600 dark:text-slate-300">All caught up!</div>
                <div className="text-sm mt-2">Nothing needs review right now.</div>
              </div>
            ) : (
              dueGroups.map(group => (
                <div key={group.subjectId} className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm mb-4">
                  <div className="flex justify-between items-center mb-3">
                    <h2 className="font-bold text-lg">{group.subjectLabel}</h2>
                    <Badge variant="yellow">{group.items.length} due</Badge>
                  </div>
                  <div className="space-y-2 mb-4">
                    {group.items.map(it => (
                      <div key={it.key} className="flex justify-between items-center p-2.5 rounded-lg bg-slate-50 dark:bg-slate-700/50">
                        <span className="font-medium text-sm">{it.label}</span>
                        <Badge variant={it.status.status === 'overdue' ? 'red' : 'yellow'}>
                          {it.status.status === 'overdue' ? 'Overdue' : 'Due'}
                        </Badge>
                      </div>
                    ))}
                  </div>
                  <button
                    onClick={() => startSubjectReview(group.subjectId, group.items.map(i => i.key))}
                    className="w-full bg-primary-500 hover:bg-primary-600 text-white font-semibold py-2.5 rounded-xl transition-colors active:scale-[0.98]"
                  >
                    Review These {group.items.length}
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {/* RANK PATH */}
        {page === 'rank-path' && (() => {
          const rankInfo = computeRank(gamification.points);
          const highest = RANK_TIERS[RANK_TIERS.length - 1];
          const pointsToHighest = Math.max(0, highest.min - gamification.points);
          return (
            <div className="animate-fade-in">
              <TopBar title="Rank Path" subtitle={`${gamification.points.toLocaleString()} pts · ${rankInfo.rank} rank`} onBack={goBack} />
              <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm mb-4 text-center">
                <div className="text-xs text-slate-400 uppercase tracking-wide font-semibold mb-1">
                  {pointsToHighest > 0 ? 'Points to S Rank (Highest)' : 'Status'}
                </div>
                <div className="text-2xl font-extrabold text-primary-500">
                  {pointsToHighest > 0 ? pointsToHighest.toLocaleString() : "You've reached the top!"}
                </div>
              </div>
              <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm">
                <RankPath tiers={RANK_TIERS} points={gamification.points} rankInfo={rankInfo} />
              </div>
            </div>
          );
        })()}

        {/* BROWSE SUBJECTS */}
        {page === 'browse' && (
          <div className="animate-fade-in">
            <TopBar title="Practice" subtitle="Choose what to memorize" onMenu={() => setSettingsOpen(true)} />
            <button
              onClick={() => navigate('adders-config')}
              className="w-full flex items-center gap-3 bg-gradient-to-r from-amber-400 to-orange-500 text-white rounded-2xl p-4 mb-3 shadow-lg shadow-orange-500/20 active:scale-[0.98] transition-transform"
            >
              <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <Zap className="w-5 h-5" />
              </div>
              <div className="text-left">
                <div className="font-bold">Quick Math Drill</div>
                <div className="text-xs opacity-90">Configurable rapid-fire arithmetic</div>
              </div>
            </button>
            <button
              onClick={() => { if (mixedPool.length > 0) { startMixedSession(); navigate('active'); } }}
              disabled={mixedPool.length === 0}
              className="w-full flex items-center gap-3 bg-gradient-to-r from-violet-500 to-indigo-600 text-white rounded-2xl p-4 mb-3 shadow-lg shadow-indigo-500/20 active:scale-[0.98] transition-transform disabled:opacity-50 disabled:active:scale-100"
            >
              <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <Layers className="w-5 h-5" />
              </div>
              <div className="text-left">
                <div className="font-bold">Comprehensive Review</div>
                <div className="text-xs opacity-90">
                  {mixedPool.length > 0 ? `Mixed test across everything learned (${mixedPool.length} facts)` : 'Mark some facts as learned first'}
                </div>
              </div>
            </button>
            <div className="space-y-3">
              {subjectSummaries.map(({ subject: s, items, learned }) => (
                <button
                  key={s.id}
                  onClick={() => openSubject(s.id)}
                  className="w-full flex justify-between items-center gap-3 p-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 shadow-sm hover:border-primary-500 transition-colors text-left"
                >
                  <div>
                    <div className="font-bold text-lg">{s.label}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{s.description}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant={learned === items.length ? 'green' : learned > 0 ? 'blue' : 'gray'}>
                      {learned}/{items.length}
                    </Badge>
                    <ChevronRight className="w-4 h-4 text-slate-300" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ADDERS CONFIG */}
        {page === 'adders-config' && (
          <div className="animate-fade-in">
            <TopBar title="Quick Math Drill" subtitle="Rapid-fire arithmetic practice" onBack={goBack} />

            <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm mb-4">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-3">Operations</div>
              <div className="grid grid-cols-2 gap-2">
                {(['add', 'sub', 'mul', 'div'] as AddersOp[]).map(op => {
                  const disabled = op === 'div' && settings.addersOperandCount > 2;
                  const active = settings.addersOperations.includes(op);
                  return (
                    <button
                      key={op}
                      disabled={disabled}
                      onClick={() => toggleAddersOperation(op)}
                      className={`py-3 rounded-xl border-2 font-bold transition-colors ${
                        disabled
                          ? 'opacity-40 cursor-not-allowed border-slate-200 dark:border-slate-700 text-slate-400'
                          : active
                          ? 'border-primary-500 bg-primary-500 text-white'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <div className="text-lg">{ADDERS_OP_SYMBOLS[op]}</div>
                      <div className="text-xs font-medium">{ADDERS_OP_LABELS[op]}</div>
                    </button>
                  );
                })}
              </div>
              {settings.addersOperandCount > 2 && <p className="text-xs text-slate-400 mt-2">Division only supports 2 numbers.</p>}
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm mb-4">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-3">How Many Numbers?</div>
              <div className="flex gap-2">
                {[2, 3, 4].map(n => (
                  <button
                    key={n}
                    onClick={() => setAddersOperandCount(n)}
                    className={`flex-1 py-2.5 rounded-xl border-2 font-bold transition-colors ${
                      settings.addersOperandCount === n
                        ? 'border-primary-500 bg-primary-500 text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm mb-4">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-3">Digits per Number</div>
              <div className="space-y-3">
                {settings.addersDigits.map((d, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <span className="text-sm font-medium">Number {i + 1}</span>
                    <div className="flex items-center gap-3">
                      <button onClick={() => setAddersDigit(i, -1)} className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center font-bold active:scale-95">−</button>
                      <span className="w-14 text-center font-bold text-primary-500 text-sm">{d}-digit</span>
                      <button onClick={() => setAddersDigit(i, 1)} className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center font-bold active:scale-95">+</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm mb-6">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-3">Answer Interval</div>
              <div className="flex justify-between text-sm font-medium mb-2">
                <span>Time per question</span>
                <span className="text-primary-500 font-bold">{settings.addersInterval}s</span>
              </div>
              <input
                type="range" min="3" max="30" step="1"
                value={settings.addersInterval}
                onChange={(e) => updateSettings({ addersInterval: parseInt(e.target.value) })}
                className="w-full h-2 bg-slate-200 dark:bg-slate-600 rounded-lg appearance-none cursor-pointer accent-primary-500"
              />
            </div>

            <button
              onClick={() => { startAddersSession(); navigate('active'); }}
              className="w-full bg-primary-500 hover:bg-primary-600 text-white font-semibold py-3.5 rounded-xl transition-colors active:scale-[0.98]"
            >
              Start Drill
            </button>
          </div>
        )}

        {/* SUBJECT ITEM PICKER */}
        {page === 'subject' && (
          <div className="animate-fade-in">
            <TopBar title={subject.label} subtitle={subject.description} onBack={goBack} />

            <div className="flex gap-2 mb-4 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              <button
                onClick={() => setSubjectMode('quiz')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                  subjectMode === 'quiz' ? 'bg-white dark:bg-slate-700 text-primary-500 shadow-sm' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <FileText className="w-4 h-4" />
                Practice Test
              </button>
              <button
                onClick={() => setSubjectMode('flashcard')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                  subjectMode === 'flashcard' ? 'bg-white dark:bg-slate-700 text-primary-500 shadow-sm' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Layers className="w-4 h-4" />
                Learning Flashcards
              </button>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm mb-6">
              {subjectMode === 'quiz' ? (
                <>
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-semibold text-sm">
                      {customSelect ? `${selectedItems.length} selected` : `All ${subjectItems.length} items`}
                    </span>
                    {customSelect ? (
                      <button onClick={exitCustomSelect} className="text-xs font-semibold text-slate-400">Cancel</button>
                    ) : (
                      <button onClick={enterCustomSelect} className="text-xs font-semibold text-primary-500">Customize Selection</button>
                    )}
                  </div>
                  {customSelect && (
                    <div className="flex gap-2 mb-3">
                      <button onClick={toggleSelectAll} className="flex-1 text-xs font-semibold py-2 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors">
                        {allSelected ? 'Deselect All' : 'Select All'}
                      </button>
                      <button
                        onClick={handleAddLearned}
                        disabled={selectedItems.length === 0}
                        className="flex-1 text-xs font-semibold py-2 rounded-lg bg-success/10 text-success transition-colors disabled:opacity-40"
                      >
                        Add Learned
                      </button>
                    </div>
                  )}
                  {subject.hasRangeToggle && (
                    <div className="flex gap-1.5 mb-4">
                      {TABLE_RANGE_OPTIONS.map(max => (
                        <button
                          key={max}
                          onClick={() => updateSettings({ tableRangeMax: max })}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                            settings.tableRangeMax === max
                              ? 'bg-primary-500 text-white'
                              : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          2-{max}
                        </button>
                      ))}
                    </div>
                  )}
                  <ItemGrid
                    items={subjectItems}
                    progress={subjectProgress}
                    selected={customSelect ? selectedItems : undefined}
                    onSelect={customSelect ? toggleItem : undefined}
                    labelFor={subject.itemLabel}
                    compact={subject.id === 'trig'}
                    interactive={customSelect}
                  />
                  <button
                    onClick={() => { startQuizSession(); navigate('active'); }}
                    disabled={customSelect && selectedItems.length === 0}
                    className="w-full mt-6 bg-primary-500 hover:bg-primary-600 text-white font-semibold py-3 rounded-xl transition-colors active:scale-[0.98] disabled:opacity-40"
                  >
                    Start Practice Test {customSelect ? `(${selectedItems.length})` : `(All ${subjectItems.length})`}
                  </button>
                  <p className="text-xs text-slate-400 mt-3 text-center">
                    Scored and timed — practicing doesn't mark facts as learned, use Customize Selection to add them to your learning log.
                  </p>
                </>
              ) : (
                <>
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-semibold text-sm">
                      {customSelect ? `${selectedItems.length} selected` : `All ${subjectItems.length} cards`}
                    </span>
                    {customSelect ? (
                      <button onClick={exitCustomSelect} className="text-xs font-semibold text-slate-400">Cancel</button>
                    ) : (
                      <button onClick={enterCustomSelect} className="text-xs font-semibold text-primary-500">Customize Selection</button>
                    )}
                  </div>
                  {customSelect && (
                    <div className="flex gap-2 mb-3">
                      <button onClick={toggleSelectAll} className="flex-1 text-xs font-semibold py-2 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors">
                        {allSelected ? 'Deselect All' : 'Select All'}
                      </button>
                      <button
                        onClick={handleAddLearned}
                        disabled={selectedItems.length === 0}
                        className="flex-1 text-xs font-semibold py-2 rounded-lg bg-success/10 text-success transition-colors disabled:opacity-40"
                      >
                        Add Learned
                      </button>
                    </div>
                  )}
                  <FlashcardPicker
                    items={subjectItems}
                    labelFor={subject.itemLabel}
                    progress={subjectProgress}
                    selected={selectedItems}
                    onToggle={toggleItem}
                    interactive={customSelect}
                  />
                  <button
                    onClick={() => { startFlashcardSession(); navigate('active'); }}
                    disabled={customSelect && selectedItems.length === 0}
                    className="w-full mt-6 bg-primary-500 hover:bg-primary-600 text-white font-semibold py-3 rounded-xl transition-colors active:scale-[0.98] disabled:opacity-40"
                  >
                    Start Learning {customSelect ? `(${selectedItems.length})` : `(All ${subjectItems.length})`}
                  </button>
                  <p className="text-xs text-slate-400 mt-3 text-center">
                    Just for studying — nothing is scored here. Use Customize Selection to mark facts as learned.
                  </p>
                </>
              )}
            </div>
          </div>
        )}

        {/* ACTIVE QUIZ */}
        {page === 'active' && activeKind === 'quiz' && practice && (
          <div className="animate-fade-in">
            <TopBar title={isMixedMode ? 'Comprehensive Review' : subject.label} onBack={stopActiveSession} />

            <div className="grid grid-cols-3 gap-2 mb-4">
              <div className="bg-white dark:bg-slate-800 rounded-xl p-3 text-center border border-slate-100 dark:border-slate-700">
                <div className="text-lg font-bold text-success">{practice.correct}</div>
                <div className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">Correct</div>
              </div>
              <div className="bg-white dark:bg-slate-800 rounded-xl p-3 text-center border border-slate-100 dark:border-slate-700">
                <div className="text-lg font-bold text-danger">{practice.wrong}</div>
                <div className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">Wrong</div>
              </div>
              <div className="bg-white dark:bg-slate-800 rounded-xl p-3 text-center border border-slate-100 dark:border-slate-700">
                <div className="text-lg font-bold text-primary-500">
                  {practice.total > 0 ? Math.round(practice.correct / practice.total * 100) : 0}%
                </div>
                <div className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">Accuracy</div>
              </div>
            </div>

            <div className="flex gap-2 mb-4">
              <button
                onClick={practice.paused ? quizResume : quizPause}
                disabled={practice.answered}
                className="flex-1 flex items-center justify-center gap-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-semibold py-2.5 rounded-xl transition-colors disabled:opacity-40"
              >
                {practice.paused ? <PlayCircle className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                {practice.paused ? 'Resume' : 'Pause'}
              </button>
              <button
                onClick={stopActiveSession}
                className="flex-1 bg-danger/10 hover:bg-danger/20 text-danger font-semibold py-2.5 rounded-xl transition-colors"
              >
                Stop
              </button>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm text-center">
              {practice.paused ? (
                <div className="py-16">
                  <div className="text-2xl font-bold text-slate-400 mb-2">Paused</div>
                  <div className="text-sm text-slate-400 mb-6">Take your time — tap resume when ready.</div>
                  <button onClick={quizResume} className="bg-primary-500 hover:bg-primary-600 text-white font-semibold py-3 px-8 rounded-xl transition-colors active:scale-[0.98]">
                    Resume
                  </button>
                </div>
              ) : (
                <>
                  {settings.timer && <TimerBar percentage={timerPct} totalSeconds={settings.timerDuration} />}

                  {isMixedMode && practice.currentQuestion && (
                    <div className="text-xs text-slate-400 mt-4">{getSubject(practice.currentQuestion.subjectId).label}</div>
                  )}
                  <div className="text-4xl sm:text-5xl font-extrabold my-8 tracking-wider">
                    {practice.currentQuestion?.prompt} = ?
                  </div>

                  {settings.mode === 'multiple' || practice.currentQuestion?.numericAnswer === undefined ? (
                    <div className="grid grid-cols-2 gap-3">
                      {practice.currentOptions.map((opt, i) => {
                        let btnClass = 'py-5 rounded-xl border-2 font-bold text-2xl transition-all duration-200 active:scale-95 ';
                        if (practice.answered) {
                          if (i === practice.correctIndex) btnClass += 'bg-success border-success text-white animate-pop';
                          else if (practice.currentOptions[i] !== practice.currentQuestion?.answer) btnClass += 'opacity-40 border-slate-200 dark:border-slate-700 text-slate-400';
                        } else {
                          btnClass += 'bg-slate-50 dark:bg-slate-700 border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-200 hover:border-primary-500 hover:text-primary-500';
                        }
                        return (
                          <button key={i} onClick={() => handleOptionClick(i)} disabled={practice.answered} className={btnClass}>
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <input
                        id="answerInput" type="number" inputMode="numeric" pattern="[0-9]*" placeholder="?"
                        disabled={practice.answered}
                        onKeyDown={(e) => e.key === 'Enter' && handleTypedSubmit()}
                        className="w-full py-4 text-center text-4xl font-extrabold rounded-xl border-2 border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-slate-900 dark:text-white outline-none focus:border-primary-500 transition-colors disabled:opacity-50"
                        autoFocus
                      />
                      <button onClick={handleTypedSubmit} disabled={practice.answered} className="w-full bg-primary-500 hover:bg-primary-600 text-white font-semibold py-3 rounded-xl transition-colors disabled:opacity-50">
                        Submit
                      </button>
                    </div>
                  )}

                  <div className={`mt-6 font-bold text-lg h-8 ${feedback.type === 'correct' ? 'text-success' : feedback.type === 'wrong' ? 'text-danger' : ''}`}>
                    {feedback.text}
                  </div>
                  <div className="text-sm text-slate-400 mt-2">Question {practice.total}</div>
                </>
              )}
            </div>
          </div>
        )}

        {/* ACTIVE FLASHCARDS */}
        {page === 'active' && activeKind === 'flashcard' && flashcards && (
          <div className="animate-fade-in">
            <TopBar title={`${subject.label} · Learning`} subtitle="Study at your own pace — nothing here is scored" onBack={stopActiveSession} />

            <div className="h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden mb-4">
              <div
                className="h-full bg-primary-500 rounded-full transition-all duration-300"
                style={{ width: `${((flashcards.index + 1) / flashcards.order.length) * 100}%` }}
              />
            </div>

            <FlashcardView
              subject={subject}
              state={flashcards}
              settings={settings}
              paceSeconds={settings.flashcardPaceSeconds}
              onFlip={flashFlip}
              onNext={flashNext}
              onPrev={flashPrev}
              onToggleAutoPlay={flashToggleAutoPlay}
            />
          </div>
        )}

        {/* ACTIVE ADDERS DRILL */}
        {page === 'active' && activeKind === 'adders' && adders && (
          <div className="animate-fade-in">
            <TopBar title="Quick Math Drill" onBack={stopActiveSession} />

            <div className="grid grid-cols-3 gap-2 mb-4">
              <div className="bg-white dark:bg-slate-800 rounded-xl p-3 text-center border border-slate-100 dark:border-slate-700">
                <div className="text-lg font-bold text-success">{adders.correct}</div>
                <div className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">Correct</div>
              </div>
              <div className="bg-white dark:bg-slate-800 rounded-xl p-3 text-center border border-slate-100 dark:border-slate-700">
                <div className="text-lg font-bold text-danger">{adders.wrong}</div>
                <div className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">Wrong</div>
              </div>
              <div className="bg-white dark:bg-slate-800 rounded-xl p-3 text-center border border-slate-100 dark:border-slate-700">
                <div className="text-lg font-bold text-primary-500">
                  {adders.total > 0 ? Math.round(adders.correct / adders.total * 100) : 0}%
                </div>
                <div className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">Accuracy</div>
              </div>
            </div>

            <div className="flex gap-2 mb-4">
              <button
                onClick={adders.paused ? addersResume : addersPause}
                disabled={adders.answered}
                className="flex-1 flex items-center justify-center gap-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-semibold py-2.5 rounded-xl transition-colors disabled:opacity-40"
              >
                {adders.paused ? <PlayCircle className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                {adders.paused ? 'Resume' : 'Pause'}
              </button>
              <button
                onClick={stopActiveSession}
                className="flex-1 bg-danger/10 hover:bg-danger/20 text-danger font-semibold py-2.5 rounded-xl transition-colors"
              >
                Stop
              </button>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm text-center">
              {adders.paused ? (
                <div className="py-16">
                  <div className="text-2xl font-bold text-slate-400 mb-2">Paused</div>
                  <div className="text-sm text-slate-400 mb-6">Take your time — tap resume when ready.</div>
                  <button onClick={addersResume} className="bg-primary-500 hover:bg-primary-600 text-white font-semibold py-3 px-8 rounded-xl transition-colors active:scale-[0.98]">
                    Resume
                  </button>
                </div>
              ) : (
                <>
                  <TimerBar percentage={addersTimerPct} totalSeconds={settings.addersInterval} />

                  <div className="text-4xl sm:text-5xl font-extrabold my-8 tracking-wider">
                    {adders.currentQuestion?.prompt} = ?
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {adders.currentQuestion?.options.map((opt, i) => {
                      let btnClass = 'py-5 rounded-xl border-2 font-bold text-2xl transition-all duration-200 active:scale-95 ';
                      if (adders.answered) {
                        if (i === adders.currentQuestion!.correctIndex) btnClass += 'bg-success border-success text-white animate-pop';
                        else if (opt !== adders.currentQuestion!.answer) btnClass += 'opacity-40 border-slate-200 dark:border-slate-700 text-slate-400';
                      } else {
                        btnClass += 'bg-slate-50 dark:bg-slate-700 border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-200 hover:border-primary-500 hover:text-primary-500';
                      }
                      return (
                        <button key={i} onClick={() => handleAddersOptionClick(i)} disabled={adders.answered} className={btnClass}>
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  <div className={`mt-6 font-bold text-lg h-8 ${addersFeedback.type === 'correct' ? 'text-success' : addersFeedback.type === 'wrong' ? 'text-danger' : ''}`}>
                    {addersFeedback.text}
                  </div>
                  <div className="text-sm text-slate-400 mt-2">Question {adders.total}</div>
                </>
              )}
            </div>
          </div>
        )}

        {/* RESULTS (Practice Test / Quick Math Drill only — Learning Flashcards aren't scored) */}
        {page === 'results' && (practice || adders) && (() => {
          const stats = activeKind === 'quiz'
            ? { correct: practice!.correct, wrong: practice!.wrong, total: practice!.total, bestStreak: practice!.bestStreak }
            : { correct: adders!.correct, wrong: adders!.wrong, total: adders!.total, bestStreak: adders!.bestStreak };
          const acc = stats.total > 0 ? Math.round(stats.correct / stats.total * 100) : 0;
          const color = acc >= 80 ? 'text-success' : acc >= 50 ? 'text-warning' : 'text-danger';
          const msg = acc >= 90 ? 'Outstanding!' : acc >= 80 ? 'Great job!' : acc >= 60 ? 'Good effort!' : 'Keep practicing!';
          const lastRecord = !lastTestDiscarded ? (gamification.history[gamification.history.length - 1] || null) : null;

          return (
            <div className="animate-fade-in">
              <TopBar title={lastTestDiscarded ? 'Test Discarded' : 'Practice Complete!'} onBack={goBack} />

              <div className="bg-white dark:bg-slate-800 rounded-2xl p-8 border border-slate-100 dark:border-slate-700 shadow-sm text-center mb-6">
                {lastTestDiscarded ? (
                  <>
                    <AlertTriangle className="w-14 h-14 text-warning mx-auto mb-4" />
                    <div className="text-lg font-semibold text-slate-900 dark:text-white mb-1">No points awarded</div>
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-8">
                      You left the app during this test, so it wasn't counted — no points gained or lost.
                    </div>
                  </>
                ) : (
                  <>
                    {lastRecord && (
                      <div className="inline-flex items-center gap-3 mb-5 px-4 py-2.5 rounded-full bg-slate-50 dark:bg-slate-700/50 border border-slate-100 dark:border-slate-700">
                        <span className="text-3xl font-black text-primary-500">{lastRecord.grade}</span>
                        <div className="text-left">
                          <div className="text-[10px] text-slate-400 uppercase tracking-wide font-semibold">Grade</div>
                          <div className={`text-sm font-bold ${lastRecord.pointsEarned >= 0 ? 'text-success' : 'text-danger'}`}>
                            {lastRecord.pointsEarned >= 0 ? '+' : ''}{lastRecord.pointsEarned} pts
                          </div>
                        </div>
                      </div>
                    )}
                    <div className={`text-7xl font-extrabold ${color} mb-2`}>{acc}%</div>
                    <div className="text-lg font-semibold text-slate-900 dark:text-white mb-1">{msg}</div>
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-8">
                      {stats.correct} correct, {stats.wrong} wrong out of {stats.total}
                    </div>
                  </>
                )}

                <div className="grid grid-cols-2 gap-3 mb-8">
                  <StatsCard value={stats.correct} label="Correct" color="green" />
                  <StatsCard value={stats.wrong} label="Wrong" color="red" />
                  <StatsCard value={stats.total} label="Total" color="blue" />
                  <StatsCard value={stats.bestStreak} label="Best Streak" color="yellow" />
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      if (activeKind === 'quiz') { if (isMixedMode) startMixedSession(); else startQuizSession(); }
                      else startAddersSession();
                      replacePage('active');
                    }}
                    className="flex-1 bg-primary-500 hover:bg-primary-600 text-white font-semibold py-3 rounded-xl transition-colors active:scale-[0.98]"
                  >
                    Practice Again
                  </button>
                  <button onClick={() => navigateRoot('dashboard')} className="flex-1 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 font-semibold py-3 rounded-xl transition-colors active:scale-[0.98]">
                    Dashboard
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* LOG (activity log of completed tests) */}
        {page === 'log' && (
          <div className="animate-fade-in">
            <TopBar title="Activity Log" subtitle="Every test you've completed" onMenu={() => setSettingsOpen(true)} />
            {gamification.history.length === 0 ? (
              <div className="text-center py-16 text-slate-400">
                <FileText className="w-16 h-16 mx-auto mb-4 opacity-50" />
                <div className="text-lg font-semibold text-slate-600 dark:text-slate-300">No tests yet</div>
                <div className="text-sm mt-2">Complete a practice test to see it here.</div>
              </div>
            ) : (() => {
              const allLogs = [...gamification.history].reverse();
              const visibleLogs = logExpanded ? allLogs : allLogs.slice(0, LOG_VISIBLE_COUNT);
              const remaining = allLogs.length - visibleLogs.length;
              return (
                <div className="space-y-2">
                  {visibleLogs.map(record => {
                    const label = record.subjectId === ADDERS_TEST_SUBJECT
                      ? 'Quick Math Drill'
                      : record.subjectId === MIXED_TEST_SUBJECT
                      ? 'Comprehensive Review'
                      : getSubject(record.subjectId).label;
                    const gradeStyle = GRADE_STYLES[record.grade] || GRADE_STYLES.E;
                    return (
                      <div
                        key={record.id}
                        className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 shadow-sm"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm shrink-0 ${gradeStyle}`}>
                            {record.grade}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-sm truncate">{label}</div>
                            <div className="text-xs text-slate-400">
                              {formatDateTime(record.date)} · {record.correct}/{record.total} correct · {record.accuracy}%
                            </div>
                          </div>
                        </div>
                        <div className={`text-sm font-bold shrink-0 ${record.pointsEarned >= 0 ? 'text-success' : 'text-danger'}`}>
                          {record.pointsEarned >= 0 ? '+' : ''}{record.pointsEarned}
                        </div>
                      </div>
                    );
                  })}
                  {remaining > 0 && (
                    <button
                      onClick={() => setLogExpanded(true)}
                      className="w-full text-sm font-semibold text-primary-500 py-3 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      See More (+{remaining})
                    </button>
                  )}
                </div>
              );
            })()}
          </div>
        )}

        {/* CURVE (folder root) */}
        {page === 'curve' && (
          <div className="animate-fade-in">
            <TopBar title="Forgetting Curve" subtitle="Ebbinghaus review schedule, by subject" onMenu={() => setSettingsOpen(true)} />
            <PerformanceGraph history={gamification.history} />
            {learnedCount === 0 ? (
              <div className="text-center py-16 text-slate-400">
                <TrendingUp className="w-16 h-16 mx-auto mb-4 opacity-50" />
                <div className="text-lg font-semibold text-slate-600 dark:text-slate-300">No data to visualize</div>
                <div className="text-sm mt-2">Use "Add Learned" while practicing a topic first!</div>
              </div>
            ) : (
              <div className="space-y-3">
                {subjectSummaries.filter(s => s.learned > 0).map(({ subject: s, items, learned, dueCount }) => (
                  <button
                    key={s.id}
                    onClick={() => openItemsFolder(s.id)}
                    className="w-full flex justify-between items-center gap-3 p-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 shadow-sm hover:border-primary-500 transition-colors text-left"
                  >
                    <div>
                      <div className="font-bold text-lg">{s.label}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {learned}/{items.length} learned · {dueCount > 0 ? `${dueCount} due for review` : 'On track'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant={dueCount > 0 ? 'yellow' : 'green'}>{dueCount > 0 ? `${dueCount} due` : 'On track'}</Badge>
                      <ChevronRight className="w-4 h-4 text-slate-300" />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ITEMS FOLDER (learned items within one subject) */}
        {page === 'items-folder' && (
          <div className="animate-fade-in">
            <TopBar title={subject.label} subtitle="Learned items" onBack={goBack} />
            <div className="space-y-2">
              {subjectItems.filter(k => subjectProgress[k]?.learnedDate).map(key => {
                const t = subjectProgress[key];
                const st = getItemStatus(t);
                return (
                  <button
                    key={key}
                    onClick={() => openItemDetail(subjectId, key)}
                    className="w-full flex justify-between items-center gap-3 p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 shadow-sm hover:border-primary-500 transition-colors text-left"
                  >
                    <div>
                      <div className="font-semibold">{subject.itemLabel(key)}</div>
                      <div className="text-xs text-slate-400">{t.accuracy}% accuracy · Stage {t.currentStage + 1}/{REVIEW_SCHEDULE.length}</div>
                    </div>
                    <Badge variant={st.className === 'completed' ? 'green' : st.className === 'overdue' ? 'red' : st.className === 'upcoming' ? 'yellow' : 'blue'}>
                      {st.label}
                    </Badge>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ITEM DETAIL */}
        {page === 'item-detail' && detailKey && subjectProgress[detailKey] && (() => {
          const key = detailKey;
          const t = subjectProgress[key];
          const st = getItemStatus(t);
          const label = subject.itemLabel(key);
          const nextDay = t.nextReview && t.learnedDate
            ? Math.floor((new Date(t.nextReview).getTime() - new Date(t.learnedDate).getTime()) / (1000 * 60 * 60 * 24))
            : null;

          return (
            <div className="animate-fade-in">
              <TopBar title={label} subtitle={subject.label} onBack={goBack} />

              <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm mb-4">
                <div className="flex justify-between items-start mb-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Started: {formatDate(t.learnedDate)}</div>
                  <Badge variant={st.className === 'completed' ? 'green' : st.className === 'overdue' ? 'red' : st.className === 'upcoming' ? 'yellow' : 'blue'}>
                    {st.label}
                  </Badge>
                </div>
                <div className="grid grid-cols-3 gap-2 mb-4">
                  <div className="bg-slate-50 dark:bg-slate-700/50 rounded-xl p-2.5 text-center">
                    <div className="text-base font-bold text-primary-500">{t.accuracy}%</div>
                    <div className="text-[10px] text-slate-400 uppercase tracking-wide font-semibold">Accuracy</div>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-700/50 rounded-xl p-2.5 text-center">
                    <div className="text-base font-bold text-success">{t.correctAnswers}</div>
                    <div className="text-[10px] text-slate-400 uppercase tracking-wide font-semibold">Correct</div>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-700/50 rounded-xl p-2.5 text-center">
                    <div className="text-base font-bold text-warning">{t.bestStreak}</div>
                    <div className="text-[10px] text-slate-400 uppercase tracking-wide font-semibold">Best Streak</div>
                  </div>
                </div>
                <StageIndicator currentStage={t.currentStage} />
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                  Stage {t.currentStage + 1}/{REVIEW_SCHEDULE.length} · Day {REVIEW_SCHEDULE[t.currentStage] || 0}
                </div>
              </div>

              <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm mb-4">
                <h2 className="font-bold text-lg mb-3">Forgetting Curve</h2>
                <ForgettingCurveChart table={t} />
                <div className="flex flex-wrap gap-4 mt-4 text-xs">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-success" />
                    <span className="text-slate-600 dark:text-slate-300">Completed ({t.reviewHistory.length})</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-primary-500" />
                    <span className="text-slate-600 dark:text-slate-300">Current</span>
                  </div>
                  {nextDay !== null && (
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full bg-warning" />
                      <span className="text-slate-600 dark:text-slate-300">Next: Day {nextDay}</span>
                    </div>
                  )}
                </div>
                <div className="mt-4">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-2">Review Schedule</div>
                  <div className="flex flex-wrap gap-1.5">
                    {REVIEW_SCHEDULE.map((day, i) => {
                      let variant: 'green' | 'blue' | 'yellow' | 'gray' = 'gray';
                      if (i < t.currentStage) variant = 'green';
                      else if (i === t.currentStage) variant = 'blue';
                      else if (i === t.currentStage + 1) variant = 'yellow';
                      return (
                        <div key={day} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                          variant === 'green' ? 'bg-success/15 text-success' :
                          variant === 'blue' ? 'bg-primary-500/15 text-primary-600' :
                          variant === 'yellow' ? 'bg-warning/15 text-warning' :
                          'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                        }`}>
                          Day {day}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {t.reviewHistory.length > 0 && (
                <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm mb-4">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-2">Review History</div>
                  <div className="space-y-1 max-h-40 overflow-y-auto no-scrollbar">
                    {t.reviewHistory.map((rh, i) => (
                      <div key={i} className="flex justify-between text-sm py-1">
                        <span className="text-slate-600 dark:text-slate-300">Review {i + 1}</span>
                        <span className="text-slate-400">{formatDate(rh)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex gap-3">
                <button onClick={() => openSubject(subjectId)} className="flex-1 bg-primary-500 hover:bg-primary-600 text-white text-sm font-semibold py-2.5 rounded-xl transition-colors">
                  Practice
                </button>
                <button
                  onClick={() => handleMarkReviewed(subjectId, key, label)}
                  disabled={t.currentStage >= REVIEW_SCHEDULE.length - 1}
                  className="flex-1 bg-success/10 hover:bg-success/20 text-success text-sm font-semibold py-2.5 rounded-xl transition-colors disabled:opacity-40"
                >
                  Mark Recalled
                </button>
              </div>
            </div>
          );
        })()}
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white/90 dark:bg-slate-900/90 backdrop-blur-lg border-t border-slate-200 dark:border-slate-800 z-40">
        <div className="max-w-lg mx-auto flex justify-around py-2">
          {[
            { id: 'dashboard' as Page, icon: Home, label: 'Home' },
            { id: 'browse' as Page, icon: Play, label: 'Practice' },
            { id: 'log' as Page, icon: FileText, label: 'Log' },
            { id: 'curve' as Page, icon: TrendingUp, label: 'Curve' },
          ].map(item => {
            const isActive = rootPage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => navigateRoot(item.id)}
                className={`flex flex-col items-center gap-1 py-2 px-4 rounded-xl transition-colors ${isActive ? 'text-primary-500' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'}`}
              >
                <item.icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5px]' : 'stroke-2'}`} />
                <span className="text-[10px] font-medium">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
