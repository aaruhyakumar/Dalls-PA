import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { useCurrentDateTime, getGreeting, formatCurrentDateTime, getLocalDateKey } from '../utils/dateTime';
import { dailyLogsApi } from '../services/api';

export default function MorningEveningScreen() {
  const { navigate, goBack, theme, openVoiceCapture, showToast, user, tasks, habits } = useApp();
  const isDark = theme === 'dark';
  const now = useCurrentDateTime();
  const firstName = user?.fullName ? user.fullName.split(' ')[0] : '';
  const [activeTab, setActiveTab] = useState(now.getHours() >= 17 ? 'evening' : 'morning');
  const [eveningWin, setEveningWin] = useState('');
  const [saving, setSaving] = useState(false);

  const topTasks = (tasks || []).filter((t) => t.status !== 'completed').slice(0, 3);
  const bestStreak = (habits || []).reduce((max, h) => Math.max(max, Number(h.streakCurrent) || 0), 0);

  const handleSaveEvening = async () => {
    if (!eveningWin.trim()) {
      showToast("Write today's win first");
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      await dailyLogsApi.save({
        logDate: getLocalDateKey(),
        logType: 'evening',
        wins: [eveningWin.trim()],
        notes: eveningWin.trim(),
      });
      showToast('Evening check-in saved');
      setEveningWin('');
      navigate('celebration');
    } catch (err) {
      showToast(err.message || 'Could not save evening check-in');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`min-h-screen w-full px-4 pt-6 pb-28 flex flex-col justify-between ${
      isDark ? 'bg-[#0E0E0C] text-white' : 'bg-[#FAF5EA] text-[#14130F]'
    }`}>
      <header className="flex flex-col gap-3 pb-3">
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
          <h1 className="font-headline font-extrabold text-2xl tracking-tight">Rhythms</h1>
          <div className={`p-1 rounded-full border flex items-center ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <button
              type="button"
              onClick={() => setActiveTab('morning')}
              className={`min-h-[44px] px-4 rounded-full text-xs font-bold font-label transition-colors ${
                activeTab === 'morning'
                  ? 'bg-[#FFD34D] text-[#14130F]'
                  : isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'
              }`}
            >
              Morning
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('evening')}
              className={`min-h-[44px] px-4 rounded-full text-xs font-bold font-label transition-colors ${
                activeTab === 'evening'
                  ? 'bg-[#5B45E8] text-white'
                  : isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'
              }`}
            >
              Evening
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col gap-4">
        {activeTab === 'morning' ? (
          <div className="flex flex-col gap-4">
            <article className="rounded-3xl bg-[#5B45E8] text-white p-6 flex flex-col gap-4 shadow-lg relative overflow-hidden">
              <div className="w-24 h-24 rounded-full bg-[#FFD34D] opacity-15 absolute -right-6 -top-6" aria-hidden="true" />
              <div className="flex items-center justify-between relative z-10">
                <span className="font-label text-xs uppercase font-extrabold text-[#C9BEFF]">
                  DAILY KICKOFF
                </span>
                <span className="font-mono text-xs font-bold text-[#FFD34D]">
                  {topTasks.length} {topTasks.length === 1 ? 'priority' : 'priorities'}
                </span>
              </div>
              <div className="relative z-10">
                <h2 className="font-headline font-extrabold text-2xl">
                  {firstName ? `${getGreeting(now)}, ${firstName}` : getGreeting(now)}
                </h2>
                <p className="text-[11px] font-mono text-[#C9BEFF]/80 mt-0.5 tabular-nums">
                  {formatCurrentDateTime(now)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('briefing')}
                className="relative z-10 min-h-[48px] px-6 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-sm font-extrabold flex items-center justify-center gap-2 active:scale-95 transition-transform"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">play_circle</span>
                <span>Open Daily Briefing</span>
              </button>
            </article>

            <div className={`rounded-3xl p-5 border flex flex-col gap-3 ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
            }`}>
              <span className={`font-label text-xs uppercase font-bold ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>TODAY&apos;S TOP TASKS</span>
              {topTasks.length === 0 ? (
                <p className="text-xs opacity-60">No pending tasks yet. Add tasks to plan your day.</p>
              ) : (
                <div className="space-y-2.5 text-xs font-semibold">
                  {topTasks.map((t, idx) => (
                    <div key={t.id} className="p-3 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-between gap-2">
                      <span className="truncate">{idx + 1}. {t.title}</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#FFD34D] text-[#14130F] font-bold text-[10px] uppercase shrink-0">
                        {t.areas?.name || t.priority || 'TASK'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <article className={`rounded-3xl p-6 border flex flex-col gap-4 ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
            }`}>
              <div className="flex items-center justify-between">
                <span className={`font-label text-xs uppercase font-extrabold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>
                  EVENING WIND DOWN
                </span>
                <span className={`text-xs font-bold ${isDark ? 'text-[#B9E6B8]' : 'text-[#1F6A2E]'}`}>{bestStreak}-day streak</span>
              </div>
              <h2 className="font-headline font-extrabold text-xl">
                What did you finish today?
              </h2>

              <button
                type="button"
                onClick={openVoiceCapture}
                className={`w-full min-h-[44px] rounded-full border border-dashed font-label text-xs font-bold flex items-center justify-center gap-2 active:scale-95 ${
                  isDark ? 'border-[#C9BEFF] text-[#C9BEFF]' : 'border-[#5B45E8] text-[#5B45E8]'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">mic</span>
                <span>Capture by voice</span>
              </button>

              <div className="flex flex-col gap-1.5 pt-1">
                <label htmlFor="evening-win-input" className="font-label text-xs uppercase font-bold opacity-75">
                  Today&apos;s Win (One line)
                </label>
                <input
                  id="evening-win-input"
                  type="text"
                  value={eveningWin}
                  onChange={(e) => setEveningWin(e.target.value)}
                  placeholder="Write your main win from today..."
                  className={`w-full min-h-[44px] p-3.5 rounded-2xl border text-xs outline-none focus:border-[#5B45E8] ${
                    isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
                  }`}
                />
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={handleSaveEvening}
                className="min-h-[48px] rounded-full bg-[#5B45E8] text-white font-label text-xs font-extrabold flex items-center justify-center active:scale-95 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save & Finish Day'}
              </button>
            </article>
          </div>
        )}
      </main>
    </div>
  );
}
