import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { useCurrentDateTime, formatCurrentDateTime, getLocalDateKey, addDays } from '../utils/dateTime';
import { ideasApi, aiApi } from '../services/api';

const SHORT_DAY_MAP = {
  Monday: 'Mon',
  Tuesday: 'Tue',
  Wednesday: 'Wed',
  Thursday: 'Thu',
  Friday: 'Fri',
  Saturday: 'Sat',
  Sunday: 'Sun',
};

const parseRoutineMeta = (description) => {
  try {
    const parsed = JSON.parse(description || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
};

const toMinutes = (timeStr) => {
  if (!timeStr || typeof timeStr !== 'string') return 9999;
  const trimmed = timeStr.trim();
  const match = trimmed.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?$/i);
  if (!match) return 9999;
  let hours = Number(match[1]);
  const mins = Number(match[2] || 0);
  const meridiem = match[3] ? match[3].toUpperCase() : null;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (hours > 23 || mins > 59) return 9999;
  return hours * 60 + mins;
};

export default function PlanTimetableScreen() {
  const {
    navigate,
    goBack,
    theme,
    tasks,
    tasksLoading,
    setSelectedTask,
    updateTask,
    showToast,
    openAddTaskWithDefaults,
    isAuthenticated,
  } = useApp();
  const isDark = theme === 'dark';
  const [viewMode, setViewMode] = useState('Day'); // Day | Week
  const [dayOffset, setDayOffset] = useState(0);
  const [energyLevel, setEnergyLevel] = useState(() => sessionStorage.getItem('dalls_energy') || 'Medium');
  const [routineBlocks, setRoutineBlocks] = useState([]);
  const [routinesLoading, setRoutinesLoading] = useState(false);
  const [planningAI, setPlanningAI] = useState(false);
  const [aiPlanProposal, setAiPlanProposal] = useState(null);
  const [applyingPlan, setApplyingPlan] = useState(false);

  const now = useCurrentDateTime();
  const activeDate = addDays(now, dayOffset);
  const activeDateKey = getLocalDateKey(activeDate);
  const activeWeekday = activeDate.toLocaleDateString('en-US', { weekday: 'long' });
  const activeShortDay = SHORT_DAY_MAP[activeWeekday];

  useEffect(() => {
    if (!isAuthenticated) {
      setRoutineBlocks([]);
      return;
    }
    let cancelled = false;
    setRoutinesLoading(true);
    ideasApi.list({ category: 'routine_block' })
      .then((res) => {
        if (cancelled) return;
        const rows = (res?.ideas || []).map((row) => {
          const meta = parseRoutineMeta(row.description);
          return {
            id: row.id,
            name: row.title,
            day: meta.day || 'Mon',
            start: meta.start || '09:00',
            end: meta.end || '10:00',
            type: meta.type || 'class',
          };
        });
        setRoutineBlocks(rows);
      })
      .catch(() => {
        if (!cancelled) setRoutineBlocks([]);
      })
      .finally(() => {
        if (!cancelled) setRoutinesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  const handleEnergyChange = (lvl) => {
    setEnergyLevel(lvl);
    sessionStorage.setItem('dalls_energy', lvl);
  };

  const toDateKey = (value) => {
    if (!value) return null;
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    }
    return getLocalDateKey(new Date(value));
  };

  const dayRoutines = routineBlocks
    .filter((b) => b.day === activeShortDay)
    .sort((a, b) => toMinutes(a.start) - toMinutes(b.start));

  const dayTasks = (tasks || [])
    .filter((t) => {
      if (['completed', 'cancelled', 'skipped'].includes(t.status)) return false;
      if (!t.scheduledDate) return dayOffset === 0;
      return toDateKey(t.scheduledDate) === activeDateKey;
    })
    .map((t) => ({
      id: t.id,
      time: t.scheduledTime || 'Anytime',
      title: t.title,
      type: 'flexible',
      area: t.areas?.name || 'Personal',
      duration: t.durationMinutes ? `${t.durationMinutes}m` : '',
      durationMinutes: Number(t.durationMinutes) || 30,
      priority: t.priority || 'medium',
      raw: t,
    }));

  const priorityRank = { urgent: 0, high: 1, medium: 2, low: 3 };
  const compareFlexibleTasks = (a, b) => {
    if (energyLevel === 'Low') {
      const durDiff = a.durationMinutes - b.durationMinutes;
      if (durDiff !== 0) return durDiff;
      return (priorityRank[b.priority] ?? 2) - (priorityRank[a.priority] ?? 2);
    }
    if (energyLevel === 'High') {
      const pDiff = (priorityRank[a.priority] ?? 2) - (priorityRank[b.priority] ?? 2);
      if (pDiff !== 0) return pDiff;
    }
    return toMinutes(a.time) - toMinutes(b.time);
  };

  const fixedItems = dayRoutines.map((b) => ({
    id: `routine-${b.id}`,
    time: b.start,
    title: b.name,
    type: 'fixed',
    duration: `${b.start} – ${b.end}`,
  }));

  const flexibleItems = dayTasks.slice().sort(compareFlexibleTasks);

  // When Energy Order is Low or High, keep flexible tasks in energy order after fixed blocks;
  // in Medium mode, interleave chronologically by time.
  const scheduleItems =
    energyLevel === 'Medium'
      ? [...fixedItems, ...flexibleItems].sort((a, b) => {
          const diff = toMinutes(a.time) - toMinutes(b.time);
          if (diff !== 0) return diff;
          return a.type === 'fixed' ? -1 : 1;
        })
      : [...fixedItems, ...flexibleItems];

  const jsDay = now.getDay();
  const mondayOffset = jsDay === 0 ? -6 : 1 - jsDay;
  const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() + mondayOffset);
  const weekDayList = Array.from({ length: 7 }, (_, idx) => {
    const d = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + idx);
    const name = d.toLocaleDateString('en-US', { weekday: 'long' });
    const dateKey = getLocalDateKey(d);
    const offset = mondayOffset + idx;
    return { name, short: SHORT_DAY_MAP[name], dateKey, offset };
  });

  const isLoading = tasksLoading || routinesLoading;

  const handleExportIcs = () => {
    const pad = (n) => String(n).padStart(2, '0');
    const formatIcsDate = (dateObj, timeStr = '09:00') => {
      const [hh, mm] = String(timeStr || '09:00').split(':').map((x) => Number(x) || 0);
      return `${dateObj.getFullYear()}${pad(dateObj.getMonth() + 1)}${pad(dateObj.getDate())}T${pad(hh)}${pad(mm)}00`;
    };
    const esc = (s) => String(s || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
    const events = [];

    dayTasks.forEach((t) => {
      const startTime = /^\d{2}:\d{2}$/.test(String(t.time)) ? t.time : '09:00';
      const startMins = toMinutes(startTime);
      const endMins = startMins < 9999 ? Math.min(23 * 60 + 59, startMins + (t.durationMinutes || 30)) : 9 * 60 + 30;
      const endTime = `${pad(Math.floor(endMins / 60))}:${pad(endMins % 60)}`;
      events.push([
        'BEGIN:VEVENT',
        `UID:${t.id}@dalls.app`,
        `SUMMARY:${esc(t.title)}`,
        `DESCRIPTION:${esc(`${t.area} · Priority: ${t.priority}`)}`,
        `DTSTART:${formatIcsDate(activeDate, startTime)}`,
        `DTEND:${formatIcsDate(activeDate, endTime)}`,
        'END:VEVENT',
      ].join('\r\n'));
    });

    dayRoutines.forEach((b) => {
      events.push([
        'BEGIN:VEVENT',
        `UID:routine-${b.id}@dalls.app`,
        `SUMMARY:${esc(b.name)}`,
        'DESCRIPTION:Fixed routine block from DALLS',
        `DTSTART:${formatIcsDate(activeDate, b.start)}`,
        `DTEND:${formatIcsDate(activeDate, b.end)}`,
        'END:VEVENT',
      ].join('\r\n'));
    });

    if (events.length === 0) {
      showToast('No scheduled tasks or routines to export for this day');
      return;
    }

    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//DALLS//Planner//EN',
      ...events,
      'END:VCALENDAR',
    ].join('\r\n');
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dalls-plan-${activeDateKey}.ics`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Exported ${events.length} calendar events (.ics)`);
  };

  const handleGenerateAIPlan = async () => {
    if (planningAI) return;
    setPlanningAI(true);
    try {
      const res = await aiApi.planDay(activeDateKey, dayRoutines);
      setAiPlanProposal(res);
      if (!res?.suggestions?.length) {
        showToast(res?.summary || 'No pending tasks to schedule');
      }
    } catch (err) {
      showToast(err.message || 'Could not generate AI plan');
    } finally {
      setPlanningAI(false);
    }
  };

  const handleApplyAIPlan = async () => {
    if (!aiPlanProposal?.suggestions?.length || applyingPlan) return;
    setApplyingPlan(true);
    try {
      for (const s of aiPlanProposal.suggestions) {
        await updateTask(s.taskId, {
          scheduledDate: activeDateKey,
          scheduledTime: s.scheduledTime,
          durationMinutes: s.durationMinutes,
          status: 'scheduled',
        });
      }
      showToast(`Scheduled ${aiPlanProposal.suggestions.length} tasks`);
      setAiPlanProposal(null);
    } catch (err) {
      showToast(err.message || 'Could not apply schedule');
    } finally {
      setApplyingPlan(false);
    }
  };

  return (
    <div className={`min-h-screen w-full px-4 pt-6 pb-28 ${
      isDark ? 'bg-[#0E0E0C] text-white' : 'bg-[#FAF5EA] text-[#14130F]'
    }`}>
      <header className="flex flex-col gap-3 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={goBack}
              aria-label="Go back"
              className={`w-11 h-11 rounded-full border flex items-center justify-center shrink-0 ${
                isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
              }`}
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_back</span>
            </button>
            <div className="min-w-0">
              <h1 className="font-headline font-extrabold text-2xl tracking-tight truncate">
                {dayOffset === 0 ? "Today's plan" : activeDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
              </h1>
              <p className={`font-mono text-xs tabular-nums ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
                {dayOffset === 0 ? formatCurrentDateTime(now) : `${activeWeekday} schedule`}
              </p>
            </div>
          </div>

          <div className={`p-1 rounded-full border flex items-center shrink-0 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <button
              type="button"
              onClick={() => setViewMode('Day')}
              aria-pressed={viewMode === 'Day'}
              className={`min-h-[40px] px-4 rounded-full text-xs font-bold font-label transition-colors ${
                viewMode === 'Day'
                  ? 'bg-[#5B45E8] text-white'
                  : isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'
              }`}
            >
              Day
            </button>
            <button
              type="button"
              onClick={() => setViewMode('Week')}
              aria-pressed={viewMode === 'Week'}
              className={`min-h-[40px] px-4 rounded-full text-xs font-bold font-label transition-colors ${
                viewMode === 'Week'
                  ? 'bg-[#5B45E8] text-white'
                  : isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'
              }`}
            >
              Week
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-label text-xs font-bold ${
              dayTasks.length > 5 ? 'bg-[#F2784B] text-[#14130F]' : 'bg-[#B9E6B8] text-[#14130F]'
            }`}>
              {dayTasks.length} {dayTasks.length === 1 ? 'task' : 'tasks'}
            </span>
            {dayOffset !== 0 && (
              <button
                type="button"
                onClick={() => setDayOffset(0)}
                className={`min-h-[36px] px-3 rounded-full text-xs font-bold border ${
                  isDark ? 'border-[#3A3935] text-[#C9BEFF]' : 'border-[#E3DAC4] text-[#5B45E8]'
                }`}
              >
                Back to Today
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleExportIcs}
              aria-label="Export calendar .ics file"
              className={`min-h-[44px] px-3 rounded-full border font-label text-xs font-bold flex items-center gap-1 ${
                isDark ? 'border-[#3A3935] text-[#C8C3B8]' : 'border-[#E3DAC4] text-[#5E5A52]'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">calendar_add_on</span>
              <span>.ics</span>
            </button>
            <button
              type="button"
              disabled={planningAI}
              onClick={handleGenerateAIPlan}
              className="min-h-[44px] px-3.5 rounded-full bg-[#5B45E8] text-white font-label text-xs font-bold flex items-center gap-1 active:scale-95 disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">auto_awesome</span>
              <span>{planningAI ? 'Planning...' : 'AI Plan'}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('replan')}
              className="min-h-[44px] px-3.5 rounded-full bg-[#F2784B] text-[#14130F] font-label text-xs font-bold"
            >
              Replan
            </button>
            <button
              type="button"
              onClick={() => openAddTaskWithDefaults({ scheduledDate: activeDateKey })}
              className="min-h-[44px] px-4 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold active:scale-95 transition-transform"
            >
              + Add task
            </button>
          </div>
        </div>

        <div className={`p-3 rounded-2xl border flex items-center justify-between gap-2 flex-wrap ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <span className={`font-label text-xs uppercase font-bold ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
            Energy Order:
          </span>
          <div className="flex items-center gap-1.5">
            {['Low', 'Medium', 'High'].map((lvl) => (
              <button
                key={lvl}
                type="button"
                aria-pressed={energyLevel === lvl}
                onClick={() => handleEnergyChange(lvl)}
                className={`min-h-[44px] px-3.5 rounded-full text-xs font-bold font-label transition-colors ${
                  energyLevel === lvl
                    ? 'bg-[#5B45E8] text-white'
                    : isDark ? 'bg-[#2A2926] text-[#A29E93]' : 'bg-[#F3EDE0] text-[#5E5A52]'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>
      </header>

      {viewMode === 'Week' ? (
        <div className={`rounded-3xl p-5 border flex flex-col gap-4 ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <div className="flex items-center justify-between">
            <span className="font-headline font-bold text-base">This Week</span>
            <button
              type="button"
              onClick={() => navigate('routine-setup')}
              className={`min-h-[44px] px-2 text-xs font-bold underline ${
                isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'
              }`}
            >
              Edit Routine
            </button>
          </div>
          <div className="space-y-3 text-xs">
            {weekDayList.map(({ name, short, dateKey, offset }) => {
              const isToday = offset === 0;
              const dayRoutineCount = routineBlocks.filter((b) => b.day === short).length;
              const dayTaskCount = (tasks || []).filter((t) => {
                if (['completed', 'cancelled', 'skipped'].includes(t.status) || !t.scheduledDate) return false;
                return toDateKey(t.scheduledDate) === dateKey;
              }).length;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => {
                    setDayOffset(offset);
                    setViewMode('Day');
                  }}
                  className={`w-full p-3.5 rounded-xl border flex justify-between items-center text-left transition-colors ${
                    isToday
                      ? 'border-[#5B45E8] bg-[#5B45E8]/10'
                      : isDark
                        ? 'border-dashed border-[#3A3935] hover:bg-[#282723]'
                        : 'border-dashed border-[#E3DAC4] hover:bg-[#F3EDE0]'
                  }`}
                >
                  <span className="font-bold">
                    {name}{isToday ? ' (Today)' : ''}
                  </span>
                  <span className="opacity-80 tabular-nums">
                    {dayRoutineCount} routine · {dayTaskCount} {dayTaskCount === 1 ? 'task' : 'tasks'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : isLoading ? (
        <div className={`rounded-3xl p-8 border text-center text-xs opacity-70 ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          Loading schedule...
        </div>
      ) : scheduleItems.length === 0 ? (
        <div className={`rounded-3xl p-8 border text-center flex flex-col items-center gap-3 ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <span className="material-symbols-outlined text-4xl opacity-60" aria-hidden="true">calendar_today</span>
          <h2 className="font-headline font-bold text-lg">Your schedule is empty</h2>
          <p className={`text-xs ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
            Add tasks or configure your fixed routine blocks to build this timeline.
          </p>
          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={() => openAddTaskWithDefaults({ scheduledDate: activeDateKey })}
              className="min-h-[44px] px-4 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold"
            >
              Add a task
            </button>
            <button
              type="button"
              onClick={() => navigate('routine-setup')}
              className="min-h-[44px] px-4 rounded-full bg-[#5B45E8] text-white font-label text-xs font-bold"
            >
              Set up routine
            </button>
          </div>
        </div>
      ) : (
        <main className="flex flex-col gap-2.5">
          {scheduleItems.map((item) => (
            <div key={item.id} className="flex items-stretch gap-3">
              <span className="w-14 pt-3 font-mono text-xs opacity-60 tabular-nums shrink-0">
                {item.time}
              </span>
              {item.type === 'fixed' ? (
                <button
                  type="button"
                  onClick={() => navigate('routine-setup')}
                  className={`flex-1 rounded-2xl p-3.5 flex items-center justify-between border text-left ${
                    isDark ? 'bg-[#1E1D1A]/70 border-[#3A3935] text-[#C8C3B8]' : 'bg-[#F3EDE0]/80 border-[#E3DAC4] text-[#5E5A52]'
                  }`}
                >
                  <div className="flex flex-col">
                    <span className="font-headline font-semibold text-sm">{item.title}</span>
                    <span className="text-[11px] opacity-75">{item.duration}</span>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] uppercase font-bold tracking-wider ${
                    isDark ? 'bg-white/10 text-white' : 'bg-black/10 text-[#14130F]'
                  }`}>
                    FIXED
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (item.raw) {
                      setSelectedTask(item.raw);
                      navigate('task-detail');
                    }
                  }}
                  className="flex-1 min-h-[52px] text-left rounded-2xl p-3.5 flex items-center justify-between bg-[#FFD34D] text-[#14130F] active:scale-[0.99] transition-transform"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="font-headline font-bold text-sm truncate">{item.title}</span>
                    <span className="text-[11px] opacity-80">
                      {item.area}{item.duration ? ` · ${item.duration}` : ''}
                    </span>
                  </div>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">chevron_right</span>
                </button>
              )}
            </div>
          ))}
        </main>
      )}

      {aiPlanProposal && aiPlanProposal.suggestions?.length > 0 && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end justify-center"
          onClick={(e) => { if (e.target === e.currentTarget) setAiPlanProposal(null); }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="AI schedule proposal"
            className={`w-full max-w-md max-h-[82vh] overflow-y-auto rounded-t-3xl border-t p-5 pb-8 flex flex-col gap-3 shadow-2xl ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className={`font-label text-xs uppercase font-extrabold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>
                AI DAY PLAN PROPOSAL
              </span>
              <button
                type="button"
                aria-label="Close proposal"
                onClick={() => setAiPlanProposal(null)}
                className="w-10 h-10 rounded-full flex items-center justify-center opacity-75"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">close</span>
              </button>
            </div>
            <p className={`text-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>{aiPlanProposal.summary}</p>
            <div className="flex flex-col gap-2">
              {aiPlanProposal.suggestions.map((s) => (
                <div
                  key={s.taskId}
                  className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                    isDark ? 'bg-[#0E0E0C] border-[#3A3935]' : 'bg-[#FAF5EA] border-[#E3DAC4]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-headline font-bold text-sm truncate">{s.title}</p>
                    <p className="text-[11px] opacity-75">{s.reason} · {s.durationMinutes}m</p>
                  </div>
                  <span className="font-mono text-xs font-bold tabular-nums px-2.5 py-1 rounded-full bg-[#FFD34D] text-[#14130F] shrink-0">
                    {s.scheduledTime}
                  </span>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAiPlanProposal(null)}
                className={`min-h-[44px] rounded-full border font-label text-xs font-bold ${
                  isDark ? 'border-[#3A3935] text-white' : 'border-[#E3DAC4] text-[#14130F]'
                }`}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={applyingPlan}
                onClick={handleApplyAIPlan}
                className="min-h-[44px] rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-extrabold disabled:opacity-60"
              >
                {applyingPlan ? 'Applying...' : 'Apply Plan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
