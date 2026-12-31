import React from 'react';
import { useApp } from '../context/AppContext';
import { getLocalDateKey } from '../utils/dateTime';

export default function CelebrationScreen() {
  const { navigate, goBack, theme, user, tasks, habits } = useApp();
  const isDark = theme === 'dark';

  const firstName = user?.fullName ? user.fullName.split(' ')[0] : '';
  const todayKey = getLocalDateKey();
  const allCompleted = (tasks || []).filter((t) => t.status === 'completed');
  const completedToday = allCompleted.filter(
    (t) => t.completedAt && getLocalDateKey(new Date(t.completedAt)) === todayKey
  );
  const completedCount = completedToday.length > 0 ? completedToday.length : allCompleted.length;
  const bestStreak = (habits || []).reduce((max, h) => Math.max(max, Number(h.streakCurrent) || 0), 0);

  return (
    <div className={`min-h-screen w-full px-4 pt-8 pb-12 flex flex-col justify-between text-center ${
      isDark ? 'bg-[#0E0E0C] text-white' : 'bg-[#FAF5EA] text-[#14130F]'
    }`}>
      <header className="flex items-center justify-between">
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
        <span className="px-4 py-1.5 rounded-full bg-[#B9E6B8] text-[#14130F] font-label text-xs font-extrabold uppercase tracking-wider">
          GREAT PROGRESS
        </span>
        <div className="w-11" />
      </header>

      <main className="flex flex-col items-center justify-center gap-6 my-auto">
        <div className="relative flex items-center justify-center">
          <div className="w-3 h-3 rounded-full bg-[#FFD34D] absolute -top-10 -left-12 animate-bounce"></div>
          <div className="w-4 h-2 rounded bg-[#5B45E8] absolute -top-8 right-10 rotate-45"></div>
          <div className="w-3 h-3 rounded-full bg-[#F2784B] absolute bottom-2 -left-14 animate-pulse"></div>
          <div className="w-4 h-4 rounded-full bg-[#F7B2C7] absolute -bottom-6 right-12"></div>

          <div className="w-36 h-36 rounded-[28%] bg-[#10100E] border-4 border-[#5B45E8] flex items-center justify-center shadow-2xl relative overflow-hidden">
            <img
              src="/assets/dalls-logo.png"
              alt="Dalls"
              draggable={false}
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        <div>
          <span className={`font-label text-sm uppercase font-bold tracking-widest ${
            isDark ? 'text-[#FFD34D]' : 'text-[#8B6200]'
          }`}>
            SESSION COMPLETE
          </span>
          <h1 className="font-headline font-extrabold text-3xl mt-1 tracking-tight">
            {firstName ? `Well done, ${firstName}!` : 'Well done!'}
          </h1>
          <p className={`text-sm mt-2 max-w-xs mx-auto leading-relaxed ${
            isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'
          }`}>
            {completedToday.length > 0
              ? `You completed ${completedToday.length} ${completedToday.length === 1 ? 'task' : 'tasks'} today.`
              : `You have ${completedCount} completed ${completedCount === 1 ? 'task' : 'tasks'} logged.`}{' '}
            Take a breather before your next focus block.
          </p>
        </div>

        <div className={`p-4 rounded-3xl border flex items-center gap-3 ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <span className="w-10 h-10 rounded-full bg-[#FFD34D] text-[#14130F] flex items-center justify-center font-bold">
            <span className="material-symbols-outlined text-[22px]">local_fire_department</span>
          </span>
          <div className="text-left">
            <span className="font-headline font-bold text-sm">{bestStreak}-Day Consistency Streak</span>
            <span className="block text-[11px] opacity-75">{allCompleted.length} total completed</span>
          </div>
        </div>
      </main>

      <footer className="pt-4 flex flex-col gap-2.5">
        <button
          type="button"
          onClick={() => navigate('today')}
          className="w-full min-h-[48px] rounded-full bg-[#5B45E8] text-white font-label text-sm font-extrabold flex items-center justify-center active:scale-95 transition-transform"
        >
          Return to Dashboard
        </button>
        <button
          type="button"
          onClick={() => navigate('done-log')}
          className={`w-full min-h-[44px] rounded-full border font-label text-xs font-bold ${
            isDark ? 'border-[#3A3935] text-white' : 'border-[#E3DAC4] text-[#14130F]'
          }`}
        >
          View Done Log
        </button>
      </footer>
    </div>
  );
}
