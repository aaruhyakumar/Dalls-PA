import React from 'react';
import { useApp } from '../context/AppContext';

export default function WidgetsScreen() {
  const { navigate, goBack, theme, tasks, habits, setSelectedTask, openVoiceCapture } = useApp();
  const isDark = theme === 'dark';

  const top3 = (tasks || [])
    .filter((t) => !['completed', 'cancelled', 'skipped'].includes(t.status))
    .slice()
    .sort((a, b) => {
      const rank = { urgent: 0, high: 1, medium: 2, low: 3 };
      return (rank[String(a.priority || 'medium').toLowerCase()] ?? 2) - (rank[String(b.priority || 'medium').toLowerCase()] ?? 2);
    })
    .slice(0, 3);
  const bestStreak = (habits || []).reduce((max, h) => Math.max(max, Number(h.streakCurrent) || 0), 0);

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
            WIDGET PREVIEWS
          </span>
          <div className="w-11"></div>
        </div>

        <div>
          <h1 className="font-headline font-extrabold text-2xl tracking-tight">Quick Launcher Cards</h1>
          <p className={`text-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
            Interactive shortcuts synced to your current tasks and streak.
          </p>
        </div>
      </header>

      <main className="flex flex-col gap-6">
        <section className="flex flex-col gap-2.5">
          <span className={`font-label text-xs uppercase font-bold ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
            QUICK ACTION BAR
          </span>

          <div className={`p-4 rounded-3xl border flex items-center justify-between shadow-xl ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
          }`}>
            <div className="flex items-center gap-3">
              <img
                src="/assets/dalls-logo.png"
                alt="Dalls"
                draggable={false}
                className="w-11 h-11 rounded-xl object-cover shrink-0 border border-[#5B45E8]/40"
              />
              <div className="flex flex-col">
                <span className="font-headline font-bold text-sm">Dalls Quick Capture</span>
                <span className={`text-[11px] ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
                  Tap to speak or add a task
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Open voice capture"
                onClick={openVoiceCapture}
                className="w-11 h-11 rounded-full bg-[#FFD34D] text-[#14130F] flex items-center justify-center active:scale-95"
              >
                <span className="material-symbols-outlined text-[20px]">mic</span>
              </button>
              <button
                type="button"
                aria-label="Add task"
                onClick={() => navigate('add-task')}
                className="w-11 h-11 rounded-full bg-[#5B45E8] text-white flex items-center justify-center active:scale-95"
              >
                <span className="material-symbols-outlined text-[20px]">add</span>
              </button>
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-2.5">
          <span className={`font-label text-xs uppercase font-bold ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
            TODAY'S TOP TASKS
          </span>

          <div className="p-5 rounded-3xl bg-[#5B45E8] text-white flex flex-col gap-3 shadow-xl">
            <div className="flex items-center justify-between">
              <span className="font-label text-[10px] uppercase font-extrabold text-[#FFD34D]">
                TOP TASKS
              </span>
              <span className="text-[10px] font-bold opacity-90">{bestStreak}-Day Streak</span>
            </div>
            {top3.length === 0 ? (
              <p className="text-xs text-[#E5E0FF]">No pending tasks right now.</p>
            ) : (
              <div className="space-y-2 text-xs font-semibold">
                {top3.map((t, idx) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setSelectedTask(t);
                      navigate('task-detail');
                    }}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-between gap-2 text-left"
                  >
                    <span className="truncate">{idx + 1}. {t.title}</span>
                    <span className="text-[10px] uppercase text-[#FFD34D] shrink-0">
                      {t.scheduledTime || (t.scheduledDate ? new Date(t.scheduledDate).toLocaleDateString() : 'Inbox')}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
