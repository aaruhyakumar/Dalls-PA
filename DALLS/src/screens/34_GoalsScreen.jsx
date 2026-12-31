import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../context/AppContext';

export default function GoalsScreen() {
  const {
    goBack,
    theme,
    showToast,
    goals,
    areas,
    createGoal,
    updateGoal,
    deleteGoal,
    openAddTaskWithDefaults,
  } = useApp();
  const isDark = theme === 'dark';

  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [areaId, setAreaId] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [progressTarget, setProgressTarget] = useState('100');

  const [editingGoalId, setEditingGoalId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editAreaId, setEditAreaId] = useState('');
  const [editTargetDate, setEditTargetDate] = useState('');
  const [editProgressTarget, setEditProgressTarget] = useState('100');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const handleCreateGoal = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      await createGoal({
        title: title.trim(),
        areaId: areaId || null,
        targetDate: targetDate ? new Date(`${targetDate}T12:00:00`).toISOString() : null,
        progressCurrent: 0,
        progressTarget: Math.max(1, Number(progressTarget) || 100),
      });
      setTitle('');
      setAreaId('');
      setTargetDate('');
      setProgressTarget('100');
      setShowAdd(false);
      showToast('Goal created');
    } catch (err) {
      showToast(err.message || 'Failed to create goal');
    }
  };

  const startEdit = (g) => {
    setEditingGoalId(g.id);
    setEditTitle(g.title || '');
    setEditAreaId(g.areaId || '');
    setEditTargetDate(g.targetDate ? String(g.targetDate).slice(0, 10) : '');
    setEditProgressTarget(String(g.progressTarget || 100));
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editTitle.trim() || !editingGoalId) return;
    try {
      await updateGoal(editingGoalId, {
        title: editTitle.trim(),
        areaId: editAreaId || null,
        targetDate: editTargetDate ? new Date(`${editTargetDate}T12:00:00`).toISOString() : null,
        progressTarget: Math.max(1, Number(editProgressTarget) || 100),
      });
      setEditingGoalId(null);
      showToast('Goal updated');
    } catch (err) {
      showToast(err.message || 'Could not update goal');
    }
  };

  const handleAdjustProgress = async (goal, deltaSign) => {
    const target = Number(goal.progressTarget) || 100;
    const step = Math.max(1, Math.round(target * 0.1));
    const current = Number(goal.progressCurrent) || 0;
    const next = Math.max(0, Math.min(target, current + deltaSign * step));
    if (next === current) return;
    try {
      await updateGoal(goal.id, { progressCurrent: next });
      showToast('Progress updated');
    } catch (err) {
      showToast(err.message || 'Could not update goal');
    }
  };

  const handleDeleteGoal = async (id) => {
    try {
      await deleteGoal(id);
      setConfirmDeleteId(null);
      showToast('Goal deleted');
    } catch (err) {
      showToast(err.message || 'Could not delete goal');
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
            aria-label="Go back"
            onClick={goBack}
            className={`w-11 h-11 rounded-full border flex items-center justify-center ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
            }`}
          >
            <span className="material-symbols-outlined text-[20px]">arrow_back</span>
          </button>
          <span className={`font-label text-xs uppercase font-extrabold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>
            GOALS
          </span>
          <button
            type="button"
            onClick={() => setShowAdd(!showAdd)}
            className={`min-h-[44px] px-2 text-xs font-bold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}
          >
            {showAdd ? 'Cancel' : '+ Add Goal'}
          </button>
        </div>

        <div>
          <h1 className="font-headline font-extrabold text-2xl tracking-tight">Active Horizons</h1>
          <p className={`text-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
            Track your long-term objectives and milestones.
          </p>
        </div>
      </header>

      <main className="flex flex-col gap-4">
        {showAdd && (
          <form
            onSubmit={handleCreateGoal}
            className={`p-5 rounded-3xl border flex flex-col gap-3 ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
            }`}
          >
            <input
              type="text"
              required
              aria-label="Goal title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Goal title..."
              className={`min-h-[44px] px-3 rounded-xl border text-sm ${
                isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
              }`}
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Goal area"
                value={areaId}
                onChange={(e) => setAreaId(e.target.value)}
                className={`min-h-[44px] px-3 rounded-xl border text-xs ${
                  isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
                }`}
              >
                <option value="">General</option>
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
              <input
                type="date"
                aria-label="Target date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className={`min-h-[44px] px-3 rounded-xl border text-xs ${
                  isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
                }`}
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs opacity-75">Target value:</span>
              <input
                type="number"
                min={1}
                aria-label="Progress target value"
                value={progressTarget}
                onChange={(e) => setProgressTarget(e.target.value)}
                className={`w-24 min-h-[44px] px-3 rounded-xl border text-xs ${
                  isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
                }`}
              />
              <button
                type="submit"
                className="ml-auto min-h-[44px] px-5 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold"
              >
                Save Goal
              </button>
            </div>
          </form>
        )}

        {goals.length === 0 ? (
          <div className={`p-8 rounded-3xl border text-center flex flex-col items-center gap-3 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <span className="material-symbols-outlined text-4xl opacity-60">flag</span>
            <p className="text-sm opacity-75">No goals yet. Create one to get started.</p>
          </div>
        ) : (
          goals.map((g, idx) => {
            const target = Number(g.progressTarget) || 100;
            const current = Number(g.progressCurrent) || 0;
            const pct = Math.min(100, Math.round((current / target) * 100));
            const isEditing = editingGoalId === g.id;

            return (
              <motion.article
                key={g.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.04, 0.2), duration: 0.22 }}
                className={`p-5 rounded-3xl border flex flex-col gap-3 ${
                  isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
                }`}
              >
                {isEditing ? (
                  <form onSubmit={handleSaveEdit} className="flex flex-col gap-2.5">
                    <input
                      type="text"
                      required
                      aria-label="Edit goal title"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className={`min-h-[44px] px-3 rounded-xl border text-sm ${
                        isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
                      }`}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        aria-label="Edit goal area"
                        value={editAreaId}
                        onChange={(e) => setEditAreaId(e.target.value)}
                        className={`min-h-[44px] px-3 rounded-xl border text-xs ${
                          isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
                        }`}
                      >
                        <option value="">General</option>
                        {areas.map((a) => (
                          <option key={a.id} value={a.id}>{a.name}</option>
                        ))}
                      </select>
                      <input
                        type="date"
                        aria-label="Edit target date"
                        value={editTargetDate}
                        onChange={(e) => setEditTargetDate(e.target.value)}
                        className={`min-h-[44px] px-3 rounded-xl border text-xs ${
                          isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
                        }`}
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs opacity-75">Target:</span>
                      <input
                        type="number"
                        min={1}
                        aria-label="Edit target value"
                        value={editProgressTarget}
                        onChange={(e) => setEditProgressTarget(e.target.value)}
                        className={`w-24 min-h-[44px] px-3 rounded-xl border text-xs ${
                          isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
                        }`}
                      />
                      <button
                        type="submit"
                        className="ml-auto min-h-[44px] px-4 rounded-full bg-[#B9E6B8] text-[#14130F] font-label text-xs font-bold"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingGoalId(null)}
                        className={`min-h-[44px] px-4 rounded-full border font-label text-xs font-bold ${
                          isDark ? 'border-[#3A3935] text-white' : 'border-[#E3DAC4] text-[#14130F]'
                        }`}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <span className={`text-[11px] font-extrabold uppercase tracking-wider ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>
                        {g.areas?.name || 'General'}
                      </span>
                      {g.targetDate && (
                        <span className="font-mono text-xs font-bold tabular-nums opacity-75">
                          Target: {new Date(g.targetDate).toLocaleDateString()}
                        </span>
                      )}
                    </div>

                    <h2 className="font-headline font-extrabold text-lg leading-snug">{g.title}</h2>

                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span>Progress ({current}/{target})</span>
                        <span className={isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}>{pct}%</span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-[#5B45E8] rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="pt-2 border-t border-gray-500/20 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        {confirmDeleteId === g.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleDeleteGoal(g.id)}
                              className="min-h-[44px] px-3 rounded-full bg-[#F2784B] text-[#14130F] font-label text-xs font-bold"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[44px] px-2 text-xs font-bold opacity-80"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(g.id)}
                              className="min-h-[44px] px-2 text-xs text-[#C7471C] dark:text-[#F2784B] font-bold"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => startEdit(g)}
                              className={`min-h-[44px] px-2 text-xs font-bold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}
                            >
                              Edit
                            </button>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label="Decrease goal progress"
                          disabled={current <= 0}
                          onClick={() => handleAdjustProgress(g, -1)}
                          className={`min-h-[44px] px-3 rounded-full border font-label text-xs font-bold disabled:opacity-40 ${
                            isDark ? 'border-[#3A3935] text-white' : 'border-[#E3DAC4] text-[#14130F]'
                          }`}
                        >
                          -10%
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdjustProgress(g, 1)}
                          className="min-h-[44px] px-4 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold"
                        >
                          +10%
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            openAddTaskWithDefaults({
                              areaId: g.areaId || '',
                              title: `${g.title}: `,
                            })
                          }
                          className={`min-h-[44px] px-3.5 rounded-full border font-label text-xs font-bold flex items-center gap-1 active:scale-95 ${
                            isDark ? 'bg-[#2A2926] border-[#3A3935] text-white' : 'bg-[#F3EDE0] border-[#E3DAC4] text-[#14130F]'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[16px]">add</span>
                          <span>Add task</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </motion.article>
            );
          })
        )}
      </main>
    </div>
  );
}
