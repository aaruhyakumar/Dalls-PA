import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import { focusSessionsApi, ideasApi } from '../services/api';
import { loadStored, saveStored } from '../utils/storage';

export default function FocusSessionScreen() {
  const {
    navigate,
    theme,
    showToast,
    selectedTask,
    setSelectedTask,
    profile,
    completeTask,
    focusTime,
    setFocusTime,
    isFocusRunning,
    setIsFocusRunning,
    toggleFocusTimer,
    resetFocusTimer,
    focusConfig,
    setFocusConfig,
    isAuthenticated,
  } = useApp();
  const isDark = theme === 'dark';

  const sessionDuration = focusConfig?.durationSeconds || Number(profile?.focusDuration) || 25 * 60;
  const activeTask = focusConfig?.topic ? null : (selectedTask || null);
  const topicLabel = focusConfig?.topic || '';

  const [showCheckIn, setShowCheckIn] = useState(false);
  const [distractions, setDistractions] = useState([]);
  const [distractionInput, setDistractionInput] = useState('');
  const [savingDistraction, setSavingDistraction] = useState(false);
  const [ending, setEnding] = useState(false);
  const startedAtRef = useRef(new Date().toISOString());
  const sessionLoggedRef = useRef(false);

  useEffect(() => {
    startedAtRef.current = new Date().toISOString();
    sessionLoggedRef.current = false;
    if (!focusTime || focusTime <= 0) {
      setFocusTime(sessionDuration);
    }
    setIsFocusRunning(true);
    return undefined;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const recordSession = useCallback(async ({ completed, interrupted }) => {
    if (!isAuthenticated || sessionLoggedRef.current) return true;
    sessionLoggedRef.current = true;
    const elapsed = Math.max(1, sessionDuration - focusTime);
    try {
      await focusSessionsApi.create({
        taskId: activeTask?.id || null,
        startedAt: startedAtRef.current,
        endedAt: new Date().toISOString(),
        durationSeconds: elapsed,
        completed,
        interrupted,
        note: topicLabel || activeTask?.title || null,
      });
      return true;
    } catch {
      sessionLoggedRef.current = false;
      return false;
    }
  }, [activeTask, focusTime, isAuthenticated, sessionDuration, topicLabel]);

  // Auto-log when countdown hits 00:00
  useEffect(() => {
    if (focusTime === 0 && !isFocusRunning && !sessionLoggedRef.current && isAuthenticated) {
      recordSession({ completed: true, interrupted: false }).then((ok) => {
        if (!ok) showToast('Session finished, but could not sync log');
      });
    }
  }, [focusTime, isFocusRunning, isAuthenticated, recordSession, showToast]);

  useEffect(() => {
    if (!showCheckIn) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setShowCheckIn(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showCheckIn]);

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const handleAddDistraction = async () => {
    const note = distractionInput.trim();
    if (!note || savingDistraction) return;
    setSavingDistraction(true);
    const item = { id: `d-${Date.now()}`, text: note };
    setDistractions((prev) => [...prev, item]);
    setDistractionInput('');
    try {
      if (isAuthenticated) {
        await ideasApi.create({ title: note, category: 'idea' });
        showToast('Thought saved to Ideas Inbox. Back to focus.');
      } else {
        const local = loadStored('dalls_parked_thoughts', []);
        saveStored('dalls_parked_thoughts', [...local, item]);
        showToast('Parked thought locally. Back to focus.');
      }
    } catch {
      const local = loadStored('dalls_parked_thoughts', []);
      saveStored('dalls_parked_thoughts', [...local, item]);
      showToast('Saved locally (sync failed). Back to focus.');
    } finally {
      setSavingDistraction(false);
    }
  };

  const clearFocusState = () => {
    setIsFocusRunning(false);
    setFocusConfig({ topic: '', durationSeconds: null });
  };

  const handleLogSessionOnly = async () => {
    if (ending) return;
    setEnding(true);
    try {
      setIsFocusRunning(false);
      const saved = await recordSession({ completed: true, interrupted: false });
      clearFocusState();
      showToast(saved ? 'Focus session logged' : 'Session ended (could not save log)');
      navigate('celebration');
    } finally {
      setEnding(false);
    }
  };

  const handleCompleteAndEnd = async () => {
    if (ending) return;
    setEnding(true);
    try {
      setIsFocusRunning(false);
      const saved = await recordSession({ completed: true, interrupted: false });
      if (activeTask?.id) {
        await completeTask(activeTask.id);
      }
      clearFocusState();
      showToast(saved ? 'Focus session completed' : 'Task completed (session log failed)');
      navigate('celebration');
    } catch (err) {
      showToast(err.message || 'Could not complete focus session');
    } finally {
      setEnding(false);
    }
  };

  const handleInterrupted = async () => {
    setShowCheckIn(false);
    setIsFocusRunning(false);
    await recordSession({ completed: false, interrupted: true });
    setFocusConfig({ topic: '', durationSeconds: null });
    if (activeTask) setSelectedTask(activeTask);
    navigate('snooze-skip');
  };

  const elapsedRatio = Math.max(0, Math.min(1, (sessionDuration - focusTime) / sessionDuration));

  return (
    <div className={`min-h-screen w-full px-4 pt-6 pb-28 flex flex-col justify-between ${
      isDark ? 'bg-[#0E0E0C] text-white' : 'bg-[#FAF5EA] text-[#14130F]'
    }`}>
      <header className="flex items-center justify-between pb-2">
        <button
          type="button"
          onClick={() => {
            clearFocusState();
            navigate('today');
          }}
          aria-label="Exit focus session"
          className={`w-11 h-11 rounded-full border flex items-center justify-center ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
        </button>
        <span className={`font-label text-xs uppercase font-extrabold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>
          FOCUS SESSION
        </span>
        <button
          type="button"
          onClick={() => setShowCheckIn(true)}
          className={`min-h-[44px] text-xs px-3 rounded-full font-label border ${
            isDark ? 'border-[#3A3935] text-[#A29E93]' : 'border-[#E3DAC4] text-[#5E5A52]'
          }`}
        >
          Check-in
        </button>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center gap-6 my-4">
        <div className="text-center">
          <span className="px-3 py-1 rounded-full bg-[#C9BEFF] text-[#14130F] font-label text-xs font-bold uppercase">
            {topicLabel ? 'STUDY SESSION' : activeTask?.areas?.name || activeTask?.area || 'DEEP WORK'}
          </span>
          <h1 className="font-headline font-extrabold text-2xl mt-2">
            {topicLabel || activeTask?.title || 'Focus Block'}
          </h1>
        </div>

        <div className="relative w-64 h-64 flex items-center justify-center">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
            <circle
              cx="50"
              cy="50"
              r="44"
              fill="none"
              stroke={isDark ? '#1E1D1A' : '#E3DAC4'}
              strokeWidth="6"
            />
            <circle
              cx="50"
              cy="50"
              r="44"
              fill="none"
              stroke="#5B45E8"
              strokeWidth="6"
              strokeDasharray="276.4"
              strokeDashoffset={276.4 * (1 - elapsedRatio)}
              strokeLinecap="round"
              className="transition-all duration-1000 ease-linear"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-mono text-4xl font-extrabold tracking-tight tabular-nums">
              {formatTime(focusTime)}
            </span>
            <span className={`text-xs font-medium mt-1 ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
              {isFocusRunning ? 'In the zone' : focusTime === 0 ? 'Complete!' : 'Paused'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={toggleFocusTimer}
            aria-label={isFocusRunning ? 'Pause timer' : 'Resume timer'}
            className="w-14 h-14 rounded-full bg-[#FFD34D] text-[#14130F] flex items-center justify-center shadow-md active:scale-95 transition-transform"
          >
            <span className="material-symbols-outlined text-3xl" aria-hidden="true">
              {isFocusRunning ? 'pause' : 'play_arrow'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              startedAtRef.current = new Date().toISOString();
              sessionLoggedRef.current = false;
              resetFocusTimer(sessionDuration);
            }}
            aria-label="Reset timer"
            className={`w-12 h-12 rounded-full border flex items-center justify-center active:scale-95 ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
            }`}
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">replay</span>
          </button>
        </div>

        <div className={`w-full max-w-sm rounded-3xl p-4 border flex flex-col gap-2.5 ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <div className="flex items-center justify-between">
            <span className={`font-label text-xs uppercase font-extrabold ${
              isDark ? 'text-[#FFD34D]' : 'text-[#8B6200]'
            }`}>
              DISTRACTION PARKING LOT
            </span>
            <span className="text-xs opacity-60">{distractions.length} parked</span>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="distraction-input" className="sr-only">Jot distraction thought</label>
            <input
              id="distraction-input"
              type="text"
              value={distractionInput}
              onChange={(e) => setDistractionInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) handleAddDistraction(); }}
              placeholder="Jot thought into Ideas Inbox..."
              className={`flex-1 min-h-[44px] px-3.5 rounded-full border text-xs outline-none ${
                isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
              }`}
            />
            <button
              type="button"
              disabled={savingDistraction}
              onClick={handleAddDistraction}
              aria-label="Save distraction to ideas inbox"
              className="w-11 h-11 rounded-full bg-[#5B45E8] text-white flex items-center justify-center shrink-0 active:scale-95 disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
            </button>
          </div>
          {distractions.length > 0 && (
            <div className="flex flex-col gap-1 max-h-20 overflow-y-auto pt-1">
              {distractions.map((d) => (
                <div key={d.id} className="text-xs opacity-80 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 min-w-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#A29E93] shrink-0" />
                    <span className="truncate">{d.text}</span>
                  </span>
                  <button
                    type="button"
                    aria-label="Remove parked note"
                    onClick={() => setDistractions((prev) => prev.filter((x) => x.id !== d.id))}
                    className="opacity-60 hover:opacity-100 shrink-0"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      <footer className="pt-2 flex flex-col gap-2">
        {focusTime === 0 && (
          <button
            type="button"
            onClick={() => {
              setFocusConfig({ topic: '5-Min Recharge Break', durationSeconds: 5 * 60 });
              startedAtRef.current = new Date().toISOString();
              sessionLoggedRef.current = true;
              resetFocusTimer(5 * 60);
              setIsFocusRunning(true);
              showToast('5-minute break started');
            }}
            className="w-full min-h-[46px] rounded-full bg-[#B9E6B8] text-[#14130F] font-label text-sm font-extrabold flex items-center justify-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">coffee</span>
            <span>Start 5-Min Break</span>
          </button>
        )}
        <button
          type="button"
          disabled={ending}
          onClick={handleCompleteAndEnd}
          className="w-full min-h-[48px] rounded-full bg-[#F2784B] text-[#14130F] font-label text-sm font-extrabold flex items-center justify-center active:scale-95 transition-transform disabled:opacity-50"
        >
          {ending ? 'Saving...' : activeTask ? 'End Session & Complete Task' : 'Finish Focus Session'}
        </button>
        {activeTask && (
          <button
            type="button"
            disabled={ending}
            onClick={handleLogSessionOnly}
            className={`w-full min-h-[44px] rounded-full border font-label text-xs font-bold ${
              isDark ? 'border-[#3A3935] text-white' : 'border-[#E3DAC4] text-[#14130F]'
            }`}
          >
            Log Session Only (Keep Task Active)
          </button>
        )}
      </footer>

      {showCheckIn && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCheckIn(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="focus-checkin-title"
            className={`w-full max-w-sm rounded-3xl p-6 flex flex-col gap-4 border shadow-2xl ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
            }`}
          >
            <span className={`font-label text-xs uppercase font-extrabold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>
              CHECK-IN
            </span>
            <h2 id="focus-checkin-title" className="font-headline font-extrabold text-xl">Still on it?</h2>
            <p className={`text-xs ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
              Are you still working on &quot;{topicLabel || activeTask?.title || 'this focus block'}&quot;?
            </p>
            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCheckIn(false)}
                className="w-full min-h-[44px] rounded-full bg-[#FFD34D] text-[#14130F] font-label text-sm font-bold active:scale-95"
              >
                Yes, still in focus
              </button>
              <button
                type="button"
                onClick={handleInterrupted}
                className={`w-full min-h-[44px] rounded-full border text-xs font-bold ${
                  isDark ? 'border-[#3A3935] text-white' : 'border-[#E3DAC4] text-[#14130F]'
                }`}
              >
                Got interrupted (Reschedule)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
