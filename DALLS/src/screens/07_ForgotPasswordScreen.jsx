import React from 'react';
import { useApp } from '../context/AppContext';

export default function ForgotPasswordScreen() {
  const { navigate, goBack, theme, isAuthenticated } = useApp();
  const isDark = theme === 'dark';

  return (
    <div className="app-screen w-full">
      <div className={isDark ? 'theme-variant-dark w-full' : 'theme-variant-light w-full'}>
        <div
          className={`min-h-screen max-w-md mx-auto flex flex-col px-page-margin pt-6 pb-8 gap-6 ${
            isDark ? 'bg-dark-surface text-dark-on-surface' : 'bg-light-surface text-light-on-surface'
          }`}
        >
          <header className="flex items-center justify-between">
            <button
              type="button"
              onClick={goBack}
              aria-label="Go back"
              className={`w-11 h-11 rounded-full border flex items-center justify-center ${
                isDark
                  ? 'bg-dark-surface-container-lowest border-dark-outline-variant text-dark-on-surface'
                  : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface'
              }`}
            >
              <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">
                arrow_back
              </span>
            </button>
          </header>

          <div
            className={`rounded-2xl border p-5 flex flex-col gap-3 my-auto ${
              isDark
                ? 'bg-dark-surface-container-lowest border-dark-outline-variant'
                : 'bg-light-surface-container-lowest border-light-outline-variant'
            }`}
          >
            <h1 className="font-headline text-headline-lg">Password recovery</h1>
            <p className={`font-body text-body-md ${isDark ? 'text-dark-on-surface-variant' : 'text-light-on-surface-variant'}`}>
              Email reset links are not active in this single-user setup. Sign in with your password or create a new account.
            </p>
            <div className="flex flex-col gap-2.5 mt-2">
              <button
                type="button"
                onClick={() => navigate(isAuthenticated ? 'settings' : 'login')}
                className="min-h-12 w-full rounded-full bg-yellow text-on-yellow font-label text-label-lg"
              >
                {isAuthenticated ? 'Open Settings' : 'Back to Log in'}
              </button>
              {!isAuthenticated && (
                <button
                  type="button"
                  onClick={() => navigate('signup')}
                  className={`min-h-12 w-full rounded-full border font-label text-label-md ${
                    isDark ? 'border-dark-outline-variant text-dark-on-surface' : 'border-light-outline-variant text-light-on-surface'
                  }`}
                >
                  Create account
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
