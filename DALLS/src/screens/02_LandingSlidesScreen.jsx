import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../context/AppContext';
import { DepthBackground3D, Mascot3D, TiltCard3D, OrbitRings3D } from '../components/Motion3D';

const slideVariants = {
  enter: (direction) => ({
    opacity: 0,
    x: direction > 0 ? 60 : -60,
  }),
  center: {
    opacity: 1,
    x: 0,
    transition: { type: 'spring', stiffness: 240, damping: 26 },
  },
  exit: (direction) => ({
    opacity: 0,
    x: direction > 0 ? -60 : 60,
    transition: { duration: 0.18, ease: 'easeIn' },
  }),
};

export default function LandingSlidesScreen() {
  const { navigate, theme } = useApp();
  const isDark = theme === 'dark';
  const [[slideIndex, direction], setSlide] = useState([0, 1]);

  const goToSlide = (idx) => {
    if (idx === slideIndex) return;
    setSlide([idx, idx > slideIndex ? 1 : -1]);
  };

  const nextSlide = () => {
    if (slideIndex < 2) goToSlide(slideIndex + 1);
    else navigate('landing-final');
  };

  const prevSlide = () => {
    if (slideIndex > 0) goToSlide(slideIndex - 1);
  };

  return (
    <div className="app-screen w-full">
      <div className={isDark ? 'theme-variant-dark w-full' : 'theme-variant-light w-full'}>
        <div
          className={`min-h-[calc(100dvh-24px)] max-w-md mx-auto flex flex-col justify-between relative overflow-hidden px-page-margin pt-6 pb-12 ${
            isDark ? 'bg-dark-surface text-dark-on-surface' : 'bg-light-surface text-light-on-surface'
          }`}
        >
          <DepthBackground3D isDark={isDark} variant="splash" />

          <header className="relative z-10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {[0, 1, 2].map((idx) => (
                <motion.button
                  key={idx}
                  type="button"
                  id={`tab-${idx}`}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => goToSlide(idx)}
                  aria-label={`View slide ${idx + 1}`}
                  className={`w-11 h-11 rounded-full font-label text-label-sm flex items-center justify-center transition-colors ${
                    slideIndex === idx
                      ? 'bg-yellow text-on-yellow shadow-md'
                      : isDark
                      ? 'bg-dark-surface-container-lowest border border-dark-outline-variant text-dark-on-surface'
                      : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface'
                  }`}
                >
                  {idx + 1}
                </motion.button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => navigate('landing-final')}
              className={`min-h-11 px-4 inline-flex items-center font-label text-label-md ${
                isDark ? 'text-dark-on-surface-variant' : 'text-light-on-surface-variant'
              }`}
            >
              Skip
            </button>
          </header>

          <main className="relative z-10 my-auto py-4">
            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={slideIndex}
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.2}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -55) nextSlide();
                  else if (info.offset.x > 55) prevSlide();
                }}
                className="touch-pan-y cursor-grab active:cursor-grabbing"
              >
                {slideIndex === 0 && (
                  <section id="slide-0" className="flex flex-col gap-6">
                    <TiltCard3D
                      className={`rounded-3xl bg-gradient-to-br from-[#FF9C6D] via-[#F2784B] to-[#DE5A2C] text-on-orange p-6 h-72 flex items-center justify-center border-2 ${
                        isDark ? 'border-white/25' : 'border-light-on-surface'
                      }`}
                      style={{
                        boxShadow: '0 26px 50px -12px rgba(242, 120, 75, 0.55)',
                      }}
                    >
                      <OrbitRings3D size={210} isDark={false} accent="#FFD34D" />

                      {/* Floating 3D question mark sphere */}
                      <motion.div
                        aria-hidden="true"
                        animate={{ y: [0, -10, 0], rotateZ: [-8, 8, -8] }}
                        transition={{ duration: 3.1, repeat: Infinity, ease: 'easeInOut' }}
                        style={{ transform: 'translateZ(56px)' }}
                        className="absolute top-6 right-6 w-12 h-12 rounded-full bg-white text-[#14130F] border-2 border-[#14130F] flex items-center justify-center font-headline font-extrabold text-2xl shadow-xl"
                      >
                        ?
                      </motion.div>

                      {/* Depth-elevated mascot core */}
                      <div
                        style={{ transform: 'translateZ(42px)' }}
                        className="w-40 h-40 rounded-full bg-gradient-to-br from-[#FFF3A8] via-[#FFD34D] to-[#F3B519] border-2 border-light-on-surface flex items-center justify-center shadow-2xl"
                      >
                        <Mascot3D size={92} withShadow />
                      </div>

                      <motion.span
                        animate={{ y: [0, -5, 0] }}
                        transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
                        style={{ transform: 'translateZ(60px)' }}
                        className={`px-3.5 py-1.5 rounded-full font-label text-label-sm absolute top-5 left-5 shadow-lg ${
                          isDark ? 'bg-dark-surface text-dark-on-surface' : 'bg-light-primary text-light-on-primary'
                        }`}
                      >
                        REMEMBER
                      </motion.span>

                      <motion.span
                        animate={{ y: [0, 6, 0], rotateZ: [2, -2, 2] }}
                        transition={{ duration: 4.1, repeat: Infinity, ease: 'easeInOut' }}
                        style={{ transform: 'translateZ(68px)' }}
                        className={`px-3.5 py-1.5 rounded-full border-2 font-label text-label-sm absolute bottom-5 right-5 shadow-xl ${
                          isDark
                            ? 'bg-dark-surface-container-lowest text-dark-on-surface border-white/25'
                            : 'bg-light-surface-container-lowest text-light-on-surface border-light-on-surface'
                        }`}
                      >
                        Lab record @ 6
                      </motion.span>
                    </TiltCard3D>

                    <div className="flex flex-col gap-2">
                      <h1 className="font-headline text-display-lg text-balance">Forgetting things?</h1>
                      <p className={`font-body text-body-lg ${isDark ? 'text-dark-on-surface-variant' : 'text-light-on-surface-variant'}`}>
                        Tell Dalls once. It remembers.
                      </p>
                    </div>
                  </section>
                )}

                {slideIndex === 1 && (
                  <section id="slide-1" className="flex flex-col gap-6">
                    <TiltCard3D
                      className={`rounded-3xl bg-gradient-to-br from-[#DED6FF] via-[#C9BEFF] to-[#8F7BF5] text-on-lilac p-6 h-72 flex flex-col justify-between border-2 ${
                        isDark ? 'border-white/25' : 'border-light-on-surface'
                      }`}
                      style={{
                        boxShadow: '0 26px 50px -12px rgba(91, 69, 232, 0.52)',
                      }}
                    >
                      <div className="flex items-center justify-between" style={{ transform: 'translateZ(48px)' }}>
                        <span
                          className={`px-3.5 py-1.5 rounded-full font-label text-label-sm shadow-lg ${
                            isDark ? 'bg-dark-surface text-dark-on-surface' : 'bg-light-primary text-light-on-primary'
                          }`}
                        >
                          VOICE FIRST
                        </span>
                        <motion.span
                          animate={{ scale: [1, 1.12, 1], boxShadow: ['0 0 0 0 rgba(255,211,77,0.6)', '0 0 0 14px rgba(255,211,77,0)', '0 0 0 0 rgba(255,211,77,0)'] }}
                          transition={{ duration: 2.2, repeat: Infinity }}
                          className="w-12 h-12 rounded-full bg-yellow text-on-yellow border-2 border-light-on-surface flex items-center justify-center shadow-xl"
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: '22px' }} aria-hidden="true">
                            mic
                          </span>
                        </motion.span>
                      </div>

                      <motion.div
                        animate={{ y: [0, -6, 0] }}
                        transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
                        style={{ transform: 'translateZ(62px)' }}
                        className={`rounded-2xl border-2 p-4 flex flex-col gap-3 shadow-2xl ${
                          isDark
                            ? 'bg-dark-surface-container-lowest border-white/20 text-dark-on-surface'
                            : 'bg-light-surface-container-lowest border-light-on-surface text-light-on-surface'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 h-8" aria-hidden="true">
                          {[12, 28, 18, 30, 10, 24, 16, 26, 14].map((h, i) => (
                            <motion.span
                              key={i}
                              animate={{ height: [h * 0.45, h, h * 0.5] }}
                              transition={{ duration: 0.9 + (i % 3) * 0.2, repeat: Infinity, repeatType: 'mirror', delay: i * 0.08 }}
                              className={`w-1.5 rounded-full ${isDark ? 'bg-yellow' : 'bg-violet'}`}
                            />
                          ))}
                        </div>
                        <p className={`font-body text-body-md font-semibold ${isDark ? 'text-dark-on-surface' : 'text-light-on-surface'}`}>
                          &quot;Repu sponsor ki 4 ki call cheyyali, add chey.&quot;
                        </p>
                      </motion.div>
                    </TiltCard3D>

                    <div className="flex flex-col gap-2">
                      <h1 className="font-headline text-display-lg text-balance">Just talk.</h1>
                      <p className={`font-body text-body-lg ${isDark ? 'text-dark-on-surface-variant' : 'text-light-on-surface-variant'}`}>
                        Add, finish and plan tasks by voice.
                      </p>
                    </div>
                  </section>
                )}

                {slideIndex === 2 && (
                  <section id="slide-2" className="flex flex-col gap-6">
                    <TiltCard3D
                      className={`rounded-3xl bg-gradient-to-br from-[#FFF099] via-[#FFD34D] to-[#F2B31B] text-on-yellow p-6 h-72 flex items-center justify-between gap-4 border-2 ${
                        isDark ? 'border-white/25' : 'border-light-on-surface'
                      }`}
                      style={{
                        boxShadow: '0 26px 50px -12px rgba(255, 211, 77, 0.48)',
                      }}
                    >
                      <div style={{ transform: 'translateZ(46px)' }} className="shrink-0">
                        <Mascot3D size={92} withShadow />
                      </div>

                      <div className="flex-1 flex flex-col gap-3" style={{ transform: 'translateZ(62px)' }}>
                        <motion.div
                          animate={{ y: [0, -5, 0], rotateZ: [-1.5, 0.5, -1.5] }}
                          transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
                          className={`rounded-2xl border-2 p-3 flex items-center gap-2.5 shadow-xl ${
                            isDark
                              ? 'bg-dark-surface-container-lowest border-white/20 text-dark-on-surface'
                              : 'bg-light-surface-container-lowest border-light-on-surface text-light-on-surface'
                          }`}
                        >
                          <span className="w-6 h-6 rounded-full bg-green text-on-green flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined" style={{ fontSize: '14px' }} aria-hidden="true">check</span>
                          </span>
                          <span className="font-label text-label-sm">Lab record</span>
                        </motion.div>

                        <motion.div
                          animate={{ y: [0, 5, 0], rotateZ: [1.5, -1, 1.5] }}
                          transition={{ duration: 3.9, repeat: Infinity, ease: 'easeInOut', delay: 0.3 }}
                          className={`rounded-2xl border-2 p-3 flex items-center gap-2.5 shadow-xl ${
                            isDark
                              ? 'bg-dark-surface-container-lowest border-white/20 text-dark-on-surface'
                              : 'bg-light-surface-container-lowest border-light-on-surface text-light-on-surface'
                          }`}
                        >
                          <span className="w-6 h-6 rounded-full bg-orange text-on-orange flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined" style={{ fontSize: '14px' }} aria-hidden="true">priority_high</span>
                          </span>
                          <span className="font-label text-label-sm">Drop hackathon?</span>
                        </motion.div>
                      </div>
                    </TiltCard3D>

                    <div className="flex flex-col gap-2">
                      <h1 className="font-headline text-display-lg text-balance">It pushes you. It thinks with you.</h1>
                      <p className={`font-body text-body-lg ${isDark ? 'text-dark-on-surface-variant' : 'text-light-on-surface-variant'}`}>
                        Gentle first, firm when it matters.
                      </p>
                    </div>
                  </section>
                )}
              </motion.div>
            </AnimatePresence>
          </main>

          <footer className="relative z-10 flex items-center justify-between gap-3">
            {slideIndex > 0 ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={prevSlide}
                aria-label="Previous slide"
                className={`w-12 h-12 rounded-full border flex items-center justify-center shrink-0 ${
                  isDark
                    ? 'bg-dark-surface-container-lowest border-dark-outline-variant text-dark-on-surface'
                    : 'bg-light-surface-container-lowest border-light-on-surface text-light-on-surface'
                }`}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '22px' }} aria-hidden="true">
                  arrow_back
                </span>
              </motion.button>
            ) : (
              <div className="w-12 shrink-0" />
            )}

            <div className="flex items-center gap-2" aria-label="Slide progress">
              {[0, 1, 2].map((idx) => (
                <button
                  key={idx}
                  id={`dot-${idx}`}
                  type="button"
                  onClick={() => goToSlide(idx)}
                  aria-label={`Go to slide ${idx + 1}`}
                  className="min-h-11 px-1 flex items-center justify-center"
                >
                  <span
                    className={`h-2.5 rounded-full transition-all duration-300 ${
                      slideIndex === idx
                        ? `w-7 ${isDark ? 'bg-yellow' : 'bg-light-primary'}`
                        : `w-2.5 ${isDark ? 'bg-dark-outline-variant' : 'bg-light-outline-variant'}`
                    }`}
                  />
                </button>
              ))}
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              whileHover={{ scale: 1.05 }}
              onClick={nextSlide}
              aria-label={slideIndex < 2 ? 'Next slide' : 'Continue to start'}
              style={{ boxShadow: '0 10px 24px rgba(255, 211, 77, 0.35)' }}
              className={`w-14 h-14 rounded-full bg-yellow text-on-yellow flex items-center justify-center ${
                isDark ? '' : 'border-2 border-light-on-surface'
              }`}
            >
              <span className="material-symbols-outlined" style={{ fontSize: '24px' }} aria-hidden="true">
                arrow_forward
              </span>
            </motion.button>
          </footer>
        </div>
      </div>
    </div>
  );
}
