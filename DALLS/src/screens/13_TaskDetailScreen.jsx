import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { aiApi } from '../services/api';

export default function TaskDetailScreen() {
  const {
    navigate,
    goBack,
    theme,
    selectedTask,
    tasks,
    setSelectedTask,
    completeTask,
    createTask,
    updateTask,
    deleteTask,
    startFocusSession,
    openAddTaskWithDefaults,
    showToast,
  } = useApp();
  const isDark = theme === 'dark';
  const [blocker, setBlocker] = useState('');
  const [confirmDrop, setConfirmDrop] = useState(false);
  const [busy, setBusy] = useState(false);
  const [splitting, setSplitting] = useState(false);
  const [splitSteps, setSplitSteps] = useState([]);
  const [creatingSteps, setCreatingSteps] = useState(false);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [addingSubtask, setAddingSubtask] = useState(false);

  const task = selectedTask || null;

  const surfaceCls = isDark ? 'bg-dark-surface text-dark-on-surface' : 'bg-light-surface text-light-on-surface';
  const cardCls = isDark
    ? 'bg-dark-surface-container-lowest border-dark-outline-variant text-dark-on-surface'
    : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface';
  const mutedCls = isDark ? 'text-dark-on-surface-variant' : 'text-light-on-surface-variant';

  if (!task) {
    return (
      <div className={`min-h-screen max-w-md mx-auto px-page-margin py-6 flex flex-col gap-5 ${surfaceCls}`}>
        <header className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={goBack}
            aria-label="Go back"
            className={`w-11 h-11 rounded-full border flex items-center justify-center ${cardCls}`}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">arrow_back</span>
          </button>
          <span className={`font-label text-label-sm uppercase ${mutedCls}`}>TASK DETAIL</span>
          <div className="w-11" />
        </header>
        <div className={`my-auto rounded-2xl border p-8 text-center flex flex-col items-center gap-4 ${cardCls}`}>
          <span className="material-symbols-outlined text-4xl opacity-60" aria-hidden="true">task_alt</span>
          <h1 className="font-headline text-xl font-bold">No task selected</h1>
          <p className={`font-body text-sm ${mutedCls}`}>Pick a task from your list or create a new one.</p>
          <button
            type="button"
            onClick={() => openAddTaskWithDefaults(null)}
            className="min-h-11 px-5 rounded-full bg-yellow text-on-yellow font-label text-label-md font-bold"
          >
            Add a task
          </button>
        </div>
      </div>
    );
  }

  const areaName = task.areas?.name || task.area || 'Personal';
  const priorityLabel = String(task.priority || 'medium').toUpperCase();
  const priorityBadgeCls =
    priorityLabel === 'URGENT'
      ? 'bg-[#E5484D] text-white'
      : priorityLabel === 'HIGH'
      ? 'bg-orange text-on-orange'
      : priorityLabel === 'MEDIUM'
      ? 'bg-yellow text-on-yellow'
      : 'bg-green text-on-green';
  const snoozeCount = Math.min(3, Number(task.snoozeCount) || 0);
  const dueText = [
    task.scheduledDate ? new Date(task.scheduledDate).toLocaleDateString() : 'Unscheduled',
    task.scheduledTime || null,
    task.durationMinutes ? `Est. ${task.durationMinutes} min` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const handleSelectBlocker = async (reason) => {
    setBlocker(reason);
    const cleanedDesc = (task.description || '').replace(/\n?Blocker: [^\n]+/g, '').trim();
    const nextDescription = cleanedDesc ? `${cleanedDesc}\nBlocker: ${reason}` : `Blocker: ${reason}`;
    try {
      await updateTask(task.id, { description: nextDescription });
      showToast(`Saved blocker: ${reason}`);
    } catch (err) {
      showToast(err.message || 'Could not save blocker note');
    }
  };

  const handleDone = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const prevStatus = task.status || 'scheduled';
      await completeTask(task.id);
      showToast(`Done: ${task.title}`, {
        onUndo: () => updateTask(task.id, { status: prevStatus }),
      });
      setSelectedTask(null);
      goBack();
    } catch (err) {
      showToast(err.message || 'Could not complete task');
    } finally {
      setBusy(false);
    }
  };

  const handleDrop = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await deleteTask(task.id);
      showToast(`Removed: ${task.title}`);
      setSelectedTask(null);
      goBack();
    } catch (err) {
      showToast(err.message || 'Could not delete task');
    } finally {
      setBusy(false);
    }
  };

  const handleSplitTask = async () => {
    if (splitting) return;
    setSplitting(true);
    try {
      const res = await aiApi.splitTask(task.id);
      const steps = Array.isArray(res?.steps) ? res.steps : [];
      if (steps.length === 0) {
        showToast('Could not generate smaller steps — try again');
      } else {
        setSplitSteps(steps);
      }
    } catch (err) {
      showToast(err.message || 'Could not break down task');
    } finally {
      setSplitting(false);
    }
  };

  const subtasks = (tasks || []).filter((t) => t && t.parentTaskId === task.id);
  const doneSubtasks = subtasks.filter((t) => t.status === 'completed').length;
  const subtaskPct = subtasks.length > 0 ? Math.round((doneSubtasks / subtasks.length) * 100) : 0;

  const handleAddManualSubtask = async (e) => {
    e?.preventDefault?.();
    const clean = newSubtaskTitle.trim();
    if (!clean || addingSubtask) return;
    setAddingSubtask(true);
    try {
      await createTask({
        title: clean,
        parentTaskId: task.id,
        areaId: task.areaId || null,
        projectId: task.projectId || null,
        scheduledDate: task.scheduledDate || new Date().toISOString(),
        durationMinutes: 10,
        priority: 'medium',
        status: 'scheduled',
      });
      setNewSubtaskTitle('');
      showToast('Subtask added');
    } catch (err) {
      showToast(err.message || 'Could not add subtask');
    } finally {
      setAddingSubtask(false);
    }
  };

  const handleToggleSubtask = async (st) => {
    try {
      if (st.status === 'completed') {
        await updateTask(st.id, { status: 'scheduled' });
      } else {
        await completeTask(st.id);
      }
    } catch (err) {
      showToast(err.message || 'Could not update subtask');
    }
  };

  const handleCreateSubtasks = async () => {
    if (creatingSteps || splitSteps.length === 0) return;
    setCreatingSteps(true);
    try {
      for (const step of splitSteps) {
        await createTask({
          title: step.title,
          parentTaskId: task.id,
          areaId: task.areaId || null,
          projectId: task.projectId || null,
          scheduledDate: task.scheduledDate || new Date().toISOString(),
          durationMinutes: step.durationMinutes || 10,
          priority: 'medium',
          status: 'scheduled',
          description: `Subtask of: ${task.title}`,
        });
      }
      showToast(`Added ${splitSteps.length} checklist subtasks`);
      setSplitSteps([]);
    } catch (err) {
      showToast(err.message || 'Could not create subtasks');
    } finally {
      setCreatingSteps(false);
    }
  };

  return (
    <div className="app-screen w-full">
      <div className={`min-h-screen max-w-md mx-auto px-page-margin py-6 pb-28 flex flex-col gap-5 ${surfaceCls}`}>
        <header className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={goBack}
            aria-label="Go back"
            className={`w-11 h-11 rounded-full border flex items-center justify-center ${cardCls}`}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">arrow_back</span>
          </button>
          <span className="px-3 py-1 rounded-full bg-college text-on-college font-label text-label-sm uppercase">
            {areaName}
          </span>
          <button
            type="button"
            onClick={() => {
              setSelectedTask(task);
              navigate('add-task');
            }}
            aria-label="Edit task"
            className={`w-11 h-11 rounded-full border flex items-center justify-center ${cardCls}`}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">edit</span>
          </button>
        </header>

        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`px-2.5 py-0.5 rounded-full font-label text-label-sm uppercase ${priorityBadgeCls}`}>
              {priorityLabel}
            </span>
            <span className={`font-body text-body-sm tabular-nums ${mutedCls}`}>
              {dueText}
            </span>
          </div>
          <h1 className="font-headline text-headline-lg-mobile">{task.title}</h1>
          {task.description && (
            <p className={`font-body text-body-md whitespace-pre-line ${mutedCls}`}>{task.description}</p>
          )}
        </section>

        <section className={`rounded-lg border p-4 flex flex-col gap-2 ${cardCls}`}>
          <div className="flex items-center justify-between">
            <span className={`font-label text-label-sm uppercase ${mutedCls}`}>SNOOZE METER</span>
            <span className="font-label text-label-md text-orange tabular-nums">
              Snoozed {snoozeCount} of 3
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className={`h-2 rounded-full ${
                  i < snoozeCount ? 'bg-orange' : isDark ? 'bg-dark-surface-container' : 'bg-light-surface-container'
                }`}
              />
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-2.5">
          <h2 className={`font-label text-label-sm uppercase ${mutedCls}`}>WHAT&apos;S BLOCKING YOU?</h2>
          <div className="flex flex-wrap gap-2">
            {['Too big', 'Boring', 'Unclear', 'Tired'].map((reason) => (
              <button
                key={reason}
                type="button"
                onClick={() => handleSelectBlocker(reason)}
                className={`min-h-11 px-4 rounded-full border font-label text-label-md ${
                  blocker === reason ? 'bg-violet text-white border-violet' : cardCls
                }`}
              >
                {reason}
              </button>
            ))}
          </div>
          {blocker && (
            <button
              type="button"
              onClick={() => startFocusSession({ task, durationSeconds: 5 * 60 })}
              className={`min-h-11 px-4 rounded-xl font-label text-label-sm font-bold text-left ${isDark ? 'bg-violet/25 text-lilac' : 'bg-violet/15 text-violet'}`}
            >
              Feeling {blocker.toLowerCase()}? Try a 5-minute starter block →
            </button>
          )}
        </section>

        <section className={`rounded-2xl border p-4 flex flex-col gap-3 ${cardCls}`}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className={`font-label text-label-sm uppercase ${mutedCls}`}>
                {snoozeCount >= 1 ? 'STUCK? AI BREAKDOWN' : 'MICRO-STEPS'}
              </h2>
              <p className={`text-xs mt-0.5 ${mutedCls}`}>
                Split into tiny 5–15 min steps to build momentum.
              </p>
            </div>
            <button
              type="button"
              disabled={splitting}
              onClick={handleSplitTask}
              className="min-h-[40px] px-3.5 rounded-full bg-violet text-white font-label text-xs font-bold shrink-0 disabled:opacity-60"
            >
              {splitting ? 'Thinking...' : splitSteps.length ? 'Re-split' : 'Break it down'}
            </button>
          </div>
          {splitSteps.length > 0 && (
            <div className="flex flex-col gap-2 pt-1">
              {splitSteps.map((s, idx) => (
                <div
                  key={`${s.title}-${idx}`}
                  className={`p-2.5 rounded-xl text-xs flex items-center justify-between gap-2 ${
                    isDark ? 'bg-[#0E0E0C]' : 'bg-[#FAF5EA]'
                  }`}
                >
                  <span className="font-semibold">{idx + 1}. {s.title}</span>
                  <span className="font-mono text-[11px] opacity-75 shrink-0">{s.durationMinutes}m</span>
                </div>
              ))}
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  disabled={creatingSteps}
                  onClick={handleCreateSubtasks}
                  className="flex-1 min-h-[42px] rounded-full bg-yellow text-on-yellow font-label text-xs font-bold disabled:opacity-60"
                >
                  {creatingSteps ? 'Adding...' : `Create ${splitSteps.length} Steps`}
                </button>
                <button
                  type="button"
                  onClick={() => setSplitSteps([])}
                  className={`min-h-[42px] px-4 rounded-full border font-label text-xs font-bold ${cardCls}`}
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Nested Subtasks Checklist */}
        <section className={`rounded-2xl border p-4 flex flex-col gap-3 ${cardCls}`}>
          <div className="flex items-center justify-between gap-2">
            <span className="font-headline font-bold text-sm">Checklist</span>
            {subtasks.length > 0 && (
              <span className="font-mono text-xs font-bold text-[#5B45E8]">
                {doneSubtasks}/{subtasks.length} done ({subtaskPct}%)
              </span>
            )}
          </div>
          {subtasks.length > 0 && (
            <div className={`w-full h-2 rounded-full overflow-hidden ${isDark ? 'bg-[#0E0E0C]' : 'bg-[#FAF5EA]'}`}>
              <div
                className="h-full bg-[#B9E6B8] transition-all duration-300"
                style={{ width: `${subtaskPct}%` }}
              />
            </div>
          )}
          <div className="flex flex-col gap-2">
            {subtasks.map((st) => {
              const isDone = st.status === 'completed';
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => handleToggleSubtask(st)}
                  className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-left flex items-center gap-2.5 text-xs ${
                    isDark ? 'bg-[#0E0E0C] border-[#3A3935]' : 'bg-[#FAF5EA] border-[#E3DAC4]'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                      isDone ? 'bg-[#B9E6B8] border-[#B9E6B8] text-[#14130F]' : 'border-[#5B45E8]/60'
                    }`}
                  >
                    {isDone && <span className="material-symbols-outlined text-[14px]" aria-hidden="true">check</span>}
                  </span>
                  <span className={`font-medium flex-1 ${isDone ? 'line-through opacity-60' : ''}`}>
                    {st.title}
                  </span>
                </button>
              );
            })}
          </div>
          <form onSubmit={handleAddManualSubtask} className="flex items-center gap-2">
            <input
              type="text"
              value={newSubtaskTitle}
              onChange={(e) => setNewSubtaskTitle(e.target.value)}
              placeholder="Add checklist step..."
              className={`flex-1 min-h-[40px] px-3 rounded-xl border text-xs ${
                isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
              }`}
            />
            <button
              type="submit"
              disabled={addingSubtask || !newSubtaskTitle.trim()}
              className="min-h-[40px] px-4 rounded-full bg-[#5B45E8] text-white font-label text-xs font-bold disabled:opacity-50"
            >
              Add
            </button>
          </form>
        </section>

        <footer className="flex flex-col gap-2.5 pt-2 mt-auto">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => startFocusSession({ task })}
              className="min-h-12 px-5 rounded-full bg-yellow text-on-yellow font-label text-label-lg flex items-center justify-center"
            >
              Start
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleDone}
              className="min-h-12 px-5 rounded-full bg-green text-on-green font-label text-label-lg flex items-center justify-center disabled:opacity-60"
            >
              {busy ? 'Saving...' : 'Done'}
            </button>
          </div>
          {confirmDrop ? (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDrop(false)}
                className={`min-h-12 px-4 rounded-full border font-label text-label-md ${cardCls}`}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleDrop}
                className="min-h-12 px-4 rounded-full bg-orange text-on-orange font-label text-label-md font-bold disabled:opacity-60"
              >
                {busy ? 'Deleting...' : 'Confirm Drop'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setSelectedTask(task);
                  navigate('snooze-skip');
                }}
                className={`min-h-12 px-5 rounded-full border font-label text-label-md ${cardCls}`}
              >
                Reschedule
              </button>
              <button
                type="button"
                onClick={() => setConfirmDrop(true)}
                className={`min-h-12 px-5 rounded-full font-label text-label-md ${
                  isDark ? 'bg-dark-surface-container text-dark-on-surface-variant' : 'bg-light-surface-container text-light-on-surface-variant'
                }`}
              >
                Drop
              </button>
            </div>
          )}
        </footer>
      </div>
    </div>
  );
}
