import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { useCurrentDateTime, addDays, formatFullDate, getLocalDateKey } from '../utils/dateTime';

export default function DoneLogScreen() {
  const { goBack, theme, showToast, tasks, areas, updateTask, completeTask } = useApp();
  const isDark = theme === 'dark';
  const now = useCurrentDateTime();

  const [search, setSearch] = useState('');
  const [activeArea, setActiveArea] = useState('All');
  const [reopeningId, setReopeningId] = useState(null);

  const todayKey = getLocalDateKey(now);
  const yesterdayKey = getLocalDateKey(addDays(now, -1));

  const completedTasks = (tasks || []).filter((t) => t.status === 'completed');
  const hasUncategorized = completedTasks.some((t) => !t.areas?.name);
  const filterAreas = [
    'All',
    ...Array.from(
      new Set([
        ...(areas || []).map((a) => a.name),
        ...completedTasks.map((t) => t.areas?.name).filter(Boolean),
        ...(hasUncategorized ? ['General'] : []),
      ])
    ),
  ];

  const groupedByKey = completedTasks.reduce((acc, t) => {
    const dt = new Date(t.completedAt || t.updatedAt || t.createdAt || now);
    const key = getLocalDateKey(dt);
    let label = formatFullDate(dt);
    if (key === todayKey) label = `Today · ${formatFullDate(dt)}`;
    else if (key === yesterdayKey) label = `Yesterday · ${formatFullDate(dt)}`;

    if (!acc[key]) acc[key] = { key, date: label, items: [] };
    acc[key].items.push({
      id: t.id,
      time: dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      title: t.title,
      area: t.areas?.name || 'General',
      hasScheduledDate: Boolean(t.scheduledDate),
    });
    return acc;
  }, {});

  const history = Object.values(groupedByKey).sort((a, b) => b.key.localeCompare(a.key));

  const filteredHistory = history
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        const areaMatch = activeArea === 'All' || item.area === activeArea;
        const searchMatch = item.title.toLowerCase().includes(search.toLowerCase());
        return areaMatch && searchMatch;
      }),
    }))
    .filter((group) => group.items.length > 0);

  const handleReopen = async (item) => {
    if (reopeningId) return;
    setReopeningId(item.id);
    try {
      await updateTask(item.id, { status: item.hasScheduledDate ? 'scheduled' : 'inbox' });
      showToast(`Reopened "${item.title}"`, {
        onUndo: () => completeTask(item.id),
      });
    } catch (err) {
      showToast(err.message || 'Could not reopen task');
    } finally {
      setReopeningId(null);
    }
  };

  return (
    <div className={`min-h-screen w-full px-4 pt-6 pb-28 ${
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
          <span className={`font-label text-xs uppercase font-extrabold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>
            DONE LOG
          </span>
          <span className={`px-3 py-1 rounded-full text-xs font-bold tabular-nums ${isDark ? 'bg-[#5B45E8]/25 text-[#C9BEFF]' : 'bg-[#5B45E8]/15 text-[#5B45E8]'}`}>
            {completedTasks.length} Done
          </span>
        </div>

        <div>
          <h1 className="font-headline font-extrabold text-2xl tracking-tight">Proof of Work</h1>
          <p className={`text-xs ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
            Everything you have completed, grouped by date.
          </p>
        </div>

        <div className={`p-2 rounded-full border flex items-center gap-2 ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <span className="material-symbols-outlined text-[20px] ml-2 opacity-60" aria-hidden="true">search</span>
          <label htmlFor="done-log-search" className="sr-only">
            Search completed tasks
          </label>
          <input
            id="done-log-search"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search completed work..."
            className="flex-1 min-h-[44px] bg-transparent text-xs font-body outline-none"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {filterAreas.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setActiveArea(a)}
              className={`shrink-0 min-h-[44px] px-4 rounded-full text-xs font-bold font-label ${
                activeArea === a
                  ? 'bg-[#5B45E8] text-white'
                  : isDark ? 'bg-[#1E1D1A] text-[#A29E93]' : 'bg-white text-[#5E5A52]'
              }`}
            >
              {a}
            </button>
          ))}
        </div>
      </header>

      <main className="flex flex-col gap-5 pt-2">
        {completedTasks.length === 0 ? (
          <div className={`rounded-3xl p-8 border text-center flex flex-col items-center gap-2 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <span className="material-symbols-outlined text-4xl opacity-60" aria-hidden="true">check_circle</span>
            <h2 className="font-headline font-bold text-lg">No completed tasks yet</h2>
            <p className={`text-xs ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
              Tasks you mark as done will appear here automatically.
            </p>
          </div>
        ) : filteredHistory.length === 0 ? (
          <div className={`rounded-3xl p-8 border text-center flex flex-col items-center gap-3 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <span className="material-symbols-outlined text-4xl opacity-60" aria-hidden="true">search_off</span>
            <h2 className="font-headline font-bold text-lg">No matching completed tasks</h2>
            <p className={`text-xs ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
              Try clearing your search or area filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setActiveArea('All');
              }}
              className="min-h-[44px] px-5 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold"
            >
              Clear filters
            </button>
          </div>
        ) : (
          filteredHistory.map((group) => (
            <section key={group.key} className="flex flex-col gap-2.5">
              <span className={`font-label text-xs uppercase font-bold ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
                {group.date}
              </span>
              {group.items.map((item) => (
                <div
                  key={item.id}
                  className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                    isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 h-7 rounded-full bg-[#B9E6B8] text-[#14130F] flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">check</span>
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-headline font-bold text-sm truncate">{item.title}</h3>
                      <p className={`text-[11px] ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
                        {item.area} · {item.time}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={reopeningId === item.id}
                    onClick={() => handleReopen(item)}
                    aria-label={`Reopen ${item.title}`}
                    className={`min-h-[44px] px-3 rounded-full border font-label text-xs font-bold shrink-0 disabled:opacity-50 ${isDark ? 'border-[#3A3935] text-white' : 'border-[#E3DAC4] text-[#14130F]'}`}
                  >
                    Reopen
                  </button>
                </div>
              ))}
            </section>
          ))
        )}
      </main>
    </div>
  );
}
