import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../context/AppContext';
import { validateEmail } from '../services/validation';
import { DepthBackground3D, Mascot3D, OrbitRings3D, TiltCard3D } from '../components/Motion3D';

export default function LogInScreen() {
  const { navigate, goBack, theme, login, authLoading, showToast } = useApp();
  const isDark = theme === 'dark';
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!email.trim()) {
      setErrorMsg('Please enter your email address.');
      return;
    }
    const validatedEmail = validateEmail(email.trim());
    if (!validatedEmail) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    try {
      await login(validatedEmail, password);
      showToast('Welcome back!');
      navigate('today');
    } catch (err) {
      setErrorMsg(err.message || 'Invalid email or password');
    }
  };

  return (
    <div className="app-screen w-full">
      <div className={isDark ? 'theme-variant-dark w-full' : 'theme-variant-light w-full'}>
        <div
          className={`min-h-[calc(100dvh-24px)] max-w-md mx-auto flex flex-col relative overflow-hidden px-page-margin pt-4 pb-12 gap-4 ${
            isDark ? 'bg-dark-surface' : 'bg-light-surface'
          }`}
        >
          <DepthBackground3D isDark={isDark} variant="login" />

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
              className={`px-3 py-1 rounded-full font-label text-label-sm uppercase ${
                isDark
                  ? 'bg-dark-surface-container-lowest border border-white/20 text-[#C9BEFF]'
                  : 'bg-white border border-black/10 text-[#5B45E8]'
              }`}
            >
              SIGN IN
            </span>
          </header>

          {/* 3D Mascot Welcome Hero */}
          <div className="relative z-10 flex flex-col items-center text-center pt-1 pb-1">
            <div className="relative w-44 h-36 flex items-center justify-center mb-1">
              <OrbitRings3D size={156} isDark={isDark} accent="#B9E6B8" />
              <div className="relative z-10">
                <Mascot3D size={78} withShadow />
              </div>
            </div>
            <h1
              className={`font-headline text-headline-lg ${isDark ? 'text-dark-on-surface' : 'text-light-on-surface'}`}
            >
              Welcome back
            </h1>
            <p
              className={`font-body text-body-md mt-0.5 ${
                isDark ? 'text-dark-on-surface-variant' : 'text-light-on-surface-variant'
              }`}
            >
              Pick up right where you left off today.
            </p>
          </div>

          {/* 3D Form Card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, type: 'spring', stiffness: 180, damping: 20 }}
            className="relative z-10"
          >
            <TiltCard3D
              maxTilt={6}
              idleFloat={false}
              className={`rounded-3xl border-2 p-5 ${
                isDark
                  ? 'bg-[#1E1D1A] border-white/15'
                  : 'bg-white border-light-on-surface/85'
              }`}
              style={{
                boxShadow: isDark
                  ? '0 24px 48px -12px rgba(0,0,0,0.65), 0 0 0 1px rgba(201,190,255,0.08)'
                  : '0 22px 42px -12px rgba(20,19,15,0.22)',
              }}
            >
              <form
                onSubmit={handleSubmit}
                className="flex flex-col gap-3.5"
                style={{ transform: 'translateZ(20px)' }}
              >
                <label htmlFor="login-email" className="flex flex-col gap-1.5">
                  <span
                    className={`font-label text-label-md ${isDark ? 'text-dark-on-surface' : 'text-light-on-surface'}`}
                  >
                    Email
                  </span>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                    className={`min-h-12 px-4 rounded-xl border font-body text-body-md focus:ring-0 transition-shadow focus:shadow-[0_0_0_3px_rgba(91,69,232,0.3)] ${
                      isDark
                        ? 'bg-[#0E0E0C]/90 border-dark-outline-variant text-dark-on-surface focus:border-[#C9BEFF]'
                        : 'bg-[#FAF5EA] border-light-outline-variant text-light-on-surface focus:border-[#5B45E8]'
                    }`}
                  />
                </label>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="login-pass"
                    className={`font-label text-label-md ${isDark ? 'text-dark-on-surface' : 'text-light-on-surface'}`}
                  >
                    Password
                  </label>
                  <div className="relative flex items-center">
                    <input
                      id="login-pass"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      required
                      className={`w-full min-h-12 pl-4 pr-12 rounded-xl border font-body text-body-md focus:ring-0 transition-shadow focus:shadow-[0_0_0_3px_rgba(91,69,232,0.3)] ${
                        isDark
                          ? 'bg-[#0E0E0C]/90 border-dark-outline-variant text-dark-on-surface focus:border-[#C9BEFF]'
                          : 'bg-[#FAF5EA] border-light-outline-variant text-light-on-surface focus:border-[#5B45E8]'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label="Show or hide password"
                      className={`w-11 h-11 absolute right-1 flex items-center justify-center ${
                        isDark ? 'text-dark-on-surface-variant' : 'text-light-on-surface-variant'
                      }`}
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">
                        {showPassword ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                </div>

                {errorMsg && (
                  <motion.p
                    role="alert"
                    initial={{ x: -8, opacity: 0 }}
                    animate={{ x: [0, -6, 6, -3, 0], opacity: 1 }}
                    transition={{ duration: 0.35 }}
                    className="px-3.5 py-2.5 rounded-xl bg-orange text-on-orange font-label text-label-sm"
                  >
                    {errorMsg}
                  </motion.p>
                )}

                <motion.button
                  type="submit"
                  disabled={authLoading}
                  whileTap={{ scale: 0.96 }}
                  whileHover={{ scale: 1.01 }}
                  style={{ boxShadow: '0 10px 26px rgba(255, 211, 77, 0.38)' }}
                  className="min-h-12 w-full rounded-full bg-gradient-to-r from-[#FFE57F] to-[#FFD34D] text-on-yellow font-label text-label-lg mt-2 flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <span>{authLoading ? 'Logging in...' : 'Log in'}</span>
                  {!authLoading && (
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
                  )}
                </motion.button>
              </form>
            </TiltCard3D>
          </motion.div>

          <p
            className={`relative z-10 text-center font-body text-body-md mt-6 mb-2 ${
              isDark ? 'text-dark-on-surface-variant' : 'text-light-on-surface-variant'
            }`}
          >
            New here?{' '}
            <button
              type="button"
              onClick={() => navigate('signup')}
              className={`font-label text-label-lg ml-1 ${isDark ? 'text-yellow' : 'text-violet'}`}
            >
              Create account
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
