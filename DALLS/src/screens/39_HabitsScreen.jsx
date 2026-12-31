import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../context/AppContext';

import { getLocalDateKey } from '../utils/dateTime';

export default function HabitsScreen() {
  const { goBack, theme, showToast, habits, createHabit, updateHabit, logHabit, deleteHabit } = useApp();
  const isDark = theme === 'dark';

  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [frequency, setFrequency] = useState('daily');

  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editFrequency, setEditFrequency] = useState('daily');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const todayKey = getLocalDateKey();

  const isCheckedToday = (h) =>
    Boolean(h.completedToday) ||
    Boolean(h.lastCompletedDate && String(h.lastCompletedDate).slice(0, 10) === todayKey);

  const handleCreateHabit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      await createHabit({ name: name.trim(), frequency });
      setName('');
      setFrequency('daily');
      setShowAdd(false);
      showToast('Habit added');
    } catch (err) {
      showToast(err.message || 'Failed to add habit');
    }
  };

  const startEdit = (h) => {
    setEditingId(h.id);
    setEditName(h.name || '');
    setEditFrequency(h.frequency || 'daily');
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editName.trim() || !editingId) return;
    try {
      await updateHabit(editingId, { name: editName.trim(), frequency: editFrequency });
      setEditingId(null);
      showToast('Habit updated');
    } catch (err) {
      showToast(err.message || 'Could not update habit');
    }
  };

  const handleLogHabit = async (habit) => {
    if (isCheckedToday(habit)) {
      showToast(`Already checked in today for ${habit.name}`);
      return;
    }
    try {
      await logHabit(habit.id);
      showToast(`Checked in: ${habit.name}`);
    } catch (err) {
      showToast(err.message || 'Could not log habit');
    }
  };

  const handleDeleteHabit = async (id) => {
    try {
      await deleteHabit(id);
      setConfirmDeleteId(null);
      showToast('Habit deleted');
    } catch (err) {
      showToast(err.message || 'Could not delete habit');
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
            HABITS &amp; RECURRING
          </span>
          <button
            type="button"
            onClick={() => setShowAdd(!showAdd)}
            className={`min-h-[44px] px-2 text-xs font-bold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}
          >
            {showAdd ? 'Cancel' : '+ Add Habit'}
          </button>
        </div>

        <div>
          <h1 className="font-headline font-extrabold text-2xl tracking-tight">Recurring Habits</h1>
          <p className={`text-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
            Consistent daily systems that build momentum.
          </p>
        </div>
      </header>

      <main className="flex flex-col gap-4">
        {showAdd && (
          <form
            onSubmit={handleCreateHabit}
            className={`p-5 rounded-3xl border flex flex-col gap-3 ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
            }`}
          >
            <input
              type="text"
              required
              aria-label="Habit name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Habit name (e.g. Read 20 mins)..."
              className={`min-h-[44px] px-3 rounded-xl border text-sm ${
                isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
              }`}
            />
            <div className="flex items-center justify-between gap-2">
              <select
                aria-label="Habit frequency"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
                className={`min-h-[44px] px-3 rounded-xl border text-xs ${
                  isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
                }`}
              >
                <option value="daily">Daily</option>
                <option value="weekdays">Weekdays</option>
                <option value="weekly">Weekly</option>
              </select>
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold"
              >
                Save Habit
              </button>
            </div>
          </form>
        )}

        {habits.length === 0 ? (
          <div className={`p-8 rounded-3xl border text-center flex flex-col items-center gap-3 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <span className="material-symbols-outlined text-4xl opacity-60">loop</span>
            <p className="text-sm opacity-75">No habits yet. Create one to start tracking streaks.</p>
          </div>
        ) : (
          habits.map((h, idx) => {
            const doneToday = isCheckedToday(h);
            const isEditing = editingId === h.id;
            return (
              <motion.article
                key={h.id}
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
                      aria-label="Edit habit name"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className={`min-h-[44px] px-3 rounded-xl border text-sm ${
                        isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
                      }`}
                    />
                    <div className="flex items-center gap-2">
                      <select
                        aria-label="Edit habit frequency"
                        value={editFrequency}
                        onChange={(e) => setEditFrequency(e.target.value)}
                        className={`min-h-[44px] px-3 rounded-xl border text-xs ${
                          isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
                        }`}
                      >
                        <option value="daily">Daily</option>
                        <option value="weekdays">Weekdays</option>
                        <option value="weekly">Weekly</option>
                      </select>
                      <button
                        type="submit"
                        className="ml-auto min-h-[44px] px-4 rounded-full bg-[#B9E6B8] text-[#14130F] font-label text-xs font-bold"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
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
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h2 className="font-headline font-bold text-base">{h.name}</h2>
                        <span className="text-[11px] font-semibold opacity-75 capitalize">
                          {h.frequency || 'daily'} · Best: {h.streakBest || 0} days
                        </span>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold tabular-nums">
                        {h.streakCurrent || 0}-day streak
                      </span>
                    </div>

                    <div className="pt-2 border-t border-gray-500/20 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        {confirmDeleteId === h.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleDeleteHabit(h.id)}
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
                              onClick={() => setConfirmDeleteId(h.id)}
                              className="min-h-[44px] px-2 text-xs text-[#C7471C] dark:text-[#F2784B] font-bold"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => startEdit(h)}
                              className={`min-h-[44px] px-2 text-xs font-bold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}
                            >
                              Edit
                            </button>
                          </>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={doneToday}
                        onClick={() => handleLogHabit(h)}
                        className={`min-h-[44px] px-4 rounded-full font-label text-xs font-bold flex items-center gap-1 ${
                          doneToday
                            ? 'bg-[#B9E6B8]/50 text-[#14130F] opacity-75 cursor-default'
                            : 'bg-[#B9E6B8] text-[#14130F]'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          {doneToday ? 'done_all' : 'check'}
                        </span>
                        <span>{doneToday ? 'Checked in today' : 'Check in today'}</span>
                      </button>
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
