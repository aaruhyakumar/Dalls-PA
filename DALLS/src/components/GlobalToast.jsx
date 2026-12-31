import React from 'react';
import { useApp } from '../context/AppContext';

export default function GlobalToast() {
  const { toast, hideToast, triggerToastUndo, theme } = useApp();

  if (!toast.open) return null;

  const isDark = theme === 'dark';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[10.5rem] left-1/2 -translate-x-1/2 w-full max-w-md px-page-margin z-50 animate-bounce-short pointer-events-none"
    >
      <div
        className={`pointer-events-auto rounded-2xl ${
          isDark
            ? 'bg-dark-nav-bg border-dark-outline-variant text-dark-on-nav'
            : 'bg-light-nav-bg border-light-outline-variant text-light-on-nav'
        } border px-4 py-2 flex items-center justify-between gap-3 shadow-2xl`}
      >
        <span className="font-body text-body-md line-clamp-2 break-words">{toast.message}</span>
        {toast.hasUndo ? (
          <button
            type="button"
            onClick={triggerToastUndo}
            className="min-h-11 px-4 rounded-full bg-yellow text-on-yellow font-label text-label-md shrink-0 active:scale-95 transition-transform"
          >
            {toast.undoLabel || 'Undo'}
          </button>
        ) : (
          <button
            type="button"
            onClick={hideToast}
            aria-label="Dismiss notification"
            className="min-h-11 px-4 rounded-full bg-white/15 text-current font-label text-label-md shrink-0 active:scale-95 transition-transform"
          >
            Dismiss
          </button>
        )}
      </div>
    </div>
  );
}
