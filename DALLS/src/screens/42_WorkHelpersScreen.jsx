import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { aiApi } from '../services/api';

export default function WorkHelpersScreen() {
  const {
    goBack,
    theme,
    showToast,
    isAuthenticated,
    refreshData,
    workHelperContext,
    setWorkHelperContext,
  } = useApp();
  const isDark = theme === 'dark';

  const [activeTab, setActiveTab] = useState('recap'); // 'recap' | 'followup'
  const [meetingNotes, setMeetingNotes] = useState('');
  const [followupContext, setFollowupContext] = useState('');
  const [generatedDraft, setGeneratedDraft] = useState('');
  const [working, setWorking] = useState(false);

  useEffect(() => {
    if (!workHelperContext) return;
    if (workHelperContext.template === 'followup') {
      setActiveTab('followup');
      const duePart = workHelperContext.due && workHelperContext.due !== 'No due date'
        ? ` (due ${workHelperContext.due})`
        : '';
      setFollowupContext(
        `Follow up with ${workHelperContext.recipient || 'contact'} regarding: ${workHelperContext.subject || ''}${duePart}`
      );
    }
    setWorkHelperContext(null);
  }, [workHelperContext, setWorkHelperContext]);

  const handleExtractTask = async () => {
    if (!meetingNotes.trim()) {
      showToast('Paste notes first');
      return;
    }
    if (!isAuthenticated) {
      showToast('Log in to use AI Work Helpers');
      return;
    }
    setWorking(true);
    try {
      const res = await aiApi.parseVoice(meetingNotes.trim(), true);
      await refreshData();
      showToast(`Created task: ${res?.createdTask?.title || res?.parsed?.title || 'Task added'}`);
      setMeetingNotes('');
    } catch (err) {
      showToast(err.message || 'Could not extract task');
    } finally {
      setWorking(false);
    }
  };

  const handleGenerateFollowup = async () => {
    if (!followupContext.trim()) {
      showToast('Describe who and what to follow up on');
      return;
    }
    if (!isAuthenticated) {
      showToast('Log in to draft follow-ups with AI');
      return;
    }
    setWorking(true);
    try {
      const res = await aiApi.draft(
        `Draft a concise, polite follow-up message for this context: ${followupContext.trim()}`
      );
      if (!res?.reply) {
        showToast('Could not generate a draft — try adding more detail');
      }
      setGeneratedDraft(res?.reply || '');
    } catch (err) {
      showToast(err.message || 'Could not generate draft');
    } finally {
      setWorking(false);
    }
  };

  const handleCopyDraft = async () => {
    if (!generatedDraft) return;
    if (!navigator?.clipboard?.writeText) {
      showToast('Clipboard API unavailable — copy the text manually');
      return;
    }
    try {
      await navigator.clipboard.writeText(generatedDraft);
      showToast('Copied to clipboard');
    } catch {
      showToast('Could not access clipboard');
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
            WORK HELPERS
          </span>
          <div className="w-11"></div>
        </div>

        <div>
          <h1 className="font-headline font-extrabold text-2xl tracking-tight">AI Work Assistants</h1>
          <p className={`text-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
            Extract tasks from notes or draft follow-up messages.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1.5 pt-1">
          {[
            { id: 'recap', label: 'Notes to Task' },
            { id: 'followup', label: 'Follow-Up Draft' },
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

      <main className="flex flex-col gap-4">
        {activeTab === 'recap' ? (
          <div className={`p-5 rounded-3xl border flex flex-col gap-3 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <label htmlFor="meeting-notes-input" className={`font-label text-xs uppercase font-extrabold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>
              MEETING NOTES / RECAP
            </label>
            <textarea
              id="meeting-notes-input"
              rows={4}
              value={meetingNotes}
              onChange={(e) => setMeetingNotes(e.target.value)}
              placeholder="Paste meeting notes or a quick recap to turn it into a scheduled task..."
              className={`p-3.5 rounded-2xl border text-xs outline-none ${
                isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
              }`}
            />
            <button
              type="button"
              disabled={working}
              onClick={handleExtractTask}
              className="min-h-[44px] rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold active:scale-95 disabled:opacity-50"
            >
              {working ? 'Extracting...' : 'Extract & Create Task'}
            </button>
          </div>
        ) : (
          <div className={`p-5 rounded-3xl border flex flex-col gap-3 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <label htmlFor="followup-context-input" className={`font-label text-xs uppercase font-extrabold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>
              FOLLOW-UP CONTEXT
            </label>
            <textarea
              id="followup-context-input"
              rows={3}
              value={followupContext}
              onChange={(e) => setFollowupContext(e.target.value)}
              placeholder="Who are you following up with, and about what?"
              className={`p-3.5 rounded-2xl border text-xs outline-none ${
                isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
              }`}
            />
            <button
              type="button"
              disabled={working}
              onClick={handleGenerateFollowup}
              className="min-h-[44px] rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold active:scale-95 disabled:opacity-50"
            >
              {working ? 'Drafting...' : 'Generate Draft'}
            </button>

            {generatedDraft && (
              <>
                <div className="p-3.5 rounded-2xl bg-black/5 dark:bg-white/5 text-xs leading-relaxed whitespace-pre-wrap">
                  {generatedDraft}
                </div>
                <button
                  type="button"
                  onClick={handleCopyDraft}
                  className="min-h-[44px] rounded-full bg-[#5B45E8] text-white font-label text-xs font-bold active:scale-95"
                >
                  Copy to Clipboard
                </button>
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
