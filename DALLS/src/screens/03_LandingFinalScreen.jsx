import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../context/AppContext';
import { DepthBackground3D, Mascot3D, OrbitRings3D, TiltCard3D } from '../components/Motion3D';

function SlideToStart({ isDark, onComplete }) {
  const trackRef = useRef(null);
  const knobRef = useRef(null);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startXRef = useRef(0);
  const maxDragRef = useRef(0);
  const movedRef = useRef(false);

  const getMaxDrag = () => {
    const trackW = trackRef.current?.clientWidth || 0;
    const knobW = knobRef.current?.offsetWidth || 0;
    return Math.max(0, trackW - knobW - 12);
  };

  const handlePointerDown = (e) => {
    e.preventDefault();
    maxDragRef.current = getMaxDrag();
    startXRef.current = e.clientX - dragX;
    movedRef.current = false;
    setIsDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (!isDragging) return;
    const raw = e.clientX - startXRef.current;
    if (Math.abs(raw) > 4) movedRef.current = true;
    const clamped = Math.max(0, Math.min(raw, maxDragRef.current));
    setDragX(clamped);
  };

  const finishDrag = () => {
    if (!isDragging) return;
    setIsDragging(false);
    const maxDrag = maxDragRef.current || getMaxDrag();
    if (maxDrag > 0 && dragX >= maxDrag * 0.6) {
      setDragX(maxDrag);
      onComplete();
    } else if (!movedRef.current) {
      setDragX(maxDrag);
      onComplete();
    } else {
      setDragX(0);
    }
  };

  const progress = maxDragRef.current > 0 ? dragX / maxDragRef.current : 0;

  return (
    <div
      ref={trackRef}
      role="button"
      tabIndex={0}
      aria-label="Slide to start"
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onComplete();
        }
      }}
      style={{
        boxShadow: isDark
          ? '0 14px 30px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.1)'
          : '0 12px 24px rgba(20,19,15,0.2)',
      }}
      className={`w-full min-h-14 rounded-full p-1.5 flex items-center justify-between relative overflow-hidden select-none touch-none ${
        isDark
          ? 'bg-dark-surface-container-lowest border border-white/20'
          : 'bg-light-primary'
      }`}
    >
      <div
        ref={knobRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        style={{
          transform: `translateX(${dragX}px)`,
          transition: isDragging ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
          boxShadow: '0 6px 18px rgba(255, 211, 77, 0.45)',
        }}
        className="h-12 px-5 rounded-full bg-gradient-to-r from-[#FFE57F] to-[#FFD34D] text-on-yellow font-label text-label-lg inline-flex items-center gap-2 cursor-grab active:cursor-grabbing z-10 shrink-0"
      >
        <span>Get started</span>
        <motion.span
          animate={{ x: [0, 4, 0] }}
          transition={{ duration: 1.3, repeat: Infinity, ease: 'easeInOut' }}
          className="font-mono text-mono-sm"
        >
          &gt;&gt;&gt;
        </motion.span>
      </div>
      <span
        style={{ opacity: Math.max(0.15, 1 - progress * 1.4) }}
        className={`pr-4 font-label text-label-sm uppercase pointer-events-none transition-opacity ${
          isDark ? 'text-dark-nav-muted' : 'text-light-nav-muted'
        }`}
      >
        SLIDE TO START
      </span>
    </div>
  );
}

export default function LandingFinalScreen() {
  const { navigate, goBack, theme } = useApp();
  const isDark = theme === 'dark';

  return (
    <div className="app-screen w-full">
      <div className={isDark ? 'theme-variant-dark w-full' : 'theme-variant-light w-full'}>
        <div
          className={`min-h-[calc(100dvh-24px)] max-w-md mx-auto flex flex-col justify-between relative overflow-hidden px-page-margin pt-6 pb-12 ${
            isDark ? 'bg-dark-surface' : 'bg-light-surface'
          }`}
        >
          <DepthBackground3D isDark={isDark} variant="splash" />

          <header className="relative z-10 flex items-center justify-between">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              aria-label="Go back"
              onClick={goBack}
              className={`w-11 h-11 rounded-full border flex items-center justify-center ${
                isDark
                  ? 'bg-dark-surface-container-lowest border-white/20 text-dark-on-surface'
                  : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface'
              }`}
            >
              <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">
                arrow_back
              </span>
            </motion.button>
            <span
              className={`px-3.5 py-1 rounded-full font-label text-label-sm uppercase ${
                isDark
                  ? 'bg-dark-surface-container-lowest border border-white/20 text-dark-on-surface'
                  : 'bg-light-surface-container-low border border-black/10 text-light-on-surface'
              }`}
            >
              DALLS PA
            </span>
          </header>

          <main className="relative z-10 my-auto py-6 flex flex-col gap-6">
            {/* 3D Floating Hero Showcase */}
            <TiltCard3D
              className={`rounded-3xl p-6 border-2 flex flex-col items-center justify-center h-60 overflow-hidden ${
                isDark
                  ? 'bg-gradient-to-br from-[#2B254B]/90 via-[#1E1D1A]/90 to-[#14130F]/95 border-white/20'
                  : 'bg-gradient-to-br from-[#ECE6FF] via-[#FFF6DC] to-[#E6FDE4] border-light-on-surface'
              }`}
              style={{
                boxShadow: isDark
                  ? '0 26px 50px -10px rgba(91, 69, 232, 0.45)'
                  : '0 22px 44px -10px rgba(20, 19, 15, 0.2)',
              }}
            >
              <OrbitRings3D size={200} isDark={isDark} accent="#FFD34D" />
              <div style={{ transform: 'translateZ(50px)' }}>
                <Mascot3D size={92} withShadow />
              </div>

              <motion.span
                initial={{ opacity: 0, scale: 0.7, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: [0, -5, 0] }}
                transition={{ y: { duration: 3.4, repeat: Infinity, ease: 'easeInOut' }, default: { delay: 0.15 } }}
                style={{ transform: 'translateZ(68px)' }}
                className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-green text-on-green font-label text-label-sm border border-[#14130F]/40 shadow-lg"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">mic</span>
                <span>Voice PA</span>
              </motion.span>

              <motion.span
                initial={{ opacity: 0, scale: 0.7, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: [0, 6, 0] }}
                transition={{ y: { duration: 4.0, repeat: Infinity, ease: 'easeInOut', delay: 0.2 }, default: { delay: 0.25 } }}
                style={{ transform: 'translateZ(68px)' }}
                className="absolute top-4 right-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-lilac text-on-lilac font-label text-label-sm border border-[#14130F]/40 shadow-lg"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">psychology</span>
                <span>Advisor</span>
              </motion.span>

              <motion.span
                initial={{ opacity: 0, scale: 0.7, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: [0, -4, 0] }}
                transition={{ y: { duration: 3.7, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }, default: { delay: 0.35 } }}
                style={{ transform: 'translateZ(72px)' }}
                className="absolute bottom-4 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-yellow text-on-yellow font-label text-label-sm border border-[#14130F]/40 shadow-lg"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">schedule</span>
                <span>Timetable &amp; Focus</span>
              </motion.span>
            </TiltCard3D>

            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.18, type: 'spring', stiffness: 160, damping: 18 }}
              className="flex flex-col gap-2"
            >
              <h1
                className={`font-headline text-display-xl text-balance ${
                  isDark ? 'text-dark-on-surface' : 'text-light-on-surface'
                }`}
              >
                Forget less. Finish more.
              </h1>
              <p
                className={`font-body text-body-lg ${
                  isDark ? 'text-dark-on-surface-variant' : 'text-light-on-surface-variant'
                }`}
              >
                Simple on the surface, sharp underneath. Built for students, builders, and busy days.
              </p>
            </motion.div>
          </main>

          <motion.footer
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.4 }}
            className="relative z-10 flex flex-col items-center gap-4"
          >
            <SlideToStart isDark={isDark} onComplete={() => navigate('signup')} />

            <a
              href="#"
              onClick={(e) => {
                e.preventDefault();
                navigate('login');
              }}
              className={`min-h-11 inline-flex items-center font-body text-body-md ${
                isDark ? 'text-dark-on-surface' : 'text-light-on-surface'
              }`}
            >
              Already have an account?{' '}
              <span
                className={`font-label text-label-lg ml-1.5 ${isDark ? 'text-yellow' : 'text-violet'}`}
              >
                Log in
              </span>
            </a>

            <p
              className={`font-body text-body-sm ${
                isDark ? 'text-dark-on-surface-variant' : 'text-light-on-surface-variant'
              }`}
            >
              Works offline. Private by default.
            </p>
          </motion.footer>
        </div>
      </div>
    </div>
  );
}
