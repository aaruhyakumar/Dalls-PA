import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../context/AppContext';
import { getLocalDateKey } from '../utils/dateTime';

export default function AllTasksInboxScreen() {
  const {
    goBack,
    theme,
    showToast,
    tasks: backendTasks,
    areas,
    completeTask,
    snoozeTask,
    deleteTask,
    setSelectedTask,
    navigate,
    openAddTaskWithDefaults,
  } = useApp();
  const isDark = theme === 'dark';

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('All');
  const [showCleanupSheet, setShowCleanupSheet] = useState(false);
  const [confirmDeleteStale, setConfirmDeleteStale] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [selectedTasks, setSelectedTasks] = useState([]);
  const [busyTaskId, setBusyTaskId] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  useEffect(() => {
    if (!showCleanupSheet) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setShowCleanupSheet(false);
        setConfirmDeleteStale(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showCleanupSheet]);

  const todayKey = getLocalDateKey(new Date());
  const areaNames = Array.from(
    new Set([
      ...(areas || []).map((a) => a.name),
      ...(backendTasks || []).map((t) => t.areas?.name).filter(Boolean),
    ])
  );
  const filters = ['All', 'Today', 'Overdue', ...areaNames];

  const allTasks = (backendTasks || [])
    .filter((t) => !['completed', 'cancelled', 'skipped'].includes(t.status))
    .map((t) => {
      const scheduledKey = t.scheduledDate ? getLocalDateKey(new Date(t.scheduledDate)) : null;
      const isOverdue = Boolean(scheduledKey && scheduledKey < todayKey);
      const isToday = scheduledKey === todayKey;
      return {
        ...t,
        area: t.areas?.name || 'Personal',
        due: scheduledKey
          ? `${isToday ? 'Today' : scheduledKey}${t.scheduledTime ? ` ${t.scheduledTime}` : ''}`
          : t.status === 'snoozed'
          ? 'Snoozed'
          : 'Inbox',
        priority: t.priority ? t.priority.charAt(0).toUpperCase() + t.priority.slice(1) : 'Medium',
        stale: isOverdue || (t.snoozeCount || 0) > 1,
        isToday,
        isOverdue,
      };
    });

  const staleTasks = allTasks.filter((t) => t.stale);

  const filteredTasks = allTasks
    .filter((t) => {
      if (activeFilter === 'Today') return t.isToday;
      if (activeFilter === 'Overdue') return t.isOverdue || t.stale;
      if (activeFilter !== 'All') return t.area === activeFilter;
      return true;
    })
    .filter((t) => t.title.toLowerCase().includes(searchQuery.toLowerCase()));

  const toggleSelect = (id) => {
    setConfirmBulkDelete(false);
    setSelectedTasks((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const getTomorrow9AM = () => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9, 0, 0).toISOString();
  };

  const handleBulkComplete = async () => {
    if (bulkBusy || selectedTasks.length === 0) return;
    setBulkBusy(true);
    const visibleIds = new Set(filteredTasks.map((t) => t.id));
    const targetIds = selectedTasks.filter((id) => visibleIds.has(id));
    if (targetIds.length === 0) {
      setSelectedTasks([]);
      setBulkBusy(false);
      return;
    }
    const results = await Promise.allSettled(targetIds.map((id) => completeTask(id)));
    const succeededIds = new Set(targetIds.filter((_, i) => results[i].status === 'fulfilled'));
    const failCount = targetIds.length - succeededIds.size;
    setSelectedTasks((prev) => prev.filter((id) => !succeededIds.has(id) && visibleIds.has(id)));
    showToast(failCount > 0 ? `Completed ${succeededIds.size}, ${failCount} failed` : `Completed ${succeededIds.size} ${succeededIds.size === 1 ? 'task' : 'tasks'}`);
    setBulkBusy(false);
  };

  const handleBulkTomorrow = async () => {
    if (bulkBusy || selectedTasks.length === 0) return;
    setBulkBusy(true);
    const visibleIds = new Set(filteredTasks.map((t) => t.id));
    const targetIds = selectedTasks.filter((id) => visibleIds.has(id));
    const tomorrow = getTomorrow9AM();
    const results = await Promise.allSettled(targetIds.map((id) => snoozeTask(id, tomorrow)));
    const succeededIds = new Set(targetIds.filter((_, i) => results[i].status === 'fulfilled'));
    const failCount = targetIds.length - succeededIds.size;
    setSelectedTasks((prev) => prev.filter((id) => !succeededIds.has(id) && visibleIds.has(id)));
    showToast(failCount > 0 ? `Rescheduled ${succeededIds.size}, ${failCount} failed` : `Rescheduled ${succeededIds.size} ${succeededIds.size === 1 ? 'task' : 'tasks'} to tomorrow`);
    setBulkBusy(false);
  };

  const handleBulkDelete = async () => {
    if (bulkBusy || selectedTasks.length === 0) return;
    setBulkBusy(true);
    const visibleIds = new Set(filteredTasks.map((t) => t.id));
    const targetIds = selectedTasks.filter((id) => visibleIds.has(id));
    const results = await Promise.allSettled(targetIds.map((id) => deleteTask(id)));
    const succeededIds = new Set(targetIds.filter((_, i) => results[i].status === 'fulfilled'));
    const failCount = targetIds.length - succeededIds.size;
    setSelectedTasks((prev) => prev.filter((id) => !succeededIds.has(id) && visibleIds.has(id)));
    setConfirmBulkDelete(false);
    showToast(failCount > 0 ? `Deleted ${succeededIds.size}, ${failCount} failed` : `Deleted ${succeededIds.size} ${succeededIds.size === 1 ? 'task' : 'tasks'}`);
    setBulkBusy(false);
  };

  const handleScheduleStaleTomorrow = async () => {
    if (bulkBusy) return;
    setBulkBusy(true);
    const tomorrow = getTomorrow9AM();
    const results = await Promise.allSettled(staleTasks.map((t) => snoozeTask(t.id, tomorrow)));
    const ok = results.filter((r) => r.status === 'fulfilled').length;
    const fail = results.length - ok;
    showToast(fail > 0 ? `Rescheduled ${ok} stale tasks (${fail} failed)` : `Rescheduled ${ok} stale tasks`);
    setShowCleanupSheet(false);
    setBulkBusy(false);
  };

  const handleDeleteStale = async () => {
    if (bulkBusy) return;
    setBulkBusy(true);
    let ok = 0;
    try {
      for (const t of staleTasks) {
        await deleteTask(t.id);
        ok += 1;
      }
      showToast(`Removed ${ok} stale tasks`);
      setConfirmDeleteStale(false);
      setShowCleanupSheet(false);
    } catch (err) {
      showToast(err.message || 'Could not delete all stale tasks');
    } finally {
      setBulkBusy(false);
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
          <span className="font-label text-xs uppercase font-extrabold text-[#5B45E8]">
            ALL TASKS &amp; INBOX
          </span>
          <button
            type="button"
            onClick={() => {
              setConfirmDeleteStale(false);
              setShowCleanupSheet(true);
            }}
            className="min-h-[44px] px-2 text-xs text-[#C7471C] dark:text-[#F2784B] font-bold flex items-center gap-1"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">cleaning_services</span>
            <span>Clean Stale</span>
          </button>
        </div>

        <div>
          <h1 className="font-headline font-extrabold text-2xl tracking-tight">Tasks Repository</h1>
          <p className={`text-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
            Search, filter, and organize all your active tasks.
          </p>
        </div>

        <div className={`p-2 rounded-full border flex items-center gap-2 ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <span className="material-symbols-outlined text-[20px] ml-2 opacity-60" aria-hidden="true">search</span>
          <label htmlFor="tasks-search-input" className="sr-only">
            Search tasks by title
          </label>
          <input
            id="tasks-search-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title..."
            className="flex-1 min-h-[44px] bg-transparent text-xs font-body outline-none"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {filters.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setActiveFilter(f)}
              className={`shrink-0 min-h-[44px] px-4 rounded-full text-xs font-bold font-label transition-colors ${
                activeFilter === f
                  ? 'bg-[#5B45E8] text-white'
                  : isDark ? 'bg-[#1E1D1A] text-[#C8C3B8]' : 'bg-white text-[#5E5A52]'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </header>

      {selectedTasks.length > 0 && (
        <div
          aria-label="Bulk task actions"
          className={`mb-3 p-3 rounded-2xl border flex flex-col gap-2 ${
            isDark ? 'bg-[#1E1D1A] border-[#5B45E8]' : 'bg-white border-[#5B45E8]'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold">
            <span>{selectedTasks.length} selected</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedTasks(filteredTasks.map((t) => t.id))}
                className="min-h-[44px] px-2 text-[#5B45E8]"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedTasks([]);
                  setConfirmBulkDelete(false);
                }}
                className="min-h-[44px] px-2 opacity-75"
              >
                Clear
              </button>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={bulkBusy}
              onClick={handleBulkComplete}
              className="min-h-[44px] rounded-xl bg-[#B9E6B8] text-[#14130F] font-label text-xs font-bold disabled:opacity-50"
            >
              Done
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={handleBulkTomorrow}
              className="min-h-[44px] rounded-xl bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold disabled:opacity-50"
            >
              Tomorrow
            </button>
            {confirmBulkDelete ? (
              <button
                type="button"
                disabled={bulkBusy}
                onClick={handleBulkDelete}
                className="min-h-[44px] rounded-xl bg-[#F2784B] text-[#14130F] font-label text-xs font-bold disabled:opacity-50"
              >
                Confirm Del
              </button>
            ) : (
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => setConfirmBulkDelete(true)}
                className="min-h-[44px] rounded-xl border border-[#F2784B] text-[#C7471C] dark:text-[#F2784B] font-label text-xs font-bold disabled:opacity-50"
              >
                Delete
              </button>
            )}
          </div>
        </div>
      )}

      <main className="flex flex-col gap-2.5">
        {filteredTasks.length === 0 ? (
          <div className={`rounded-3xl p-8 border text-center flex flex-col items-center gap-3 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <span className="material-symbols-outlined text-4xl opacity-60" aria-hidden="true">inbox</span>
            <h2 className="font-headline font-bold text-lg">No matching tasks</h2>
            <p className={`text-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
              Add a task or adjust your filter to see items here.
            </p>
            <button
              type="button"
              onClick={() => openAddTaskWithDefaults(null)}
              className="min-h-[44px] px-5 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold"
            >
              Add a task
            </button>
          </div>
        ) : (
          filteredTasks.map((t, idx) => {
            const isSelected = selectedTasks.includes(t.id);
            return (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.025, 0.16), duration: 0.2 }}
                className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                  isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleSelect(t.id)}
                  aria-label={isSelected ? `Deselect ${t.title}` : `Select ${t.title}`}
                  aria-pressed={isSelected}
                  className="w-11 h-11 flex items-center justify-center shrink-0"
                >
                  <span
                    className={`w-6 h-6 rounded-full border flex items-center justify-center ${
                      isSelected ? 'bg-[#5B45E8] border-[#5B45E8] text-white' : 'border-gray-400'
                    }`}
                  >
                    {isSelected && <span className="material-symbols-outlined text-[16px]" aria-hidden="true">check</span>}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedTask(t);
                    navigate('task-detail');
                  }}
                  className="flex-1 min-w-0 text-left min-h-[44px] flex flex-col justify-center"
                >
                  <div className="flex items-center gap-2">
                    <h3 className="font-headline font-bold text-sm truncate">{t.title}</h3>
                    {t.stale && (
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#F2784B] text-[#14130F]">
                        STALE
                      </span>
                    )}
                  </div>
                  <span className={`text-[11px] ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
                    {t.area} · Due: {t.due} · {t.priority}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={busyTaskId === t.id}
                  onClick={async () => {
                    setBusyTaskId(t.id);
                    try {
                      await completeTask(t.id);
                      showToast(`Done: ${t.title}`);
                    } catch (err) {
                      showToast(err.message || 'Could not complete task');
                    } finally {
                      setBusyTaskId(null);
                    }
                  }}
                  aria-label={`Complete ${t.title}`}
                  className="w-11 h-11 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center shrink-0 disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">check</span>
                </button>
              </motion.div>
            );
          })
        )}
      </main>

      {showCleanupSheet && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-end justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowCleanupSheet(false);
              setConfirmDeleteStale(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cleanup-dialog-title"
            className={`w-full max-w-sm rounded-3xl p-6 border flex flex-col gap-4 shadow-2xl ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span id="cleanup-dialog-title" className="font-label text-xs uppercase font-extrabold text-[#C7471C] dark:text-[#F2784B]">
                STALE TASKS CLEANUP
              </span>
              <button
                type="button"
                onClick={() => {
                  setShowCleanupSheet(false);
                  setConfirmDeleteStale(false);
                }}
                aria-label="Close cleanup sheet"
                className="w-11 h-11 rounded-full flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
              </button>
            </div>
            <h3 className="font-headline font-bold text-lg">
              {staleTasks.length} {staleTasks.length === 1 ? 'task is' : 'tasks are'} overdue or snoozed repeatedly
            </h3>
            <p className={`text-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
              Choose whether to reschedule stale tasks for tomorrow or remove them from your inbox.
            </p>

            {staleTasks.length > 0 && (
              <div className="flex flex-col gap-2 pt-2">
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={handleScheduleStaleTomorrow}
                  className="w-full min-h-[44px] rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold disabled:opacity-50"
                >
                  Reschedule All to Tomorrow
                </button>
                {confirmDeleteStale ? (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteStale(false)}
                      className={`min-h-[44px] rounded-full border font-label text-xs font-bold ${isDark ? 'border-[#3A3935] text-white' : 'border-[#E3DAC4] text-[#14130F]'}`}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={handleDeleteStale}
                      className="min-h-[44px] rounded-full bg-[#F2784B] text-[#14130F] font-label text-xs font-bold disabled:opacity-50"
                    >
                      Confirm Delete
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() => setConfirmDeleteStale(true)}
                    className="w-full min-h-[44px] rounded-full bg-[#F2784B] text-[#14130F] font-label text-xs font-bold disabled:opacity-50"
                  >
                    Delete Stale Tasks
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
