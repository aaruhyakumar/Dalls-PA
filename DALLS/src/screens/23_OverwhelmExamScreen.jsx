import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { ideasApi } from '../services/api';
import { loadStored, saveStored } from '../utils/storage';

export default function OverwhelmExamScreen() {
  const { navigate, goBack, theme, tasks, isAuthenticated, startFocusSession } = useApp();
  const isDark = theme === 'dark';
  const [mode, setMode] = useState('overwhelm'); // 'overwhelm' | 'exam'
  const [studyTopics, setStudyTopics] = useState(() =>
    loadStored('dalls_study_topics', []).filter((t) => !t.canDoAlone)
  );

  useEffect(() => {
    if (!isAuthenticated) return;
    ideasApi
      .list({ category: 'study_topic' })
      .then((res) => {
        const parsed = (res?.ideas || []).map((row) => {
          let meta = { understood: false, canDoAlone: false };
          try {
            if (row.description) meta = { ...meta, ...JSON.parse(row.description) };
          } catch {
            // ignore
          }
          return { id: row.id, title: row.title, ...meta };
        });
        saveStored('dalls_study_topics', parsed);
        setStudyTopics(parsed.filter((t) => !t.canDoAlone));
      })
      .catch(() => {});
  }, [isAuthenticated]);

  const activeTasks = (tasks || []).filter((t) => !['completed', 'cancelled', 'skipped'].includes(t.status));
  const topTask = activeTasks[0] || null;

  return (
    <div className={`min-h-screen w-full px-4 pt-6 pb-28 flex flex-col justify-between ${
      isDark ? 'bg-[#0E0E0C] text-white' : 'bg-[#FAF5EA] text-[#14130F]'
    }`}>
      <header className="flex flex-col gap-3 pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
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
            <img
              src="/assets/dalls-logo.png"
              alt="Dalls"
              draggable={false}
              className="w-8 h-8 rounded-lg object-cover shrink-0 border border-[#5B45E8]/40"
            />
            <span className="font-label text-xs uppercase font-extrabold text-[#5B45E8]">
              {mode === 'overwhelm' ? 'OVERWHELM MODE' : 'FOCUS MODE'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate('today')}
            className={`min-h-[44px] px-4 rounded-full border font-label text-xs font-bold ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
            }`}
          >
            Exit Mode
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => setMode('overwhelm')}
            className={`min-h-[44px] rounded-2xl font-label text-xs font-bold transition-all ${
              mode === 'overwhelm'
                ? 'bg-[#FFD34D] text-[#14130F] shadow-sm'
                : isDark ? 'bg-[#1E1D1A] text-[#A29E93]' : 'bg-white text-[#5E5A52]'
            }`}
          >
            Overwhelm (&quot;Just one&quot;)
          </button>
          <button
            type="button"
            onClick={() => setMode('exam')}
            className={`min-h-[44px] rounded-2xl font-label text-xs font-bold transition-all ${
              mode === 'exam'
                ? 'bg-[#5B45E8] text-white shadow-sm'
                : isDark ? 'bg-[#1E1D1A] text-[#A29E93]' : 'bg-white text-[#5E5A52]'
            }`}
          >
            Study Priority
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col justify-center gap-5 my-3">
        {mode === 'overwhelm' ? (
          topTask ? (
            <div className="flex flex-col gap-4">
              <article className="rounded-3xl bg-[#C9BEFF] text-[#14130F] p-6 flex flex-col gap-4 shadow-lg">
                <div className="flex items-center justify-between">
                  <span className="font-label text-xs uppercase font-extrabold tracking-wider bg-black/10 px-2.5 py-0.5 rounded-full">
                    JUST THIS ONE
                  </span>
                  <span className="text-xs font-bold uppercase">
                    {topTask.areas?.name || 'Personal'} · {topTask.priority || 'medium'}
                  </span>
                </div>
                <div>
                  <h1 className="font-headline font-extrabold text-3xl tracking-tight leading-tight">
                    {topTask.title}
                  </h1>
                  <p className="font-body text-xs font-medium opacity-85 mt-2 leading-relaxed">
                    Everything else is hidden right now. Focus only on the first 5 minutes.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => startFocusSession({ task: topTask, durationSeconds: 5 * 60 })}
                  className="w-full min-h-[48px] rounded-full bg-[#FFD34D] text-[#14130F] font-label text-sm font-extrabold flex items-center justify-center gap-1 active:scale-95 transition-transform"
                >
                  <span>Start a 5-minute step</span>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">timer</span>
                </button>
              </article>

              {activeTasks.length > 1 && (
                <div className={`p-4 rounded-2xl text-center text-xs border ${
                  isDark ? 'border-[#3A3935] text-[#A29E93]' : 'border-[#E3DAC4] text-[#5E5A52]'
                }`}>
                  {activeTasks.length - 1} other {activeTasks.length - 1 === 1 ? 'task' : 'tasks'} tucked away while you focus on this one.
                </div>
              )}
            </div>
          ) : (
            <div className={`rounded-3xl p-8 border text-center flex flex-col items-center gap-3 ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
            }`}>
              <h1 className="font-headline font-bold text-xl">All clear</h1>
              <p className={`text-xs ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
                You have no pending tasks right now.
              </p>
            </div>
          )
        ) : (
          <div className={`rounded-3xl p-5 border flex flex-col gap-4 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <span className="font-label text-xs uppercase font-extrabold text-[#5B45E8]">
              STUDY TOPICS TO REVIEW
            </span>
            {studyTopics.length === 0 ? (
              <p className={`text-xs ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
                No unmastered topics in your Study Tracker.
              </p>
            ) : (
              studyTopics.map((topic) => (
                <div key={topic.id} className="p-3 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold truncate">{topic.title}</span>
                  <button
                    type="button"
                    onClick={() => startFocusSession({ topic: topic.title })}
                    className="min-h-[44px] px-4 rounded-full bg-[#FFD34D] text-[#14130F] text-xs font-bold shrink-0"
                  >
                    Focus
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </main>
    </div>
  );
}
