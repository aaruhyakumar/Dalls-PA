import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import { ideasApi } from '../services/api';
import { saveStored } from '../utils/storage';

const parseTopicRow = (row) => {
  let meta = { understood: false, canDoAlone: false };
  if (row.description) {
    try {
      meta = { ...meta, ...JSON.parse(row.description) };
    } catch {
      // ignore non-json
    }
  }
  return { id: row.id, title: row.title, ...meta };
};

export default function StudyTrackerScreen() {
  const { goBack, theme, showToast, isAuthenticated, startFocusSession } = useApp();
  const isDark = theme === 'dark';

  const [topics, setTopics] = useState([]);
  const [newTopic, setNewTopic] = useState('');
  const [confirmRemoveId, setConfirmRemoveId] = useState(null);
  const [saving, setSaving] = useState(false);

  const syncCache = (list) => saveStored('dalls_study_topics', list);

  const loadTopics = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await ideasApi.list({ category: 'study_topic' });
      const parsed = (res?.ideas || []).map(parseTopicRow);
      setTopics(parsed);
      syncCache(parsed);
    } catch (err) {
      showToast(err.message || 'Could not load study topics');
    }
  }, [isAuthenticated, showToast]);

  useEffect(() => {
    loadTopics();
  }, [loadTopics]);

  const handleAddTopic = async (e) => {
    e.preventDefault();
    if (!newTopic.trim()) {
      showToast('Enter a study topic');
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      const res = await ideasApi.create({
        title: newTopic.trim(),
        category: 'study_topic',
        description: JSON.stringify({ understood: false, canDoAlone: false }),
      });
      if (res?.idea) {
        const next = [parseTopicRow(res.idea), ...topics];
        setTopics(next);
        syncCache(next);
      }
      setNewTopic('');
      showToast('Topic added');
    } catch (err) {
      showToast(err.message || 'Could not add topic');
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (topic, field) => {
    const prevValue = topic[field];
    const nextValue = !prevValue;
    setTopics((prev) => {
      const next = prev.map((t) => (t.id === topic.id ? { ...t, [field]: nextValue } : t));
      syncCache(next);
      return next;
    });
    const nextTopic = { ...topic, [field]: nextValue };
    try {
      await ideasApi.update(topic.id, {
        description: JSON.stringify({
          understood: nextTopic.understood,
          canDoAlone: nextTopic.canDoAlone,
        }),
      });
    } catch (err) {
      setTopics((prev) => {
        const reverted = prev.map((t) => (t.id === topic.id ? { ...t, [field]: prevValue } : t));
        syncCache(reverted);
        return reverted;
      });
      showToast(err.message || 'Could not update topic');
    }
  };

  const handleRemove = async (id) => {
    if (confirmRemoveId !== id) {
      setConfirmRemoveId(id);
      return;
    }
    try {
      await ideasApi.remove(id);
      const next = topics.filter((x) => x.id !== id);
      setTopics(next);
      syncCache(next);
      setConfirmRemoveId(null);
      showToast('Topic removed');
    } catch (err) {
      showToast(err.message || 'Could not remove topic');
    }
  };

  const nextPractice = topics.find((t) => !t.canDoAlone) || null;

  return (
    <div className={`min-h-screen w-full px-4 pt-6 pb-28 ${
      isDark ? 'bg-[#0E0E0C] text-white' : 'bg-[#FAF5EA] text-[#14130F]'
    }`}>
      <header className="flex items-center justify-between pb-4">
        <button
          type="button"
          aria-label="Go back"
          onClick={goBack}
          className={`w-11 h-11 rounded-full border flex items-center justify-center ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_back</span>
        </button>
        <div>
          <h1 className="font-headline font-extrabold text-2xl tracking-tight">Study tracker</h1>
          <p className={`text-xs ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
            Active recall &amp; revision rounds
          </p>
        </div>
        <span className="px-3 py-1 rounded-full bg-[#C9BEFF] text-[#14130F] font-label text-xs font-extrabold uppercase tabular-nums">
          {topics.length} {topics.length === 1 ? 'TOPIC' : 'TOPICS'}
        </span>
      </header>

      <main className="flex flex-col gap-5">
        {nextPractice && (
          <article className="rounded-3xl bg-[#5B45E8] text-white p-5 flex items-center justify-between gap-4 shadow-md">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="font-label text-xs uppercase font-extrabold text-[#FFD34D]">PRACTICE NEXT</span>
              <h2 className="font-headline font-extrabold text-xl truncate">{nextPractice.title}</h2>
              <span className="font-body text-xs text-[#C9BEFF]">
                {nextPractice.understood ? 'Understood · Practice solo recall' : 'Needs initial review'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => startFocusSession({ topic: nextPractice.title })}
              className="shrink-0 min-h-[44px] px-5 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-sm font-bold flex items-center active:scale-95"
            >
              Start
            </button>
          </article>
        )}

        <form onSubmit={handleAddTopic} className="flex gap-2">
          <label htmlFor="study-topic-input" className="sr-only">Add study topic</label>
          <input
            id="study-topic-input"
            type="text"
            value={newTopic}
            onChange={(e) => setNewTopic(e.target.value)}
            placeholder="Add study topic..."
            className={`flex-1 min-h-11 px-4 rounded-full border text-xs outline-none ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
            }`}
          />
          <button
            type="submit"
            disabled={saving}
            className="min-h-11 px-4 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold disabled:opacity-50"
          >
            {saving ? '...' : 'Add Topic'}
          </button>
        </form>

        <section className="flex flex-col gap-3">
          {topics.length === 0 ? (
            <div className={`rounded-3xl p-8 border text-center text-xs ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-[#A29E93]' : 'bg-white border-[#E3DAC4] text-[#5E5A52]'
            }`}>
              No study topics added yet. Add one above to track understanding and recall.
            </div>
          ) : (
            topics.map((t) => (
              <article
                key={t.id}
                className={`rounded-2xl p-4 border flex flex-col gap-3 ${
                  isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-headline font-bold text-sm truncate">{t.title}</h3>
                  {confirmRemoveId === t.id ? (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveId(null)}
                        className="min-h-[44px] px-2 text-xs font-bold"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemove(t.id)}
                        className="min-h-[44px] px-3 rounded-full bg-[#F2784B] text-[#14130F] text-xs font-bold"
                      >
                        Confirm
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleRemove(t.id)}
                      className="min-h-[44px] px-2 text-xs opacity-70 hover:opacity-100 shrink-0"
                    >
                      Remove
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => toggleStatus(t, 'understood')}
                    className={`min-h-[44px] px-3 rounded-full text-xs font-bold font-label flex items-center justify-center gap-1 transition-colors ${
                      t.understood
                        ? 'bg-[#B9E6B8] text-[#14130F]'
                        : isDark ? 'bg-[#2A2926] text-[#A29E93]' : 'bg-[#F3EDE0] text-[#5E5A52]'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">check</span>
                    <span>Understood</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleStatus(t, 'canDoAlone')}
                    className={`min-h-[44px] px-3 rounded-full text-xs font-bold font-label flex items-center justify-center gap-1 transition-colors ${
                      t.canDoAlone
                        ? 'bg-[#FFD34D] text-[#14130F]'
                        : isDark ? 'bg-[#2A2926] text-[#A29E93]' : 'bg-[#F3EDE0] text-[#5E5A52]'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">psychology</span>
                    <span>Can do alone</span>
                  </button>
                </div>
              </article>
            ))
          )}
        </section>
      </main>
    </div>
  );
}
