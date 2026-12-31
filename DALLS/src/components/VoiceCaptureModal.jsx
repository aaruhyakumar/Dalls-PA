import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import { aiApi } from '../services/api';
import { startUnifiedSpeechRecognition } from '../utils/speech';

export default function VoiceCaptureModal() {
  const {
    isVoiceModalOpen,
    closeVoiceCapture,
    navigate,
    showToast,
    theme,
    isAuthenticated,
    refreshData,
    setSelectedTask,
    openAddTaskWithDefaults,
    profile,
  } = useApp();
  const [transcript, setTranscript] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [parsedPreview, setParsedPreview] = useState(null);
  const recognitionRef = useRef(null);

  const stopRecognition = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop?.();
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  const handleClose = useCallback(() => {
    stopRecognition();
    setTranscript('');
    setParsedPreview(null);
    closeVoiceCapture();
  }, [closeVoiceCapture, stopRecognition]);

  useEffect(() => {
    if (!isVoiceModalOpen) return undefined;
    try {
      const shared = localStorage.getItem('dalls_shared_text');
      if (shared) {
        setTranscript(shared);
        localStorage.removeItem('dalls_shared_text');
      }
    } catch {
      // ignore storage errors
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      stopRecognition();
    };
  }, [isVoiceModalOpen, handleClose, stopRecognition]);

  if (!isVoiceModalOpen) return null;

  const isDark = theme === 'dark';

  const toggleSpeechRecognition = async () => {
    if (isListening) {
      stopRecognition();
      return;
    }

    const speechLangMap = { hi: 'hi-IN', te: 'te-IN', en: 'en-IN', auto: 'en-IN' };
    const speechLang = speechLangMap[profile?.replyLanguage] || 'en-IN';
    setIsListening(true);
    const session = await startUnifiedSpeechRecognition({
      language: speechLang,
      onPartial: (spoken) => setTranscript(spoken),
      onFinal: (spoken) => setTranscript(spoken),
      onError: (msg) => showToast(msg),
      onEnd: () => {
        setIsListening(false);
        recognitionRef.current = null;
      },
    });
    if (session.mode !== 'none') {
      recognitionRef.current = session;
    } else {
      setIsListening(false);
    }
  };

  const handleParseAndSave = async () => {
    if (!transcript.trim()) {
      showToast('Please speak or type a task first');
      return;
    }
    if (!isAuthenticated) {
      showToast('Please log in first to save AI tasks');
      handleClose();
      navigate('login');
      return;
    }

    setIsSaving(true);
    try {
      const data = await aiApi.parseVoice(transcript.trim(), true);
      if (data?.intent === 'expense' && data?.parsed) {
        const exp = data.createdExpense || data.parsed;
        setParsedPreview({
          intent: 'expense',
          header: 'AI EXPENSE LOGGED',
          actionLabel: 'Open Expenses',
          actionView: 'expenses',
          title: exp.title,
          area: String(exp.category || 'other').toUpperCase(),
          priority: `₹${Number(exp.amount).toFixed(2)}`,
          due: data.createdExpense ? `Expense logged · ${String(exp.date || '').slice(0, 10)}` : 'Expense preview',
          task: null,
        });
        setTranscript('');
        if (data.createdExpense) {
          showToast(`Expense logged: ${exp.title} (₹${Number(exp.amount).toFixed(2)})`);
        }
        return;
      }
      if (data?.intent === 'promise' && data?.parsed) {
        const p = data.parsed;
        setParsedPreview({
          intent: 'promise',
          header: 'AI PROMISE SAVED',
          actionLabel: 'Open Promises',
          actionView: 'promises',
          title: p.title,
          area: String(p.status || 'promised').toUpperCase(),
          priority: p.person || 'Contact',
          due: p.due || 'No due date',
          task: null,
        });
        setTranscript('');
        showToast(`Promise saved: ${p.title}`);
        return;
      }
      if (data?.intent === 'idea' && data?.parsed) {
        setParsedPreview({
          intent: 'idea',
          header: 'AI IDEA SAVED',
          actionLabel: 'Open Ideas',
          actionView: 'decisions-ideas',
          title: data.parsed.title,
          area: 'IDEA',
          priority: 'INBOX',
          due: data.parsed.description || 'Saved to Ideas Inbox',
          task: null,
        });
        setTranscript('');
        showToast(`Idea saved: ${data.parsed.title}`);
        return;
      }
      if (data?.intent === 'study' && data?.parsed) {
        setParsedPreview({
          intent: 'study',
          header: 'AI STUDY TOPIC ADDED',
          actionLabel: 'Open Study',
          actionView: 'study-tracker',
          title: data.parsed.title,
          area: 'STUDY',
          priority: 'TOPIC',
          due: 'Added to Study Tracker',
          task: null,
        });
        setTranscript('');
        showToast(`Study topic added: ${data.parsed.title}`);
        return;
      }
      const created = data?.createdTask || null;
      if (data?.parsed) {
        setParsedPreview({
          isExpense: false,
          title: created?.title || data.parsed.title,
          area: String(data.parsed.area || 'PERSONAL').toUpperCase(),
          priority: String(data.parsed.priority || 'MEDIUM').toUpperCase(),
          due: data.parsed.scheduledTime ? `Scheduled · ${data.parsed.scheduledTime}` : (created ? 'Scheduled' : 'Not saved yet'),
          task: created,
        });
      }
      setTranscript('');
      if (created) {
        showToast(`Added: ${created.title}`);
        refreshData().catch(() => {});
      } else {
        showToast('Parsed task preview ready');
      }
    } catch (err) {
      showToast(err.message || 'Failed to parse voice input');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-end justify-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="voice-capture-title"
        className={`w-full max-w-md rounded-t-3xl ${
          isDark
            ? 'bg-dark-surface-container-lowest border-dark-outline-variant text-dark-on-surface'
            : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface'
        } border-t px-page-margin pt-4 pb-8 flex flex-col gap-4 shadow-2xl`}
      >
        <div
          className={`w-10 h-1.5 rounded-full ${
            isDark ? 'bg-dark-outline-variant' : 'bg-light-outline-variant'
          } mx-auto`}
          aria-hidden="true"
        />

        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className={`w-2.5 h-2.5 rounded-full bg-orange ${isListening ? 'animate-ping' : 'animate-pulse'}`} aria-hidden="true" />
            <span id="voice-capture-title" className={`font-label text-label-sm uppercase ${isDark ? 'text-lilac' : 'text-violet'}`}>
              {isListening ? 'LISTENING NOW...' : 'VOICE + AI PARSER · EN / TE / HI'}
            </span>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close voice capture"
            className={`w-11 h-11 rounded-full ${
              isDark ? 'bg-dark-surface-container' : 'bg-light-surface-container'
            } flex items-center justify-center`}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">
              close
            </span>
          </button>
        </header>

        {/* Waveform + Editable Transcript */}
        <div className="rounded-2xl bg-violet text-on-violet p-5 flex flex-col items-center gap-3 shadow-lg">
          <button
            type="button"
            onClick={toggleSpeechRecognition}
            className="w-14 h-14 rounded-full bg-yellow text-on-yellow flex items-center justify-center shadow-md active:scale-95 transition-transform"
            aria-label={isListening ? 'Stop listening' : 'Tap to speak'}
          >
            <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
              {isListening ? 'graphic_eq' : 'mic'}
            </span>
          </button>
          <label htmlFor="voice-transcript-input" className="sr-only">
            Voice or typed task description
          </label>
          <textarea
            id="voice-transcript-input"
            rows={2}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Say/type anything: task, expense, promise, idea, or study..."
            className="w-full bg-black/20 rounded-xl p-2.5 font-title text-sm text-on-violet text-center outline-none resize-none placeholder:text-white/60"
          />
        </div>

        {/* Parsed Task Preview Card */}
        {parsedPreview && (
          <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h2
                className={`font-label text-label-sm uppercase ${
                  isDark ? 'text-dark-on-surface-variant' : 'text-light-on-surface-variant'
                }`}
              >
                {parsedPreview.header || (parsedPreview.task ? 'AI TASK PREVIEW · ADDED' : 'AI TASK PREVIEW')}
              </h2>
              {parsedPreview.actionView ? (
                <button
                  type="button"
                  onClick={() => {
                    const target = parsedPreview.actionView;
                    handleClose();
                    navigate(target);
                  }}
                  className={`font-label text-label-sm underline min-h-11 px-2 ${isDark ? 'text-yellow' : 'text-violet'}`}
                >
                  {parsedPreview.actionLabel}
                </button>
              ) : parsedPreview.task && (
                <button
                  type="button"
                  onClick={() => {
                    const created = parsedPreview.task;
                    handleClose();
                    setSelectedTask(created);
                    navigate('add-task');
                  }}
                  className={`font-label text-label-sm underline min-h-11 px-2 ${isDark ? 'text-yellow' : 'text-violet'}`}
                >
                  Edit Task
                </button>
              )}
            </div>
            <article className="rounded-xl bg-college text-on-college p-4 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-dark-surface-container-lowest text-dark-on-surface font-label text-label-sm uppercase">
                  {parsedPreview.area}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-orange text-on-orange font-label text-label-sm uppercase">
                  {parsedPreview.priority}
                </span>
              </div>
              <h3 className="font-title text-title-lg text-on-college">{parsedPreview.title}</h3>
              <p className="font-body text-body-sm text-on-college tabular-nums">{parsedPreview.due}</p>
            </article>
          </section>
        )}

        {/* Actions */}
        <footer className="grid grid-cols-2 gap-3 pt-1">
          {parsedPreview ? (
            <>
              <button
                type="button"
                onClick={() => setParsedPreview(null)}
                className={`min-h-12 rounded-full ${
                  isDark
                    ? 'bg-dark-surface-container border-dark-outline-variant text-dark-on-surface'
                    : 'bg-light-surface-container border-light-outline-variant text-light-on-surface'
                } border font-label text-label-md flex items-center justify-center`}
              >
                Add Another
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="min-h-12 rounded-full bg-yellow text-on-yellow font-label text-label-md flex items-center justify-center"
              >
                Done
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  const textDraft = transcript.trim();
                  handleClose();
                  openAddTaskWithDefaults(textDraft ? { title: textDraft } : null);
                }}
                className={`min-h-12 rounded-full ${
                  isDark
                    ? 'bg-dark-surface-container border-dark-outline-variant text-dark-on-surface'
                    : 'bg-light-surface-container border-light-outline-variant text-light-on-surface'
                } border font-label text-label-md flex items-center justify-center`}
              >
                Edit manually
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleParseAndSave}
                className="min-h-12 rounded-full bg-yellow text-on-yellow font-label text-label-md flex items-center justify-center disabled:opacity-60"
              >
                {isSaving ? 'Adding...' : 'Parse & Add'}
              </button>
            </>
          )}
        </footer>
      </div>
    </div>
  );
}
