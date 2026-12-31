import React, { Suspense, useEffect, useRef } from 'react';
import { MotionConfig } from 'framer-motion';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { useApp } from './context/AppContext';
import { API_BASE_URL } from './services/api';

import GlobalBottomNav, { MAIN_NAV_VIEWS } from './components/GlobalBottomNav';
import GlobalFab from './components/GlobalFab';
import GlobalToast from './components/GlobalToast';
import GlobalMenuSheet from './components/GlobalMenuSheet';
import GlobalSearchModal from './components/GlobalSearchModal';
import VoiceCaptureModal from './components/VoiceCaptureModal';
import AppLockGate from './components/AppLockGate';
import GlobalJarvisWake from './components/GlobalJarvisWake';

import { SCREEN_MAP, TodayDashboardScreen, LogInScreen } from './screens';

const PUBLIC_VIEWS = new Set([
  'splash', '01',
  'landing-slides', '02',
  'landing-final', '03',
  'signup', '04',
  'login', '05',
  'verify-code', '06',
  'forgot-password', '07',
  'new-password', '08',
]);

export default function App() {
  const app = useApp();
  const {
    currentView,
    navigate,
    goBack,
    theme,
    isAuthenticated,
    authChecked,
    tasksLoading,
    isMenuSheetOpen,
    closeMenuSheet,
    isVoiceModalOpen,
    openVoiceCapture,
    closeVoiceCapture,
    isSearchOpen,
    closeSearch,
    isOnline,
    pendingSyncCount,
  } = app || {};
  const initialHashHandledRef = useRef(false);

  // Silent backend /health warm-up ping on launch and resume (wakes sleeping hosts quietly)
  useEffect(() => {
    const healthUrl = `${API_BASE_URL.replace(/\/api\/v1\/?$/, '')}/health`;
    const ping = () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      fetch(healthUrl, { method: 'GET', cache: 'no-store' }).catch(() => {});
    };
    ping();
    const onVisible = () => {
      if (document.visibilityState === 'visible') ping();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  // Listen for Android Share-to-DALLS text handoff
  useEffect(() => {
    if (!app || !authChecked) return undefined;
    const consumeShare = () => {
      try {
        const shared = localStorage.getItem('dalls_shared_text');
        if (shared && isAuthenticated) {
          openVoiceCapture();
        }
      } catch {
        // ignore storage errors
      }
    };
    consumeShare();
    window.addEventListener('dalls:share', consumeShare);
    return () => window.removeEventListener('dalls:share', consumeShare);
  }, [app, authChecked, isAuthenticated, openVoiceCapture]);

  // Android hardware / gesture back button handler
  useEffect(() => {
    if (!app || !Capacitor.isNativePlatform()) return undefined;
    const listenerPromise = CapApp.addListener('backButton', () => {
      if (isSearchOpen) { closeSearch(); return; }
      if (isVoiceModalOpen) { closeVoiceCapture(); return; }
      if (isMenuSheetOpen) { closeMenuSheet(); return; }
      const roots = new Set(['today', 'login', 'landing-slides', 'splash']);
      if (roots.has(currentView)) {
        CapApp.exitApp();
      } else {
        goBack();
      }
    });
    return () => {
      listenerPromise.then((handle) => handle.remove()).catch(() => {});
    };
  }, [app, currentView, goBack, isMenuSheetOpen, closeMenuSheet, isVoiceModalOpen, closeVoiceCapture, isSearchOpen, closeSearch]);

  // Sync initial URL hash once auth state resolves
  useEffect(() => {
    if (!app || !authChecked || initialHashHandledRef.current) return;
    initialHashHandledRef.current = true;
    const rawHash = window.location.hash.replace('#', '');
    if (rawHash && SCREEN_MAP[rawHash]) {
      if (isAuthenticated || PUBLIC_VIEWS.has(rawHash)) {
        if (rawHash !== currentView) {
          navigate(rawHash, false);
        }
      } else {
        navigate('login', false);
      }
    }
  }, [app, authChecked, currentView, isAuthenticated, navigate]);

  // Auto-advance from splash screen after 2.2s when online and not syncing
  useEffect(() => {
    if (!app || !authChecked || tasksLoading) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    if (currentView === 'splash' || currentView === '01') {
      const timer = setTimeout(() => {
        navigate(isAuthenticated ? 'today' : 'landing-slides', false);
      }, 2200);
      return () => clearTimeout(timer);
    }
  }, [app, authChecked, tasksLoading, currentView, navigate, isAuthenticated]);

  // Protect authenticated routes when logged out
  useEffect(() => {
    if (!app || !authChecked) return;
    if (!isAuthenticated && !PUBLIC_VIEWS.has(currentView)) {
      navigate('login', false);
    }
  }, [app, authChecked, isAuthenticated, currentView, navigate]);

  // Listen to browser hash changes (hardware back button support)
  useEffect(() => {
    if (!app) return;
    const handleHash = () => {
      const hash = window.location.hash.replace('#', '');
      if (!hash) return;
      if (!SCREEN_MAP[hash]) {
        navigate(isAuthenticated ? 'today' : 'login', false);
        return;
      }
      if (!isAuthenticated && !PUBLIC_VIEWS.has(hash)) {
        navigate('login', false);
        return;
      }
      if (hash !== currentView) {
        navigate(hash, false);
      }
    };
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, [app, currentView, isAuthenticated, navigate]);

  if (!app) return null;

  const isPublic = PUBLIC_VIEWS.has(currentView);
  const ActiveScreen =
    !authChecked && !isPublic
      ? SCREEN_MAP.splash
      : SCREEN_MAP[currentView] || (isAuthenticated ? TodayDashboardScreen : LogInScreen);

  const showsBottomNav = MAIN_NAV_VIEWS.includes(currentView);

  return (
    <MotionConfig reducedMotion="user">
    <AppLockGate isAuthenticated={Boolean(isAuthenticated)} onForgotLogout={() => app?.logout?.()}>
    <div
      id="app"
      className={`w-full min-h-screen max-w-md mx-auto relative overflow-x-hidden flex flex-col justify-between selection:bg-yellow selection:text-black transition-colors duration-200 ${theme === 'dark' ? 'bg-[#0E0E0C] text-white' : 'bg-[#FAF5EA] text-[#14130F]'
        }`}
    >
      <main className={`w-full flex-1 ${showsBottomNav ? 'pb-24' : 'pb-0'}`}>
        {(!isOnline || pendingSyncCount > 0) && isAuthenticated && (
          <div
            role="status"
            className={`px-4 py-2 text-xs font-label font-bold flex items-center justify-center gap-2 ${
              !isOnline
                ? 'bg-[#FFD34D] text-[#14130F]'
                : 'bg-[#5B45E8] text-white'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              {!isOnline ? 'wifi_off' : 'sync'}
            </span>
            <span>
              {!isOnline
                ? `Offline mode · Showing cached data${pendingSyncCount > 0 ? ` (${pendingSyncCount} queued)` : ''}`
                : `Syncing ${pendingSyncCount} pending update${pendingSyncCount === 1 ? '' : 's'}...`}
            </span>
          </div>
        )}
        <Suspense fallback={
          <div className="w-full min-h-screen flex items-center justify-center">
            <span className="flex gap-1.5">
              <span className="dot-1 w-2 h-2 rounded-full bg-[#5B45E8] inline-block" />
              <span className="dot-2 w-2 h-2 rounded-full bg-[#5B45E8] inline-block" />
              <span className="dot-3 w-2 h-2 rounded-full bg-[#5B45E8] inline-block" />
            </span>
          </div>
        }>
          <ActiveScreen />
        </Suspense>
      </main>

      <GlobalFab />
      <GlobalBottomNav />
      <GlobalToast />
      <GlobalMenuSheet />
      <GlobalSearchModal />
      <VoiceCaptureModal />
      <GlobalJarvisWake />
    </div>
    </AppLockGate>
    </MotionConfig>
  );
}
