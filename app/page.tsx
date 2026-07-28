'use client';

import { useState, useCallback, useEffect } from 'react';
import { useAppState } from '@/hooks/useAppState';
import { usePractice } from '@/hooks/usePractice';
import { useFlashcards } from '@/hooks/useFlashcards';
import ItemGrid from '@/components/ItemGrid';
import FlashcardPicker from '@/components/FlashcardPicker';
import FlashcardView from '@/components/FlashcardView';
import StatsCard from '@/components/StatsCard';
import TimerBar from '@/components/TimerBar';
import Toast from '@/components/Toast';
import Badge from '@/components/Badge';
import StageIndicator from '@/components/StageIndicator';
import ForgettingCurveChart from '@/components/ForgettingCurveChart';
import { REVIEW_SCHEDULE, TABLE_RANGE_OPTIONS } from '@/lib/constants';
import { getItemStatus, calculateStreak, formatDate, daysSince } from '@/lib/utils';
import { SUBJECTS, getSubject } from '@/lib/subjects';
import {
  Home, Play, FileText, TrendingUp, Settings,
  ChevronRight, Volume2,
  VolumeX, Moon, Sun, Trash2, Clock,
  Zap, Shuffle, Eye, Type, MousePointer
} from 'lucide-react';

type Page = 'dashboard' | 'browse' | 'subject' | 'active' | 'results' | 'log' | 'curve' | 'settings';
type ActiveKind = 'quiz' | 'flashcard';

export default function MathMaster() {
  const { settings, progress, mounted, updateSettings, getItemData, initItem, markReviewed, recordAnswer, resetAll } = useAppState();
  const [page, setPage] = useState<Page>('dashboard');
  const [subjectId, setSubjectId] = useState<string>('tables');
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [activeKind, setActiveKind] = useState<ActiveKind>('quiz');
  const [toast, setToast] = useState<{ title: string; message: string; show: boolean }>({ title: '', message: '', show: false });
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [showInstall, setShowInstall] = useState(false);

  const subject = getSubject(subjectId);
  const subjectItems = subject.getItems(settings);
  const subjectProgress = progress[subjectId] || {};

  const showToast = useCallback((title: string, message: string) => {
    setToast({ title, message, show: true });
  }, []);

  const closeToast = useCallback(() => {
    setToast(prev => ({ ...prev, show: false }));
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

  // Check due reviews periodically, across all subjects
  useEffect(() => {
    const check = () => {
      const now = new Date();
      SUBJECTS.forEach(subj => {
        const items = subj.getItems(settings);
        items.forEach(key => {
          const t = getItemData(subj.id, key);
          if (t.learnedDate && t.nextReview && new Date(t.nextReview) <= now && t.currentStage < REVIEW_SCHEDULE.length - 1) {
            if ('Notification' in window && Notification.permission === 'granted') {
              new Notification(`Review ${subj.label}: ${subj.itemLabel(key)}`, {
                body: `You're entering Day ${REVIEW_SCHEDULE[t.currentStage + 1]} of the forgetting curve.`,
                icon: '/icon-192.png'
              });
            }
          }
        });
      });
    };
    check();
    const interval = setInterval(check, 60000);
    return () => clearInterval(interval);
  }, [getItemData, settings]);

  useEffect(() => {
    if (settings.darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [settings.darkMode]);

  const handleRecord = useCallback((itemKey: string, isCorrect: boolean, streak: number, bestStreak: number) => {
    recordAnswer(subjectId, itemKey, isCorrect, streak, bestStreak);
  }, [subjectId, recordAnswer]);

  const { practice, feedback, timerPct, start: quizStart, submitAnswer, stop: quizStop } = usePractice(
    subjectId,
    selectedItems.length > 0 ? selectedItems : ['_none'],
    settings,
    handleRecord
  );

  const { flashcards, start: flashStart, reveal, rate, stop: flashStop } = useFlashcards(handleRecord);

  const navigate = useCallback((p: Page) => {
    setPage(p);
    window.scrollTo(0, 0);
  }, []);

  const openSubject = useCallback((id: string) => {
    setSubjectId(id);
    setSelectedItems([]);
    navigate('subject');
  }, [navigate]);

  const toggleItem = useCallback((key: string) => {
    setSelectedItems(prev => prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]);
  }, []);

  const startQuizSession = useCallback(() => {
    if (selectedItems.length === 0) return;
    const newlyLearned: string[] = [];
    selectedItems.forEach(key => {
      const t = getItemData(subjectId, key);
      if (!t.learnedDate) {
        initItem(subjectId, key);
        newlyLearned.push(subject.itemLabel(key));
      }
    });
    if (newlyLearned.length > 0) {
      showToast('New Items Learned!', `${newlyLearned.join(', ')} added to your learning log.`);
    }
    setActiveKind('quiz');
    quizStart();
    navigate('active');
  }, [selectedItems, subjectId, subject, getItemData, initItem, quizStart, navigate, showToast]);

  const startFlashcardSession = useCallback(() => {
    if (selectedItems.length === 0) return;
    const newlyLearned: string[] = [];
    selectedItems.forEach(key => {
      const t = getItemData(subjectId, key);
      if (!t.learnedDate) {
        initItem(subjectId, key);
        newlyLearned.push(subject.itemLabel(key));
      }
    });
    if (newlyLearned.length > 0) {
      showToast('New Cards Learned!', `${newlyLearned.join(', ')} added to your learning log.`);
    }
    setActiveKind('flashcard');
    flashStart(selectedItems, settings.shuffle);
    navigate('active');
  }, [selectedItems, subjectId, subject, getItemData, initItem, flashStart, settings.shuffle, navigate, showToast]);

  const stopActiveSession = useCallback(() => {
    if (activeKind === 'quiz') {
      quizStop();
      if (practice && practice.total > 0) navigate('results');
      else navigate('subject');
    } else {
      if (flashcards && flashcards.total > 0) navigate('results');
      else navigate('subject');
    }
  }, [activeKind, quizStop, practice, flashcards, navigate]);

  // Auto-advance to results once a flashcard session finishes
  useEffect(() => {
    if (page === 'active' && activeKind === 'flashcard' && flashcards && flashcards.order.length > 0 && flashcards.index >= flashcards.order.length) {
      navigate('results');
    }
  }, [page, activeKind, flashcards, navigate]);

  const handleOptionClick = useCallback((idx: number) => {
    if (!practice) return;
    submitAnswer(practice.currentOptions[idx]);
  }, [practice, submitAnswer]);

  const handleTypedSubmit = useCallback(() => {
    const input = document.getElementById('answerInput') as HTMLInputElement;
    if (input && input.value.trim() !== '') {
      submitAnswer(input.value.trim());
    }
  }, [submitAnswer]);

  const handleMarkReviewed = useCallback((subjId: string, key: string, label: string) => {
    markReviewed(subjId, key);
    showToast('Review Complete!', `${label} advanced to the next stage.`);
  }, [markReviewed, showToast]);

  const handleInstall = useCallback(async () => {
    if (installPrompt) {
      (installPrompt as any).prompt();
      const result = await (installPrompt as any).userChoice;
      if (result.outcome === 'accepted') {
        setShowInstall(false);
      }
    }
  }, [installPrompt]);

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

  // Cross-subject dashboard stats
  const subjectSummaries = SUBJECTS.map(s => {
    const items = s.getItems(settings);
    const prog = progress[s.id] || {};
    const learned = items.filter(k => prog[k]?.learnedDate).length;
    return { subject: s, items, prog, learned };
  });

  const learnedCount = subjectSummaries.reduce((sum, s) => sum + s.learned, 0);
  let totalCorrect = 0, totalWrong = 0;
  const dueList: { subjectId: string; subjectLabel: string; key: string; label: string; status: ReturnType<typeof getItemStatus> }[] = [];
  subjectSummaries.forEach(({ subject: s, items, prog }) => {
    items.forEach(key => {
      const t = prog[key];
      if (!t) return;
      totalCorrect += t.correctAnswers;
      totalWrong += t.wrongAnswers;
      const st = getItemStatus(t);
      if (st.status === 'overdue' || st.status === 'due') {
        dueList.push({ subjectId: s.id, subjectLabel: s.label, key, label: s.itemLabel(key), status: st });
      }
    });
  });
  const totalAccuracy = totalCorrect + totalWrong > 0 ? Math.round(totalCorrect / (totalCorrect + totalWrong) * 100) : 0;
  const streak = calculateStreak(progress);

  return (
    <div className="min-h-screen pb-24 bg-slate-50 dark:bg-slate-950">
      {showInstall && (
        <div className="fixed top-0 left-0 right-0 bg-primary-600 text-white px-4 py-3 flex justify-between items-center z-50 animate-fade-in">
          <span className="text-sm font-medium">Install MathMaster for offline use</span>
          <button onClick={handleInstall} className="bg-white/20 hover:bg-white/30 px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors">
            Install
          </button>
        </div>
      )}

      <Toast {...toast} onClose={closeToast} />

      <main className="max-w-lg mx-auto px-4 pt-4">
        {/* DASHBOARD */}
        {page === 'dashboard' && (
          <div className="animate-fade-in">
            <div className="mb-6">
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Dashboard</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">Master the math facts worth memorizing</p>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-6">
              <StatsCard value={learnedCount} label="Items Learned" color="blue" />
              <StatsCard value={dueList.length} label="Reviews Due" color={dueList.length > 0 ? 'red' : 'green'} />
              <StatsCard value={`${totalAccuracy}%`} label="Overall Accuracy" color={totalAccuracy >= 80 ? 'green' : totalAccuracy >= 50 ? 'yellow' : 'red'} />
              <StatsCard value={streak} label="Day Streak" color="yellow" />
            </div>

            <button
              onClick={() => navigate('browse')}
              className="w-full bg-primary-500 hover:bg-primary-600 text-white font-semibold py-3.5 rounded-2xl transition-colors active:scale-[0.98] mb-6 flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4" />
              Browse Subjects
            </button>

            {dueList.length > 0 && (
              <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm mb-6">
                <h2 className="font-bold text-lg mb-4">Due for Review</h2>
                <div className="space-y-2">
                  {dueList.slice(0, 12).map(d => (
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
              </div>
            )}
          </div>
        )}

        {/* BROWSE SUBJECTS */}
        {page === 'browse' && (
          <div className="animate-fade-in">
            <div className="mb-6">
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Practice</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">Choose what to memorize</p>
            </div>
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

        {/* SUBJECT ITEM PICKER */}
        {page === 'subject' && (
          <div className="animate-fade-in">
            <div className="mb-6">
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">{subject.label}</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">{subject.description}</p>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm mb-6">
              {subject.kind === 'quiz' ? (
                <>
                  <div className="flex justify-between items-center mb-4">
                    <span className="font-semibold">Choose Item(s)</span>
                    {subject.hasRangeToggle && (
                      <div className="flex gap-1.5">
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
                  </div>
                  <p className="text-xs text-slate-400 mb-4">Tap to select one or more to practice together.</p>
                  <ItemGrid
                    items={subjectItems}
                    progress={subjectProgress}
                    selected={selectedItems}
                    onSelect={toggleItem}
                    labelFor={subject.itemLabel}
                    compact={subject.id === 'trig'}
                  />
                  {selectedItems.length > 0 && (
                    <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-700 animate-slide-up">
                      <div className="font-bold text-lg mb-4">{selectedItems.length} item{selectedItems.length > 1 ? 's' : ''} selected</div>
                      <button onClick={startQuizSession} className="w-full bg-primary-500 hover:bg-primary-600 text-white font-semibold py-3 rounded-xl transition-colors active:scale-[0.98]">
                        Start Practice
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="flex justify-between items-center mb-4">
                    <span className="font-semibold">Choose Card(s)</span>
                    <button onClick={() => setSelectedItems(subjectItems)} className="text-xs text-primary-500 font-semibold">
                      Select All
                    </button>
                  </div>
                  <FlashcardPicker
                    items={subjectItems}
                    labelFor={subject.itemLabel}
                    progress={subjectProgress}
                    selected={selectedItems}
                    onToggle={toggleItem}
                  />
                  {selectedItems.length > 0 && (
                    <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-700 animate-slide-up">
                      <button onClick={startFlashcardSession} className="w-full bg-primary-500 hover:bg-primary-600 text-white font-semibold py-3 rounded-xl transition-colors active:scale-[0.98]">
                        Start Flashcards ({selectedItems.length})
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {/* ACTIVE QUIZ */}
        {page === 'active' && activeKind === 'quiz' && practice && (
          <div className="animate-fade-in">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">{subject.label}</h2>
              <button
                onClick={stopActiveSession}
                className="bg-danger/10 hover:bg-danger/20 text-danger font-semibold px-4 py-2 rounded-xl text-sm transition-colors"
              >
                Stop
              </button>
            </div>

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

            <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm text-center">
              {settings.timer && <TimerBar percentage={timerPct} />}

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
                      <button
                        key={i}
                        onClick={() => handleOptionClick(i)}
                        disabled={practice.answered}
                        className={btnClass}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-4">
                  <input
                    id="answerInput"
                    type="number"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    placeholder="?"
                    disabled={practice.answered}
                    onKeyDown={(e) => e.key === 'Enter' && handleTypedSubmit()}
                    className="w-full py-4 text-center text-4xl font-extrabold rounded-xl border-2 border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-slate-900 dark:text-white outline-none focus:border-primary-500 transition-colors disabled:opacity-50"
                    autoFocus
                  />
                  <button
                    onClick={handleTypedSubmit}
                    disabled={practice.answered}
                    className="w-full bg-primary-500 hover:bg-primary-600 text-white font-semibold py-3 rounded-xl transition-colors disabled:opacity-50"
                  >
                    Submit
                  </button>
                </div>
              )}

              <div className={`mt-6 font-bold text-lg h-8 ${feedback.type === 'correct' ? 'text-success' : feedback.type === 'wrong' ? 'text-danger' : ''}`}>
                {feedback.text}
              </div>

              <div className="text-sm text-slate-400 mt-2">
                Question {practice.total}
              </div>
            </div>
          </div>
        )}

        {/* ACTIVE FLASHCARDS */}
        {page === 'active' && activeKind === 'flashcard' && flashcards && flashcards.index < flashcards.order.length && (
          <div className="animate-fade-in">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">{subject.label}</h2>
              <button
                onClick={stopActiveSession}
                className="bg-danger/10 hover:bg-danger/20 text-danger font-semibold px-4 py-2 rounded-xl text-sm transition-colors"
              >
                Stop
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 mb-4">
              <div className="bg-white dark:bg-slate-800 rounded-xl p-3 text-center border border-slate-100 dark:border-slate-700">
                <div className="text-lg font-bold text-success">{flashcards.correct}</div>
                <div className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">Got It</div>
              </div>
              <div className="bg-white dark:bg-slate-800 rounded-xl p-3 text-center border border-slate-100 dark:border-slate-700">
                <div className="text-lg font-bold text-danger">{flashcards.wrong}</div>
                <div className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">Missed</div>
              </div>
              <div className="bg-white dark:bg-slate-800 rounded-xl p-3 text-center border border-slate-100 dark:border-slate-700">
                <div className="text-lg font-bold text-primary-500">
                  {flashcards.total > 0 ? Math.round(flashcards.correct / flashcards.total * 100) : 0}%
                </div>
                <div className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">Accuracy</div>
              </div>
            </div>

            <FlashcardView subject={subject} state={flashcards} onReveal={reveal} onRate={rate} />
          </div>
        )}

        {/* RESULTS */}
        {page === 'results' && (practice || flashcards) && (() => {
          const stats = activeKind === 'quiz'
            ? { correct: practice!.correct, wrong: practice!.wrong, total: practice!.total, bestStreak: practice!.bestStreak }
            : { correct: flashcards!.correct, wrong: flashcards!.wrong, total: flashcards!.total, bestStreak: flashcards!.bestStreak };
          const acc = stats.total > 0 ? Math.round(stats.correct / stats.total * 100) : 0;
          const color = acc >= 80 ? 'text-success' : acc >= 50 ? 'text-warning' : 'text-danger';
          const msg = acc >= 90 ? 'Outstanding!' : acc >= 80 ? 'Great job!' : acc >= 60 ? 'Good effort!' : 'Keep practicing!';

          return (
            <div className="animate-fade-in">
              <div className="mb-6">
                <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Practice Complete!</h1>
              </div>

              <div className="bg-white dark:bg-slate-800 rounded-2xl p-8 border border-slate-100 dark:border-slate-700 shadow-sm text-center mb-6">
                <div className={`text-7xl font-extrabold ${color} mb-2`}>{acc}%</div>
                <div className="text-lg font-semibold text-slate-900 dark:text-white mb-1">{msg}</div>
                <div className="text-sm text-slate-500 dark:text-slate-400 mb-8">
                  {stats.correct} correct, {stats.wrong} wrong out of {stats.total}
                </div>

                <div className="grid grid-cols-2 gap-3 mb-8">
                  <StatsCard value={stats.correct} label="Correct" color="green" />
                  <StatsCard value={stats.wrong} label="Wrong" color="red" />
                  <StatsCard value={stats.total} label="Total" color="blue" />
                  <StatsCard value={stats.bestStreak} label="Best Streak" color="yellow" />
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={activeKind === 'quiz' ? startQuizSession : startFlashcardSession}
                    className="flex-1 bg-primary-500 hover:bg-primary-600 text-white font-semibold py-3 rounded-xl transition-colors active:scale-[0.98]"
                  >
                    Practice Again
                  </button>
                  <button onClick={() => navigate('dashboard')} className="flex-1 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 font-semibold py-3 rounded-xl transition-colors active:scale-[0.98]">
                    Dashboard
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* LEARNING LOG */}
        {page === 'log' && (
          <div className="animate-fade-in">
            <div className="mb-6">
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Learning Log</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">Track your mastery across every subject</p>
            </div>

            {learnedCount === 0 ? (
              <div className="text-center py-16 text-slate-400">
                <FileText className="w-16 h-16 mx-auto mb-4 opacity-50" />
                <div className="text-lg font-semibold text-slate-600 dark:text-slate-300">Nothing learned yet</div>
                <div className="text-sm mt-2">Start practicing to build your log!</div>
              </div>
            ) : (
              subjectSummaries.map(({ subject: s, prog }) => {
                const learnedKeys = s.getItems(settings).filter(k => prog[k]?.learnedDate);
                if (learnedKeys.length === 0) return null;
                return (
                  <div key={s.id} className="mb-6">
                    <h2 className="font-bold text-lg mb-3">{s.label}</h2>
                    {learnedKeys.map(key => {
                      const t = prog[key];
                      const st = getItemStatus(t);
                      const label = s.itemLabel(key);
                      return (
                        <div key={key} className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm mb-4 animate-slide-up">
                          <div className="flex justify-between items-start mb-4">
                            <div>
                              <div className="text-xl font-extrabold">{label}</div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                Started: {formatDate(t.learnedDate)}
                              </div>
                            </div>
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

                          {t.reviewHistory.length > 0 && (
                            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-700">
                              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-2">Review History</div>
                              <div className="space-y-1 max-h-32 overflow-y-auto no-scrollbar">
                                {t.reviewHistory.map((rh, i) => (
                                  <div key={i} className="flex justify-between text-sm py-1">
                                    <span className="text-slate-600 dark:text-slate-300">Review {i + 1}</span>
                                    <span className="text-slate-400">{formatDate(rh)}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          <div className="flex gap-3 mt-4">
                            <button
                              onClick={() => openSubject(s.id)}
                              className="flex-1 bg-primary-500 hover:bg-primary-600 text-white text-sm font-semibold py-2.5 rounded-xl transition-colors"
                            >
                              Practice
                            </button>
                            <button
                              onClick={() => handleMarkReviewed(s.id, key, label)}
                              disabled={t.currentStage >= REVIEW_SCHEDULE.length - 1}
                              className="flex-1 bg-success/10 hover:bg-success/20 text-success text-sm font-semibold py-2.5 rounded-xl transition-colors disabled:opacity-40"
                            >
                              Mark Reviewed
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* FORGETTING CURVE */}
        {page === 'curve' && (
          <div className="animate-fade-in">
            <div className="mb-6">
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Forgetting Curve</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">Ebbinghaus review schedule</p>
            </div>

            {learnedCount === 0 ? (
              <div className="text-center py-16 text-slate-400">
                <TrendingUp className="w-16 h-16 mx-auto mb-4 opacity-50" />
                <div className="text-lg font-semibold text-slate-600 dark:text-slate-300">No data to visualize</div>
                <div className="text-sm mt-2">Learn some items first!</div>
              </div>
            ) : (
              subjectSummaries.map(({ subject: s, prog }) => {
                const learnedKeys = s.getItems(settings).filter(k => prog[k]?.learnedDate);
                if (learnedKeys.length === 0) return null;
                return (
                  <div key={s.id} className="mb-6">
                    <h2 className="font-bold text-lg mb-3">{s.label}</h2>
                    {learnedKeys.map(key => {
                      const t = prog[key];
                      const label = s.itemLabel(key);
                      const ds = t.learnedDate ? daysSince(t.learnedDate) : 0;
                      const nextDay = t.nextReview ? Math.floor((new Date(t.nextReview).getTime() - new Date(t.learnedDate!).getTime()) / (1000 * 60 * 60 * 24)) : null;

                      return (
                        <div key={key} className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm mb-4">
                          <div className="flex justify-between items-start mb-4">
                            <div>
                              <div className="text-xl font-extrabold">{label}</div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                Day {ds} since learning
                              </div>
                            </div>
                            <Badge variant={t.currentStage >= REVIEW_SCHEDULE.length - 1 ? 'green' : 'blue'}>
                              {t.currentStage >= REVIEW_SCHEDULE.length - 1 ? 'Mastered' : `Stage ${t.currentStage + 1}`}
                            </Badge>
                          </div>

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
                      );
                    })}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* SETTINGS */}
        {page === 'settings' && (
          <div className="animate-fade-in">
            <div className="mb-6">
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Settings</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">Customize your experience</p>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm space-y-6">
              {/* Question Mode */}
              <div>
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-3">Question Mode</div>
                <div className="flex items-center justify-between py-2">
                  <div className="flex items-center gap-3">
                    {settings.mode === 'multiple' ? <MousePointer className="w-5 h-5 text-slate-400" /> : <Type className="w-5 h-5 text-slate-400" />}
                    <span className="font-medium">{settings.mode === 'multiple' ? 'Multiple Choice' : 'Type Answer'}</span>
                  </div>
                  <button
                    onClick={() => updateSettings({ mode: settings.mode === 'multiple' ? 'input' : 'multiple' })}
                    className={`relative w-14 h-7 rounded-full transition-colors ${settings.mode === 'multiple' ? 'bg-primary-500' : 'bg-slate-200 dark:bg-slate-600'}`}
                  >
                    <div className={`absolute top-0.5 w-6 h-6 bg-white rounded-full shadow-md transition-transform ${settings.mode === 'multiple' ? 'translate-x-7' : 'translate-x-0.5'}`} />
                  </button>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {settings.mode === 'multiple' ? 'Tap an option to answer instantly' : 'Type your answer where possible (numeric subjects only)'}
                </p>
              </div>

              {/* Exclude Multipliers */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-700">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-3">Exclude Multipliers (Times Tables)</div>
                <p className="text-xs text-slate-400 mb-3">
                  Numbers you select won't be used as the second factor (e.g. exclude ×1, ×5, ×10 to skip the obvious ones).
                </p>
                <div className="grid grid-cols-5 gap-2">
                  {Array.from({ length: 20 }, (_, i) => i + 1).map(n => {
                    const isExcluded = settings.excludedMultipliers.includes(n);
                    return (
                      <button
                        key={n}
                        onClick={() => {
                          const next = isExcluded
                            ? settings.excludedMultipliers.filter(x => x !== n)
                            : [...settings.excludedMultipliers, n];
                          updateSettings({ excludedMultipliers: next });
                        }}
                        className={`aspect-square rounded-lg border-2 font-bold text-sm transition-all flex items-center justify-center active:scale-95 ${
                          isExcluded
                            ? 'border-danger bg-danger/10 text-danger'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-primary-500 hover:text-primary-500'
                        }`}
                      >
                        {n}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Timer */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-700">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-3">Timer</div>
                <div className="flex items-center justify-between py-2">
                  <div className="flex items-center gap-3">
                    <Clock className="w-5 h-5 text-slate-400" />
                    <span className="font-medium">Enable Timer</span>
                  </div>
                  <button
                    onClick={() => updateSettings({ timer: !settings.timer })}
                    className={`relative w-14 h-7 rounded-full transition-colors ${settings.timer ? 'bg-primary-500' : 'bg-slate-200 dark:bg-slate-600'}`}
                  >
                    <div className={`absolute top-0.5 w-6 h-6 bg-white rounded-full shadow-md transition-transform ${settings.timer ? 'translate-x-7' : 'translate-x-0.5'}`} />
                  </button>
                </div>

                {settings.timer && (
                  <div className="mt-4 animate-slide-up">
                    <div className="flex justify-between text-sm font-medium mb-2">
                      <span>Time Limit</span>
                      <span className="text-primary-500 font-bold">{settings.timerDuration}s</span>
                    </div>
                    <input
                      type="range"
                      min="5"
                      max="300"
                      step="5"
                      value={settings.timerDuration}
                      onChange={(e) => updateSettings({ timerDuration: parseInt(e.target.value) })}
                      className="w-full h-2 bg-slate-200 dark:bg-slate-600 rounded-lg appearance-none cursor-pointer accent-primary-500"
                    />
                    <div className="flex justify-between text-xs text-slate-400 mt-1">
                      <span>5s</span>
                      <span>300s</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Auto Advance */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-700">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-3">Auto Advance</div>
                <div className="flex justify-between text-sm font-medium mb-2">
                  <span>Delay after answer</span>
                  <span className="text-primary-500 font-bold">{settings.autoDelay}s</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="5"
                  step="0.5"
                  value={settings.autoDelay}
                  onChange={(e) => updateSettings({ autoDelay: parseFloat(e.target.value) })}
                  className="w-full h-2 bg-slate-200 dark:bg-slate-600 rounded-lg appearance-none cursor-pointer accent-primary-500"
                />
              </div>

              {/* Effects */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-700">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-3">Effects</div>

                <div className="flex items-center justify-between py-3 border-b border-slate-50 dark:border-slate-700/50">
                  <div className="flex items-center gap-3">
                    {settings.sound ? <Volume2 className="w-5 h-5 text-slate-400" /> : <VolumeX className="w-5 h-5 text-slate-400" />}
                    <span className="font-medium">Sound Effects</span>
                  </div>
                  <button
                    onClick={() => updateSettings({ sound: !settings.sound })}
                    className={`relative w-14 h-7 rounded-full transition-colors ${settings.sound ? 'bg-primary-500' : 'bg-slate-200 dark:bg-slate-600'}`}
                  >
                    <div className={`absolute top-0.5 w-6 h-6 bg-white rounded-full shadow-md transition-transform ${settings.sound ? 'translate-x-7' : 'translate-x-0.5'}`} />
                  </button>
                </div>

                <div className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-3">
                    <Zap className="w-5 h-5 text-slate-400" />
                    <span className="font-medium">Vibration</span>
                  </div>
                  <button
                    onClick={() => updateSettings({ vibrate: !settings.vibrate })}
                    className={`relative w-14 h-7 rounded-full transition-colors ${settings.vibrate ? 'bg-primary-500' : 'bg-slate-200 dark:bg-slate-600'}`}
                  >
                    <div className={`absolute top-0.5 w-6 h-6 bg-white rounded-full shadow-md transition-transform ${settings.vibrate ? 'translate-x-7' : 'translate-x-0.5'}`} />
                  </button>
                </div>
              </div>

              {/* Display */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-700">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-3">Display</div>

                <div className="flex items-center justify-between py-3 border-b border-slate-50 dark:border-slate-700/50">
                  <div className="flex items-center gap-3">
                    <Eye className="w-5 h-5 text-slate-400" />
                    <span className="font-medium">Show Correct Answer</span>
                  </div>
                  <button
                    onClick={() => updateSettings({ showCorrect: !settings.showCorrect })}
                    className={`relative w-14 h-7 rounded-full transition-colors ${settings.showCorrect ? 'bg-primary-500' : 'bg-slate-200 dark:bg-slate-600'}`}
                  >
                    <div className={`absolute top-0.5 w-6 h-6 bg-white rounded-full shadow-md transition-transform ${settings.showCorrect ? 'translate-x-7' : 'translate-x-0.5'}`} />
                  </button>
                </div>

                <div className="flex items-center justify-between py-3 border-b border-slate-50 dark:border-slate-700/50">
                  <div className="flex items-center gap-3">
                    <Shuffle className="w-5 h-5 text-slate-400" />
                    <span className="font-medium">Shuffle Flashcards</span>
                  </div>
                  <button
                    onClick={() => updateSettings({ shuffle: !settings.shuffle })}
                    className={`relative w-14 h-7 rounded-full transition-colors ${settings.shuffle ? 'bg-primary-500' : 'bg-slate-200 dark:bg-slate-600'}`}
                  >
                    <div className={`absolute top-0.5 w-6 h-6 bg-white rounded-full shadow-md transition-transform ${settings.shuffle ? 'translate-x-7' : 'translate-x-0.5'}`} />
                  </button>
                </div>

                <div className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-3">
                    {settings.darkMode ? <Moon className="w-5 h-5 text-slate-400" /> : <Sun className="w-5 h-5 text-slate-400" />}
                    <span className="font-medium">Dark Mode</span>
                  </div>
                  <button
                    onClick={() => updateSettings({ darkMode: !settings.darkMode })}
                    className={`relative w-14 h-7 rounded-full transition-colors ${settings.darkMode ? 'bg-primary-500' : 'bg-slate-200 dark:bg-slate-600'}`}
                  >
                    <div className={`absolute top-0.5 w-6 h-6 bg-white rounded-full shadow-md transition-transform ${settings.darkMode ? 'translate-x-7' : 'translate-x-0.5'}`} />
                  </button>
                </div>
              </div>

              {/* Data */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-700">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-3">Data</div>
                <button
                  onClick={() => {
                    if (confirm('Are you sure? This will erase all your progress permanently.')) {
                      resetAll();
                      showToast('Data Reset', 'All progress has been cleared.');
                    }
                  }}
                  className="w-full flex items-center justify-center gap-2 bg-danger/10 hover:bg-danger/20 text-danger font-semibold py-3 rounded-xl transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                  Reset All Data
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white/90 dark:bg-slate-900/90 backdrop-blur-lg border-t border-slate-200 dark:border-slate-800 z-40">
        <div className="max-w-lg mx-auto flex justify-around py-2">
          {[
            { id: 'dashboard' as Page, icon: Home, label: 'Home' },
            { id: 'browse' as Page, icon: Play, label: 'Practice' },
            { id: 'log' as Page, icon: FileText, label: 'Log' },
            { id: 'curve' as Page, icon: TrendingUp, label: 'Curve' },
            { id: 'settings' as Page, icon: Settings, label: 'Settings' },
          ].map(item => {
            const isActive = page === item.id || (item.id === 'browse' && page === 'subject');
            return (
              <button
                key={item.id}
                onClick={() => navigate(item.id)}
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
