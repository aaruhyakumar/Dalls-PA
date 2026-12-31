import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { aiApi } from '../services/api';

export default function ChatHistoryScreen() {
  const { navigate, goBack, theme, showToast, isAuthenticated, setActiveChatSessionId } = useApp();
  const isDark = theme === 'dark';
  const [search, setSearch] = useState('');
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  useEffect(() => {
    if (!isAuthenticated) {
      setSessions([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    aiApi
      .history()
      .then((data) => {
        if (cancelled) return;
        const grouped = (data?.messages || []).reduce((acc, msg) => {
          const sid = msg.sessionId || 'default';
          if (!acc[sid]) {
            acc[sid] = {
              id: sid,
              date: new Date(msg.createdAt).toLocaleString([], {
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              }),
              lastAt: new Date(msg.createdAt).getTime(),
              snippet: '',
              count: 0,
            };
          }
          acc[sid].count += 1;
          const ts = new Date(msg.createdAt).getTime();
          if (ts > acc[sid].lastAt) acc[sid].lastAt = ts;
          if (!acc[sid].snippet && msg.role === 'user') {
            acc[sid].snippet = msg.content;
          } else if (!acc[sid].snippet) {
            acc[sid].snippet = msg.content;
          }
          return acc;
        }, {});
        const sorted = Object.values(grouped).sort((a, b) => b.lastAt - a.lastAt);
        setSessions(sorted);
      })
      .catch(() => {
        if (!cancelled) setSessions([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  const handleOpenSession = (sessionId) => {
    setActiveChatSessionId(sessionId);
    navigate('talk-to-dalls');
  };

  const handleStartNewChat = () => {
    setActiveChatSessionId(`session-${Date.now()}`);
    navigate('talk-to-dalls');
  };

  const handleDeleteSession = async (sessionId) => {
    try {
      await aiApi.deleteSession(sessionId);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      setConfirmDeleteId(null);
      showToast('Conversation deleted');
    } catch (err) {
      showToast(err.message || 'Could not delete conversation');
    }
  };

  const filtered = sessions.filter(
    (s) =>
      s.snippet.toLowerCase().includes(search.toLowerCase()) ||
      s.date.toLowerCase().includes(search.toLowerCase()) ||
      s.id.toLowerCase().includes(search.toLowerCase())
  );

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
            CONVERSATION ARCHIVE
          </span>
          <button
            type="button"
            aria-label="Start new conversation"
            onClick={handleStartNewChat}
            className={`w-11 h-11 rounded-full border flex items-center justify-center ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-[#FFD34D]' : 'bg-white border-[#E3DAC4] text-[#5B45E8]'
            }`}
          >
            <span className="material-symbols-outlined text-[20px]">add_comment</span>
          </button>
        </div>

        <div>
          <h1 className="font-headline font-extrabold text-2xl tracking-tight">Chat History</h1>
          <p className={`text-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
            Your past conversations with Dalls.
          </p>
        </div>

        <div className={`min-h-[44px] px-3 rounded-full border flex items-center gap-2 ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <span className="material-symbols-outlined text-[20px] opacity-60">search</span>
          <input
            type="text"
            aria-label="Search past conversations"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search past conversations..."
            className="flex-1 bg-transparent text-xs font-body outline-none min-h-[40px]"
          />
        </div>
      </header>

      <main className="flex flex-col gap-3">
        {loading ? (
          <div className={`p-6 rounded-3xl text-center text-sm opacity-75 ${isDark ? 'bg-[#1E1D1A]' : 'bg-white'}`}>
            Loading conversations...
          </div>
        ) : filtered.length === 0 ? (
          <div className={`p-8 rounded-3xl border text-center flex flex-col items-center gap-3 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <span className="material-symbols-outlined text-4xl opacity-60">forum</span>
            <p className="text-sm opacity-75">
              {search.trim() ? 'No matching conversations.' : 'No saved conversations yet.'}
            </p>
            <button
              type="button"
              onClick={handleStartNewChat}
              className="min-h-[44px] px-5 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold"
            >
              Start a Chat
            </button>
          </div>
        ) : (
          filtered.map((s) => (
            <article
              key={s.id}
              className={`p-4 rounded-3xl border flex flex-col gap-2.5 ${
                isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs tabular-nums opacity-75 font-semibold">{s.date}</span>
                <span className={`text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full ${
                  isDark ? 'bg-[#5B45E8]/25 text-[#C9BEFF]' : 'bg-[#5B45E8]/10 text-[#5B45E8]'
                }`}>
                  {s.count} {s.count === 1 ? 'message' : 'messages'}
                </span>
              </div>

              <p className="font-body text-xs font-semibold leading-relaxed line-clamp-3">
                {s.snippet}
              </p>

              <div className="flex items-center justify-between gap-2 pt-1 border-t border-gray-500/20">
                {confirmDeleteId === s.id ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDeleteSession(s.id)}
                      className="min-h-[44px] px-3 rounded-full bg-[#F2784B] text-[#14130F] font-label text-xs font-bold"
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="min-h-[44px] px-2 text-xs font-bold opacity-80"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(s.id)}
                    className="min-h-[44px] px-2 text-xs text-[#C7471C] dark:text-[#F2784B] font-bold"
                  >
                    Delete
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleOpenSession(s.id)}
                  className="min-h-[44px] px-4 rounded-full bg-[#5B45E8] text-white font-label text-xs font-bold flex items-center gap-1"
                >
                  <span>Resume Chat</span>
                  <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                </button>
              </div>
            </article>
          ))
        )}
      </main>
    </div>
  );
}
