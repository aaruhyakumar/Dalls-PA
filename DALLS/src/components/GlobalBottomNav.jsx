import React, { useRef, useEffect } from 'react';
import { useApp } from '../context/AppContext';

export const MAIN_NAV_VIEWS = [
  'today',
  'plan',
  'talk-to-dalls',
  'log-review',
  'profile',
  'settings',
  'areas',
  'decisions-ideas',
  'study-tracker',
  'morning-evening',
  'notifications',
  'all-tasks',
  'promises',
  'goals',
  'reviews',
  'habits',
  'insights',
  'chat-history',
  'done-log',
  'routine-setup',
  'states-gallery',
  'widgets',
  'expenses',
];

export default function GlobalBottomNav() {
  const { currentView, navigate, theme, openVoiceCapture } = useApp();
  const holdTimerRef = useRef(null);
  const didLongPressRef = useRef(false);

  const cancelHoldTimer = () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  useEffect(() => () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  if (!MAIN_NAV_VIEWS.includes(currentView)) return null;

  const isDark = theme === 'dark';

  const startHoldTimer = () => {
    didLongPressRef.current = false;
    cancelHoldTimer();
    holdTimerRef.current = setTimeout(() => {
      didLongPressRef.current = true;
      holdTimerRef.current = null;
      openVoiceCapture();
    }, 450);
  };

  const handleDallsClick = () => {
    if (didLongPressRef.current) {
      didLongPressRef.current = false;
      return;
    }
    navigate('talk-to-dalls');
  };

  return (
    <nav aria-label="Primary navigation" className="fixed bottom-4 left-1/2 -translate-x-1/2 w-full max-w-md px-page-margin z-40">
      <div
        className={`${isDark
            ? 'bg-dark-nav-bg text-dark-on-nav border-dark-outline-variant'
            : 'bg-light-nav-bg text-light-on-nav border-light-outline-variant'
          } border rounded-full px-3 py-2 flex items-center justify-between shadow-2xl backdrop-blur-md`}
      >
        {/* Today Tab */}
        <button
          type="button"
          onClick={() => navigate('today')}
          aria-current={currentView === 'today' ? 'page' : undefined}
          className={`min-h-11 px-3 rounded-full flex items-center gap-1.5 transition-all ${currentView === 'today' ? 'nav-active' : isDark ? 'text-dark-nav-muted hover:text-white' : 'text-light-nav-muted hover:text-white'
            }`}
        >
          <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">
            today
          </span>
          <span className="font-label text-label-sm">Today</span>
        </button>

        {/* Plan Tab */}
        <button
          type="button"
          onClick={() => navigate('plan')}
          aria-label="Plan"
          aria-current={currentView === 'plan' ? 'page' : undefined}
          className={`w-11 h-11 flex items-center justify-center rounded-full transition-all ${currentView === 'plan' ? 'nav-active' : isDark ? 'text-dark-nav-muted hover:text-white' : 'text-light-nav-muted hover:text-white'
            }`}
        >
          <span className="material-symbols-outlined" style={{ fontSize: '22px' }} aria-hidden="true">
            calendar_month
          </span>
        </button>

        {/* Dalls AI Center Button (Tap = Chat, Hold = Voice Memo) */}
        <div className="flex flex-col items-center -mt-4">
          <button
            type="button"
            onClick={handleDallsClick}
            onMouseDown={startHoldTimer}
            onMouseUp={cancelHoldTimer}
            onMouseLeave={cancelHoldTimer}
            onTouchStart={startHoldTimer}
            onTouchEnd={cancelHoldTimer}
            onTouchCancel={cancelHoldTimer}
            onContextMenu={(e) => {
              e.preventDefault();
              cancelHoldTimer();
              if (!didLongPressRef.current) {
                didLongPressRef.current = true;
                openVoiceCapture();
              }
            }}
            aria-label="Dalls Assistant (Tap to chat, hold for voice memo)"
            className="w-12 h-12 rounded-full bg-[#10100E] text-on-yellow flex items-center justify-center relative border-2 border-[#FFD34D] shadow-lg active:scale-90 transition-transform overflow-visible"
          >
            <img
              src="/assets/dalls-logo.png"
              alt="Dalls"
              draggable={false}
              className="w-full h-full object-cover rounded-full"
            />
            <span
              aria-hidden="true"
              className="w-4 h-4 rounded-full bg-dark-nav-bg text-dark-on-nav flex items-center justify-center absolute -bottom-1 -right-1 pointer-events-none"
            >
              <span className="material-symbols-outlined" style={{ fontSize: '10px' }}>
                mic
              </span>
            </span>
          </button>
          <span className={`font-label text-[11px] mt-0.5 ${isDark ? 'text-dark-on-nav' : 'text-light-on-nav'}`}>
            Dalls
          </span>
        </div>

        {/* Log Review Tab */}
        <button
          type="button"
          onClick={() => navigate('log-review')}
          aria-label="Log Review"
          aria-current={currentView === 'log-review' ? 'page' : undefined}
          className={`w-11 h-11 flex items-center justify-center rounded-full transition-all ${currentView === 'log-review' ? 'nav-active' : isDark ? 'text-dark-nav-muted hover:text-white' : 'text-light-nav-muted hover:text-white'
            }`}
        >
          <span className="material-symbols-outlined" style={{ fontSize: '22px' }} aria-hidden="true">
            history
          </span>
        </button>

        {/* Profile Tab */}
        <button
          type="button"
          onClick={() => navigate('profile')}
          aria-label="Profile"
          aria-current={currentView === 'profile' ? 'page' : undefined}
          className={`w-11 h-11 flex items-center justify-center rounded-full transition-all ${currentView === 'profile' ? 'nav-active' : isDark ? 'text-dark-nav-muted hover:text-white' : 'text-light-nav-muted hover:text-white'
            }`}
        >
          <span className="material-symbols-outlined" style={{ fontSize: '22px' }} aria-hidden="true">
            person
          </span>
        </button>
      </div>
    </nav>
  );
}
