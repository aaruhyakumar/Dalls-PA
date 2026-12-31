import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../context/AppContext';
import { DepthBackground3D, Mascot3D, OrbitRings3D } from '../components/Motion3D';

export default function SplashScreen() {
  const { navigate, theme, isAuthenticated, tasksLoading } = useApp();
  const isDark = theme === 'dark';
  const [splashState, setSplashState] = useState(() =>
    typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'loading'
  );

  useEffect(() => {
    const onOnline = () => setSplashState(tasksLoading ? 'syncing' : 'loading');
    const onOffline = () => setSplashState('offline');
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [tasksLoading]);

  const effectiveState = tasksLoading ? 'syncing' : splashState;
  const continueView = isAuthenticated ? 'today' : 'landing-slides';

  return (
    <div className="app-screen w-full">
      <div className={isDark ? 'theme-variant-dark w-full' : 'theme-variant-light w-full'}>
        <div
          className={`min-h-[calc(100dvh-24px)] max-w-md mx-auto flex flex-col justify-between relative overflow-hidden px-page-margin pt-6 pb-12 ${
            isDark ? 'bg-dark-surface text-dark-on-surface' : 'bg-light-surface text-light-on-surface'
          }`}
        >
          <DepthBackground3D isDark={isDark} variant="splash" />

          <main className="relative z-10 flex flex-col items-center text-center gap-6 my-auto py-12">
            {/* 3D Orbital Mascot Stage */}
            <div className="relative w-56 h-56 flex items-center justify-center">
              <OrbitRings3D size={215} isDark={isDark} accent="#FFD34D" />
              <motion.button
                type="button"
                onClick={() => navigate(continueView)}
                aria-label="Continue to DALLS"
                initial={{ scale: 0.4, rotateY: -90, opacity: 0 }}
                animate={{ scale: 1, rotateY: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 170, damping: 14, mass: 0.9 }}
                whileTap={{ scale: 0.92 }}
                style={{
                  transformStyle: 'preserve-3d',
                  boxShadow: isDark
                    ? '0 22px 45px rgba(91, 69, 232, 0.42), inset 0 2px 6px rgba(255,255,255,0.18)'
                    : '0 20px 38px rgba(20, 19, 15, 0.18), inset 0 2px 8px rgba(255,255,255,0.7)',
                }}
                className={`relative z-10 w-32 h-32 rounded-full cursor-pointer border-2 flex items-center justify-center ${
                  isDark
                    ? 'bg-dark-surface-container-lowest/95 border-white/25'
                    : 'bg-light-surface-container-lowest border-light-on-surface'
                }`}
              >
                <Mascot3D size={84} withShadow={false} />
              </motion.button>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.22, type: 'spring', stiffness: 160, damping: 18 }}
              className="flex flex-col gap-1.5"
            >
              <h1
                className="font-headline text-display-xl tracking-tight"
                style={{
                  textShadow: isDark ? '0 6px 24px rgba(201, 190, 255, 0.32)' : '0 4px 12px rgba(91, 69, 232, 0.15)',
                }}
              >
                Dalls
              </h1>
              <p className={`font-body text-body-lg ${isDark ? 'text-dark-on-surface-variant' : 'text-light-on-surface-variant'}`}>
                Your PA. Your advisor.
              </p>
            </motion.div>
          </main>

          <motion.footer
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35, duration: 0.45 }}
            className="relative z-10 flex flex-col items-center gap-4"
          >
            {effectiveState === 'loading' && (
              <div id="state-loading" className="w-full flex flex-col items-center gap-3">
                <div className="flex items-center gap-2" aria-hidden="true">
                  <span className={`w-2.5 h-2.5 rounded-full bg-yellow ${isDark ? '' : 'border border-light-on-surface'} dot-1`} />
                  <span className={`w-2.5 h-2.5 rounded-full bg-yellow ${isDark ? '' : 'border border-light-on-surface'} dot-2`} />
                  <span className={`w-2.5 h-2.5 rounded-full bg-yellow ${isDark ? '' : 'border border-light-on-surface'} dot-3`} />
                </div>
                <p className="font-body text-body-md">Getting your day ready</p>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={() => navigate(continueView)}
                  className={`min-h-11 px-5 rounded-full inline-flex items-center gap-1.5 font-label text-label-md border ${
                    isDark
                      ? 'bg-[#1E1D1A] border-white/20 text-yellow'
                      : 'bg-white border-black/15 text-violet'
                  }`}
                >
                  <span>{isAuthenticated ? 'Go to Today' : 'Continue to intro'}</span>
                  <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">
                    arrow_forward
                  </span>
                </motion.button>
              </div>
            )}

            {effectiveState === 'syncing' && (
              <div id="state-syncing" className="w-full flex flex-col items-center gap-3">
                <div className={`w-48 h-2.5 rounded-full overflow-hidden ${isDark ? 'bg-dark-surface-container' : 'bg-light-surface-container'}`}>
                  <motion.div
                    initial={{ x: '-100%' }}
                    animate={{ x: '200%' }}
                    transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
                    className="w-1/2 h-full rounded-full bg-gradient-to-r from-[#5B45E8] via-[#FFD34D] to-[#B9E6B8]"
                  />
                </div>
                <p className="font-body text-body-md">Syncing your tasks</p>
              </div>
            )}

            {effectiveState === 'offline' && (
              <div
                id="state-offline"
                className={`w-full rounded-2xl border p-4 flex items-center justify-between gap-3 ${
                  isDark
                    ? 'bg-dark-surface-container-lowest border-dark-outline-variant'
                    : 'bg-light-surface-container-lowest border-light-outline-variant'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-full bg-sky text-on-sky flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">
                      cloud_off
                    </span>
                  </span>
                  <p className="font-body text-body-sm">You&apos;re offline. Check your connection to sync.</p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(continueView)}
                  className="min-h-11 px-4 rounded-full bg-yellow text-on-yellow font-label text-label-md shrink-0"
                >
                  Continue
                </button>
              </div>
            )}
          </motion.footer>
        </div>
      </div>
    </div>
  );
}
