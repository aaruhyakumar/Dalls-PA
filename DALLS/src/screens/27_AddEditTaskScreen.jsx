import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { getLocalDateKey } from '../utils/dateTime';

const mapMinutesToEstimate = (minutes) => {
  const num = Number(minutes);
  if (!num) return '30m';
  if (num <= 15) return '15m';
  if (num <= 30) return '30m';
  if (num <= 45) return '45m';
  if (num <= 60) return '1h';
  return '2h+';
};

const capFirst = (str, fallback) => {
  if (!str) return fallback;
  const s = String(str).toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export default function AddEditTaskScreen() {
  const {
    navigate,
    goBack,
    theme,
    showToast,
    openVoiceCapture,
    areas,
    projects,
    selectedTask,
    setSelectedTask,
    taskDraftDefaults,
    clearTaskDraftDefaults,
    createTask,
    updateTask,
    deleteTask,
    isAuthenticated,
  } = useApp();
  const isDark = theme === 'dark';
  const isEditMode = Boolean(selectedTask?.id);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedAreaId, setSelectedAreaId] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [dueDate, setDueDate] = useState(() => getLocalDateKey(new Date()));
  const [dueTime, setDueTime] = useState('');
  const [deadline, setDeadline] = useState('');
  const [estimate, setEstimate] = useState('30m');
  const [estimateTouched, setEstimateTouched] = useState(false);
  const [priority, setPriority] = useState('Medium');
  const [repeat, setRepeat] = useState('None');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const savedRef = useRef(false);

  useEffect(() => {
    setEstimateTouched(false);
    setConfirmDelete(false);
    if (selectedTask?.id) {
      setTitle(selectedTask.title || '');
      setDescription(selectedTask.description || '');
      setSelectedAreaId(selectedTask.areaId || selectedTask.areas?.id || '');
      setSelectedProjectId(selectedTask.projectId || selectedTask.projects?.id || '');
      setDueDate(
        selectedTask.scheduledDate
          ? getLocalDateKey(new Date(selectedTask.scheduledDate))
          : ''
      );
      setDueTime(selectedTask.scheduledTime || '');
      setDeadline(
        selectedTask.deadline
          ? getLocalDateKey(new Date(selectedTask.deadline))
          : ''
      );
      setEstimate(mapMinutesToEstimate(selectedTask.durationMinutes));
      setPriority(capFirst(selectedTask.priority, 'Medium'));
      setRepeat(
        selectedTask.isRecurring
          ? capFirst(selectedTask.recurrencePattern?.frequency, 'Daily')
          : 'None'
      );
    } else {
      setTitle(taskDraftDefaults?.title || '');
      setDescription(taskDraftDefaults?.description || '');
      setSelectedAreaId(taskDraftDefaults?.areaId || areas[0]?.id || '');
      setSelectedProjectId(taskDraftDefaults?.projectId || '');
      setDueDate(taskDraftDefaults?.scheduledDate || getLocalDateKey(new Date()));
      setDueTime('');
      setDeadline('');
      setEstimate('30m');
      setPriority('Medium');
      setRepeat('None');
    }
  }, [selectedTask, taskDraftDefaults]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isEditMode && !selectedAreaId && !taskDraftDefaults?.areaId && areas.length > 0) {
      setSelectedAreaId(areas[0].id);
    }
  }, [areas, isEditMode, selectedAreaId, taskDraftDefaults]);

  // Clear draft/selection when leaving this screen via browser/hardware back
  useEffect(() => () => {
    if (!savedRef.current) {
      clearTaskDraftDefaults();
    }
  }, [clearTaskDraftDefaults]);

  const estimates = ['15m', '30m', '45m', '1h', '2h+'];
  const priorities = ['Urgent', 'High', 'Medium', 'Low'];
  const repeatOptions = ['None', 'Daily', 'Weekdays', 'Weekly', 'Monthly'];

  const parseDurationMinutes = (val) => {
    if (val === '15m') return 15;
    if (val === '30m') return 30;
    if (val === '45m') return 45;
    if (val === '1h') return 60;
    if (val === '2h+') return 120;
    return 30;
  };

  const visibleProjects = selectedAreaId
    ? projects.filter((p) => !p.areaId || p.areaId === selectedAreaId)
    : projects;

  const handleSelectArea = (nextAreaId) => {
    setSelectedAreaId(nextAreaId);
    if (selectedProjectId) {
      const proj = projects.find((p) => p.id === selectedProjectId);
      if (proj && proj.areaId && nextAreaId && proj.areaId !== nextAreaId) {
        setSelectedProjectId('');
      }
    }
  };

  const handleSave = async () => {
    if (!title.trim()) {
      showToast('Please enter a task title');
      return;
    }

    if (!isAuthenticated) {
      showToast('Please log in to save tasks to your account');
      navigate('login');
      return;
    }

    setSaving(true);
    try {
      const scheduledDate = dueDate
        ? new Date(`${dueDate}T12:00:00`).toISOString()
        : null;
      const deadlineIso = deadline
        ? new Date(`${deadline}T23:59:00`).toISOString()
        : null;

      // Preserve non-inbox/non-scheduled status (completed, snoozed, skipped, in-progress) on edit
      const nextStatus = isEditMode
        ? (['inbox', 'scheduled'].includes(selectedTask.status)
            ? (scheduledDate ? 'scheduled' : 'inbox')
            : selectedTask.status)
        : (scheduledDate ? 'scheduled' : 'inbox');

      const durationMinutes = isEditMode && !estimateTouched && selectedTask.durationMinutes != null
        ? selectedTask.durationMinutes
        : parseDurationMinutes(estimate);

      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        areaId: selectedAreaId || null,
        projectId: selectedProjectId || null,
        scheduledDate,
        scheduledTime: dueTime || null,
        deadline: deadlineIso,
        durationMinutes,
        priority: priority.toLowerCase(),
        status: nextStatus,
        isRecurring: repeat !== 'None',
        recurrencePattern: repeat !== 'None' ? { frequency: repeat.toLowerCase() } : null,
      };

      savedRef.current = true;
      if (isEditMode) {
        await updateTask(selectedTask.id, payload);
        showToast(`Task updated: "${title.trim()}"`);
        setSelectedTask(null);
      } else {
        await createTask(payload);
        showToast(`Task saved: "${title.trim()}"`);
      }

      clearTaskDraftDefaults();
      goBack();
    } catch (err) {
      savedRef.current = false;
      showToast(err.message || 'Failed to save task');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedTask?.id || saving) return;
    setSaving(true);
    try {
      await deleteTask(selectedTask.id);
      savedRef.current = true;
      clearTaskDraftDefaults();
      showToast('Task deleted');
      navigate('all-tasks', false);
    } catch (err) {
      showToast(err.message || 'Failed to delete task');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`min-h-screen w-full px-4 pt-6 pb-28 flex flex-col justify-between ${
      isDark ? 'bg-[#0E0E0C] text-white' : 'bg-[#FAF5EA] text-[#14130F]'
    }`}>
      <header className="flex items-center justify-between pb-3">
        <button
          type="button"
          onClick={() => {
            setSelectedTask(null);
            clearTaskDraftDefaults();
            goBack();
          }}
          aria-label="Close"
          className={`w-11 h-11 rounded-full border flex items-center justify-center ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
        </button>
        <h1 className={`font-label text-xs uppercase font-extrabold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>
          {isEditMode ? 'EDIT TASK' : 'NEW TASK'}
        </h1>
        <button
          type="button"
          onClick={openVoiceCapture}
          aria-label="Open voice task capture"
          className="w-11 h-11 rounded-full bg-[#FFD34D] text-[#14130F] flex items-center justify-center"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">mic</span>
        </button>
      </header>

      <main className="flex-1 flex flex-col gap-4 overflow-y-auto">
        <div className={`p-4 rounded-3xl border flex flex-col gap-2 ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <label htmlFor="task-title-input" className={`font-label text-xs uppercase font-bold ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
            Task Title
          </label>
          <input
            id="task-title-input"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What do you need to get done?"
            className="w-full bg-transparent font-headline font-bold text-lg outline-none placeholder:text-[#A29E93]/60"
          />
          <label htmlFor="task-notes-input" className={`font-label text-[11px] uppercase font-bold pt-1 ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
            Notes (Optional)
          </label>
          <textarea
            id="task-notes-input"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add context, links, or first step..."
            className="w-full bg-transparent font-body text-xs outline-none resize-none placeholder:text-[#A29E93]/60"
          />
        </div>

        <div className={`p-4 rounded-3xl border flex flex-col gap-2.5 ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <div className="flex items-center justify-between">
            <span className={`font-label text-xs uppercase font-bold ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>Area</span>
            <button
              type="button"
              onClick={() => navigate('areas')}
              className={`min-h-[44px] px-2 text-xs font-bold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}
            >
              Manage Areas
            </button>
          </div>
          {areas.length === 0 ? (
            <p className={`text-xs ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
              No areas created yet. Task will be saved without an area.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleSelectArea('')}
                className={`min-h-[44px] px-4 rounded-full text-xs font-bold font-label transition-colors ${
                  selectedAreaId === ''
                    ? 'bg-[#5B45E8] text-white'
                    : isDark ? 'bg-[#2A2926] text-[#A29E93]' : 'bg-[#F3EDE0] text-[#5E5A52]'
                }`}
              >
                None
              </button>
              {areas.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => handleSelectArea(a.id)}
                  className={`min-h-[44px] px-4 rounded-full text-xs font-bold font-label transition-colors ${
                    selectedAreaId === a.id
                      ? 'bg-[#5B45E8] text-white'
                      : isDark ? 'bg-[#2A2926] text-[#A29E93]' : 'bg-[#F3EDE0] text-[#5E5A52]'
                  }`}
                >
                  {a.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {visibleProjects.length > 0 && (
          <div className={`p-4 rounded-3xl border flex flex-col gap-1.5 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <label htmlFor="task-project-select" className={`font-label text-xs uppercase font-bold ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
              Project (Optional)
            </label>
            <select
              id="task-project-select"
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className={`min-h-[44px] p-2.5 rounded-xl border text-xs font-bold ${
                isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
              }`}
            >
              <option value="">None</option>
              {visibleProjects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
        )}

        <div className={`p-4 rounded-3xl border flex flex-col gap-3 ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <label htmlFor="task-due-date" className={`font-label text-xs uppercase font-bold ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
                  Due Date
                </label>
                {dueDate && (
                  <button type="button" onClick={() => setDueDate('')} className="text-[11px] underline opacity-70">Clear</button>
                )}
              </div>
              <input
                id="task-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={`min-h-[44px] p-2.5 rounded-xl border text-xs font-bold ${
                  isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
                }`}
              />
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <label htmlFor="task-due-time" className={`font-label text-xs uppercase font-bold ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
                  Due Time
                </label>
                {dueTime && (
                  <button type="button" onClick={() => setDueTime('')} className="text-[11px] underline opacity-70">Clear</button>
                )}
              </div>
              <input
                id="task-due-time"
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className={`min-h-[44px] p-2.5 rounded-xl border text-xs font-bold ${
                  isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
                }`}
              />
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <label htmlFor="task-deadline" className={`font-label text-xs uppercase font-bold ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
                Hard Deadline (Optional)
              </label>
              {deadline && (
                <button type="button" onClick={() => setDeadline('')} className="text-[11px] underline opacity-70">Clear</button>
              )}
            </div>
            <input
              id="task-deadline"
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className={`min-h-[44px] p-2.5 rounded-xl border text-xs font-bold ${
                isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
              }`}
            />
          </div>
        </div>

        <div className={`p-4 rounded-3xl border flex flex-col gap-2 ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <span className={`font-label text-xs uppercase font-bold ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>Time Estimate</span>
          <div className="grid grid-cols-5 gap-1.5">
            {estimates.map((est) => (
              <button
                key={est}
                type="button"
                onClick={() => {
                  setEstimate(est);
                  setEstimateTouched(true);
                }}
                className={`min-h-[44px] rounded-xl text-xs font-bold font-label transition-colors ${
                  estimate === est
                    ? 'bg-[#FFD34D] text-[#14130F]'
                    : isDark ? 'bg-[#2A2926] text-[#A29E93]' : 'bg-[#F3EDE0] text-[#5E5A52]'
                }`}
              >
                {est}
              </button>
            ))}
          </div>
        </div>

        <div className={`p-4 rounded-3xl border flex flex-col gap-3 ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <div className="flex flex-col gap-1.5">
            <span className={`font-label text-xs uppercase font-bold ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>Priority Level</span>
            <div className="grid grid-cols-4 gap-2">
              {priorities.map((p) => {
                const colorMap = {
                  Urgent: 'bg-[#E5484D] text-white',
                  High: 'bg-[#F2784B] text-[#14130F]',
                  Medium: 'bg-[#FFD34D] text-[#14130F]',
                  Low: 'bg-[#B9E6B8] text-[#14130F]',
                };
                return (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={priority === p}
                    onClick={() => setPriority(p)}
                    className={`min-h-[44px] rounded-xl text-xs font-bold font-label transition-all ${
                      priority === p
                        ? colorMap[p]
                        : isDark ? 'bg-[#2A2926] text-[#A29E93]' : 'bg-[#F3EDE0] text-[#5E5A52]'
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-gray-500/20 gap-2 flex-wrap">
            <span className={`font-label text-xs uppercase font-bold ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>Repeat</span>
            <div className="flex gap-1.5 flex-wrap">
              {repeatOptions.map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={repeat === r}
                  onClick={() => setRepeat(r)}
                  className={`min-h-[44px] px-3 rounded-full text-xs font-bold ${
                    repeat === r
                      ? 'bg-[#5B45E8] text-white'
                      : isDark ? 'bg-[#2A2926] text-[#A29E93]' : 'bg-[#F3EDE0] text-[#5E5A52]'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>

      <footer className="pt-3 flex flex-col gap-2">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="w-full min-h-[48px] rounded-full bg-[#FFD34D] text-[#14130F] font-label text-sm font-extrabold flex items-center justify-center active:scale-95 transition-transform disabled:opacity-60"
        >
          {saving ? 'Saving...' : isEditMode ? 'Update Task' : 'Save Task'}
        </button>
        {isEditMode && (
          confirmDelete ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className={`min-h-[44px] rounded-full border font-label text-xs font-bold ${
                  isDark ? 'border-[#3A3935] text-white' : 'border-[#E3DAC4] text-[#14130F]'
                }`}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleDelete}
                className="min-h-[44px] rounded-full bg-[#F2784B] text-[#14130F] font-label text-xs font-extrabold disabled:opacity-60"
              >
                Confirm Delete
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="w-full min-h-[44px] rounded-full border border-[#F2784B]/40 text-[#C7471C] dark:text-[#F2784B] font-label text-xs font-bold"
            >
              Delete Task
            </button>
          )
        )}
      </footer>
    </div>
  );
}
