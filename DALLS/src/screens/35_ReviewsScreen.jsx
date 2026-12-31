import React, { useState } from 'react';
import { useApp } from '../context/AppContext';

export default function ReviewsScreen() {
  const { goBack, navigate, theme, tasks, areas } = useApp();
  const isDark = theme === 'dark';
  const [period, setPeriod] = useState('weekly'); // 'weekly' | 'monthly'

  const windowDays = period === 'weekly' ? 7 : 30;
  const cutoff = Date.now() - windowDays * 24 * 60 * 60 * 1000;

  const recentCreatedTasks = (tasks || []).filter((t) => {
    const ts = new Date(t.createdAt || t.updatedAt || 0).getTime();
    return Number.isFinite(ts) && ts >= cutoff;
  });

  const completedInWindow = (tasks || []).filter((t) => {
    if (t.status !== 'completed' || !t.completedAt) return false;
    const completedTs = new Date(t.completedAt).getTime();
    return Number.isFinite(completedTs) && completedTs >= cutoff;
  });

  const snoozedInWindow = (tasks || []).filter((t) => {
    if ((t.snoozeCount || 0) <= 0) return false;
    const ts = new Date(t.updatedAt || t.createdAt || 0).getTime();
    return Number.isFinite(ts) && ts >= cutoff;
  });
  const trackedMinutes = completedInWindow.reduce(
    (sum, t) => sum + (Number(t.durationMinutes) > 0 ? Number(t.durationMinutes) : 0),
    0
  );

  const activityTasks = Array.from(
    new Map([...recentCreatedTasks, ...completedInWindow].map((t) => [t.id, t])).values()
  );

  const byArea = activityTasks.reduce((acc, t) => {
    const name = t.areas?.name || 'General';
    acc[name] = (acc[name] || 0) + 1;
    return acc;
  }, {});
  const areaEntries = Object.entries(byArea);
  const maxAreaCount = Math.max(1, activityTasks.length);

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
            REVIEWS &amp; RETRO
          </span>
          <div className="w-11"></div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="font-headline font-extrabold text-2xl tracking-tight">System Review</h1>
            <p className={`text-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
              Summary of your real tasks and completions.
            </p>
          </div>
          <div className={`p-1 rounded-full border flex items-center ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            {['weekly', 'monthly'].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`min-h-[40px] px-3.5 rounded-full text-xs font-bold font-label capitalize transition-colors ${
                  period === p
                    ? 'bg-[#5B45E8] text-white'
                    : isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="flex flex-col gap-4">
        <section className={`p-5 rounded-3xl border flex flex-col gap-3 ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <div className="flex items-center justify-between">
            <span className={`font-label text-xs uppercase font-extrabold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>
              TASK DISTRIBUTION
            </span>
            <span className="text-xs font-bold tabular-nums opacity-80">
              {trackedMinutes > 0
                ? `${Math.round((trackedMinutes / 60) * 10) / 10}h completed`
                : `${completedInWindow.length} completed`}
            </span>
          </div>

          {areaEntries.length === 0 ? (
            <p className={`text-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
              No tasks recorded in the past {windowDays} days.
            </p>
          ) : (
            <div className="space-y-2 pt-1 text-xs font-bold">
              {areaEntries.map(([name, count]) => {
                const pct = Math.round((count / maxAreaCount) * 100);
                return (
                  <div key={name}>
                    <div className="flex justify-between pb-1">
                      <span>{name}</span>
                      <span>{count} ({pct}%)</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                      <div className="h-full bg-[#5B45E8] rounded-full" style={{ width: `${pct}%` }}></div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => navigate('done-log')}
            className={`p-4 rounded-3xl border text-left transition-transform active:scale-[0.98] ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
            }`}
          >
            <span className={`font-label text-[10px] uppercase font-bold ${isDark ? 'text-[#B9E6B8]' : 'text-[#1F6B3B]'}`}>
              COMPLETED
            </span>
            <p className="font-headline font-extrabold text-2xl mt-1 tabular-nums">{completedInWindow.length}</p>
            <span className="text-[11px] opacity-75">of {activityTasks.length} tasks · View log</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('insights')}
            className={`p-4 rounded-3xl border text-left transition-transform active:scale-[0.98] ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
            }`}
          >
            <span className="font-label text-[10px] uppercase font-bold text-[#C7471C] dark:text-[#F2784B]">
              SNOOZED
            </span>
            <p className="font-headline font-extrabold text-2xl mt-1 tabular-nums">{snoozedInWindow.length}</p>
            <span className="text-[11px] opacity-75">{areas.length} active areas · Insights</span>
          </button>
        </section>
      </main>
    </div>
  );
}
