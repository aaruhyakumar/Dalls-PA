import React, { useEffect, useRef, useState } from 'react';
import { isAppLockEnabled, verifyAppLockPin, clearAppLockPin } from '../utils/appLock';
import { hapticLight, hapticSuccess, hapticWarning } from '../utils/haptics';

const BACKGROUND_LOCK_MS = 60 * 1000;

export default function AppLockGate({ isAuthenticated, onForgotLogout, children }) {
  const [locked, setLocked] = useState(() => isAuthenticated && isAppLockEnabled());
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const hiddenAtRef = useRef(null);

  useEffect(() => {
    if (!isAuthenticated || !isAppLockEnabled()) {
      setLocked(false);
      setPin('');
      setError('');
      return undefined;
    }

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now();
      } else if (document.visibilityState === 'visible' && hiddenAtRef.current) {
        if (Date.now() - hiddenAtRef.current >= BACKGROUND_LOCK_MS && isAppLockEnabled()) {
          setLocked(true);
          setPin('');
          setError('');
        }
        hiddenAtRef.current = null;
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [isAuthenticated]);

  const handleDigit = async (digit) => {
    if (pin.length >= 4) return;
    hapticLight();
    const next = `${pin}${digit}`;
    setPin(next);
    setError('');
    if (next.length === 4) {
      const ok = await verifyAppLockPin(next);
      if (ok) {
        hapticSuccess();
        setLocked(false);
        setPin('');
      } else {
        hapticWarning();
        setError('Incorrect PIN. Try again.');
        setTimeout(() => setPin(''), 250);
      }
    }
  };

  const handleBackspace = () => {
    hapticLight();
    setPin((prev) => prev.slice(0, -1));
    setError('');
  };

  const handleForgot = () => {
    clearAppLockPin();
    setLocked(false);
    setPin('');
    onForgotLogout?.();
  };

  if (!locked) return children;

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Unlock DALLS"
      className="fixed inset-0 z-[100] bg-[#0E0E0C] text-white flex flex-col items-center justify-between px-6 py-14 max-w-md mx-auto"
    >
      <div className="flex flex-col items-center gap-3 mt-6">
        <img
          src="/assets/dalls-logo.png"
          alt="DALLS"
          draggable={false}
          className="w-16 h-16 rounded-2xl object-cover shadow-xl border border-[#5B45E8]/50"
        />
        <h1 className="font-headline font-extrabold text-xl">Unlock DALLS</h1>
        <p className="text-xs text-[#A29E93]">Enter your 4-digit PIN to continue</p>

        <div className="flex items-center gap-4 mt-4">
          {[0, 1, 2, 3].map((idx) => (
            <span
              key={idx}
              className={`w-4 h-4 rounded-full border-2 transition-all ${
                idx < pin.length
                  ? 'bg-[#FFD34D] border-[#FFD34D] scale-110'
                  : 'border-[#5B45E8]/60 bg-transparent'
              }`}
            />
          ))}
        </div>

        <p className="text-xs text-[#F2784B] min-h-[18px] mt-1 font-semibold">{error}</p>
      </div>

      <div className="w-full max-w-[270px] grid grid-cols-3 gap-4">
        {keys.map((k, idx) => {
          if (k === '') return <div key={`empty-${idx}`} />;
          if (k === 'del') {
            return (
              <button
                key="del"
                type="button"
                aria-label="Delete digit"
                onClick={handleBackspace}
                className="h-16 rounded-full flex items-center justify-center text-[#C8C3B8] active:bg-white/10"
              >
                <span className="material-symbols-outlined text-2xl" aria-hidden="true">backspace</span>
              </button>
            );
          }
          return (
            <button
              key={k}
              type="button"
              onClick={() => handleDigit(k)}
              className="h-16 rounded-full bg-[#1E1D1A] border border-[#3A3935] text-xl font-headline font-bold active:bg-[#5B45E8] active:border-[#5B45E8] transition-colors"
            >
              {k}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={handleForgot}
        className="text-xs text-[#A29E93] underline underline-offset-4 py-2"
      >
        Forgot PIN? Sign out
      </button>
    </div>
  );
}
