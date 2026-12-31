import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { ideasApi } from '../services/api';

function parsePromise(idea) {
  let meta = {};
  try {
    meta = idea.description ? JSON.parse(idea.description) : {};
  } catch {
    meta = {};
  }
  return {
    id: idea.id,
    type: ['promised', 'waiting', 'delegated'].includes(idea.status) ? idea.status : 'promised',
    person: meta.person || (Array.isArray(idea.tags) && idea.tags[1]) || 'Contact',
    task: idea.title,
    due: meta.due || 'No due date',
  };
}

export default function PromisesWaitingScreen() {
  const { navigate, goBack, theme, showToast, isAuthenticated, setWorkHelperContext } = useApp();
  const isDark = theme === 'dark';
  const [activeTab, setActiveTab] = useState('promised'); // 'promised' | 'waiting' | 'delegated'
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [person, setPerson] = useState('');
  const [taskText, setTaskText] = useState('');
  const [due, setDue] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!isAuthenticated) {
        if (active) setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const res = await ideasApi.list({ category: 'promise' });
        if (!active) return;
        const rows = (res?.ideas || []).filter((i) => i.status !== 'completed');
        setItems(rows.map(parsePromise));
      } catch (err) {
        if (active) showToast(err.message || 'Could not load commitments');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, [isAuthenticated]);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!person.trim() || !taskText.trim()) return;
    setSaving(true);
    try {
      const dueLabel = due.trim() || 'No due date';
      const res = await ideasApi.create({
        title: taskText.trim(),
        category: 'promise',
        status: activeTab,
        description: JSON.stringify({ person: person.trim(), due: dueLabel }),
        tags: [activeTab, person.trim()],
      });
      if (res?.idea) {
        setItems((prev) => [parsePromise(res.idea), ...prev]);
      }
      setPerson('');
      setTaskText('');
      setDue('');
      showToast('Commitment saved');
    } catch (err) {
      showToast(err.message || 'Failed to save commitment');
    } finally {
      setSaving(false);
    }
  };

  const handleComplete = async (id) => {
    const prevItem = items.find((i) => i.id === id);
    const prevStatus = prevItem?.type || 'promised';
    try {
      await ideasApi.update(id, { status: 'completed' });
      setItems((prev) => prev.filter((i) => i.id !== id));
      showToast('Marked complete', {
        onUndo: async () => {
          await ideasApi.update(id, { status: prevStatus });
          if (prevItem) setItems((prev) => [prevItem, ...prev]);
        },
      });
    } catch (err) {
      showToast(err.message || 'Could not complete commitment');
    }
  };

  const handleFollowUp = (item) => {
    setWorkHelperContext({
      template: 'followup',
      recipient: item.person,
      subject: item.task,
      due: item.due,
    });
    navigate('work-helpers');
  };

  const visibleItems = items.filter((i) => i.type === activeTab);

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
            COMMITMENTS &amp; WAITING
          </span>
          <div className="w-11"></div>
        </div>

        <div>
          <h1 className="font-headline font-extrabold text-2xl tracking-tight">Promises &amp; Delegation</h1>
          <p className={`text-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
            Track commitments you made and items you are waiting on.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-1.5 pt-1">
          {[
            { id: 'promised', label: 'I Promised' },
            { id: 'waiting', label: 'Waiting On' },
            { id: 'delegated', label: 'Delegated' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[44px] rounded-2xl text-xs font-bold font-label transition-colors ${
                activeTab === tab.id
                  ? 'bg-[#5B45E8] text-white'
                  : isDark ? 'bg-[#1E1D1A] text-[#C8C3B8]' : 'bg-white text-[#5E5A52]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex flex-col gap-3">
        <form
          onSubmit={handleAdd}
          className={`p-4 rounded-3xl border flex flex-col gap-2.5 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}
        >
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              required
              aria-label="Person"
              value={person}
              onChange={(e) => setPerson(e.target.value)}
              placeholder="Person..."
              className={`min-h-[44px] px-3 rounded-xl border text-xs ${
                isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
              }`}
            />
            <input
              type="text"
              aria-label="Due date or timeframe"
              value={due}
              onChange={(e) => setDue(e.target.value)}
              placeholder="Due (optional)..."
              className={`min-h-[44px] px-3 rounded-xl border text-xs ${
                isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
              }`}
            />
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              required
              aria-label="Commitment description"
              value={taskText}
              onChange={(e) => setTaskText(e.target.value)}
              placeholder="What was promised or delegated?"
              className={`flex-1 min-h-[44px] px-3 rounded-xl border text-xs ${
                isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
              }`}
            />
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold disabled:opacity-60"
            >
              Add
            </button>
          </div>
        </form>

        {loading ? (
          <div className={`p-8 rounded-3xl border text-center text-xs ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-[#C8C3B8]' : 'bg-white border-[#E3DAC4] text-[#5E5A52]'
          }`}>
            Loading commitments...
          </div>
        ) : visibleItems.length === 0 ? (
          <div className={`p-8 rounded-3xl border text-center text-xs ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-[#C8C3B8]' : 'bg-white border-[#E3DAC4] text-[#5E5A52]'
          }`}>
            No items in this list yet.
          </div>
        ) : (
          visibleItems.map((item) => (
            <article
              key={item.id}
              className={`p-4 rounded-3xl border flex flex-col gap-2.5 ${
                isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`font-headline font-bold text-sm ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>{item.person}</span>
                <span className="font-mono text-xs font-semibold tabular-nums opacity-75">{item.due}</span>
              </div>

              <p className="font-body text-sm font-semibold">{item.task}</p>

              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-gray-500/20">
                <button
                  type="button"
                  onClick={() => handleFollowUp(item)}
                  className={`min-h-[44px] rounded-full border font-label text-xs font-bold flex items-center justify-center gap-1 active:scale-95 ${
                    isDark ? 'border-[#3A3935] text-white' : 'border-[#E3DAC4] text-[#14130F]'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">send</span>
                  <span>Follow Up</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleComplete(item.id)}
                  className="min-h-[44px] rounded-full bg-[#B9E6B8] text-[#14130F] font-label text-xs font-bold flex items-center justify-center gap-1 active:scale-95"
                >
                  <span className="material-symbols-outlined text-[16px]">check</span>
                  <span>Done</span>
                </button>
              </div>
            </article>
          ))
        )}
      </main>
    </div>
  );
}
