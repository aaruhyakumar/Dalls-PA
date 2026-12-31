import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { useCurrentDateTime, getGreeting, formatFullDate } from '../utils/dateTime';
import { speakJarvisReply, stopJarvisSpeech } from '../utils/jarvisAudio';

export default function MorningBriefingScreen() {
  const { navigate, goBack, theme, showToast, user, tasks, habits, profile } = useApp();
  const isDark = theme === 'dark';
  const now = useCurrentDateTime();
  const firstName = user?.fullName ? user.fullName.split(' ')[0] : '';

  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState('1x');
  const speeds = ['1x', '1.25x', '1.5x'];
  const mountedRef = useRef(true);
  const playIdRef = useRef(0);

  const pendingTasks = (tasks || []).filter((t) => !['completed', 'cancelled', 'skipped'].includes(t.status));
  const topTitles = pendingTasks
    .slice(0, 4)
    .map((t) => (t.scheduledTime ? `${t.title} at ${t.scheduledTime}` : t.title))
    .join(', ');
  const topStreak = (habits || []).reduce((m, h) => Math.max(m, Number(h.streakCurrent) || 0), 0);
  const streakNote = topStreak > 0 ? ` Your best habit streak is holding strong at ${topStreak} days.` : '';

  const transcriptText =
    pendingTasks.length === 0
      ? `${getGreeting(now)}${firstName ? ` ${firstName}` : ''}! Today is ${formatFullDate(now)}. You're completely clear right now with no pending tasks.${streakNote}`
      : `${getGreeting(now)}${firstName ? ` ${firstName}` : ''}! Today is ${formatFullDate(now)}. You've got ${pendingTasks.length} pending ${pendingTasks.length === 1 ? 'task' : 'tasks'}${topTitles ? `: ${topTitles}` : ''}.${streakNote} Let's knock 'em out one by one!`;

  const stopSpeech = useCallback(() => {
    playIdRef.current += 1;
    stopJarvisSpeech();
    if (mountedRef.current) setIsPlaying(false);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      playIdRef.current += 1;
      stopJarvisSpeech();
    };
  }, []);

  const speakWithRate = async (rateStr) => {
    const myId = playIdRef.current + 1;
    playIdRef.current = myId;
    const rate = parseFloat(rateStr) || 0.98;
    const ttsLang = profile?.replyLanguage === 'hi' ? 'hi-IN' : 'en-IN';
    setIsPlaying(true);
    try {
      await speakJarvisReply(transcriptText, { language: ttsLang, enabled: true, rate });
    } catch {
      if (mountedRef.current && playIdRef.current === myId) {
        showToast('Could not play audio briefing');
      }
    } finally {
      if (mountedRef.current && playIdRef.current === myId) {
        setIsPlaying(false);
      }
    }
  };

  const togglePlay = () => {
    if (!isPlaying) {
      speakWithRate(speed);
    } else {
      stopSpeech();
    }
  };

  const handleSpeedChange = (nextSpeed) => {
    setSpeed(nextSpeed);
    if (isPlaying) {
      speakWithRate(nextSpeed);
    }
  };

  return (
    <div className={`min-h-screen w-full px-4 pt-6 pb-28 flex flex-col justify-between ${
      isDark ? 'bg-[#0E0E0C] text-white' : 'bg-[#FAF5EA] text-[#14130F]'
    }`}>
      <header className="flex items-center justify-between pb-3">
        <button
          type="button"
          onClick={() => {
            stopSpeech();
            goBack();
          }}
          aria-label="Go back"
          className={`w-11 h-11 rounded-full border flex items-center justify-center ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_back</span>
        </button>
        <h1 className="font-label text-xs uppercase font-extrabold text-[#5B45E8]">
          DAILY BRIEFING
        </h1>
        <button
          type="button"
          onClick={() => {
            stopSpeech();
            navigate('plan');
          }}
          className="min-h-[44px] px-2 text-xs text-[#5B45E8] font-bold"
        >
          Skip to Plan
        </button>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center gap-6 my-4">
        <div className="flex items-center gap-1.5 h-20" aria-hidden="true">
          {[12, 28, 45, 60, 34, 75, 52, 38, 65, 80, 48, 25, 55, 30].map((h, i) => (
            <span
              key={i}
              className={`w-1.5 rounded-full bg-[#5B45E8] transition-all duration-300 ${
                isPlaying ? 'animate-pulse' : 'opacity-40'
              }`}
              style={{ height: isPlaying ? `${h}%` : '20%' }}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={togglePlay}
          aria-label={isPlaying ? 'Pause briefing' : 'Play briefing'}
          className="w-20 h-20 rounded-full bg-[#FFD34D] text-[#14130F] flex items-center justify-center shadow-xl active:scale-95 transition-transform"
        >
          <span className="material-symbols-outlined text-4xl" aria-hidden="true">
            {isPlaying ? 'pause' : 'play_arrow'}
          </span>
        </button>

        <div className="flex items-center gap-2">
          {speeds.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => handleSpeedChange(s)}
              className={`min-h-[44px] px-4 rounded-full text-xs font-bold font-label transition-colors ${
                speed === s
                  ? 'bg-[#5B45E8] text-white'
                  : isDark ? 'bg-[#1E1D1A] text-[#A29E93]' : 'bg-white text-[#5E5A52]'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <div className={`w-full max-w-sm rounded-3xl p-5 border flex flex-col gap-2.5 ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <span className="font-label text-[10px] uppercase font-extrabold text-[#5B45E8]">
            BRIEFING SUMMARY
          </span>
          <p className="text-xs leading-relaxed font-body">
            &quot;{transcriptText}&quot;
          </p>
        </div>
      </main>

      <footer>
        <button
          type="button"
          onClick={() => {
            stopSpeech();
            navigate('plan');
          }}
          className="w-full min-h-[48px] rounded-full bg-[#5B45E8] text-white font-label text-sm font-extrabold flex items-center justify-center active:scale-95 transition-transform"
        >
          View Today&apos;s Plan
        </button>
      </footer>
    </div>
  );
}
