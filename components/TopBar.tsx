'use client';

import { ArrowLeft, Menu } from 'lucide-react';

interface TopBarProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  onMenu?: () => void;
  versionLabel?: string;
}

export default function TopBar({ title, subtitle, onBack, onMenu, versionLabel }: TopBarProps) {
  return (
    <div className="relative flex items-center gap-3 mb-6">
      {versionLabel && (
        <span className="absolute -top-2 right-0 text-[10px] font-medium text-slate-400 dark:text-slate-500 tracking-wide">
          {versionLabel}
        </span>
      )}
      {onBack && (
        <button
          onClick={onBack}
          aria-label="Back"
          className="w-9 h-9 shrink-0 flex items-center justify-center rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-primary-500 hover:text-primary-500 transition-colors active:scale-95"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
      )}
      <div className="flex-1 min-w-0">
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white truncate">{title}</h1>
        {subtitle && <p className="text-sm text-slate-500 dark:text-slate-400 truncate">{subtitle}</p>}
      </div>
      {onMenu && (
        <button
          onClick={onMenu}
          aria-label="Menu"
          className="w-9 h-9 shrink-0 flex items-center justify-center rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-primary-500 hover:text-primary-500 transition-colors active:scale-95"
        >
          <Menu className="w-5 h-5" />
        </button>
      )}
    </div>
  );
}
