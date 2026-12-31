import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { statsApi, aiApi } from '../services/api';

export default function InsightsScreen() {
  const { goBack, theme, showToast, tasks, habits, isAuthenticated } = useApp();
  const isDark = theme === 'dark';
  const [serverStats, setServerStats] = useState(null);
  const [aiReview, setAiReview] = useState(null);
  const [loadingAI, setLoadingAI] = useState(false);

  const handleGenerateAIReview = async () => {
    if (loadingAI || !isAuthenticated) return;
    setLoadingAI(true);
    try {
      const res = await aiApi.weeklyReview();
      setAiReview(res);
    } catch (err) {
      showToast(err.message || 'Could not generate AI summary');
    } finally {
      setLoadingAI(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    statsApi.get()
      .then((res) => {
        if (active) setServerStats(res?.stats || res || null);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [isAuthenticated]);

  const totalTasks = (tasks || []).length;
  const completedTasks = (tasks || []).filter((t) => t.status === 'completed');
  const snoozedTasks = (tasks || []).filter((t) => (t.snoozeCount || 0) > 0);
  const completionRate = totalTasks > 0 ? Math.round((completedTasks.length / totalTasks) * 100) : 0;

  const areaCounts = (tasks || []).reduce((acc, t) => {
    const name = t.areas?.name || 'Personal';
    acc[name] = (acc[name] || 0) + 1;
    return acc;
  }, {});
  const topArea = Object.entries(areaCounts).sort((a, b) => b[1] - a[1])[0] || null;
  const bestStreak = (habits || []).reduce(
    (max, h) => Math.max(max, Number(h.streakBest) || Number(h.streakCurrent) || 0),
    0
  );
  const activeStreak = (habits || []).reduce((max, h) => Math.max(max, Number(h.streakCurrent) || 0), 0);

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
            INSIGHTS &amp; PATTERNS
          </span>
          <div className="w-11"></div>
        </div>

        <div>
          <h1 className="font-headline font-extrabold text-2xl tracking-tight">Pattern Mirror</h1>
          <p className={`text-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
            Metrics calculated directly from your tasks and habits.
          </p>
        </div>
      </header>

      <main className="flex flex-col gap-5">
        <article className="p-6 rounded-3xl bg-[#5B45E8] text-white flex flex-col gap-3 shadow-lg">
          <span className="font-label text-xs uppercase font-extrabold text-[#FFD34D]">
            ACTIVITY SUMMARY
          </span>
          {totalTasks === 0 ? (
            <p className="text-xs text-[#E5E0FF] leading-relaxed">
              Add and complete tasks to unlock behavioral insights here.
            </p>
          ) : (
            <>
              <h2 className="font-headline font-extrabold text-xl leading-snug">
                {completionRate}% completion rate across {totalTasks} {totalTasks === 1 ? 'task' : 'tasks'}
              </h2>
              <p className="text-xs text-[#E5E0FF] leading-relaxed">
                {topArea
                  ? `Most active area: ${topArea[0]} (${topArea[1]} ${topArea[1] === 1 ? 'task' : 'tasks'}). `
                  : ''}
                Active streak: {activeStreak} days · Best ever: {bestStreak} days.
              </p>
            </>
          )}
        </article>

        <section className={`p-5 rounded-3xl border flex flex-col gap-3 ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <span className={`font-label text-xs uppercase font-extrabold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>
            TASK &amp; HABIT BREAKDOWN
          </span>

          <div className="space-y-2.5 text-xs font-medium">
            <div className="p-3 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-between">
              <span>Completed tasks</span>
              <span className={`font-bold tabular-nums ${isDark ? 'text-[#B9E6B8]' : 'text-[#1F6B3B]'}`}>
                {completedTasks.length}
              </span>
            </div>
            <div className="p-3 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-between">
              <span>Tasks snoozed at least once</span>
              <span className="font-bold text-[#C7471C] dark:text-[#F2784B] tabular-nums">
                {snoozedTasks.length}
              </span>
            </div>
            <div className="p-3 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-between">
              <span>Tracked habits</span>
              <span className={`font-bold tabular-nums ${isDark ? 'text-[#FFD34D]' : 'text-[#9A6B00]'}`}>
                {(habits || []).length}
              </span>
            </div>
            {serverStats && (
              <div className="p-3 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-between">
                <span>Total focus minutes logged</span>
                <span className={`font-bold tabular-nums ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>
                  {Number(serverStats.totalFocusMinutes || 0)} min
                </span>
              </div>
            )}
          </div>
        </section>

        <section className={`p-5 rounded-3xl border flex flex-col gap-3 ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <div className="flex items-center justify-between gap-2">
            <span className={`font-label text-xs uppercase font-extrabold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>
              AI WEEKLY SUMMARY
            </span>
            <button
              type="button"
              disabled={loadingAI || !isAuthenticated}
              onClick={handleGenerateAIReview}
              className="min-h-[40px] px-3.5 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold disabled:opacity-60"
            >
              {loadingAI ? 'Analyzing...' : aiReview ? 'Refresh' : 'Generate'}
            </button>
          </div>
          {aiReview ? (
            <div className="flex flex-col gap-2 text-xs leading-relaxed">
              <p className="font-headline font-bold text-sm">{aiReview.headline}</p>
              <p><strong>Wins:</strong> {aiReview.wins}</p>
              <p><strong>Pattern:</strong> {aiReview.pattern}</p>
              <p><strong>Next step:</strong> {aiReview.suggestion}</p>
            </div>
          ) : (
            <p className={`text-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
              Tap Generate for a personalized AI reflection across tasks, habits, focus time, and monthly spending.
            </p>
          )}
        </section>
      </main>
    </div>
  );
}
