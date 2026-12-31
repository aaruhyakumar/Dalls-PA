import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { dailyLogsApi } from '../services/api';
import { getLocalDateKey } from '../utils/dateTime';

export default function LogReviewScreen() {
  const { navigate, goBack, theme, showToast, isAuthenticated } = useApp();
  const isDark = theme === 'dark';

  const [eveningWin, setEveningWin] = useState('');
  const [blockedBy, setBlockedBy] = useState('');
  const [tomorrowPriority, setTomorrowPriority] = useState('');
  const [recentLogs, setRecentLogs] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    dailyLogsApi
      .list()
      .then((res) => setRecentLogs(res?.logs || []))
      .catch(() => {});
  }, [isAuthenticated]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!eveningWin.trim() && !blockedBy.trim() && !tomorrowPriority.trim()) {
      showToast('Write at least one reflection before saving');
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      const res = await dailyLogsApi.save({
        logDate: getLocalDateKey(),
        logType: 'evening',
        wins: eveningWin.trim() ? [eveningWin.trim()] : [],
        challenges: blockedBy.trim() ? [blockedBy.trim()] : [],
        tomorrowFocus: tomorrowPriority.trim() || null,
        notes: eveningWin.trim() || null,
      });
      if (res?.log) {
        setRecentLogs((prev) => [res.log, ...prev.filter((l) => l.id !== res.log.id)]);
      }
      setEveningWin('');
      setBlockedBy('');
      setTomorrowPriority('');
      showToast('Evening log saved');
      navigate('celebration');
    } catch (err) {
      showToast(err.message || 'Could not save daily log');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLog = async (id) => {
    try {
      await dailyLogsApi.remove(id);
      setRecentLogs((prev) => prev.filter((l) => l.id !== id));
      showToast('Reflection deleted');
    } catch (err) {
      showToast(err.message || 'Could not delete reflection');
    }
  };

  return (
    <div className={`min-h-screen w-full px-4 pt-6 pb-28 ${
      isDark ? 'bg-[#0E0E0C] text-white' : 'bg-[#FAF5EA] text-[#14130F]'
    }`}>
      <header className="flex flex-col gap-2 pb-4">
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
          <h1 className="font-headline font-extrabold text-2xl tracking-tight">Log &amp; Review</h1>
          <span className="px-3 py-1 rounded-full bg-[#B9E6B8] text-[#14130F] font-label text-xs font-bold uppercase">
            EVENING RETRO
          </span>
        </div>
        <p className={`text-xs ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
          Reflect on today and set your anchor for tomorrow.
        </p>

        <div className="grid grid-cols-2 gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => navigate('done-log')}
            className={`min-h-[44px] px-3 rounded-2xl border font-label text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
            }`}
          >
            <span className="material-symbols-outlined text-[18px] text-[#5B45E8]" aria-hidden="true">history_edu</span>
            <span>Done Log</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('reviews')}
            className={`min-h-[44px] px-3 rounded-2xl border font-label text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
            }`}
          >
            <span className={`material-symbols-outlined text-[18px] ${isDark ? 'text-[#FFD34D]' : 'text-[#8B6200]'}`} aria-hidden="true">insights</span>
            <span>Weekly Review</span>
          </button>
        </div>
      </header>

      <main className="flex flex-col gap-5">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className={`rounded-3xl p-5 border flex flex-col gap-2.5 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <label htmlFor="retro-win" className="flex items-center gap-2 font-headline font-bold text-sm">
              <span className={`material-symbols-outlined text-[20px] ${isDark ? 'text-[#FFD34D]' : 'text-[#8B6200]'}`} aria-hidden="true">emoji_events</span>
              <span>Today&apos;s Win</span>
            </label>
            <input
              id="retro-win"
              type="text"
              value={eveningWin}
              onChange={(e) => setEveningWin(e.target.value)}
              placeholder="What went well today?"
              className={`w-full min-h-[44px] p-3.5 rounded-2xl border text-xs font-body outline-none focus:border-[#5B45E8] ${
                isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
              }`}
            />
          </div>

          <div className={`rounded-3xl p-5 border flex flex-col gap-2.5 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <label htmlFor="retro-blocker" className="flex items-center gap-2 font-headline font-bold text-sm">
              <span className="material-symbols-outlined text-[20px] text-[#F2784B]" aria-hidden="true">block</span>
              <span>What slipped or blocked you?</span>
            </label>
            <input
              id="retro-blocker"
              type="text"
              value={blockedBy}
              onChange={(e) => setBlockedBy(e.target.value)}
              placeholder="Any blockers or distractions?"
              className={`w-full min-h-[44px] p-3.5 rounded-2xl border text-xs font-body outline-none focus:border-[#5B45E8] ${
                isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
              }`}
            />
          </div>

          <div className={`rounded-3xl p-5 border flex flex-col gap-2.5 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <label htmlFor="retro-tomorrow" className="flex items-center gap-2 font-headline font-bold text-sm">
              <span className="material-symbols-outlined text-[20px] text-[#5B45E8]" aria-hidden="true">flag</span>
              <span>Tomorrow&apos;s #1 Priority</span>
            </label>
            <input
              id="retro-tomorrow"
              type="text"
              value={tomorrowPriority}
              onChange={(e) => setTomorrowPriority(e.target.value)}
              placeholder="Most important focus for tomorrow..."
              className={`w-full min-h-[44px] p-3.5 rounded-2xl border text-xs font-body outline-none focus:border-[#5B45E8] ${
                isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
              }`}
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="mt-1 w-full min-h-[48px] rounded-full bg-[#5B45E8] text-white font-label text-sm font-extrabold flex items-center justify-center gap-2 active:scale-95 transition-transform disabled:opacity-50"
          >
            <span>{saving ? 'Saving...' : 'Complete Evening Retro'}</span>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">done_all</span>
          </button>
        </form>

        {recentLogs.length > 0 && (
          <section className="flex flex-col gap-2.5">
            <h2 className={`font-label text-xs uppercase font-bold ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>RECENT REFLECTIONS</h2>
            {recentLogs.slice(0, 5).map((log) => (
              <article
                key={log.id}
                className={`p-4 rounded-2xl border flex flex-col gap-1 text-xs ${
                  isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] opacity-60 capitalize">
                    {String(log.logDate || '').slice(0, 10)} · {log.logType || 'evening'}
                  </span>
                  <button
                    type="button"
                    aria-label="Delete reflection"
                    onClick={() => handleDeleteLog(log.id)}
                    className="text-[#C7471C] dark:text-[#F2784B] text-[11px] font-bold px-2 min-h-[32px]"
                  >
                    Delete
                  </button>
                </div>
                {Array.isArray(log.wins) && log.wins[0] && <p><strong>Win:</strong> {log.wins[0]}</p>}
                {Array.isArray(log.challenges) && log.challenges[0] && <p><strong>Blocker:</strong> {log.challenges[0]}</p>}
                {log.tomorrowFocus && <p><strong>Next focus:</strong> {log.tomorrowFocus}</p>}
                {(!Array.isArray(log.wins) || !log.wins[0]) && log.notes && <p>{log.notes}</p>}
              </article>
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
