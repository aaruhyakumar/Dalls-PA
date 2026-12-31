import React, { useState } from 'react';
import { useApp } from '../context/AppContext';

export default function SnoozeSkipScreen() {
  const {
    navigate,
    goBack,
    theme,
    showToast,
    selectedTask,
    tasks,
    snoozeTask,
    skipTask,
    updateTask,
    startFocusSession,
  } = useApp();
  const isDark = theme === 'dark';

  const [selectedReason, setSelectedReason] = useState('Too big');
  const [busy, setBusy] = useState(false);
  const reasons = ['Too big', 'Boring', 'Unclear', 'Tired'];

  const task = selectedTask || null;
  const snoozeCount = Math.min(3, Number(task?.snoozeCount) || 0);
  const progressPct = `${Math.round((snoozeCount / 3) * 100)}%`;

  const buildUpdatedDescription = () => {
    if (!task) return undefined;
    const cleaned = (task.description || '').replace(/\n?Delay reason: [^\n]+/g, '').trim();
    return cleaned ? `${cleaned}\nDelay reason: ${selectedReason}` : `Delay reason: ${selectedReason}`;
  };

  const handleReschedule = async () => {
    if (!task || busy) return;
    setBusy(true);
    try {
      const now = new Date();
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9, 0, 0).toISOString();
      await snoozeTask(task.id, tomorrow, buildUpdatedDescription());
      showToast(`Rescheduled "${task.title}" to tomorrow`);
      navigate('today');
    } catch (err) {
      showToast(err.message || 'Could not reschedule task');
    } finally {
      setBusy(false);
    }
  };

  const handleSkip = async () => {
    if (!task || busy) return;
    setBusy(true);
    try {
      await skipTask(task.id, buildUpdatedDescription());
      showToast(`Skipped "${task.title}"`);
      navigate('today');
    } catch (err) {
      showToast(err.message || 'Could not skip task');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`min-h-screen w-full px-4 pt-6 pb-28 flex flex-col justify-between ${
      isDark ? 'bg-[#0E0E0C] text-white' : 'bg-[#FAF5EA] text-[#14130F]'
    }`}>
      <header className="flex items-center justify-between pb-3">
        <button
          type="button"
          onClick={goBack}
          aria-label="Go back"
          className={`w-11 h-11 rounded-full border flex items-center justify-center ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_back</span>
        </button>
        <span className={`font-label text-xs uppercase font-extrabold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>
          SNOOZE &amp; SKIP
        </span>
        <div className="w-11" />
      </header>

      {!task ? (
        <main className={`my-auto rounded-3xl p-8 border text-center flex flex-col items-center gap-3 ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <h1 className="font-headline font-bold text-lg">No active task selected</h1>
          <p className={`text-xs ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
            Select a task from your dashboard or inbox to snooze or skip it.
          </p>
          <button
            type="button"
            onClick={() => navigate('today')}
            className="min-h-[44px] px-5 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold"
          >
            Back to Today
          </button>
        </main>
      ) : (
        <>
          <main className="flex-1 flex flex-col justify-center gap-5 my-3">
            <div className="text-center">
              <span className={`font-label text-xs uppercase font-extrabold ${isDark ? 'text-[#FFD34D]' : 'text-[#8B6200]'}`}>
                POSTPONING TASK
              </span>
              <h1 className="font-headline font-extrabold text-2xl mt-1">{task.title}</h1>
              <p className={`text-xs mt-1 ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
                {task.areas?.name || task.area || 'Personal'}
                {task.scheduledTime ? ` · ${task.scheduledTime}` : ''}
              </p>
            </div>

            <div className={`p-4 rounded-3xl border flex flex-col gap-2 ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
            }`}>
              <div className="flex items-center justify-between text-xs font-bold">
                <span>Snooze Limit Meter</span>
                <span className="text-[#C7471C] dark:text-[#F2784B]">Snoozed {task?.snoozeCount || 0} of 3 times</span>
              </div>
              <div className="w-full h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                <div className="h-full bg-[#F2784B] rounded-full" style={{ width: progressPct }} />
              </div>
              <p className={`text-[11px] ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
                After 3 snoozes, consider breaking this task into a 5-minute first step.
              </p>
            </div>

            <div className={`p-5 rounded-3xl border flex flex-col gap-3 ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
            }`}>
              <span className={`font-label text-xs uppercase font-bold ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>Why the delay?</span>
              <div className="grid grid-cols-2 gap-2">
                {reasons.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setSelectedReason(r)}
                    className={`min-h-[44px] py-3 rounded-2xl text-xs font-bold font-label transition-all ${
                      selectedReason === r
                        ? 'bg-[#5B45E8] text-white'
                        : isDark ? 'bg-[#2A2926] text-[#A29E93]' : 'bg-[#F3EDE0] text-[#5E5A52]'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-3xl bg-[#FFD34D] text-[#14130F] p-5 flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">tips_and_updates</span>
                <span className="font-headline font-bold text-sm">Suggested 5-Minute Micro Step</span>
              </div>
              <p className="text-xs font-medium leading-relaxed">
                Since it feels <strong>{selectedReason}</strong>: Spend just 5 minutes opening what you need for &quot;{task.title}&quot; and writing the first line.
              </p>
            </div>
          </main>

          <footer className="flex flex-col gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                showToast('Starting 5-minute focus step');
                startFocusSession({ task, durationSeconds: 5 * 60 });
              }}
              className="w-full min-h-[48px] rounded-full bg-[#5B45E8] text-white font-label text-sm font-extrabold flex items-center justify-center active:scale-95"
            >
              Start now (5-min step)
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={handleReschedule}
                className={`min-h-[44px] rounded-full border font-label text-xs font-bold disabled:opacity-50 ${
                  isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
                }`}
              >
                Reschedule (+1 Day)
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleSkip}
                className={`min-h-[44px] rounded-full border font-label text-xs font-bold text-[#C7471C] dark:text-[#F2784B] disabled:opacity-50 ${
                  isDark ? 'border-[#3A3935]' : 'border-[#E3DAC4]'
                }`}
              >
                Skip for today
              </button>
            </div>
          </footer>
        </>
      )}
    </div>
  );
}
