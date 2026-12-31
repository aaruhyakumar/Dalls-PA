import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../context/AppContext';
import {
  useCurrentDateTime,
  getGreeting,
  getLocalDateKey,
  getWeekDaysCenteredOn,
  formatCurrentDateTime,
} from '../utils/dateTime';

export default function TodayDashboardScreen() {
  const {
    navigate,
    theme,
    showToast,
    openMenuSheet,
    openSearch,
    user,
    tasks: backendTasks,
    habits,
    completeTask,
    updateTask,
    snoozeTask,
    deleteTask,
    setSelectedTask,
    startFocusSession,
    openAddTaskWithDefaults,
  } = useApp();
  const isDark = theme === 'dark';
  const now = useCurrentDateTime();
  const todayKey = getLocalDateKey(now);
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);
  const [busyTaskId, setBusyTaskId] = useState(null);
  const weekDays = getWeekDaysCenteredOn(now);

  useEffect(() => {
    setSelectedDateKey(todayKey);
  }, [todayKey]);

  const areaColorPalette = [
    'bg-lilac text-[#14130F]',
    'bg-yellow text-[#14130F]',
    'bg-green text-[#14130F]',
    'bg-orange text-[#14130F]',
    'bg-sky text-[#14130F]',
  ];

  const getAreaColor = (areaName) => {
    let hash = 0;
    for (let i = 0; i < areaName.length; i += 1) {
      hash = (hash * 31 + areaName.charCodeAt(i)) >>> 0;
    }
    return areaColorPalette[hash % areaColorPalette.length];
  };

  const toDateKey = (value) => {
    if (!value) return null;
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    return getLocalDateKey(new Date(value));
  };

  const activeTasks = (backendTasks || []).filter(
    (t) => !['completed', 'cancelled', 'skipped'].includes(t.status)
  );
  const overdueTasks = activeTasks.filter((t) => {
    if (!t.scheduledDate) return false;
    return toDateKey(t.scheduledDate) < todayKey;
  });
  const handleMoveOverdueToToday = async (task) => {
    try {
      await updateTask(task.id, { scheduledDate: todayKey, status: 'scheduled' });
      showToast(`Moved "${task.title}" to today`);
    } catch (err) {
      showToast(err.message || 'Could not move task');
    }
  };
  const handleMoveOverdueToTomorrow = async (task) => {
    try {
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9, 0, 0).toISOString();
      await snoozeTask(task.id, tomorrow);
      showToast(`Moved "${task.title}" to tomorrow`);
    } catch (err) {
      showToast(err.message || 'Could not move task');
    }
  };
  const handleDropOverdue = async (task) => {
    try {
      await deleteTask(task.id);
      showToast(`Dropped "${task.title}"`);
    } catch (err) {
      showToast(err.message || 'Could not drop task');
    }
  };
  const handleMoveAllOverdueToday = async () => {
    for (const t of overdueTasks) {
      await updateTask(t.id, { scheduledDate: todayKey, status: 'scheduled' }).catch(() => {});
    }
    showToast(`Moved ${overdueTasks.length} carried-over task${overdueTasks.length === 1 ? '' : 's'} to today`);
  };
  const completedTodayCount = (backendTasks || []).filter((t) => {
    if (t.status !== 'completed') return false;
    const doneKey = toDateKey(t.completedAt || t.updatedAt);
    return doneKey === selectedDateKey;
  }).length;

  const priorityRank = { urgent: 0, high: 1, medium: 2, low: 3 };
  const isSelectedToday = selectedDateKey === todayKey;
  const visibleTasks = activeTasks
    .filter((t) => {
      if (!t.scheduledDate) return isSelectedToday;
      return toDateKey(t.scheduledDate) === selectedDateKey;
    })
    .map((t) => {
      const areaName = t.areas?.name || 'Personal';
      const rawPrio = String(t.priority || 'medium').toLowerCase();
      const prio = rawPrio.charAt(0).toUpperCase() + rawPrio.slice(1);
      return {
        ...t,
        area: areaName,
        time: t.scheduledTime || (isSelectedToday ? 'Today' : selectedDateKey),
        priority: prio,
        priorityRaw: rawPrio,
        color: getAreaColor(areaName),
      };
    })
    .sort((a, b) => {
      const pDiff = (priorityRank[a.priorityRaw] ?? 2) - (priorityRank[b.priorityRaw] ?? 2);
      if (pDiff !== 0) return pDiff;
      return String(a.scheduledTime || '99:99').localeCompare(String(b.scheduledTime || '99:99'));
    });

  const dayTotalCount = visibleTasks.length + completedTodayCount;
  const topTask = visibleTasks[0] || null;
  const topPriorityBadgeCls =
    topTask?.priorityRaw === 'urgent'
      ? 'bg-[#E5484D] text-white'
      : topTask?.priorityRaw === 'high'
      ? 'bg-[#F2784B] text-[#14130F]'
      : topTask?.priorityRaw === 'medium'
      ? 'bg-[#FFD34D] text-[#14130F]'
      : 'bg-[#B9E6B8] text-[#14130F]';
  const bestHabitStreak = (habits || []).reduce(
    (max, h) => Math.max(max, Number(h.streakCurrent) || 0),
    0
  );
  const progressCircumference = 106.8;
  const progressRatio = dayTotalCount > 0 ? completedTodayCount / dayTotalCount : 0;
  const progressOffset = progressCircumference * (1 - progressRatio);

  const handleComplete = async (task) => {
    if (busyTaskId) return;
    setBusyTaskId(task.id);
    const previousStatus = task.status || 'scheduled';
    try {
      await completeTask(task.id);
      showToast(`Done: ${task.title}`, {
        undoLabel: 'Undo',
        onUndo: async () => {
          await updateTask(task.id, { status: previousStatus });
          showToast(`Restored: ${task.title}`);
        },
      });
    } catch (err) {
      showToast(err.message || 'Could not complete task');
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleSnoozeTop = async () => {
    if (!topTask || busyTaskId) return;
    setBusyTaskId(topTask.id);
    const prevDate = topTask.scheduledDate || null;
    const prevStatus = topTask.status || 'scheduled';
    try {
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9, 0, 0).toISOString();
      await snoozeTask(topTask.id, tomorrow);
      showToast(`Snoozed: ${topTask.title}`, {
        onUndo: () => updateTask(topTask.id, { status: prevStatus, scheduledDate: prevDate }),
      });
    } catch (err) {
      showToast(err.message || 'Could not snooze task');
    } finally {
      setBusyTaskId(null);
    }
  };

  return (
    <div className={`min-h-screen w-full px-4 pt-6 pb-36 ${isDark ? 'bg-[#0E0E0C] text-white' : 'bg-[#FAF5EA] text-[#14130F]'}`}>
      <header className="flex flex-col gap-3 pb-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <img
              src="/assets/dalls-logo.png"
              alt="Dalls"
              draggable={false}
              className="w-9 h-9 rounded-xl object-cover shrink-0 border border-[#5B45E8]/40"
            />
            <div className="flex flex-col min-w-0">
              <span className={`font-body text-sm font-semibold truncate ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
                {user?.fullName ? `${getGreeting(now)}, ${user.fullName.split(' ')[0]}` : getGreeting(now)}
              </span>
              <span className={`font-mono text-[11px] tabular-nums truncate ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
                {formatCurrentDateTime(now)}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate('habits')}
              aria-label={`${bestHabitStreak}-day streak`}
              className={`inline-flex items-center gap-1 px-2.5 min-h-[40px] rounded-full font-label text-xs font-bold tabular-nums whitespace-nowrap shrink-0 ${
                isDark ? 'bg-[#1E1D1A] border border-[#3A3935] text-white' : 'bg-white border border-[#E3DAC4] text-[#14130F]'
              }`}
            >
              <span>🔥 {bestHabitStreak}d</span>
            </button>
            <button
              type="button"
              onClick={() => openSearch()}
              aria-label="Global search"
              className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 border ${
                isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
              }`}
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">search</span>
            </button>
            <button
              type="button"
              onClick={(e) => { e.preventDefault(); openMenuSheet(); }}
              aria-label="Open menu"
              className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 border ${
                isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
              }`}
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">grid_view</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <h1 className="font-headline font-extrabold text-2xl tracking-tight">
            {visibleTasks.length === 0
              ? (isSelectedToday ? 'All clear today' : 'Nothing scheduled')
              : `You have ${visibleTasks.length} ${visibleTasks.length === 1 ? 'task' : 'tasks'} ${isSelectedToday ? 'today' : ''}`}
          </h1>
        </div>
      </header>

      <section aria-label="Week calendar" className="pb-5">
        <div className="grid grid-cols-7 gap-1.5">
          {weekDays.map(({ key, weekday, dayNumber, isToday }) => {
            const isSelected = key === selectedDateKey;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedDateKey(key)}
                aria-current={isToday ? 'date' : undefined}
                aria-pressed={isSelected}
                className={`min-h-[48px] py-1.5 rounded-2xl flex flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-colors ${
                  isSelected
                    ? 'bg-[#5B45E8] text-white shadow-sm'
                    : isToday
                    ? isDark
                      ? 'border border-[#5B45E8] text-white hover:bg-[#1E1D1A]'
                      : 'border border-[#5B45E8] text-[#14130F] hover:bg-[#F3EDE0]'
                    : isDark
                    ? 'text-[#A29E93] hover:bg-[#1E1D1A]'
                    : 'text-[#5E5A52] hover:bg-[#F3EDE0]'
                }`}
              >
                <span className="text-[10px] uppercase font-bold">{weekday}</span>
                <span className="text-sm font-extrabold tabular-nums">{dayNumber}</span>
              </button>
            );
          })}
        </div>
      </section>

      {isSelectedToday && overdueTasks.length > 0 && (
        <motion.section
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          aria-label="Carried over from yesterday"
          className={`mb-5 rounded-3xl border p-4 flex flex-col gap-3 ${
            isDark ? 'bg-[#1E1D1A] border-[#FFD34D]/50' : 'bg-[#FFF7DC] border-[#FFD34D]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className={`font-label text-[10px] uppercase font-extrabold ${isDark ? 'text-[#FFD34D]' : 'text-[#8B6200]'}`}>
                CARRIED OVER
              </span>
              <h2 className="font-headline font-bold text-sm">
                {overdueTasks.length} unfinished {overdueTasks.length === 1 ? 'task' : 'tasks'} from earlier
              </h2>
            </div>
            {overdueTasks.length > 1 && (
              <button
                type="button"
                onClick={handleMoveAllOverdueToday}
                className="min-h-[36px] px-3 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold shrink-0"
              >
                All → Today
              </button>
            )}
          </div>
          <div className="flex flex-col gap-2">
            {overdueTasks.slice(0, 4).map((ot) => (
              <div
                key={ot.id}
                className={`p-2.5 rounded-2xl flex items-center justify-between gap-2 ${
                  isDark ? 'bg-[#0E0E0C]' : 'bg-white'
                }`}
              >
                <span className="text-xs font-semibold truncate flex-1 min-w-0">{ot.title}</span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleMoveOverdueToToday(ot)}
                    className="min-h-[34px] px-2.5 rounded-full bg-[#B9E6B8] text-[#14130F] text-[11px] font-bold"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMoveOverdueToTomorrow(ot)}
                    className={`min-h-[34px] px-2.5 rounded-full border text-[11px] font-bold ${
                      isDark ? 'border-[#3A3935] text-white' : 'border-[#E3DAC4] text-[#14130F]'
                    }`}
                  >
                    Tmrw
                  </button>
                  <button
                    type="button"
                    aria-label={`Drop ${ot.title}`}
                    onClick={() => handleDropOverdue(ot)}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-[#F2784B]"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">close</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </motion.section>
      )}

      {visibleTasks.length === 0 ? (
        <div className={`rounded-3xl p-8 flex flex-col items-center justify-center text-center gap-4 border ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <div className="w-16 h-16 rounded-full bg-[#B9E6B8] flex items-center justify-center">
            <span className="material-symbols-outlined text-3xl text-[#14130F]" aria-hidden="true">done_all</span>
          </div>
          <div className="flex flex-col gap-1">
            <h2 className="font-headline font-extrabold text-xl">Nothing on your plate</h2>
            <p className={`text-sm ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
              No pending tasks for this day. Add a task or plan ahead.
            </p>
          </div>
          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => openAddTaskWithDefaults({ scheduledDate: selectedDateKey })}
              className="min-h-[44px] px-5 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-sm font-bold"
            >
              Add a task
            </button>
            <button
              type="button"
              onClick={() => navigate('plan')}
              className={`min-h-[44px] px-4 rounded-full font-label text-sm font-bold border ${
                isDark ? 'border-[#3A3935] text-white' : 'border-[#E3DAC4] text-[#14130F]'
              }`}
            >
              View Plan
            </button>
          </div>
        </div>
      ) : (
        <main className="flex flex-col gap-5">
          {topTask && (
            <motion.article
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 220, damping: 22 }}
              className="rounded-3xl bg-gradient-to-br from-[#6D56F5] to-[#4A35C9] text-white p-5 flex flex-col gap-3 relative overflow-hidden shadow-lg"
            >
              <div className="w-24 h-24 rounded-full bg-[#FFD34D] opacity-15 absolute -right-6 -top-6" aria-hidden="true" />
              <header className="flex items-center justify-between relative z-10">
                <span className="font-label text-xs uppercase tracking-wider font-extrabold text-[#C9BEFF]">PRIORITY TASK</span>
                <span className={`px-2.5 py-0.5 rounded-full font-label text-xs font-bold uppercase ${topPriorityBadgeCls}`}>
                  {topTask.priority}
                </span>
              </header>
              <div className="relative z-10 flex flex-col gap-1">
                <h2 className="font-headline font-extrabold text-xl text-white">
                  {topTask.title}
                </h2>
                <p className="font-body text-sm font-medium text-[#C9BEFF] tabular-nums">
                  {topTask.area} · {topTask.time}
                </p>
              </div>
              <footer className="flex flex-wrap items-center gap-2.5 pt-1 relative z-10">
                <button
                  type="button"
                  onClick={() => startFocusSession({ task: topTask })}
                  className="min-h-[44px] px-5 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-sm font-bold inline-flex items-center justify-center active:scale-95 transition-transform"
                >
                  Start now
                </button>
                <button
                  type="button"
                  disabled={busyTaskId === topTask.id}
                  onClick={handleSnoozeTop}
                  className="min-h-[44px] px-4 rounded-full bg-white/10 hover:bg-white/20 text-white font-label text-sm font-bold border border-white/20 active:scale-95 transition-transform disabled:opacity-60"
                >
                  Snooze
                </button>
              </footer>
            </motion.article>
          )}

          <section aria-labelledby="top-tasks-heading" className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between">
              <h2 id="top-tasks-heading" className="font-headline font-extrabold text-lg">Tasks</h2>
              <span className={`font-label text-xs uppercase font-bold ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
                {isSelectedToday ? 'TODAY' : selectedDateKey}
              </span>
            </div>

            <div className="flex flex-col gap-2.5">
              <AnimatePresence initial={false}>
                {visibleTasks.slice(0, 5).map((task, idx) => (
                  <motion.article
                    key={task.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: 40, scale: 0.94 }}
                    transition={{ delay: Math.min(idx * 0.04, 0.2), type: 'spring', stiffness: 260, damping: 24 }}
                    className={`rounded-2xl p-4 flex items-center justify-between gap-3 shadow-sm ${task.color}`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTask(task);
                        navigate('task-detail');
                      }}
                      className="flex flex-col gap-0.5 flex-1 min-w-0 text-left min-h-[44px] justify-center"
                    >
                      <h3 className="font-headline font-bold text-base truncate">{task.title}</h3>
                      <p className="font-body text-xs font-medium opacity-85 tabular-nums">
                        {task.area} · {task.time} · {task.priority}
                      </p>
                    </button>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.85 }}
                      disabled={busyTaskId === task.id}
                      onClick={() => handleComplete(task)}
                      aria-label={`Mark ${task.title} done`}
                      className="shrink-0 w-11 h-11 rounded-full bg-white/90 text-[#14130F] flex items-center justify-center shadow-sm disabled:opacity-50"
                    >
                      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">check</span>
                    </motion.button>
                  </motion.article>
                ))}
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={() => navigate('all-tasks')}
              className={`w-full min-h-[44px] py-3 rounded-2xl border font-label text-sm font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-colors ${
                isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white hover:bg-[#2A2926]' : 'bg-white border-[#E3DAC4] text-[#14130F] hover:bg-[#F3EDE0]'
              }`}
            >
              <span>See all tasks</span>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
            </button>
          </section>

          <section
            aria-label="Daily progress"
            className={`rounded-2xl p-4 pr-20 flex items-center justify-between gap-4 border ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
            }`}
          >
            <div className="flex items-center gap-3.5">
              <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true" className="shrink-0 -rotate-90">
                <circle cx="22" cy="22" r="17" fill="none" stroke={isDark ? '#3A3935' : '#E3DAC4'} strokeWidth="5" />
                <circle
                  cx="22"
                  cy="22"
                  r="17"
                  fill="none"
                  stroke="#5B45E8"
                  strokeWidth="5"
                  strokeDasharray={progressCircumference}
                  strokeDashoffset={progressOffset}
                  strokeLinecap="round"
                />
              </svg>
              <div className="flex flex-col">
                <span className="font-headline font-extrabold text-base tabular-nums">
                  {completedTodayCount} of {dayTotalCount} done
                </span>
                <span className={`font-body text-xs ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
                  {activeTasks.length} remaining across all areas
                </span>
              </div>
            </div>
          </section>
        </main>
      )}
    </div>
  );
}
