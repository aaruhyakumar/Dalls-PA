import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../context/AppContext';
import { validateEmail, validatePassword, sanitizeName } from '../services/validation';
import { DepthBackground3D, Mascot3D, OrbitRings3D, TiltCard3D } from '../components/Motion3D';

export default function SignUpScreen() {
  const { navigate, goBack, theme, register, authLoading, showToast } = useApp();
  const isDark = theme === 'dark';
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!fullName.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    const sanitizedName = sanitizeName(fullName.trim());
    if (!sanitizedName) {
      setErrorMsg('Invalid name format.');
      return;
    }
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
      setErrorMsg('Please enter a password.');
      return;
    }
    if (!validatePassword(password)) {
      setErrorMsg('Password must be at least 8 characters with uppercase, lowercase, and numbers.');
      return;
    }
    if (!termsAccepted) {
      setErrorMsg('Please accept the Terms & Privacy Policy.');
      return;
    }

    try {
      await register({
        fullName: sanitizedName,
        email: validatedEmail,
        password,
      });
      showToast('Account created!');
      navigate('welcome-permissions');
    } catch (err) {
      if (err.code === 'USER_EXISTS' || err.status === 409) {
        setErrorMsg('An account with this email already exists. Try logging in instead.');
      } else {
        setErrorMsg(err.message || 'Could not create account');
      }
    }
  };

  return (
    <div className="app-screen w-full">
      <div className={isDark ? 'theme-variant-dark w-full' : 'theme-variant-light w-full'}>
        <div
          className={`min-h-[calc(100dvh-24px)] max-w-md mx-auto flex flex-col relative overflow-hidden px-page-margin pt-4 pb-12 gap-3 ${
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
              NEW ACCOUNT
            </span>
          </header>

          <div className="relative z-10 flex flex-col items-center text-center">
            <div className="relative w-36 h-24 flex items-center justify-center">
              <OrbitRings3D size={126} isDark={isDark} accent="#FFD34D" />
              <div className="relative z-10">
                <Mascot3D size={60} withShadow={false} />
              </div>
            </div>
            <h1 className={`font-headline text-headline-lg ${isDark ? 'text-dark-on-surface' : 'text-light-on-surface'}`}>
              Create your account
            </h1>
            <p className={`font-body text-body-sm mt-0.5 ${isDark ? 'text-dark-on-surface-variant' : 'text-light-on-surface-variant'}`}>
              Start with voice tasks, timetable, and calm nudges.
            </p>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08, type: 'spring', stiffness: 180, damping: 20 }}
            className="relative z-10"
          >
            <TiltCard3D
              maxTilt={5}
              idleFloat={false}
              className={`rounded-3xl border-2 p-5 ${
                isDark ? 'bg-[#1E1D1A] border-white/15' : 'bg-white border-light-on-surface/85'
              }`}
              style={{
                boxShadow: isDark
                  ? '0 24px 48px -12px rgba(0,0,0,0.65), 0 0 0 1px rgba(201,190,255,0.08)'
                  : '0 22px 42px -12px rgba(20,19,15,0.22)',
              }}
            >
              <form onSubmit={handleSubmit} className="flex flex-col gap-3">
                <label className="flex flex-col gap-1">
                  <span className={`font-label text-label-md ${isDark ? 'text-dark-on-surface' : 'text-light-on-surface'}`}>
                    Full name
                  </span>
                  <input
                    id="fullName"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your name"
                    className={`min-h-12 px-4 rounded-xl border font-body text-body-md focus:ring-0 ${
                      isDark
                        ? 'bg-[#0E0E0C]/90 border-dark-outline-variant text-dark-on-surface focus:border-[#C9BEFF]'
                        : 'bg-[#FAF5EA] border-light-outline-variant text-light-on-surface focus:border-[#5B45E8]'
                    }`}
                  />
                </label>

                <label htmlFor="signup-email" className="flex flex-col gap-1">
                  <span className={`font-label text-label-md ${isDark ? 'text-dark-on-surface' : 'text-light-on-surface'}`}>
                    Email
                  </span>
                  <input
                    id="signup-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className={`min-h-12 px-4 rounded-xl border font-body text-body-md focus:ring-0 ${
                      isDark
                        ? 'bg-[#0E0E0C]/90 border-dark-outline-variant text-dark-on-surface focus:border-[#C9BEFF]'
                        : 'bg-[#FAF5EA] border-light-outline-variant text-light-on-surface focus:border-[#5B45E8]'
                    }`}
                  />
                </label>

                <div className="flex flex-col gap-1">
                  <label htmlFor="password" className={`font-label text-label-md ${isDark ? 'text-dark-on-surface' : 'text-light-on-surface'}`}>
                    Password
                  </label>
                  <div className="relative flex items-center">
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Create a strong password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className={`w-full min-h-12 pl-4 pr-12 rounded-xl border font-body text-body-md focus:ring-0 ${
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
                  <div className="grid grid-cols-3 gap-1.5 mt-1" aria-label="Password strength">
                    <span className={`h-1.5 rounded-full transition-colors ${password.length >= 8 ? 'bg-green' : 'bg-gray-500/30'}`} />
                    <span className={`h-1.5 rounded-full transition-colors ${/[A-Z]/.test(password) && /[a-z]/.test(password) ? 'bg-green' : 'bg-gray-500/30'}`} />
                    <span className={`h-1.5 rounded-full transition-colors ${validatePassword(password) ? 'bg-green' : 'bg-gray-500/30'}`} />
                  </div>
                  <p className={`font-body text-[11px] ${isDark ? 'text-dark-on-surface-variant' : 'text-light-on-surface-variant'}`}>
                    Use 8+ chars with uppercase, lowercase, and a number.
                  </p>
                </div>

                {errorMsg && (
                  <motion.div
                    role="alert"
                    initial={{ x: -6, opacity: 0 }}
                    animate={{ x: [0, -5, 5, 0], opacity: 1 }}
                    transition={{ duration: 0.3 }}
                    className="px-3 py-2 rounded-xl bg-orange text-on-orange font-label text-label-sm flex flex-col gap-1"
                  >
                    <span>{errorMsg}</span>
                    {(errorMsg.includes('already exists') || errorMsg.includes('log in')) && (
                      <button type="button" onClick={() => navigate('login')} className="underline font-bold text-left">
                        Go to Log In →
                      </button>
                    )}
                  </motion.div>
                )}

                <label className="flex items-center gap-3 min-h-11 cursor-pointer">
                  <input
                    id="terms"
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                    className="w-5 h-5 rounded accent-[#FFD34D] border border-dark-outline bg-dark-surface-container-lowest focus:ring-0"
                    style={{ colorScheme: isDark ? 'dark' : 'light' }}
                  />
                  <span className={`font-body text-body-sm ${isDark ? 'text-dark-on-surface-variant' : 'text-light-on-surface-variant'}`}>
                    I agree to the Terms &amp; Privacy Policy
                  </span>
                </label>

                <motion.button
                  id="submit-btn"
                  type="submit"
                  disabled={authLoading}
                  whileTap={{ scale: 0.96 }}
                  style={{ boxShadow: '0 10px 26px rgba(255, 211, 77, 0.36)' }}
                  className="min-h-12 w-full rounded-full bg-gradient-to-r from-[#FFE57F] to-[#FFD34D] text-on-yellow font-label text-label-lg flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  <span>{authLoading ? 'Creating account...' : 'Create account'}</span>
                  {!authLoading && <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>}
                </motion.button>
              </form>
            </TiltCard3D>
          </motion.div>

          <p className={`relative z-10 text-center font-body text-body-md mt-5 mb-2 ${isDark ? 'text-dark-on-surface-variant' : 'text-light-on-surface-variant'}`}>
            Already have an account?{' '}
            <button type="button" onClick={() => navigate('login')} className={`font-label text-label-lg ml-1 ${isDark ? 'text-yellow' : 'text-violet'}`}>
              Log in
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
