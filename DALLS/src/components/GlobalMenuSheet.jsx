import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { loadStored, saveStored } from '../utils/storage';

const PINNED_KEY = 'dalls_pinned_hub_views';

export default function GlobalMenuSheet() {
  const { isMenuSheetOpen, closeMenuSheet, openSearch, navigate, theme, toggleTheme, showToast, isAuthenticated, logout } = useApp();
  const [pinnedViews, setPinnedViews] = useState(() => {
    const saved = loadStored(PINNED_KEY, []);
    return Array.isArray(saved) ? saved : [];
  });

  const togglePin = (view, label) => {
    setPinnedViews((prev) => {
      if (prev.includes(view)) {
        const next = prev.filter((v) => v !== view);
        saveStored(PINNED_KEY, next);
        return next;
      }
      if (prev.length >= 4) {
        showToast('Unpin one shortcut first (max 4 favorites)');
        return prev;
      }
      const next = [...prev, view];
      saveStored(PINNED_KEY, next);
      showToast(`Pinned ${label}`);
      return next;
    });
  };

  useEffect(() => {
    if (!isMenuSheetOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeMenuSheet();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isMenuSheetOpen, closeMenuSheet]);

  if (!isMenuSheetOpen) return null;

  const isDark = theme === 'dark';

  const menuSections = [
    {
      title: 'Tasks & Planning',
      items: [
        { label: 'All Tasks & Inbox', view: 'all-tasks', icon: 'checklist' },
        { label: 'Promises & Waiting-on', view: 'promises', icon: 'handshake' },
        { label: 'Routine Setup (Weekly Grid)', view: 'routine-setup', icon: 'calendar_month' },
        { label: 'Areas & Projects', view: 'areas', icon: 'folder' },
        { label: 'Goals & Targets', view: 'goals', icon: 'flag' },
      ],
    },
    {
      title: 'Reflection & Tracking',
      items: [
        { label: 'Done Log & History', view: 'done-log', icon: 'history_edu' },
        { label: 'Decisions & Ideas Vault', view: 'decisions-ideas', icon: 'lightbulb' },
        { label: 'Study & Exam Tracker', view: 'study-tracker', icon: 'school' },
        { label: 'Recurring & Habits Tracker', view: 'habits', icon: 'repeat' },
        { label: 'Weekly & Monthly Review', view: 'reviews', icon: 'rate_review' },
        { label: 'Insights & Delay Patterns', view: 'insights', icon: 'insights' },
      ],
    },
    {
      title: 'Tools & System',
      items: [
        { label: 'Chat History with Dalls', view: 'chat-history', icon: 'chat' },
        { label: 'Work Helpers (Recaps & Drafts)', view: 'work-helpers', icon: 'bolt' },
        { label: 'Android Home Widgets', view: 'widgets', icon: 'widgets' },
        { label: 'Expenses Tracker', view: 'expenses', icon: 'account_balance_wallet' },
        { label: 'Settings & Persona Tone', view: 'settings', icon: 'settings' },
      ],
    },
  ];

  return (
    <div
      className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-end justify-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeMenuSheet();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="dalls-hub-title"
        className={`w-full max-w-md max-h-[85vh] overflow-y-auto rounded-t-3xl ${
          isDark
            ? 'bg-dark-surface-container-lowest border-dark-outline-variant text-dark-on-surface'
            : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface'
        } border-t p-6 flex flex-col gap-4 shadow-2xl animate-slide-up`}
      >
        <div
          className={`w-12 h-1.5 rounded-full ${
            isDark ? 'bg-dark-outline-variant' : 'bg-light-outline-variant'
          } mx-auto mb-1`}
          aria-hidden="true"
        />

        <div className="flex items-center justify-between">
          <div>
            <h2 id="dalls-hub-title" className="font-headline text-headline-md">
              Dalls Hub
            </h2>
            <p className={`font-body text-body-sm ${isDark ? 'text-dark-on-surface-variant' : 'text-light-on-surface-variant'}`}>
              Jump to any workspace tool
            </p>
          </div>
          <button
            type="button"
            onClick={closeMenuSheet}
            aria-label="Close menu"
            className={`w-11 h-11 rounded-full ${
              isDark ? 'bg-dark-surface-container text-dark-on-surface' : 'bg-light-surface-container text-light-on-surface'
            } flex items-center justify-center`}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {/* Quick Global Search & Theme Controls */}
        <button
          type="button"
          onClick={() => {
            closeMenuSheet();
            openSearch();
          }}
          className={`min-h-12 px-4 rounded-2xl border font-label text-label-md flex items-center gap-2.5 transition-colors ${
            isDark
              ? 'bg-[#0E0E0C] border-[#3A3935] text-[#C8C3B8]'
              : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#5E5A52]'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">search</span>
          <span>Search tasks, ideas, promises, expenses...</span>
        </button>

        {/* Quick Theme Switcher Button */}
        <button
          type="button"
          onClick={toggleTheme}
          className="min-h-12 px-4 rounded-2xl bg-yellow text-on-yellow font-label text-label-md flex items-center justify-between shadow-md active:scale-95 transition-transform"
        >
          <span className="flex items-center gap-2">
            <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">
              {isDark ? 'light_mode' : 'dark_mode'}
            </span>
            <span>Switch to {isDark ? 'Light' : 'Dark'} Theme</span>
          </span>
          <span className="font-mono text-xs uppercase px-2.5 py-1 rounded-full bg-black/15 font-bold">
            {isDark ? 'Dark Mode' : 'Light Mode'}
          </span>
        </button>

        {/* Pinned Favorites Row */}
        {(() => {
          const allItems = menuSections.flatMap((s) => s.items);
          const pinnedItems = pinnedViews
            .map((v) => allItems.find((i) => i.view === v))
            .filter(Boolean);
          if (pinnedItems.length === 0) return null;
          return (
            <div className="flex flex-col gap-2 pt-1">
              <span className={`font-label text-label-sm uppercase px-1 ${isDark ? 'text-yellow' : 'text-violet'}`}>
                PINNED FAVORITES
              </span>
              <div className="grid grid-cols-2 gap-2">
                {pinnedItems.map((item) => (
                  <button
                    key={`pin-${item.view}`}
                    type="button"
                    onClick={() => {
                      closeMenuSheet();
                      navigate(item.view);
                    }}
                    className={`min-h-[48px] px-3 rounded-2xl border flex items-center gap-2 text-left text-xs font-bold ${
                      isDark ? 'bg-[#5B45E8]/20 border-[#5B45E8]/40 text-white' : 'bg-[#5B45E8]/10 border-[#5B45E8]/30 text-[#14130F]'
                    }`}
                  >
                    <span className={`material-symbols-outlined text-[18px] shrink-0 ${isDark ? 'text-yellow' : 'text-violet'}`} aria-hidden="true">
                      {item.icon}
                    </span>
                    <span className="truncate">{item.label.replace(/\s*\(.*?\)$/, '').split(' & ')[0]}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })()}

        {/* Navigation Sections */}
        {menuSections.map((sec) => (
          <div key={sec.title} className="flex flex-col gap-2 pt-2">
            <span className={`font-label text-label-sm uppercase px-1 ${isDark ? 'text-dark-on-surface-variant' : 'text-light-on-surface-variant'}`}>
              {sec.title}
            </span>
            <div className="flex flex-col gap-1.5">
              {sec.items.map((item) => {
                const isPinned = pinnedViews.includes(item.view);
                return (
                  <div
                    key={item.view}
                    className={`min-h-12 px-2 rounded-xl ${
                      isDark
                        ? 'bg-dark-surface-container hover:bg-dark-surface-container-low text-dark-on-surface'
                        : 'bg-light-surface-container hover:bg-light-surface-container-low text-light-on-surface'
                    } flex items-center justify-between gap-1 transition-colors`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        closeMenuSheet();
                        navigate(item.view);
                      }}
                      className="flex-1 min-w-0 min-h-12 px-2 font-title text-title-md flex items-center gap-3 text-left"
                    >
                      <span className={`material-symbols-outlined shrink-0 ${isDark ? 'text-yellow' : 'text-violet'}`} style={{ fontSize: '20px' }} aria-hidden="true">
                        {item.icon}
                      </span>
                      <span className="truncate">{item.label}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={isPinned ? `Unpin ${item.label}` : `Pin ${item.label}`}
                      aria-pressed={isPinned}
                      onClick={() => togglePin(item.view, item.label)}
                      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                        isPinned ? 'text-[#FFD34D]' : 'opacity-45 hover:opacity-100'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        {isPinned ? 'star' : 'star_outline'}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        {isAuthenticated && (
          <button
            type="button"
            onClick={() => {
              closeMenuSheet();
              logout();
            }}
            className="min-h-12 mt-2 px-4 rounded-xl border border-[#F2784B]/40 text-[#C7471C] dark:text-[#F2784B] font-title text-title-md flex items-center justify-center gap-2 hover:bg-[#F2784B]/10 transition-colors"
          >
            <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">
              logout
            </span>
            <span>Log Out</span>
          </button>
        )}
      </div>
    </div>
  );
}
