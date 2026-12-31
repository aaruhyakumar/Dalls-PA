import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { aiApi } from '../services/api';
import {
  canRecordInApp,
  startInAppVoiceRecording,
  speakJarvisReply,
  stopJarvisSpeech,
  matchWakeWord,
  isWhisperHallucination,
  isWakeWordEnabled,
  setWakeWordEnabled,
} from '../utils/jarvisAudio';

const buildGreetings = (firstName) => {
  const hr = new Date().getHours();
  const who = firstName ? ` ${firstName}` : '';
  if (hr >= 22 || hr < 5) {
    return [
      `Still up${who}? What's on your mind?`,
      `Yo${who}, late night grind? Hit me.`,
      `Right here${who} — tell me what you need.`,
    ];
  }
  if (hr < 12) {
    return [
      `Morning${who}! What's the plan today?`,
      `Yo${who}! Ready to crush it — shoot.`,
      `Hey${who}, what's first on our list?`,
    ];
  }
  return [
    `Yo${who}! What's up?`,
    `Yeah${who}, I'm here — hit me.`,
    `Hey${who}, what's the move?`,
    `Right here, mate — what do you need?`,
  ];
};

/**
 * Global in-app "Hey DALLS" / "DALLS AI" wake-word listener.
 * Runs quietly while DALLS is open in the foreground (on any screen),
 * pauses automatically when backgrounded or when VoiceCaptureModal is open,
 * greets you aloud like a real mate when triggered, then listens and executes your command.
 */
export default function GlobalJarvisWake() {
  const {
    isAuthenticated,
    isVoiceModalOpen,
    currentView,
    user,
    profile,
    tasks,
    navigate,
    refreshData,
    startFocusSession,
    showToast,
  } = useApp() || {};
  const firstName = user?.fullName ? String(user.fullName).trim().split(/\s+/)[0] : '';
  const firstNameRef = useRef(firstName);
  const tasksRef = useRef(tasks || []);
  useEffect(() => {
    firstNameRef.current = firstName;
  }, [firstName]);
  useEffect(() => {
    tasksRef.current = Array.isArray(tasks) ? tasks : [];
  }, [tasks]);

  const [enabled, setEnabled] = useState(() => isWakeWordEnabled());
  const [stage, setStage] = useState('idle'); // idle | standby | greeting | command | working | speaking
  const [caption, setCaption] = useState('');
  const [level, setLevel] = useState(0);

  const activeRef = useRef(false);
  const recorderRef = useRef(null);
  const retryTimerRef = useRef(null);
  const modeRef = useRef('standby'); // 'standby' | 'command'
  const greetingIdxRef = useRef(0);
  const lastSpokenRef = useRef('');
  const lastSpokeAtRef = useRef(0);

  const shouldRun = Boolean(
    isAuthenticated &&
    enabled &&
    !isVoiceModalOpen &&
    currentView !== 'talk' &&
    currentView !== '11' &&
    canRecordInApp()
  );

  // Sync with Settings toggle live
  useEffect(() => {
    const onSetting = (e) => {
      setEnabled(Boolean(e?.detail?.enabled));
    };
    window.addEventListener('dalls:wake-setting', onSetting);
    return () => window.removeEventListener('dalls:wake-setting', onSetting);
  }, []);

  useEffect(() => {
    const clearLoop = () => {
      activeRef.current = false;
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
      if (recorderRef.current) {
        recorderRef.current.cancel?.();
        recorderRef.current = null;
      }
      setLevel(0);
    };

    if (!shouldRun || document.visibilityState === 'hidden') {
      clearLoop();
      setStage('idle');
      setCaption('');
      return undefined;
    }

    const ttsLang = profile?.replyLanguage === 'hi' ? 'hi-IN' : 'en-IN';
    const whisperLang = { hi: 'hi', te: 'te', en: 'en', auto: 'auto' }[profile?.replyLanguage] || 'auto';

    const scheduleNext = (delayMs = 300) => {
      if (!activeRef.current) return;
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      retryTimerRef.current = setTimeout(() => {
        if (activeRef.current && document.visibilityState === 'visible') {
          listenCycle();
        }
      }, delayMs);
    };

    const speakSafe = async (text) => {
      lastSpokenRef.current = String(text || '').toLowerCase();
      await speakJarvisReply(text, { language: ttsLang, enabled: true });
      lastSpokeAtRef.current = Date.now();
    };

    const isLikelyEcho = (heard) => {
      if (!lastSpokenRef.current || Date.now() - lastSpokeAtRef.current > 6000) return false;
      const h = String(heard || '').toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
      const s = lastSpokenRef.current.replace(/[^a-z0-9\s]/g, '').trim();
      return h.length >= 6 && s.includes(h);
    };

    const runCommandAndSpeak = async (cmdText) => {
      setStage('working');
      setCaption(`“${cmdText}”`);
      try {
        const res = await aiApi.parseVoice(cmdText, true);
        const reply = res?.spokenReply || 'Done!';
        setStage('speaking');
        setCaption(reply);
        if (res?.createdTask || res?.updatedTask) {
          refreshData?.().catch?.(() => {});
        }
        await speakSafe(reply);

        if (res?.intent === 'start_focus') {
          const mins = Number(res.action?.minutes || res.parsed?.minutes || 25);
          startFocusSession?.({ durationMinutes: mins });
        } else if (res?.intent === 'navigate') {
          navigate?.(res.action?.view || res.parsed?.view || 'today');
        } else if (res?.createdExpense) {
          showToast?.(`Logged ₹${Number(res.createdExpense.amount).toFixed(0)} · ${res.createdExpense.title}`);
        } else if (res?.createdTask) {
          showToast?.(`Added: ${res.createdTask.title}`);
        }
      } catch (err) {
        const lower = cmdText.toLowerCase();
        const isScheduleQuery = /\b(schedule|today|plate|tasks?|todo|to-do|plan|agenda|pending)\b/.test(lower);
        let fallbackReply = '';
        if (isScheduleQuery) {
          const todayKey = new Date().toLocaleDateString('en-CA', { timeZone: profile?.timezone || 'Asia/Kolkata' });
          const active = (tasksRef.current || []).filter(
            (t) => !['completed', 'cancelled', 'skipped'].includes(t.status)
          );
          const todayActive = active.filter((t) => {
            if (!t.scheduledDate) return true;
            const d = new Date(t.scheduledDate);
            if (Number.isNaN(d.getTime())) return true;
            return d.toLocaleDateString('en-CA', { timeZone: profile?.timezone || 'Asia/Kolkata' }) <= todayKey;
          });
          if (todayActive.length === 0) {
            fallbackReply = "You're completely free today, mate — nothing on your plate right now!";
          } else {
            const items = todayActive.slice(0, 5).map((t) => (t.scheduledTime ? `${t.title} at ${t.scheduledTime}` : t.title));
            const more = todayActive.length > 5 ? `, plus ${todayActive.length - 5} more` : '';
            fallbackReply = `You've got ${todayActive.length} thing${todayActive.length === 1 ? '' : 's'} today: ${items.join(', ')}${more}.`;
          }
        } else if (err?.status === 429 || /too many/i.test(err?.message || '')) {
          fallbackReply = "Give me a sec, mate — I got a few too many pings at once. Try again in a moment.";
        } else if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          fallbackReply = "Looks like you're offline right now, mate. I'll be ready once signal's back.";
        } else {
          fallbackReply = "Hmm, my brain hiccuped there — mind asking that one more time?";
        }
        setStage('speaking');
        setCaption(fallbackReply);
        await speakSafe(fallbackReply);
      }
      modeRef.current = 'standby';
      setCaption('');
      scheduleNext(1400);
    };

    const listenCycle = async () => {
      if (!activeRef.current || document.visibilityState !== 'visible') return;
      // Never open the microphone while Android TTS is still talking (prevents cutting off audio!)
      if (typeof window !== 'undefined' && window.DallsTTS?.isSpeaking?.()) {
        scheduleNext(450);
        return;
      }
      const isCmd = modeRef.current === 'command';
      setStage(isCmd ? 'command' : 'standby');

      const session = await startInAppVoiceRecording({
        silenceMs: isCmd ? 1500 : 1250,
        maxMs: isCmd ? 15000 : 7000,
        speechThreshold: isCmd ? 0.018 : 0.030,
        minSpeechMs: isCmd ? 180 : 280,
        onLevel: (lvl) => setLevel(lvl),
        onError: () => {
          recorderRef.current = null;
          setLevel(0);
          // Back off quietly on transient mic busy/permission errors
          scheduleNext(2500);
        },
        onComplete: async ({ base64, mimeType, hadSpeech }) => {
          recorderRef.current = null;
          setLevel(0);
          if (!activeRef.current) return;

          if (!base64 || !hadSpeech) {
            if (isCmd) {
              // User stayed silent after greeting -> return quietly to standby
              modeRef.current = 'standby';
              setCaption('');
            }
            scheduleNext(isCmd ? 300 : 800);
            return;
          }

          try {
            const tr = await aiApi.transcribe(base64, mimeType, whisperLang);
            if (!activeRef.current) return;
            const spoken = String(tr?.text || '').trim();
            if (!spoken || isWhisperHallucination(spoken) || isLikelyEcho(spoken)) {
              if (isCmd) {
                modeRef.current = 'standby';
                setCaption('');
              }
              scheduleNext(isCmd ? 300 : 800);
              return;
            }

            if (isCmd) {
              // Ignore stray 1-word noise in command mode unless it's a clear nav/control keyword
              const words = spoken.split(/\s+/).filter(Boolean);
              const singleOk = /^(stop|cancel|expenses|tasks|habits|goals|settings|today|plan|focus|help|schedule)$/i.test(spoken.replace(/[.!?]+$/, ''));
              if (words.length < 2 && !singleOk) {
                modeRef.current = 'standby';
                setCaption('');
                scheduleNext(800);
                return;
              }
              await runCommandAndSpeak(spoken);
              return;
            }

            const wake = matchWakeWord(spoken);
            if (!wake.matched) {
              scheduleNext(800);
              return;
            }

            // Triggered by "Hey DALLS" or "DALLS AI"!
            if (wake.command && wake.command.length >= 4 && !isWhisperHallucination(wake.command)) {
              // One-breath command: "Hey Dalls, add gym at 6 PM"
              await runCommandAndSpeak(wake.command);
            } else {
              // Greet aloud like a real mate and listen for their follow-up command!
              const greetings = buildGreetings(firstNameRef.current);
              const greeting = greetings[greetingIdxRef.current % greetings.length];
              greetingIdxRef.current += 1;
              setStage('greeting');
              setCaption(greeting);
              await speakSafe(greeting);
              if (!activeRef.current) return;
              modeRef.current = 'command';
              scheduleNext(600);
            }
          } catch {
            scheduleNext(1800);
          }
        },
      });

      if (session && activeRef.current) {
        recorderRef.current = session;
      } else {
        scheduleNext(3000);
      }
    };

    activeRef.current = true;
    modeRef.current = 'standby';
    listenCycle();

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        clearLoop();
        stopJarvisSpeech();
        setStage('idle');
      } else if (shouldRun && !activeRef.current) {
        activeRef.current = true;
        modeRef.current = 'standby';
        listenCycle();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      clearLoop();
    };
  }, [shouldRun, profile?.replyLanguage]); // eslint-disable-line react-hooks/exhaustive-deps

  // Only show prominent floating card when awake/active; show tiny unobtrusive dot in standby
  if (!shouldRun || stage === 'idle') return null;

  if (stage === 'standby') {
    return (
      <button
        type="button"
        onClick={() => {
          setWakeWordEnabled(false);
          setEnabled(false);
          showToast?.('Hey DALLS paused (re-enable in Settings)');
        }}
        aria-label="Hey DALLS wake listening active — tap to pause"
        className="fixed top-[calc(env(safe-area-inset-top,0px)+8px)] left-1/2 -translate-x-1/2 z-[60] px-2.5 py-1 rounded-full bg-[#10100E]/85 border border-[#5B45E8]/60 text-white/90 text-[10px] font-label font-bold flex items-center gap-1.5 backdrop-blur-md shadow-md"
      >
        <span
          className="w-2 h-2 rounded-full bg-[#B9E6B8] transition-transform duration-75"
          style={{ transform: `scale(${1 + level * 0.8})` }}
        />
        <span>Say “Hey DALLS”</span>
      </button>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-[calc(env(safe-area-inset-top,0px)+10px)] left-1/2 -translate-x-1/2 w-[92%] max-w-sm z-[70] rounded-3xl bg-[#5B45E8] text-white border border-[#FFD34D]/60 shadow-2xl px-4 py-3 flex items-center gap-3"
    >
      <div className="w-10 h-10 rounded-full bg-[#FFD34D] text-[#14130F] flex items-center justify-center shrink-0 relative">
        <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
          {stage === 'working' ? 'progress_activity' : stage === 'command' ? 'graphic_eq' : 'volume_up'}
        </span>
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-[10px] font-label uppercase font-extrabold text-[#FFD34D]">
          {stage === 'greeting' ? 'DALLS AWAKE' : stage === 'command' ? 'LISTENING...' : stage === 'working' ? 'EXECUTING...' : 'DALLS'}
        </div>
        <div className="text-xs font-semibold truncate">
          {caption || (stage === 'command' ? 'Tell me what to do...' : 'Listening...')}
        </div>
      </div>
      <button
        type="button"
        onClick={() => {
          stopJarvisSpeech();
          recorderRef.current?.stop?.();
          setStage('standby');
        }}
        aria-label="Dismiss DALLS"
        className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center shrink-0"
      >
        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">close</span>
      </button>
    </div>
  );
}
