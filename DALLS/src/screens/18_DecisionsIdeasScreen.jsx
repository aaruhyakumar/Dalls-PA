import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import { decisionsApi, ideasApi } from '../services/api';

const extractReason = (dec) => {
  if (dec.reason) return dec.reason;
  if (!dec.description) return 'No notes recorded';
  try {
    const parsed = JSON.parse(dec.description);
    return parsed?.reason || dec.description;
  } catch {
    return dec.description;
  }
};

export default function DecisionsIdeasScreen() {
  const {
    navigate,
    goBack,
    theme,
    showToast,
    isAuthenticated,
    setActiveDecisionDraft,
    openAddTaskWithDefaults,
  } = useApp();
  const isDark = theme === 'dark';

  const [decisions, setDecisions] = useState([]);
  const [ideas, setIdeas] = useState([]);
  const [ideaInput, setIdeaInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [savingIdea, setSavingIdea] = useState(false);

  const loadAll = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    try {
      const [decRes, ideaRes] = await Promise.all([
        decisionsApi.list(),
        ideasApi.list({ category: 'idea' }),
      ]);
      setDecisions(decRes?.decisions || []);
      setIdeas(ideaRes?.ideas || []);
    } catch (err) {
      showToast(err.message || 'Could not load decisions and ideas');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openDecisions = decisions.filter((d) => d.status === 'pending');
  const loggedDecisions = decisions.filter((d) => d.status !== 'pending');

  const handleAddIdea = async (e) => {
    e.preventDefault();
    if (!ideaInput.trim()) {
      showToast('Write an idea first');
      return;
    }
    if (savingIdea) return;
    setSavingIdea(true);
    try {
      const res = await ideasApi.create({ title: ideaInput.trim(), category: 'idea' });
      if (res?.idea) setIdeas((prev) => [res.idea, ...prev]);
      setIdeaInput('');
      showToast('Idea saved');
    } catch (err) {
      showToast(err.message || 'Could not save idea');
    } finally {
      setSavingIdea(false);
    }
  };

  const handleDeleteIdea = async (id) => {
    const prev = ideas.find((i) => i.id === id);
    try {
      await ideasApi.remove(id);
      setIdeas((list) => list.filter((i) => i.id !== id));
      showToast('Idea removed', prev ? {
        onUndo: async () => {
          const restored = await ideasApi.create({ title: prev.title, description: prev.description, category: prev.category || 'idea' });
          if (restored?.idea) setIdeas((list) => [restored.idea, ...list]);
        },
      } : undefined);
    } catch (err) {
      showToast(err.message || 'Could not remove idea');
    }
  };

  const handleDeleteDecision = async (id, e) => {
    e.stopPropagation();
    const prev = decisions.find((d) => d.id === id);
    try {
      await decisionsApi.remove(id);
      setDecisions((list) => list.filter((d) => d.id !== id));
      showToast('Decision deleted', prev ? {
        onUndo: async () => {
          const restored = await decisionsApi.create({
            title: prev.title,
            description: prev.description,
            decisionMade: prev.decisionMade,
            status: prev.status,
            tags: prev.tags,
          });
          if (restored?.decision) setDecisions((list) => [restored.decision, ...list]);
        },
      } : undefined);
    } catch (err) {
      showToast(err.message || 'Could not delete decision');
    }
  };

  return (
    <div className={`min-h-screen w-full px-4 pt-6 pb-28 ${
      isDark ? 'bg-[#0E0E0C] text-white' : 'bg-[#FAF5EA] text-[#14130F]'
    }`}>
      <header className="flex items-center justify-between gap-2 pb-4">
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
            <h1 className="font-headline font-extrabold text-xl tracking-tight truncate">Decisions &amp; Ideas</h1>
            <p className={`text-xs truncate ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
              Pre-commitments &amp; parking lot
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setActiveDecisionDraft(null);
            navigate('decision-challenge');
          }}
          className="min-h-[44px] px-3.5 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold active:scale-95 transition-transform shrink-0"
        >
          + Decision
        </button>
      </header>

      <main className="flex flex-col gap-6">
        {loading && (
          <p className="text-xs opacity-60 text-center">Loading...</p>
        )}

        {openDecisions.length > 0 && (
          <section className="flex flex-col gap-2.5">
            <h2 className="font-headline font-bold text-sm tracking-wide uppercase opacity-75">
              OPEN DECISIONS
            </h2>
            {openDecisions.map((od) => (
              <article
                key={od.id}
                className="rounded-2xl p-4 flex items-center justify-between gap-3 bg-[#FFD34D] text-[#14130F]"
              >
                <div className="flex flex-col min-w-0">
                  <span className="font-headline font-bold text-base truncate">{od.title}</span>
                  <span className="text-xs font-semibold opacity-90">{extractReason(od)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveDecisionDraft(od);
                    navigate('decision-challenge');
                  }}
                  className="shrink-0 min-h-[44px] px-4 rounded-full bg-[#5B45E8] text-white font-label text-xs font-bold"
                >
                  Review
                </button>
              </article>
            ))}
          </section>
        )}

        <section className="flex flex-col gap-2.5">
          <h2 className="font-headline font-bold text-sm tracking-wide uppercase opacity-75">
            DECISION LOG
          </h2>
          {loggedDecisions.length === 0 ? (
            <div className={`rounded-2xl p-5 border text-xs text-center ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-[#A29E93]' : 'bg-white border-[#E3DAC4] text-[#5E5A52]'
            }`}>
              No decisions logged yet. Tap &quot;+ New Decision&quot; to work through one.
            </div>
          ) : (
            loggedDecisions.map((dec) => (
              <div
                key={dec.id}
                className={`rounded-2xl p-4 border flex items-start justify-between gap-2 ${
                  isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveDecisionDraft(dec);
                    navigate('decision-review');
                  }}
                  className="flex-1 min-w-0 text-left flex flex-col gap-1"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-headline font-bold text-sm">{dec.title}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      dec.status === 'reversed'
                        ? 'bg-[#F2784B] text-[#14130F]'
                        : dec.status === 'confirmed'
                        ? 'bg-[#B9E6B8] text-[#14130F]'
                        : 'bg-[#FFD34D] text-[#14130F]'
                    }`}>
                      {dec.status}
                    </span>
                  </div>
                  <p className={`text-xs ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
                    {extractReason(dec)}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={(e) => handleDeleteDecision(dec.id, e)}
                  aria-label={`Delete ${dec.title}`}
                  className="w-11 h-11 rounded-full flex items-center justify-center opacity-60 hover:opacity-100 shrink-0"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
                </button>
              </div>
            ))
          )}
        </section>

        <section className="flex flex-col gap-2.5">
          <h2 className="font-headline font-bold text-sm tracking-wide uppercase opacity-75">
            IDEAS INBOX
          </h2>
          <form onSubmit={handleAddIdea} className="flex gap-2">
            <label htmlFor="idea-capture-input" className="sr-only">Capture a quick idea</label>
            <input
              id="idea-capture-input"
              type="text"
              value={ideaInput}
              onChange={(e) => setIdeaInput(e.target.value)}
              placeholder="Capture a quick idea..."
              className={`flex-1 min-h-11 px-4 rounded-full border text-xs outline-none ${
                isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
              }`}
            />
            <button
              type="submit"
              disabled={savingIdea}
              className="min-h-11 px-4 rounded-full bg-[#5B45E8] text-white font-label text-xs font-bold disabled:opacity-50"
            >
              {savingIdea ? '...' : 'Save'}
            </button>
          </form>

          {ideas.length === 0 ? (
            <div className={`rounded-2xl p-5 border text-xs text-center ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-[#A29E93]' : 'bg-white border-[#E3DAC4] text-[#5E5A52]'
            }`}>
              No ideas captured yet.
            </div>
          ) : (
            ideas.map((idea) => (
              <div
                key={idea.id}
                className={`rounded-2xl p-3.5 border flex items-center justify-between gap-2 ${
                  isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
                }`}
              >
                <span className="font-headline font-bold text-sm flex-1 min-w-0 truncate">{idea.title}</span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openAddTaskWithDefaults({ title: idea.title })}
                    className="min-h-[44px] px-3 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold"
                  >
                    To Task
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteIdea(idea.id)}
                    aria-label={`Delete idea ${idea.title}`}
                    className="w-11 h-11 rounded-full flex items-center justify-center opacity-60 hover:opacity-100"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">close</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </section>
      </main>
    </div>
  );
}
