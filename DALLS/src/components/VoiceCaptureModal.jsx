import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import { aiApi } from '../services/api';
import { startUnifiedSpeechRecognition } from '../utils/speech';
import {
  canRecordInApp,
  startInAppVoiceRecording,
  speakJarvisReply,
  stopJarvisSpeech,
} from '../utils/jarvisAudio';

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
    startFocusSession,
    profile,
  } = useApp();

  const [transcript, setTranscript] = useState('');
  const [phase, setPhase] = useState('idle'); // idle | listening | transcribing | executing | speaking
  const [audioLevel, setAudioLevel] = useState(0);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [parsedPreview, setParsedPreview] = useState(null);
  const [jarvisReply, setJarvisReply] = useState('');
  const recorderRef = useRef(null);
  const legacySpeechRef = useRef(null);

  const stopAll = useCallback(() => {
    if (recorderRef.current) {
      recorderRef.current.cancel?.();
      recorderRef.current = null;
    }
    if (legacySpeechRef.current) {
      legacySpeechRef.current.stop?.();
      legacySpeechRef.current = null;
    }
    stopJarvisSpeech();
    setAudioLevel(0);
    setPhase('idle');
  }, []);

  const handleClose = useCallback(() => {
    stopAll();
    setTranscript('');
    setParsedPreview(null);
    setJarvisReply('');
    closeVoiceCapture();
  }, [closeVoiceCapture, stopAll]);

  useEffect(() => {
    if (!isVoiceModalOpen) return undefined;
    try {
      const shared = localStorage.getItem('dalls_shared_text');
      if (shared) {
        setTranscript(shared.trim());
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
      stopAll();
    };
  }, [isVoiceModalOpen, handleClose, stopAll]);

  const executeCommand = useCallback(async (textInput) => {
    const clean = String(textInput || '').trim();
    if (!clean) {
      showToast('Please speak or type something first');
      return;
    }
    if (!isAuthenticated) {
      showToast('Please log in first to use Jarvis');
      handleClose();
      navigate('login');
      return;
    }

    setPhase('executing');
    try {
      const data = await aiApi.parseVoice(clean, true);
      const spoken = data?.spokenReply || '';
      if (spoken) setJarvisReply(spoken);

      const finishSpeak = async (msg) => {
        if (autoSpeak && msg) {
          setPhase('speaking');
          const langMap = { hi: 'hi-IN', te: 'en-IN', en: 'en-IN', auto: 'en-IN' };
          await speakJarvisReply(msg, { language: langMap[profile?.replyLanguage] || 'en-IN', enabled: true });
        }
        setPhase('idle');
      };

      if (data?.intent === 'start_focus') {
        const mins = Number(data.action?.minutes || data.parsed?.minutes || 25);
        showToast(`Starting ${mins}-min Focus`);
        await finishSpeak(spoken || `Starting a ${mins}-minute focus session.`);
        handleClose();
        startFocusSession({ durationMinutes: mins });
        return;
      }

      if (data?.intent === 'navigate') {
        const view = data.action?.view || data.parsed?.view || 'today';
        showToast(`Opening ${view.replace('-', ' ')}`);
        await finishSpeak(spoken || `Opening ${view.replace('-', ' ')}.`);
        handleClose();
        navigate(view);
        return;
      }

      if (data?.intent === 'query') {
        setParsedPreview({
          intent: 'query',
          header: 'JARVIS ANSWER',
          actionLabel: null,
          actionView: null,
          title: spoken || 'Here is your summary.',
          area: String(data.parsed?.topic || 'TODAY').toUpperCase(),
          priority: 'LIVE',
          due: clean,
          task: null,
        });
        setTranscript('');
        await finishSpeak(spoken);
        return;
      }

      if (data?.intent === 'complete_task') {
        setParsedPreview({
          intent: 'complete_task',
          header: data.updatedTask ? 'TASK COMPLETED' : 'NOT FOUND',
          actionLabel: 'View Today',
          actionView: 'today',
          title: data.updatedTask?.title || data.parsed?.taskQuery || clean,
          area: 'DONE',
          priority: data.updatedTask ? 'CHECKED' : 'RETRY',
          due: spoken,
          task: null,
        });
        setTranscript('');
        if (data.updatedTask) refreshData().catch(() => {});
        await finishSpeak(spoken);
        return;
      }

      if (data?.intent === 'snooze_task') {
        setParsedPreview({
          intent: 'snooze_task',
          header: data.updatedTask ? 'TASK RESCHEDULED' : 'NOT FOUND',
          actionLabel: 'View Plan',
          actionView: 'plan',
          title: data.updatedTask?.title || data.parsed?.taskQuery || clean,
          area: 'SNOOZED',
          priority: data.updatedTask ? 'MOVED' : 'RETRY',
          due: spoken,
          task: null,
        });
        setTranscript('');
        if (data.updatedTask) refreshData().catch(() => {});
        await finishSpeak(spoken);
        return;
      }

      if (data?.intent === 'expense' && data?.parsed) {
        const exp = data.createdExpense || data.parsed;
        setParsedPreview({
          intent: 'expense',
          header: 'EXPENSE LOGGED',
          actionLabel: 'Open Expenses',
          actionView: 'expenses',
          title: exp.title,
          area: String(exp.category || 'other').toUpperCase(),
          priority: `₹${Number(exp.amount).toFixed(2)}`,
          due: data.createdExpense ? `Saved · ${String(exp.date || '').slice(0, 10)}` : 'Expense preview',
          task: null,
        });
        setTranscript('');
        showToast(`Logged: ${exp.title} (₹${Number(exp.amount).toFixed(2)})`);
        await finishSpeak(spoken);
        return;
      }

      if (data?.intent === 'promise' && data?.parsed) {
        const p = data.parsed;
        setParsedPreview({
          intent: 'promise',
          header: 'PROMISE SAVED',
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
        await finishSpeak(spoken);
        return;
      }

      if (data?.intent === 'idea' && data?.parsed) {
        setParsedPreview({
          intent: 'idea',
          header: 'IDEA SAVED',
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
        await finishSpeak(spoken);
        return;
      }

      if (data?.intent === 'study' && data?.parsed) {
        setParsedPreview({
          intent: 'study',
          header: 'STUDY TOPIC ADDED',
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
        await finishSpeak(spoken);
        return;
      }

      const created = data?.createdTask || null;
      if (data?.parsed) {
        setParsedPreview({
          intent: 'task',
          header: created ? 'TASK ADDED' : 'AI TASK PREVIEW',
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
      }
      await finishSpeak(spoken);
    } catch (err) {
      setPhase('idle');
      showToast(err.message || 'Could not process command');
    }
  }, [autoSpeak, handleClose, isAuthenticated, navigate, profile?.replyLanguage, refreshData, showToast, startFocusSession]);

  if (!isVoiceModalOpen) return null;

  const isDark = theme === 'dark';
  const isBusy = phase === 'transcribing' || phase === 'executing' || phase === 'speaking';

  const handleToggleJarvisMic = async () => {
    if (phase === 'speaking') {
      stopJarvisSpeech();
      setPhase('idle');
      return;
    }
    if (phase === 'listening') {
      recorderRef.current?.stop?.();
      legacySpeechRef.current?.stop?.();
      return;
    }
    if (isBusy) return;

    if (!canRecordInApp() || !isAuthenticated) {
      // Fallback gracefully to Google system dialog if offline/unauth/no MediaRecorder
      handleGoogleFallbackMic();
      return;
    }

    stopJarvisSpeech();
    setParsedPreview(null);
    setJarvisReply('');
    setPhase('listening');

    const session = await startInAppVoiceRecording({
      silenceMs: 1400,
      maxMs: 15000,
      onLevel: (lvl) => setAudioLevel(lvl),
      onError: (msg) => {
        setAudioLevel(0);
        setPhase('idle');
        showToast(msg);
      },
      onComplete: async ({ base64, mimeType, hadSpeech }) => {
        recorderRef.current = null;
        setAudioLevel(0);
        if (!base64 || !hadSpeech) {
          setPhase('idle');
          showToast('Didn’t catch any speech — tap mic and speak clearly');
          return;
        }
        setPhase('transcribing');
        try {
          const langMap = { hi: 'hi', te: 'te', en: 'en', auto: 'auto' };
          const whisperLang = langMap[profile?.replyLanguage] || 'auto';
          const res = await aiApi.transcribe(base64, mimeType, whisperLang);
          const spokenText = String(res?.text || '').trim();
          if (!spokenText) {
            setPhase('idle');
            showToast('No speech detected — try speaking closer to the mic');
            return;
          }
          setTranscript(spokenText);
          // Jarvis instant auto-execute!
          await executeCommand(spokenText);
        } catch (err) {
          setPhase('idle');
          showToast(err.message || 'Transcription failed — try Google mic below');
        }
      },
    });

    if (session) {
      recorderRef.current = session;
    } else {
      setPhase('idle');
    }
  };

  const handleGoogleFallbackMic = async () => {
    const speechLangMap = { hi: 'hi-IN', te: 'te-IN', en: 'en-IN', auto: 'en-IN' };
    setPhase('listening');
    const session = await startUnifiedSpeechRecognition({
      language: speechLangMap[profile?.replyLanguage] || 'en-IN',
      onPartial: (spoken) => setTranscript(spoken),
      onFinal: (spoken) => {
        setTranscript(spoken);
      },
      onError: (msg) => showToast(msg),
      onEnd: () => {
        legacySpeechRef.current = null;
        setPhase('idle');
      },
    });
    if (session.mode !== 'none') legacySpeechRef.current = session;
    else setPhase('idle');
  };

  const phaseLabel = {
    idle: 'JARVIS VOICE · WHISPER AI',
    listening: 'LISTENING · AUTO-STOP ON SILENCE',
    transcribing: 'TRANSCRIBING WITH WHISPER...',
    executing: 'EXECUTING ACTION...',
    speaking: 'SPEAKING REPLY...',
  }[phase];

  const barMultipliers = [0.45, 0.85, 1.0, 0.78, 0.5];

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

        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                phase === 'listening' ? 'bg-orange animate-ping' : isBusy ? 'bg-yellow animate-pulse' : 'bg-[#B9E6B8]'
              }`}
              aria-hidden="true"
            />
            <span id="voice-capture-title" className={`font-label text-[11px] font-bold uppercase truncate ${isDark ? 'text-lilac' : 'text-violet'}`}>
              {phaseLabel}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setAutoSpeak((v) => !v)}
              aria-label={autoSpeak ? 'Mute voice replies' : 'Enable voice replies'}
              className={`w-9 h-9 rounded-full flex items-center justify-center ${
                autoSpeak ? 'bg-[#5B45E8]/20 text-[#5B45E8]' : isDark ? 'bg-dark-surface-container opacity-60' : 'bg-light-surface-container opacity-60'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {autoSpeak ? 'volume_up' : 'volume_off'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close voice capture"
              className={`w-10 h-10 rounded-full ${
                isDark ? 'bg-dark-surface-container' : 'bg-light-surface-container'
              } flex items-center justify-center`}
            >
              <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">
                close
              </span>
            </button>
          </div>
        </header>

        {/* Reactive Waveform + Mic + Transcript */}
        <div className="rounded-2xl bg-violet text-on-violet p-5 flex flex-col items-center gap-3 shadow-lg">
          <div className="flex items-center gap-4">
            {/* Live Audio Reactive Bars */}
            <div className="flex items-center gap-1 h-10 w-10 justify-end" aria-hidden="true">
              {barMultipliers.slice(0, 3).map((m, idx) => (
                <span
                  key={`l-${idx}`}
                  className="w-1.5 rounded-full bg-yellow transition-all duration-75"
                  style={{
                    height: phase === 'listening' ? `${Math.max(8, Math.round(audioLevel * 38 * m))}px` : '8px',
                    opacity: phase === 'listening' ? 0.95 : 0.35,
                  }}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={handleToggleJarvisMic}
              className={`w-16 h-16 rounded-full bg-yellow text-on-yellow flex items-center justify-center shadow-lg active:scale-95 transition-transform ${
                phase === 'listening' ? 'ring-4 ring-orange/80 scale-105' : isBusy ? 'ring-4 ring-white/40 animate-pulse' : ''
              }`}
              aria-label={phase === 'listening' ? 'Stop listening' : phase === 'speaking' ? 'Stop speaking' : 'Tap to speak'}
            >
              <span className="material-symbols-outlined text-[30px]" aria-hidden="true">
                {phase === 'listening' ? 'stop' : phase === 'speaking' ? 'volume_up' : phase === 'transcribing' || phase === 'executing' ? 'progress_activity' : 'mic'}
              </span>
            </button>

            <div className="flex items-center gap-1 h-10 w-10 justify-start" aria-hidden="true">
              {barMultipliers.slice(2).map((m, idx) => (
                <span
                  key={`r-${idx}`}
                  className="w-1.5 rounded-full bg-yellow transition-all duration-75"
                  style={{
                    height: phase === 'listening' ? `${Math.max(8, Math.round(audioLevel * 38 * m))}px` : '8px',
                    opacity: phase === 'listening' ? 0.95 : 0.35,
                  }}
                />
              ))}
            </div>
          </div>

          <span className="text-[11px] font-label font-bold text-white/90 text-center">
            {phase === 'listening'
              ? 'Speak naturally — pauses stop automatically'
              : phase === 'transcribing'
              ? 'Converting your speech...'
              : phase === 'executing'
              ? 'Running your command...'
              : phase === 'speaking'
              ? 'Jarvis is speaking (tap to stop)'
              : 'Tap mic · auto-runs tasks, expenses, focus & queries'}
          </span>

          <label htmlFor="voice-transcript-input" className="sr-only">
            Voice or typed command
          </label>
          <textarea
            id="voice-transcript-input"
            rows={2}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder='Try: "Add gym at 6 PM", "Spent 120 on coffee", "Mark gym done", or "What’s on my plate?"'
            className="w-full bg-black/20 rounded-xl p-2.5 font-title text-sm text-on-violet text-center outline-none resize-none placeholder:text-white/60"
          />

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleGoogleFallbackMic}
              className="text-[11px] font-label text-white/75 underline underline-offset-2"
            >
              Use Google mic fallback
            </button>
            <button
              type="button"
              onClick={() => {
                handleClose();
                navigate('talk');
              }}
              className="text-[11px] font-label text-yellow underline underline-offset-2"
            >
              Open Hands-Free Jarvis
            </button>
          </div>
        </div>

        {/* Parsed Preview / Jarvis Response */}
        {parsedPreview && (
          <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h2 className={`font-label text-label-sm uppercase ${isDark ? 'text-dark-on-surface-variant' : 'text-light-on-surface-variant'}`}>
                {parsedPreview.header || 'JARVIS RESULT'}
              </h2>
              {parsedPreview.actionView ? (
                <button
                  type="button"
                  onClick={() => {
                    const target = parsedPreview.actionView;
                    handleClose();
                    navigate(target);
                  }}
                  className={`font-label text-label-sm underline min-h-10 px-2 ${isDark ? 'text-yellow' : 'text-violet'}`}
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
                  className={`font-label text-label-sm underline min-h-10 px-2 ${isDark ? 'text-yellow' : 'text-violet'}`}
                >
                  Edit Task
                </button>
              )}
            </div>
            <article className="rounded-xl bg-college text-on-college p-4 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-dark-surface-container-lowest text-dark-on-surface font-label text-label-sm uppercase">
                  {parsedPreview.area}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-orange text-on-orange font-label text-label-sm uppercase">
                  {parsedPreview.priority}
                </span>
              </div>
              <h3 className="font-title text-title-md text-on-college">{parsedPreview.title}</h3>
              {jarvisReply && parsedPreview.intent !== 'query' && (
                <p className="font-body text-xs text-on-college/85 italic">“{jarvisReply}”</p>
              )}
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
                onClick={() => {
                  setParsedPreview(null);
                  setJarvisReply('');
                  handleToggleJarvisMic();
                }}
                className={`min-h-12 rounded-full ${
                  isDark ? 'bg-dark-surface-container border-dark-outline-variant text-dark-on-surface' : 'bg-light-surface-container border-light-outline-variant text-light-on-surface'
                } border font-label text-label-md flex items-center justify-center`}
              >
                Speak Again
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
                  isDark ? 'bg-dark-surface-container border-dark-outline-variant text-dark-on-surface' : 'bg-light-surface-container border-light-outline-variant text-light-on-surface'
                } border font-label text-label-md flex items-center justify-center`}
              >
                Edit manually
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => executeCommand(transcript)}
                className="min-h-12 rounded-full bg-yellow text-on-yellow font-label text-label-md flex items-center justify-center disabled:opacity-60"
              >
                {phase === 'executing' ? 'Running...' : 'Run Command'}
              </button>
            </>
          )}
        </footer>
      </div>
    </div>
  );
}
