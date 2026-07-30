'use client';

import { ReactNode, useState } from 'react';
import { AppSettings } from '@/types';
import { RANK_TIERS, computeRank } from '@/lib/gamification';
import {
  X, Volume2, VolumeX, Moon, Sun, Trash2, Clock, ChevronRight, AlertTriangle,
  Zap, Shuffle, Eye, Type, MousePointer, Bell, AlarmClock, Layers,
} from 'lucide-react';

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  updateSettings: (s: Partial<AppSettings>) => void;
  onResetSettings: () => void;
  onResetAppData: () => void;
  onOpenRankPath: () => void;
  points: number;
}

function ToggleRow({ icon, label, description, checked, onChange }: { icon?: ReactNode; label: string; description?: string; checked: boolean; onChange: () => void }) {
  return (
    <div className="flex items-center justify-between py-3 gap-3">
      <div className="flex items-center gap-3 min-w-0">
        {icon}
        <div className="min-w-0">
          <div className="font-medium truncate">{label}</div>
          {description && <div className="text-xs text-slate-400">{description}</div>}
        </div>
      </div>
      <button
        onClick={onChange}
        className={`relative w-14 h-7 rounded-full shrink-0 transition-colors ${checked ? 'bg-primary-500' : 'bg-slate-200 dark:bg-slate-600'}`}
      >
        <div className={`absolute top-0.5 w-6 h-6 bg-white rounded-full shadow-md transition-transform ${checked ? 'translate-x-7' : 'translate-x-0.5'}`} />
      </button>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="pt-5 border-t border-slate-100 dark:border-slate-700 first:pt-0 first:border-0">
      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-2">{title}</div>
      {children}
    </div>
  );
}

export default function SettingsDrawer({
  open, onClose, settings, updateSettings, onResetSettings, onResetAppData, onOpenRankPath, points,
}: SettingsDrawerProps) {
  const rankInfo = computeRank(points);
  const highestRank = RANK_TIERS[RANK_TIERS.length - 1];
  const pointsToHighest = Math.max(0, highestRank.min - points);
  const [resetModal, setResetModal] = useState<'none' | 'settings' | 'data-1' | 'data-2'>('none');

  return (
    <>
      <div
        className={`fixed inset-0 bg-black/40 z-50 transition-opacity duration-300 ${open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
        onClick={onClose}
      />
      <div
        className={`fixed top-0 right-0 h-full w-full max-w-sm bg-slate-50 dark:bg-slate-950 z-50 shadow-2xl transition-transform duration-300 overflow-y-auto ${open ? 'translate-x-0' : 'translate-x-full'}`}
      >
        <div className="sticky top-0 bg-slate-50/95 dark:bg-slate-950/95 backdrop-blur-lg border-b border-slate-200 dark:border-slate-800 px-5 py-4 flex justify-between items-center z-10">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Settings</h2>
          <button
            onClick={onClose}
            aria-label="Close settings"
            className="w-8 h-8 flex items-center justify-center rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <Section title="Rank Progress">
            <button
              onClick={onOpenRankPath}
              className="w-full flex items-center justify-between gap-3 p-4 rounded-xl border-2 border-slate-200 dark:border-slate-700 hover:border-primary-500 transition-colors"
            >
              <div className="flex items-center gap-3">
                <span className="text-lg font-black w-8 h-8 rounded-full bg-primary-500/10 text-primary-500 flex items-center justify-center">
                  {rankInfo.rank}
                </span>
                <div className="text-left">
                  <div className="text-sm font-semibold">{points.toLocaleString()} pts</div>
                  <div className="text-xs text-slate-400">
                    {pointsToHighest > 0 ? `${pointsToHighest.toLocaleString()} pts to S rank` : 'Highest rank reached!'}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
            </button>
          </Section>

          <Section title="Question Mode">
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
            <p className="text-xs text-slate-400">
              {settings.mode === 'multiple' ? 'Tap an option to answer instantly' : 'Type your answer where possible (numeric subjects only)'}
            </p>
          </Section>

          <Section title="Exclude Multipliers (Times Tables)">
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
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {n}
                  </button>
                );
              })}
            </div>
          </Section>

          <Section title="Timer">
            <ToggleRow
              icon={<Clock className="w-5 h-5 text-slate-400" />}
              label="Enable Timer"
              description="Response time limit for practice tests"
              checked={settings.timer}
              onChange={() => updateSettings({ timer: !settings.timer })}
            />
            {settings.timer && (
              <div className="mt-2 animate-slide-up">
                <div className="flex justify-between text-sm font-medium mb-2">
                  <span>Time Limit</span>
                  <span className="text-primary-500 font-bold">{settings.timerDuration}s</span>
                </div>
                <input
                  type="range" min="5" max="300" step="5"
                  value={settings.timerDuration}
                  onChange={(e) => updateSettings({ timerDuration: parseInt(e.target.value) })}
                  className="w-full h-2 bg-slate-200 dark:bg-slate-600 rounded-lg appearance-none cursor-pointer accent-primary-500"
                />
              </div>
            )}
          </Section>

          <Section title="Auto Advance">
            <div className="flex justify-between text-sm font-medium mb-2">
              <span>Delay after a wrong answer</span>
              <span className="text-primary-500 font-bold">{settings.autoDelay}s</span>
            </div>
            <input
              type="range" min="0.5" max="5" step="0.5"
              value={settings.autoDelay}
              onChange={(e) => updateSettings({ autoDelay: parseFloat(e.target.value) })}
              className="w-full h-2 bg-slate-200 dark:bg-slate-600 rounded-lg appearance-none cursor-pointer accent-primary-500"
            />
            <p className="text-xs text-slate-400 mt-2">
              Correct answers move on instantly. This only controls the pause after a wrong answer or timeout, so you have time to read the correct answer.
            </p>
          </Section>

          <Section title="Flashcard Pace">
            <div className="flex items-center justify-between py-1 mb-1">
              <div className="flex items-center gap-3">
                <Layers className="w-5 h-5 text-slate-400" />
                <span className="font-medium">Auto-play speed</span>
              </div>
              <span className="text-primary-500 font-bold">{settings.flashcardPaceSeconds}s</span>
            </div>
            <input
              type="range" min="2" max="20" step="1"
              value={settings.flashcardPaceSeconds}
              onChange={(e) => updateSettings({ flashcardPaceSeconds: parseInt(e.target.value) })}
              className="w-full h-2 bg-slate-200 dark:bg-slate-600 rounded-lg appearance-none cursor-pointer accent-primary-500"
            />
            <p className="text-xs text-slate-400 mt-2">
              How long each Learning Flashcard stays on screen before it flips, and before auto-play moves to the next card. Tap the play button during a flashcard session to start auto-play at this pace.
            </p>
          </Section>

          <Section title="Notifications">
            <ToggleRow
              icon={<AlarmClock className="w-5 h-5 text-slate-400" />}
              label="Daily Study Reminder"
              description="A nudge to open the app and practice"
              checked={settings.dailyReminderEnabled}
              onChange={() => updateSettings({ dailyReminderEnabled: !settings.dailyReminderEnabled })}
            />
            {settings.dailyReminderEnabled && (
              <input
                type="time"
                value={settings.dailyReminderTime}
                onChange={(e) => updateSettings({ dailyReminderTime: e.target.value })}
                className="w-full mt-1 mb-2 px-3 py-2 rounded-lg border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium"
              />
            )}
            <ToggleRow
              icon={<Bell className="w-5 h-5 text-slate-400" />}
              label="Recall Digest"
              description="One batched notification for everything due"
              checked={settings.recallDigestEnabled}
              onChange={() => updateSettings({ recallDigestEnabled: !settings.recallDigestEnabled })}
            />
            {settings.recallDigestEnabled && (
              <input
                type="time"
                value={settings.recallDigestTime}
                onChange={(e) => updateSettings({ recallDigestTime: e.target.value })}
                className="w-full mt-1 px-3 py-2 rounded-lg border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium"
              />
            )}
            <p className="text-xs text-slate-400 mt-2">
              Notifications fire while MathMaster is open or running in the background — they'll catch up as soon as you next open the app if it was fully closed.
            </p>
          </Section>

          <Section title="Effects">
            <ToggleRow
              icon={settings.sound ? <Volume2 className="w-5 h-5 text-slate-400" /> : <VolumeX className="w-5 h-5 text-slate-400" />}
              label="Sound Effects"
              checked={settings.sound}
              onChange={() => updateSettings({ sound: !settings.sound })}
            />
            <ToggleRow
              icon={<Zap className="w-5 h-5 text-slate-400" />}
              label="Vibration"
              checked={settings.vibrate}
              onChange={() => updateSettings({ vibrate: !settings.vibrate })}
            />
          </Section>

          <Section title="Display">
            <ToggleRow
              icon={<Eye className="w-5 h-5 text-slate-400" />}
              label="Show Correct Answer"
              checked={settings.showCorrect}
              onChange={() => updateSettings({ showCorrect: !settings.showCorrect })}
            />
            <ToggleRow
              icon={<Shuffle className="w-5 h-5 text-slate-400" />}
              label="Shuffle Flashcards"
              checked={settings.shuffle}
              onChange={() => updateSettings({ shuffle: !settings.shuffle })}
            />
            <ToggleRow
              icon={settings.darkMode ? <Moon className="w-5 h-5 text-slate-400" /> : <Sun className="w-5 h-5 text-slate-400" />}
              label="Dark Mode"
              checked={settings.darkMode}
              onChange={() => updateSettings({ darkMode: !settings.darkMode })}
            />
          </Section>

          <Section title="Data">
            <button
              onClick={() => setResetModal('settings')}
              className="w-full flex items-center justify-center gap-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-semibold py-3 rounded-xl transition-colors mb-2"
            >
              Reset Settings
            </button>
            <button
              onClick={() => setResetModal('data-1')}
              className="w-full flex items-center justify-center gap-2 bg-danger/10 hover:bg-danger/20 text-danger font-semibold py-3 rounded-xl transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              Reset App Data
            </button>
            <p className="text-xs text-slate-400 mt-2">
              "Reset Settings" only restores app preferences. "Reset App Data" erases learned facts, test history, and rank.
            </p>
          </Section>
        </div>
      </div>

      {resetModal !== 'none' && (
        <div
          className="fixed inset-0 bg-black/60 z-[60] flex items-center justify-center p-5"
          onClick={() => setResetModal('none')}
        >
          <div
            className="bg-white dark:bg-slate-800 rounded-2xl p-6 max-w-sm w-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {resetModal === 'settings' ? (
              <>
                <AlertTriangle className="w-10 h-10 text-warning mb-3" />
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Reset Settings?</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">
                  This restores all app preferences (timer, sound, notifications, display, etc.) to their defaults. Your learned facts, test history, and rank won't be affected.
                </p>
                <div className="flex gap-3">
                  <button onClick={() => setResetModal('none')} className="flex-1 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 font-semibold py-3 rounded-xl transition-colors">
                    Cancel
                  </button>
                  <button
                    onClick={() => { onResetSettings(); setResetModal('none'); }}
                    className="flex-1 bg-primary-500 text-white hover:bg-primary-600 font-semibold py-3 rounded-xl transition-colors"
                  >
                    Reset Settings
                  </button>
                </div>
              </>
            ) : resetModal === 'data-1' ? (
              <>
                <AlertTriangle className="w-10 h-10 text-warning mb-3" />
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Reset App Data?</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">
                  This will permanently delete every fact you've learned, your entire test history, and your rank and points. This cannot be undone.
                </p>
                <div className="flex gap-3">
                  <button onClick={() => setResetModal('none')} className="flex-1 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 font-semibold py-3 rounded-xl transition-colors">
                    Cancel
                  </button>
                  <button onClick={() => setResetModal('data-2')} className="flex-1 bg-danger text-white hover:opacity-90 font-semibold py-3 rounded-xl transition-colors">
                    Continue
                  </button>
                </div>
              </>
            ) : (
              <>
                <AlertTriangle className="w-10 h-10 text-danger mb-3" />
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Are you absolutely sure?</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">
                  Last chance — all learned facts, test history, and your rank will be erased forever.
                </p>
                <div className="flex gap-3">
                  <button onClick={() => setResetModal('none')} className="flex-1 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 font-semibold py-3 rounded-xl transition-colors">
                    Cancel
                  </button>
                  <button
                    onClick={() => { onResetAppData(); setResetModal('none'); }}
                    className="flex-1 bg-danger text-white hover:opacity-90 font-semibold py-3 rounded-xl transition-colors"
                  >
                    Yes, Delete Everything
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
