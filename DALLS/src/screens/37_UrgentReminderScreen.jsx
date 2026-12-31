import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';

export default function UrgentReminderScreen() {
  const { navigate, goBack, showToast, selectedTask, tasks, setSelectedTask, startFocusSession } = useApp();

  const isActive = (t) => !['completed', 'cancelled', 'skipped'].includes(t.status);
  const task =
    selectedTask ||
    (tasks || []).find((t) => isActive(t) && (t.priority === 'urgent' || t.priority === 'high')) ||
    (tasks || []).find((t) => isActive(t)) ||
    null;

  const initialSeconds = (Number(task?.durationMinutes) || 30) * 60;
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);

  useEffect(() => {
    setSecondsLeft((Number(task?.durationMinutes) || 30) * 60);
  }, [task?.id, task?.durationMinutes]);

  useEffect(() => {
    if (!task) return undefined;
    const timer = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(timer);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [task]);

  const formatMinSec = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}m ${s < 10 ? '0' : ''}${s}s`;
  };

  return (
    <div className="min-h-screen w-full px-4 pt-8 pb-12 flex flex-col justify-between bg-[#F2784B] text-[#14130F]">
      <header className="flex items-center justify-between">
        <span className="font-label text-xs uppercase font-extrabold tracking-widest bg-black/10 px-3 py-1 rounded-full">
          PRIORITY REMINDER
        </span>
        <button
          type="button"
          onClick={goBack}
          aria-label="Close reminder"
          className="w-11 h-11 rounded-full bg-black/10 flex items-center justify-center"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
        </button>
      </header>

      <main className="flex flex-col items-center text-center gap-6 my-auto">
        <div className="w-24 h-24 rounded-full bg-white text-[#F2784B] flex items-center justify-center shadow-xl animate-bounce motion-reduce:animate-none">
          <span className="material-symbols-outlined text-5xl" aria-hidden="true">alarm</span>
        </div>

        {task && (
          <div>
            <span className="font-mono text-4xl font-extrabold tracking-tight tabular-nums">
              {formatMinSec(secondsLeft)}
            </span>
            <p className="font-label text-xs uppercase font-bold tracking-wider mt-1 opacity-80">
              Focus countdown
            </p>
          </div>
        )}

        <div className="max-w-xs">
          <h1 className="font-headline font-extrabold text-3xl tracking-tight leading-tight">
            {task ? task.title : 'No urgent tasks'}
          </h1>
          <p className="text-xs font-semibold mt-2 opacity-90 leading-relaxed">
            {task
              ? `${task.areas?.name || 'Personal'}${task.scheduledTime ? ` · Scheduled ${task.scheduledTime}` : ''}`
              : 'You have no pending priority tasks right now.'}
          </p>
        </div>
      </main>

      <footer className="flex flex-col gap-3">
        {task ? (
          <>
            <button
              type="button"
              onClick={() => {
                showToast('Starting focus mode');
                startFocusSession({ task });
              }}
              className="w-full min-h-[50px] rounded-full bg-white text-[#14130F] font-label text-base font-extrabold flex items-center justify-center shadow-lg active:scale-95 transition-transform"
            >
              Start now
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setSelectedTask(task);
                  navigate('snooze-skip');
                }}
                className="min-h-[44px] rounded-full bg-black/10 text-[#14130F] font-label text-xs font-bold active:scale-95"
              >
                Snooze
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedTask(task);
                  navigate('replan');
                }}
                className="min-h-[44px] rounded-full bg-black/10 text-[#14130F] font-label text-xs font-bold active:scale-95"
              >
                Reschedule
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => navigate('today')}
            className="w-full min-h-[50px] rounded-full bg-white text-[#14130F] font-label text-base font-extrabold flex items-center justify-center shadow-lg active:scale-95 transition-transform"
          >
            Back to Dashboard
          </button>
        )}
      </footer>
    </div>
  );
}
