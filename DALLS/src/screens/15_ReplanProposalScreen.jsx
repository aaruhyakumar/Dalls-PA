import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { getLocalDateKey } from '../utils/dateTime';

export default function ReplanProposalScreen() {
  const {
    navigate,
    goBack,
    theme,
    showToast,
    tasks,
    selectedTask,
    setSelectedTask,
    snoozeTask,
    openAddTaskWithDefaults,
  } = useApp();
  const isDark = theme === 'dark';
  const [candidateIdx, setCandidateIdx] = useState(0);
  const [busy, setBusy] = useState(false);

  const todayKey = getLocalDateKey(new Date());
  const pendingTodayOrDue = (tasks || []).filter((t) => {
    if (['completed', 'cancelled', 'skipped'].includes(t.status)) return false;
    if (!t.scheduledDate) return false;
    return getLocalDateKey(new Date(t.scheduledDate)) <= todayKey;
  });

  const orderedCandidates = pendingTodayOrDue.slice().sort((a, b) => {
    const rank = { low: 0, medium: 1, high: 2, urgent: 3 };
    return (rank[a.priority] ?? 1) - (rank[b.priority] ?? 1);
  });

  const candidates =
    selectedTask && !['completed', 'cancelled', 'skipped'].includes(selectedTask.status)
      ? [selectedTask, ...orderedCandidates.filter((t) => t.id !== selectedTask.id)]
      : orderedCandidates;

  const candidateTask = candidates[candidateIdx % Math.max(1, candidates.length)] || null;

  const handleDeferCandidate = async () => {
    if (!candidateTask || busy) {
      navigate('plan');
      return;
    }
    setBusy(true);
    try {
      const now = new Date();
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9, 0, 0).toISOString();
      await snoozeTask(candidateTask.id, tomorrow);
      setSelectedTask(null);
      showToast(`Moved "${candidateTask.title}" to tomorrow 9 AM`);
      navigate('plan');
    } catch (err) {
      showToast(err.message || 'Could not reschedule task');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`min-h-screen w-full px-4 pt-6 pb-28 flex flex-col justify-between ${
      isDark ? 'bg-[#0E0E0C] text-white' : 'bg-[#FAF5EA] text-[#14130F]'
    }`}>
      <header className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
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
            REPLAN PROPOSAL
          </span>
          <span className="text-xs font-bold tabular-nums opacity-75">
            {candidates.length} {candidates.length === 1 ? 'TASK' : 'TASKS'}
          </span>
        </div>

        <div className="rounded-2xl bg-[#5B45E8] text-white px-4 py-3 flex items-center gap-3">
          <span className="material-symbols-outlined text-[20px] text-[#FFD34D]" aria-hidden="true">verified_user</span>
          <p className="font-body text-xs font-semibold">
            Dalls Rule: Never change the plan silently. You approve every reschedule.
          </p>
        </div>
      </header>

      <main className={`rounded-3xl p-5 my-4 border flex flex-col gap-5 ${
        isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
      }`}>
        {candidateTask ? (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className={`font-label text-xs uppercase font-extrabold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>SUGGESTED ADJUSTMENT</span>
              {candidates.length > 1 && (
                <button
                  type="button"
                  onClick={() => setCandidateIdx((prev) => (prev + 1) % candidates.length)}
                  className={`min-h-[44px] px-3 rounded-full border border-[#5B45E8]/40 text-xs font-bold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}
                >
                  Next Option ({(candidateIdx % candidates.length) + 1}/{candidates.length})
                </button>
              )}
            </div>
            <h1 className="font-headline font-extrabold text-xl leading-snug">
              Free up today by deferring &quot;{candidateTask.title}&quot; to tomorrow
            </h1>

            <div className="rounded-2xl bg-[#C9BEFF] text-[#14130F] p-4 flex items-center justify-between">
              <div className="flex flex-col">
                <span className="font-headline font-bold text-sm">{candidateTask.title}</span>
                <span className="text-xs font-medium mt-0.5">
                  {candidateTask.areas?.name || 'Personal'} · Priority: {candidateTask.priority || 'medium'}
                </span>
              </div>
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">schedule</span>
            </div>
          </>
        ) : (
          <div className="text-center py-6 flex flex-col gap-2">
            <h1 className="font-headline font-extrabold text-lg">No replanning needed</h1>
            <p className={`text-xs ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
              You have no tasks due today to move right now.
            </p>
          </div>
        )}
      </main>

      <footer className="flex flex-col gap-2.5 pt-2">
        {candidateTask && (
          <button
            type="button"
            disabled={busy}
            onClick={handleDeferCandidate}
            className="w-full min-h-[48px] rounded-full bg-[#FFD34D] text-[#14130F] font-label text-base font-extrabold flex items-center justify-center active:scale-95 transition-transform disabled:opacity-50"
          >
            {busy ? 'Rescheduling...' : 'Move to Tomorrow'}
          </button>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => openAddTaskWithDefaults(null)}
            className={`min-h-[44px] rounded-full border font-label text-sm font-bold flex items-center justify-center active:scale-95 ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
            }`}
          >
            Add Task
          </button>
          <button
            type="button"
            onClick={() => navigate('plan')}
            className={`min-h-[44px] rounded-full border font-label text-sm font-bold flex items-center justify-center active:scale-95 ${
              isDark ? 'border-[#3A3935] text-[#A29E93]' : 'border-[#E3DAC4] text-[#5E5A52]'
            }`}
          >
            Keep as is
          </button>
        </div>
      </footer>
    </div>
  );
}
