import React, { useEffect, useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { decisionsApi, ideasApi, expensesApi } from '../services/api';

export default function GlobalSearchModal() {
  const {
    isSearchOpen,
    closeSearch,
    navigate,
    theme,
    isAuthenticated,
    tasks,
    areas,
    projects,
    goals,
    habits,
    setSelectedTask,
    setSelectedProject,
    setActiveDecisionDraft,
  } = useApp();
  const isDark = theme === 'dark';

  const [query, setQuery] = useState('');
  const [extra, setExtra] = useState({ decisions: [], ideas: [], expenses: [] });
  const [loadingExtra, setLoadingExtra] = useState(false);

  useEffect(() => {
    if (!isSearchOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') closeSearch();
    };
    window.addEventListener('keydown', onKey);

    let active = true;
    if (isAuthenticated) {
      setLoadingExtra(true);
      Promise.all([
        decisionsApi.list().catch(() => ({ decisions: [] })),
        ideasApi.list().catch(() => ({ ideas: [] })),
        expensesApi.list().catch(() => ({ expenses: [] })),
      ])
        .then(([decRes, ideaRes, expRes]) => {
          if (!active) return;
          setExtra({
            decisions: decRes?.decisions || [],
            ideas: ideaRes?.ideas || [],
            expenses: expRes?.expenses || [],
          });
        })
        .finally(() => {
          if (active) setLoadingExtra(false);
        });
    }

    return () => {
      active = false;
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isSearchOpen, isAuthenticated, closeSearch]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out = [];
    const match = (...fields) =>
      !q || fields.some((f) => String(f || '').toLowerCase().includes(q));

    (tasks || []).forEach((t) => {
      if (match(t.title, t.description, t.areas?.name, t.priority)) {
        out.push({
          key: `task-${t.id}`,
          type: 'Task',
          icon: t.status === 'completed' ? 'task_alt' : 'radio_button_unchecked',
          title: t.title,
          subtitle: `${t.areas?.name || 'Personal'} · ${t.priority || 'medium'} · ${t.status}`,
          onClick: () => {
            setSelectedTask(t);
            closeSearch();
            navigate('task-detail');
          },
        });
      }
    });

    (projects || []).forEach((p) => {
      if (match(p.name, p.description, p.areas?.name)) {
        out.push({
          key: `proj-${p.id}`,
          type: 'Project',
          icon: 'folder',
          title: p.name,
          subtitle: p.areas?.name || 'General',
          onClick: () => {
            setSelectedProject(p);
            closeSearch();
            navigate('project-detail');
          },
        });
      }
    });

    (areas || []).forEach((a) => {
      if (match(a.name)) {
        out.push({
          key: `area-${a.id}`,
          type: 'Area',
          icon: 'category',
          title: a.name,
          subtitle: 'Life area',
          onClick: () => {
            closeSearch();
            navigate('areas');
          },
        });
      }
    });

    (goals || []).forEach((g) => {
      if (match(g.title, g.description)) {
        out.push({
          key: `goal-${g.id}`,
          type: 'Goal',
          icon: 'flag',
          title: g.title,
          subtitle: `${g.progressCurrent || 0}/${g.progressTarget || 100}`,
          onClick: () => {
            closeSearch();
            navigate('goals');
          },
        });
      }
    });

    (habits || []).forEach((h) => {
      if (match(h.name, h.description)) {
        out.push({
          key: `habit-${h.id}`,
          type: 'Habit',
          icon: 'repeat',
          title: h.name,
          subtitle: `${h.streakCurrent || 0}-day streak`,
          onClick: () => {
            closeSearch();
            navigate('habits');
          },
        });
      }
    });

    extra.decisions.forEach((d) => {
      if (match(d.title, d.description)) {
        out.push({
          key: `dec-${d.id}`,
          type: 'Decision',
          icon: 'balance',
          title: d.title,
          subtitle: d.status || 'pending',
          onClick: () => {
            setActiveDecisionDraft(d);
            closeSearch();
            navigate(d.status === 'pending' ? 'decision-challenge' : 'decision-review');
          },
        });
      }
    });

    extra.ideas.forEach((i) => {
      if (i.category === 'routine_block') return;
      if (match(i.title, i.description, i.category)) {
        const isPromise = i.category === 'promise';
        const isStudy = i.category === 'study_topic';
        out.push({
          key: `idea-${i.id}`,
          type: isPromise ? 'Promise' : isStudy ? 'Study' : 'Idea',
          icon: isPromise ? 'handshake' : isStudy ? 'school' : 'lightbulb',
          title: i.title,
          subtitle: i.status || i.category,
          onClick: () => {
            closeSearch();
            navigate(isPromise ? 'promises' : isStudy ? 'study-tracker' : 'decisions-ideas');
          },
        });
      }
    });

    extra.expenses.forEach((e) => {
      if (match(e.title, e.category, e.note)) {
        out.push({
          key: `exp-${e.id}`,
          type: 'Expense',
          icon: 'receipt_long',
          title: e.title,
          subtitle: `₹${Number(e.amount).toFixed(2)} · ${e.category} · ${String(e.date || '').slice(0, 10)}`,
          onClick: () => {
            closeSearch();
            navigate('expenses');
          },
        });
      }
    });

    return out.slice(0, 40);
  }, [query, tasks, projects, areas, goals, habits, extra, navigate, closeSearch, setSelectedTask, setSelectedProject, setActiveDecisionDraft]);

  if (!isSearchOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-start justify-center p-3 pt-10"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeSearch();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Global search"
        className={`w-full max-w-md max-h-[82vh] rounded-3xl border flex flex-col overflow-hidden shadow-2xl ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
        }`}
      >
        <div className={`p-3 border-b flex items-center gap-2 ${isDark ? 'border-[#3A3935]' : 'border-[#E3DAC4]'}`}>
          <span className="material-symbols-outlined text-[20px] opacity-60 ml-1" aria-hidden="true">search</span>
          <input
            type="text"
            autoFocus
            aria-label="Search everything in DALLS"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tasks, goals, ideas, promises, expenses..."
            className="flex-1 min-h-[44px] bg-transparent text-sm outline-none"
          />
          <button
            type="button"
            onClick={closeSearch}
            aria-label="Close search"
            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
              isDark ? 'bg-[#2A2926] text-white' : 'bg-[#F3EDE0] text-[#14130F]'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">close</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-1.5">
          {loadingExtra && results.length === 0 ? (
            <p className="text-xs opacity-60 text-center py-6">Searching workspace...</p>
          ) : results.length === 0 ? (
            <p className="text-xs opacity-60 text-center py-6">No matching items found.</p>
          ) : (
            results.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                className={`w-full min-h-[52px] px-3 py-2.5 rounded-2xl flex items-center gap-3 text-left transition-colors ${
                  isDark ? 'hover:bg-white/5' : 'hover:bg-black/5'
                }`}
              >
                <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  isDark ? 'bg-[#2A2926] text-[#C9BEFF]' : 'bg-[#F3EDE0] text-[#5B45E8]'
                }`}>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{item.icon}</span>
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-headline font-bold text-sm truncate">{item.title}</p>
                  <p className={`text-[11px] truncate ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>{item.subtitle}</p>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                  isDark ? 'bg-[#5B45E8]/25 text-[#C9BEFF]' : 'bg-[#5B45E8]/10 text-[#5B45E8]'
                }`}>
                  {item.type}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
