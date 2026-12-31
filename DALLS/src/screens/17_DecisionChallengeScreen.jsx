import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { decisionsApi } from '../services/api';

const parseDescriptionMeta = (desc) => {
  if (!desc) return { reason: '', stakes: 'Medium', preMortem: '', stateCheck: 'Clear', droppedItem: '' };
  try {
    const parsed = JSON.parse(desc);
    if (parsed && typeof parsed === 'object') return parsed;
  } catch {
    // Plain text fallback
  }
  return { reason: desc, stakes: 'Medium', preMortem: '', stateCheck: 'Clear', droppedItem: '' };
};

export default function DecisionChallengeScreen() {
  const {
    navigate,
    goBack,
    theme,
    showToast,
    isAuthenticated,
    activeDecisionDraft,
    setActiveDecisionDraft,
  } = useApp();
  const isDark = theme === 'dark';

  const [currentStep, setCurrentStep] = useState(1);
  const [title, setTitle] = useState('');
  const [reason, setReason] = useState('');
  const [stakes, setStakes] = useState('Medium');
  const [preMortem, setPreMortem] = useState('');
  const [stateCheck, setStateCheck] = useState('Clear');
  const [droppedItem, setDroppedItem] = useState('');
  const [showCommitModal, setShowCommitModal] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!activeDecisionDraft) return;
    const meta = parseDescriptionMeta(activeDecisionDraft.description);
    setTitle(activeDecisionDraft.title || '');
    setReason(meta.reason || activeDecisionDraft.reason || '');
    setStakes(meta.stakes || activeDecisionDraft.stakes || 'Medium');
    setPreMortem(meta.preMortem || activeDecisionDraft.preMortem || '');
    setStateCheck(meta.stateCheck || activeDecisionDraft.stateCheck || 'Clear');
    setDroppedItem(meta.droppedItem || activeDecisionDraft.droppedItem || '');
  }, [activeDecisionDraft]);

  useEffect(() => {
    if (!showCommitModal) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setShowCommitModal(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showCommitModal]);

  const handleNext = () => {
    if (currentStep === 1 && !title.trim()) {
      showToast('Enter a decision title first');
      return;
    }
    if (currentStep < 6) setCurrentStep(currentStep + 1);
  };

  const handlePrev = () => {
    if (currentStep > 1) setCurrentStep(currentStep - 1);
    else {
      setActiveDecisionDraft(null);
      goBack();
    }
  };

  const saveDecision = async (status) => {
    if (!isAuthenticated) {
      showToast('Log in to save decisions');
      navigate('login');
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      const payload = {
        title: title.trim() || 'Untitled decision',
        description: JSON.stringify({
          reason: reason.trim() || 'No reason recorded',
          stakes,
          preMortem: preMortem.trim(),
          stateCheck,
          droppedItem: droppedItem.trim(),
        }),
        decisionMade: status === 'committed' ? title.trim() : null,
        decidedAt: status === 'committed' ? new Date().toISOString() : null,
        status,
        tags: [stakes.toLowerCase(), stateCheck.toLowerCase()],
      };

      if (activeDecisionDraft?.id && typeof activeDecisionDraft.id === 'string') {
        await decisionsApi.update(activeDecisionDraft.id, payload);
      } else {
        await decisionsApi.create(payload);
      }

      setActiveDecisionDraft(null);
      setShowCommitModal(false);
      showToast(status === 'pending' ? 'Saved as open decision' : 'Decision recorded');
      navigate('decisions-ideas');
    } catch (err) {
      showToast(err.message || 'Could not save decision');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`min-h-screen w-full px-4 pt-6 pb-28 flex flex-col justify-between ${
      isDark ? 'bg-[#0E0E0C] text-white' : 'bg-[#FAF5EA] text-[#14130F]'
    }`}>
      <header className="flex items-center justify-between">
        <button
          type="button"
          onClick={handlePrev}
          aria-label="Go back"
          className={`w-11 h-11 rounded-full border flex items-center justify-center ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_back</span>
        </button>
        <div className="flex flex-col items-center">
          <span className="font-label text-xs uppercase font-extrabold text-[#5B45E8]">DECISION CHALLENGE</span>
          <span className="text-[11px] font-bold opacity-75">Step {currentStep} of 6</span>
        </div>
        <div className="w-11" />
      </header>

      <div className="flex items-center justify-center gap-1.5 py-2" aria-label="Step progress">
        {[1, 2, 3, 4, 5, 6].map((st) => (
          <span
            key={st}
            className={`h-1.5 rounded-full transition-all ${
              st === currentStep ? 'w-6 bg-[#5B45E8]' : st < currentStep ? 'w-2 bg-[#B9E6B8]' : 'w-2 bg-gray-300 dark:bg-gray-700'
            }`}
          />
        ))}
      </div>

      <main className="flex-1 flex flex-col justify-center my-4">
        {currentStep === 1 && (
          <div className={`rounded-3xl p-6 border flex flex-col gap-4 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <span className="font-label text-xs uppercase font-extrabold text-[#5B45E8]">STEP 1 · INTENT</span>
            <h1 className="font-headline font-extrabold text-xl">What are you deciding?</h1>
            <label htmlFor="decision-title-input" className="sr-only">Decision title</label>
            <input
              id="decision-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Decision title..."
              className={`w-full min-h-[44px] p-3.5 rounded-2xl border text-sm font-body outline-none focus:border-[#5B45E8] ${
                isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
              }`}
            />
            <label htmlFor="decision-reason-input" className="sr-only">Decision rationale</label>
            <textarea
              id="decision-reason-input"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Why is this worth your energy right now?"
              className={`w-full p-4 rounded-2xl border text-sm font-body outline-none focus:border-[#5B45E8] ${
                isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
              }`}
            />
          </div>
        )}

        {currentStep === 2 && (
          <div className={`rounded-3xl p-6 border flex flex-col gap-4 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <span className="font-label text-xs uppercase font-extrabold text-[#5B45E8]">STEP 2 · STAKES</span>
            <h1 className="font-headline font-extrabold text-xl">What is the stakes level?</h1>
            <div className="grid grid-cols-3 gap-2.5 pt-2">
              {[
                { lvl: 'Light', desc: 'Reversible quickly' },
                { lvl: 'Medium', desc: 'Costs 1–2 weeks' },
                { lvl: 'Heavy', desc: 'Major commitment' },
              ].map((s) => (
                <button
                  key={s.lvl}
                  type="button"
                  onClick={() => setStakes(s.lvl)}
                  className={`min-h-[56px] p-3 rounded-2xl border flex flex-col items-center justify-center gap-1 font-label transition-all ${
                    stakes === s.lvl
                      ? 'bg-[#F2784B] text-[#14130F] font-bold border-[#F2784B]'
                      : isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
                  }`}
                >
                  <span className="text-sm">{s.lvl}</span>
                  <span className="text-[10px] opacity-80 text-center">{s.desc}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {currentStep === 3 && (
          <div className={`rounded-3xl p-6 border flex flex-col gap-4 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <span className="font-label text-xs uppercase font-extrabold text-[#5B45E8]">STEP 3 · PRE-MORTEM</span>
            <h1 className="font-headline font-extrabold text-xl">Imagine this failed in two months. Why?</h1>
            <label htmlFor="decision-premortem-input" className="sr-only">Biggest failure risk</label>
            <textarea
              id="decision-premortem-input"
              rows={3}
              value={preMortem}
              onChange={(e) => setPreMortem(e.target.value)}
              placeholder="Write the biggest risk or failure mode..."
              className={`w-full p-4 rounded-2xl border text-sm font-body outline-none focus:border-[#5B45E8] ${
                isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
              }`}
            />
          </div>
        )}

        {currentStep === 4 && (
          <div className={`rounded-3xl p-6 border flex flex-col gap-4 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <span className="font-label text-xs uppercase font-extrabold text-[#5B45E8]">STEP 4 · STATE CHECK</span>
            <h1 className="font-headline font-extrabold text-xl">How are you feeling right now?</h1>
            <div className="grid grid-cols-3 gap-2.5">
              {['Rushed', 'Tired', 'Clear'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStateCheck(st)}
                  className={`min-h-[48px] py-3 rounded-2xl border text-xs font-bold font-label ${
                    stateCheck === st
                      ? 'bg-[#5B45E8] text-white border-[#5B45E8]'
                      : isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        )}

        {currentStep === 5 && (
          <div className={`rounded-3xl p-6 border flex flex-col gap-4 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <span className="font-label text-xs uppercase font-extrabold text-[#5B45E8]">STEP 5 · TRADE-OFF</span>
            <h1 className="font-headline font-extrabold text-xl">What will you drop to make room for this?</h1>
            <label htmlFor="decision-tradeoff-input" className="sr-only">What will you drop or pause</label>
            <textarea
              id="decision-tradeoff-input"
              rows={3}
              value={droppedItem}
              onChange={(e) => setDroppedItem(e.target.value)}
              placeholder="List what you will pause or say no to..."
              className={`w-full p-4 rounded-2xl border text-sm font-body outline-none focus:border-[#5B45E8] ${
                isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
              }`}
            />
          </div>
        )}

        {currentStep === 6 && (
          <div className={`rounded-3xl p-6 border flex flex-col gap-4 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <span className="font-label text-xs uppercase font-extrabold text-[#5B45E8]">STEP 6 · COMMIT</span>
            <h1 className="font-headline font-extrabold text-xl">{title || 'Ready to decide?'}</h1>
            <p className={`text-xs ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
              Stakes: {stakes} · State: {stateCheck}
            </p>
            <div className="flex flex-col gap-2.5 pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setShowCommitModal(true)}
                className="min-h-[48px] rounded-full bg-[#FFD34D] text-[#14130F] font-label text-sm font-extrabold disabled:opacity-50"
              >
                Decide now &amp; Record
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => saveDecision('pending')}
                className={`min-h-[44px] rounded-full border font-label text-xs font-bold disabled:opacity-50 ${
                  isDark ? 'border-[#3A3935] text-white' : 'border-[#E3DAC4] text-[#14130F]'
                }`}
              >
                {saving ? 'Saving...' : 'Sleep on it (Save Draft)'}
              </button>
            </div>
          </div>
        )}
      </main>

      {currentStep < 6 && (
        <footer>
          <button
            type="button"
            onClick={handleNext}
            className="w-full min-h-[48px] rounded-full bg-[#FFD34D] text-[#14130F] font-label text-sm font-extrabold flex items-center justify-center gap-1"
          >
            <span>Next Step</span>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
          </button>
        </footer>
      )}

      {showCommitModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCommitModal(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="commit-decision-title"
            className={`w-full max-w-sm rounded-3xl p-6 border flex flex-col gap-4 ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
            }`}
          >
            <h2 id="commit-decision-title" className="font-headline font-extrabold text-lg">Confirm decision?</h2>
            <p className={`text-xs ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
              This records &quot;{title || 'Untitled decision'}&quot; to your Decision Log so you can review it later.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowCommitModal(false)}
                className="flex-1 min-h-[44px] rounded-full border text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => saveDecision('committed')}
                className="flex-1 min-h-[44px] rounded-full bg-[#5B45E8] text-white text-xs font-bold disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Commit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
