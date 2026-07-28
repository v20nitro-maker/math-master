'use client';

import { useEffect, useState } from 'react';

interface ToastProps {
  title: string;
  message: string;
  show: boolean;
  onClose: () => void;
}

export default function Toast({ title, message, show, onClose }: ToastProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (show) {
      setVisible(true);
      const timer = setTimeout(() => {
        setVisible(false);
        setTimeout(onClose, 300);
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [show, onClose]);

  return (
    <div className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 transition-all duration-300 ${visible ? 'translate-y-0 opacity-100' : '-translate-y-20 opacity-0'}`}>
      <div className="bg-white dark:bg-slate-800 rounded-xl px-5 py-3 shadow-xl border border-slate-100 dark:border-slate-700 max-w-sm w-[90vw]">
        <div className="font-bold text-sm text-slate-900 dark:text-white">{title}</div>
        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{message}</div>
      </div>
    </div>
  );
}
