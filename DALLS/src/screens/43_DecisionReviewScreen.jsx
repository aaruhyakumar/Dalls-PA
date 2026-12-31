import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { decisionsApi } from '../services/api';

const parseDetails = (dec) => {
  if (!dec?.description) return { reason: dec?.reason || '', droppedItem: dec?.droppedItem || '' };
  try {
    const p = JSON.parse(dec.description);
    return { reason: p?.reason || '', droppedItem: p?.droppedItem || '' };
  } catch {
    return { reason: dec.description, droppedItem: '' };
  }
};

export default function DecisionReviewScreen() {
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

  const [fallbackDecision, setFallbackDecision] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [updating, setUpdating] = useState(false);
  const [confirmReverse, setConfirmReverse] = useState(false);

  useEffect(() => {
    if (activeDecisionDraft || !isAuthenticated) return undefined;
    let active = true;
    setLoading(true);
    setLoadError('');
    decisionsApi
      .list()
      .then((res) => {
        if (!active) return;
        const list = res?.decisions || [];
        if (list.length > 0) setFallbackDecision(list[0]);
      })
      .catch((err) => {
        if (active) setLoadError(err.message || 'Could not load decisions');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [activeDecisionDraft, isAuthenticated]);

  const decision = activeDecisionDraft || fallbackDecision;
  const details = parseDetails(decision);

  const updateDecisionStatus = async (status, toastMsg) => {
    if (!decision || updating) return;
    setUpdating(true);
    try {
      const res = await decisionsApi.update(decision.id, { status });
      setActiveDecisionDraft(res?.decision || { ...decision, status });
      showToast(toastMsg);
      navigate('decisions-ideas');
    } catch (err) {
      showToast(err.message || 'Could not update decision');
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className={`min-h-screen w-full px-4 pt-6 pb-28 flex flex-col justify-between ${
      isDark ? 'bg-[#0E0E0C] text-white' : 'bg-[#FAF5EA] text-[#14130F]'
    }`}>
      <header className="flex items-center justify-between pb-3">
        <button
          type="button"
          onClick={goBack}
          aria-label="Go back"
          className={`w-11 h-11 rounded-full border flex items-center justify-center ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_back</span>
        </button>
        <span className="font-label text-xs uppercase font-extrabold text-[#5B45E8]">
          DECISION REVIEW
        </span>
        <div className="w-11" />
      </header>

      {loading ? (
        <main className={`my-auto p-8 rounded-3xl border text-center flex flex-col items-center gap-3 ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <span className="material-symbols-outlined animate-spin text-2xl text-[#5B45E8]" aria-hidden="true">progress_activity</span>
          <p className={`text-xs ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>Loading decision...</p>
        </main>
      ) : !decision ? (
        <main className={`my-auto p-8 rounded-3xl border text-center flex flex-col items-center gap-3 ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <h1 className="font-headline font-bold text-lg">{loadError ? 'Could not load decision' : 'No decision selected'}</h1>
          <p className={`text-xs ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
            {loadError || 'Log a decision first to review it later.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('decisions-ideas')}
            className="min-h-[44px] px-5 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold"
          >
            Go to Decisions &amp; Ideas
          </button>
        </main>
      ) : (
        <>
          <main className="flex-1 flex flex-col justify-center gap-5 my-3">
            <div className="text-center">
              <span className="font-label text-xs uppercase font-extrabold text-[#5B45E8]">
                RETROSPECTIVE CHECK
              </span>
              <h1 className="font-headline font-extrabold text-2xl mt-1 leading-snug">
                Still the right call?
              </h1>
            </div>

            <div className={`p-6 rounded-3xl border flex flex-col gap-3 shadow-md ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
            }`}>
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-[10px] font-bold uppercase">
                  {decision.status || 'COMMITTED'}
                </span>
                {decision.decidedAt && (
                  <span className="font-mono text-xs opacity-60">
                    {new Date(decision.decidedAt).toLocaleDateString()}
                  </span>
                )}
              </div>

              <h2 className="font-headline font-extrabold text-lg">{decision.title}</h2>

              <div className={`p-3.5 rounded-2xl text-xs space-y-1.5 ${
                isDark ? 'bg-[#0E0E0C]' : 'bg-[#FAF5EA]'
              }`}>
                <p><strong>Reason:</strong> {details.reason || 'None recorded'}</p>
                {details.droppedItem && <p><strong>Trade-off:</strong> {details.droppedItem}</p>}
              </div>
            </div>
          </main>

          <footer className="flex flex-col gap-2.5 pt-2">
            <button
              type="button"
              disabled={updating}
              onClick={() => updateDecisionStatus('confirmed', 'Decision confirmed')}
              className="w-full min-h-[48px] rounded-full bg-[#B9E6B8] text-[#14130F] font-label text-sm font-extrabold flex items-center justify-center active:scale-95 transition-transform disabled:opacity-50"
            >
              Yes, Still the Right Call
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setActiveDecisionDraft(decision);
                  navigate('decision-challenge');
                }}
                className={`min-h-[44px] rounded-full border font-label text-xs font-bold active:scale-95 ${
                  isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
                }`}
              >
                Revisit
              </button>
              {confirmReverse ? (
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    disabled={updating}
                    onClick={() => {
                      setConfirmReverse(false);
                      updateDecisionStatus('reversed', 'Decision marked reversed');
                    }}
                    className="flex-1 min-h-[44px] rounded-full bg-[#F2784B] text-[#14130F] font-label text-xs font-bold disabled:opacity-50"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReverse(false)}
                    className={`min-h-[44px] px-3 rounded-full border font-label text-xs font-bold ${isDark ? 'border-[#3A3935] text-white' : 'border-[#E3DAC4] text-[#14130F]'}`}
                  >
                    No
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={updating}
                  onClick={() => setConfirmReverse(true)}
                  className={`min-h-[44px] rounded-full border font-label text-xs font-bold text-[#C7471C] dark:text-[#F2784B] active:scale-95 disabled:opacity-50 ${
                    isDark ? 'border-[#3A3935]' : 'border-[#E3DAC4]'
                  }`}
                >
                  Reverse Decision
                </button>
              )}
            </div>
          </footer>
        </>
      )}
    </div>
  );
}
