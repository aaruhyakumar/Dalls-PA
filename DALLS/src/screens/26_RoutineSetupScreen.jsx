import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { ideasApi } from '../services/api';

function parseBlock(idea) {
  let meta = {};
  try {
    meta = idea.description ? JSON.parse(idea.description) : {};
  } catch {
    meta = {};
  }
  return {
    id: idea.id,
    name: idea.title,
    day: meta.day || (Array.isArray(idea.tags) && idea.tags[0]) || 'Mon',
    start: meta.start || '09:00',
    end: meta.end || '17:00',
    type: meta.type || (Array.isArray(idea.tags) && idea.tags[1]) || 'work',
  };
}

export default function RoutineSetupScreen() {
  const { goBack, theme, showToast, isAuthenticated } = useApp();
  const isDark = theme === 'dark';

  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const [selectedDay, setSelectedDay] = useState('Mon');
  const [blocks, setBlocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('17:00');
  const [type, setType] = useState('work');

  const loadBlocks = async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await ideasApi.list({ category: 'routine_block' });
      const raw = res?.ideas || [];
      setBlocks(raw.map(parseBlock));
    } catch (err) {
      showToast(err.message || 'Could not load routine blocks');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBlocks();
  }, [isAuthenticated]);

  const handleAddBlock = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Please enter a block name');
      return;
    }
    if (start === end || (type !== 'sleep' && start > end)) {
      showToast('End time must be after start time (overnight supported for Sleep)');
      return;
    }
    setSaving(true);
    try {
      const res = await ideasApi.create({
        title: name.trim(),
        category: 'routine_block',
        status: 'active',
        description: JSON.stringify({ day: selectedDay, start, end, type }),
        tags: [selectedDay, type],
      });
      const created = res?.idea ? parseBlock(res.idea) : null;
      if (created) setBlocks((prev) => [created, ...prev]);
      setName('');
      showToast('Routine block added');
    } catch (err) {
      showToast(err.message || 'Failed to add routine block');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await ideasApi.remove(id);
      setBlocks((prev) => prev.filter((b) => b.id !== id));
      showToast('Routine block removed');
    } catch (err) {
      showToast(err.message || 'Could not remove routine block');
    }
  };

  const copyToAllWeekdays = async () => {
    const sourceBlocks = blocks.filter((b) => b.day === selectedDay);
    if (sourceBlocks.length === 0) {
      showToast(`Add blocks to ${selectedDay} first before copying`);
      return;
    }
    const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].filter((d) => d !== selectedDay);
    setSaving(true);
    try {
      const existingByDay = new Set(blocks.map((b) => `${b.day}|${b.name}|${b.start}|${b.end}`));
      const toCreate = [];
      for (const day of weekdays) {
        for (const block of sourceBlocks) {
          const key = `${day}|${block.name}|${block.start}|${block.end}`;
          if (!existingByDay.has(key)) {
            toCreate.push({ day, block });
          }
        }
      }
      if (toCreate.length === 0) {
        showToast('Weekdays already include these blocks');
        return;
      }
      const results = await Promise.allSettled(
        toCreate.map(({ day, block }) =>
          ideasApi.create({
            title: block.name,
            category: 'routine_block',
            status: 'active',
            description: JSON.stringify({ day, start: block.start, end: block.end, type: block.type }),
            tags: [day, block.type],
          })
        )
      );
      const parsed = results
        .filter((r) => r.status === 'fulfilled' && r.value?.idea)
        .map((r) => parseBlock(r.value.idea));
      const failedCount = results.filter((r) => r.status === 'rejected').length;
      if (parsed.length > 0) setBlocks((prev) => [...parsed, ...prev]);
      if (failedCount > 0) {
        showToast(`Copied ${parsed.length} blocks (${failedCount} failed)`);
      } else {
        showToast(`Copied ${parsed.length} block${parsed.length === 1 ? '' : 's'} to weekdays`);
      }
    } catch (err) {
      showToast(err.message || 'Could not copy routine blocks');
    } finally {
      setSaving(false);
    }
  };

  const dayBlocks = blocks
    .filter((b) => b.day === selectedDay)
    .sort((a, b) => a.start.localeCompare(b.start));

  return (
    <div className={`min-h-screen w-full px-4 pt-6 pb-28 flex flex-col justify-between ${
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
            ROUTINE SETUP
          </span>
          <button
            type="button"
            disabled={saving}
            onClick={copyToAllWeekdays}
            className={`min-h-[44px] px-2 text-xs font-bold underline disabled:opacity-60 ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}
          >
            Copy to weekdays
          </button>
        </div>

        <div>
          <h1 className="font-headline font-extrabold text-2xl tracking-tight">Weekly Fixed Blocks</h1>
          <p className={`text-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
            Add recurring time blocks so tasks schedule around your commitments.
          </p>
        </div>

        <div className="grid grid-cols-7 gap-1 pt-1">
          {days.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setSelectedDay(d)}
              className={`min-h-[44px] rounded-xl text-xs font-bold font-label transition-colors ${
                selectedDay === d
                  ? 'bg-[#FFD34D] text-[#14130F]'
                  : isDark ? 'bg-[#1E1D1A] text-[#C8C3B8]' : 'bg-white text-[#5E5A52]'
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 flex flex-col gap-3 my-2">
        <form
          onSubmit={handleAddBlock}
          className={`p-4 rounded-3xl border flex flex-col gap-2.5 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}
        >
          <input
            type="text"
            required
            aria-label="Routine block name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Block name (e.g. Deep work, Commute)..."
            className={`min-h-[44px] px-3 rounded-xl border text-xs ${
              isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
            }`}
          />
          <div className="grid grid-cols-3 gap-2">
            <input
              type="time"
              aria-label="Start time"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              className={`min-h-[44px] px-2 rounded-xl border text-xs ${
                isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
              }`}
            />
            <input
              type="time"
              aria-label="End time"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              className={`min-h-[44px] px-2 rounded-xl border text-xs ${
                isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
              }`}
            />
            <select
              aria-label="Block category"
              value={type}
              onChange={(e) => setType(e.target.value)}
              className={`min-h-[44px] px-2 rounded-xl border text-xs ${
                isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
              }`}
            >
              <option value="work">Work</option>
              <option value="study">Study</option>
              <option value="meal">Meal</option>
              <option value="sleep">Sleep</option>
              <option value="commute">Commute</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold disabled:opacity-60"
          >
            + Add Block for {selectedDay}
          </button>
        </form>

        {loading ? (
          <div className={`p-6 rounded-2xl border text-center text-xs ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-[#C8C3B8]' : 'bg-white border-[#E3DAC4] text-[#5E5A52]'
          }`}>
            Loading routine blocks...
          </div>
        ) : dayBlocks.length === 0 ? (
          <div className={`p-6 rounded-2xl border text-center text-xs ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-[#C8C3B8]' : 'bg-white border-[#E3DAC4] text-[#5E5A52]'
          }`}>
            No fixed blocks for {selectedDay} yet.
          </div>
        ) : (
          dayBlocks.map((b) => (
            <div
              key={b.id}
              className={`p-3.5 rounded-2xl border flex items-center justify-between ${
                isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
              }`}
            >
              <div className="flex flex-col">
                <span className="font-headline font-bold text-sm">{b.name}</span>
                <span className="font-mono text-xs opacity-75 tabular-nums">
                  {b.start} – {b.end} · {b.type}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(b.id)}
                className="min-h-[44px] px-3 text-xs text-[#C7471C] dark:text-[#F2784B] font-bold"
              >
                Remove
              </button>
            </div>
          ))
        )}
      </main>
    </div>
  );
}
