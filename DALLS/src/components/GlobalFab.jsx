import React from 'react';
import { useApp } from '../context/AppContext';
import { MAIN_NAV_VIEWS } from './GlobalBottomNav';

const FAB_EXCLUDED = new Set([
  'states-gallery',
  'widgets',
  'talk-to-dalls',
  'expenses',
  'settings',
  'profile',
  'insights',
  'reviews',
  'chat-history',
  'notifications',
  'routine-setup',
  'overwhelm-exam',
]);

export default function GlobalFab() {
  const { currentView, openAddTaskWithDefaults } = useApp();

  if (!MAIN_NAV_VIEWS.includes(currentView) || FAB_EXCLUDED.has(currentView)) {
    return null;
  }

  return (
    <div
      className="fixed bottom-24 left-1/2 -translate-x-1/2 w-full max-w-md pointer-events-none z-40"
      style={{ height: '48px' }}
    >
      <button
        onClick={() => openAddTaskWithDefaults(null)}
        type="button"
        aria-label="Add new task"
        style={{ width: '48px', height: '48px', right: '20px', top: 0 }}
        className="pointer-events-auto absolute shrink-0 rounded-full bg-yellow text-on-yellow flex items-center justify-center shadow-xl active:scale-95 transition-transform"
      >
        <span className="material-symbols-outlined" style={{ fontSize: '26px' }} aria-hidden="true">
          add
        </span>
      </button>
    </div>
  );
}
