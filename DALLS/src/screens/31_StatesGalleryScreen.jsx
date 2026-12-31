import React, { useState } from 'react';
import { useApp } from '../context/AppContext';

export default function StatesGalleryScreen() {
  const { navigate, goBack, theme, showToast, refreshData } = useApp();
  const isDark = theme === 'dark';
  const [selectedState, setSelectedState] = useState('empty-today');
  const [checkingMic, setCheckingMic] = useState(false);

  const states = [
    { id: 'empty-today', label: 'Empty Today' },
    { id: 'empty-inbox', label: 'Empty Inbox' },
    { id: 'offline', label: 'Offline Banner' },
    { id: 'mic-denied', label: 'Mic Denied' },
    { id: 'skeleton', label: 'Loading Skeleton' },
    { id: 'error', label: 'Generic Error' },
  ];

  const handleGrantMic = async () => {
    if (!navigator?.mediaDevices?.getUserMedia) {
      showToast('Microphone API unavailable in this browser');
      return;
    }
    setCheckingMic(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      showToast('Microphone permission granted');
    } catch {
      showToast('Microphone permission denied — enable it in browser settings');
    } finally {
      setCheckingMic(false);
    }
  };

  const handleRetrySync = async () => {
    const ok = await refreshData();
    showToast(ok ? 'Data synced' : 'Sync failed — check connection and try again');
  };

  return (
    <div className={`min-h-screen w-full px-4 pt-6 pb-28 ${
      isDark ? 'bg-[#0E0E0C] text-white' : 'bg-[#FAF5EA] text-[#14130F]'
    }`}>
      <header className="flex flex-col gap-3 pb-3">
        <div className="flex items-center justify-between">
          <button
            type="button"
            aria-label="Go back"
            onClick={goBack}
            className={`w-11 h-11 rounded-full border flex items-center justify-center ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
            }`}
          >
            <span className="material-symbols-outlined text-[20px]">arrow_back</span>
          </button>
          <span className={`font-label text-xs uppercase font-extrabold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>
            SYSTEM STATES
          </span>
          <div className="w-11"></div>
        </div>

        <div>
          <h1 className="font-headline font-extrabold text-2xl tracking-tight">System States Reference</h1>
          <p className={`text-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
            Preview and test empty, offline, permission, and recovery states.
          </p>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {states.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setSelectedState(st.id)}
              className={`shrink-0 min-h-[44px] px-3.5 rounded-full text-xs font-bold font-label transition-colors ${
                selectedState === st.id
                  ? 'bg-[#5B45E8] text-white'
                  : isDark ? 'bg-[#1E1D1A] text-[#C8C3B8]' : 'bg-white text-[#5E5A52]'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </header>

      <main className="my-6">
        {selectedState === 'empty-today' && (
          <div className={`rounded-3xl p-8 border text-center flex flex-col items-center gap-4 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <div className="w-16 h-16 rounded-full bg-[#B9E6B8] flex items-center justify-center">
              <span className="material-symbols-outlined text-3xl text-[#14130F]">done_all</span>
            </div>
            <h2 className="font-headline font-extrabold text-xl">All Clear for Today</h2>
            <p className={`text-xs max-w-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
              You have completed all planned tasks. You can rest or review your plan.
            </p>
            <button
              type="button"
              onClick={() => navigate('add-task')}
              className="min-h-[44px] px-6 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold"
            >
              Add a Task
            </button>
          </div>
        )}

        {selectedState === 'empty-inbox' && (
          <div className={`rounded-3xl p-8 border text-center flex flex-col items-center gap-4 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <div className="w-16 h-16 rounded-full bg-[#C9BEFF] flex items-center justify-center">
              <span className="material-symbols-outlined text-3xl text-[#14130F]">inbox</span>
            </div>
            <h2 className="font-headline font-extrabold text-xl">Inbox Zero Reached</h2>
            <p className={`text-xs max-w-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
              No loose tasks waiting for triage. Dalls will capture anything you speak or type.
            </p>
          </div>
        )}

        {selectedState === 'offline' && (
          <div className="flex flex-col gap-4">
            <div className="rounded-2xl bg-[#FFD34D] text-[#14130F] p-4 flex items-center gap-3">
              <span className="material-symbols-outlined text-2xl">wifi_off</span>
              <div className="flex flex-col">
                <span className="font-headline font-bold text-sm">Offline Mode Active</span>
                <span className="text-xs">Reconnect to sync updates with the server.</span>
              </div>
            </div>
          </div>
        )}

        {selectedState === 'mic-denied' && (
          <div className={`rounded-3xl p-8 border text-center flex flex-col items-center gap-4 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <div className="w-16 h-16 rounded-full bg-[#F2784B] flex items-center justify-center">
              <span className="material-symbols-outlined text-3xl text-[#14130F]">mic_off</span>
            </div>
            <h2 className="font-headline font-extrabold text-xl">Microphone Access Needed</h2>
            <p className={`text-xs max-w-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
              Please enable microphone permission in your browser settings to speak tasks to Dalls.
            </p>
            <button
              type="button"
              disabled={checkingMic}
              onClick={handleGrantMic}
              className="min-h-[44px] px-6 rounded-full bg-[#5B45E8] text-white font-label text-xs font-bold disabled:opacity-60"
            >
              {checkingMic ? 'Requesting...' : 'Grant Permission'}
            </button>
          </div>
        )}

        {selectedState === 'skeleton' && (
          <div className="flex flex-col gap-3">
            <div className="h-28 rounded-3xl bg-black/10 dark:bg-white/10 animate-pulse"></div>
            <div className="h-16 rounded-2xl bg-black/10 dark:bg-white/10 animate-pulse"></div>
            <div className="h-16 rounded-2xl bg-black/10 dark:bg-white/10 animate-pulse"></div>
          </div>
        )}

        {selectedState === 'error' && (
          <div className={`rounded-3xl p-8 border text-center flex flex-col items-center gap-4 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <div className="w-16 h-16 rounded-full bg-[#F2784B] flex items-center justify-center">
              <span className="material-symbols-outlined text-3xl text-[#14130F]">error</span>
            </div>
            <h2 className="font-headline font-extrabold text-xl">Something went wrong</h2>
            <p className={`text-xs max-w-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
              Could not reach the workspace server. Check your connection and retry.
            </p>
            <button
              type="button"
              onClick={handleRetrySync}
              className="min-h-[44px] px-6 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold"
            >
              Retry Sync
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
