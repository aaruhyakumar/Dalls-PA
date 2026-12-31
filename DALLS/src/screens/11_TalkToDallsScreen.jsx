import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { aiApi } from '../services/api';
import VoiceButton from '../components/VoiceButton';

export default function TalkToDallsScreen() {
  const {
    navigate,
    goBack,
    theme,
    openVoiceCapture,
    showToast,
    isAuthenticated,
    refreshData,
    setSelectedTask,
    activeChatSessionId,
    setActiveChatSessionId,
  } = useApp();
  const isDark = theme === 'dark';
  const [inputText, setInputText] = useState('');
  const [sessionId, setSessionId] = useState(activeChatSessionId || null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState([]);
  const messagesEndRef = useRef(null);
  const scrollTimerRef = useRef(null);
  const skipNextHistoryFetchRef = useRef(false);

  const scheduleScroll = () => {
    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 50);
  };

  useEffect(() => () => {
    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
  }, []);

  useEffect(() => {
    setSessionId(activeChatSessionId || null);
  }, [activeChatSessionId]);

  useEffect(() => {
    if (!isAuthenticated) {
      setMessages([]);
      return;
    }
    if (skipNextHistoryFetchRef.current) {
      skipNextHistoryFetchRef.current = false;
      return;
    }
    let cancelled = false;
    setLoadingHistory(true);
    (async () => {
      try {
        const data = await aiApi.history(activeChatSessionId || undefined);
        const rows = data?.messages || [];
        let scopedRows = rows;
        let resolvedSession = activeChatSessionId;

        if (!resolvedSession && rows.length > 0) {
          resolvedSession = rows[rows.length - 1]?.sessionId || null;
          if (resolvedSession) {
            scopedRows = rows.filter((m) => m.sessionId === resolvedSession);
          }
        }

        const historyMsgs = scopedRows.map((m) => ({
          id: m.id,
          sender: m.role === 'user' ? 'user' : 'dalls',
          type: 'text',
          text: m.content,
        }));
        if (!cancelled) {
          setMessages(historyMsgs);
          if (resolvedSession) setSessionId(resolvedSession);
          scheduleScroll();
        }
      } catch (err) {
        if (!cancelled) {
          showToast(err.message || 'Could not load chat history');
        }
      } finally {
        if (!cancelled) setLoadingHistory(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, activeChatSessionId, showToast]);

  const quickChips = [
    'What should I do next?',
    'Help me prioritize today',
    'Replan my schedule',
    'Break down my top task',
  ];

  const handleNewChat = () => {
    skipNextHistoryFetchRef.current = true;
    setActiveChatSessionId(null);
    setSessionId(null);
    setMessages([]);
  };

  const handleSend = async (textToSend, retryMsgId = null) => {
    const text = (textToSend || inputText).trim();
    if (!text || sending) return;

    if (!isAuthenticated) {
      showToast('Log in to chat with Dalls AI');
      navigate('login');
      return;
    }

    const userMsgId = retryMsgId || `u-${Date.now()}`;
    if (retryMsgId) {
      setMessages((prev) => prev.map((m) => (m.id === retryMsgId ? { ...m, failed: false } : m)));
    } else {
      setMessages((prev) => [...prev, { id: userMsgId, sender: 'user', type: 'text', text }]);
      if (!textToSend) setInputText('');
    }
    scheduleScroll();

    setSending(true);
    try {
      const data = await aiApi.chat(text, sessionId || undefined);
      if (data.sessionId && data.sessionId !== activeChatSessionId) {
        skipNextHistoryFetchRef.current = true;
        setSessionId(data.sessionId);
        setActiveChatSessionId(data.sessionId);
      }

      const additions = [];
      if (data.createdTask) {
        additions.push({
          id: `c-${Date.now()}`,
          sender: 'dalls',
          type: 'confirmations',
          cards: [
            {
              type: 'ADDED',
              task: data.createdTask,
              title: `${data.createdTask.title}${data.createdTask.scheduledTime ? ` · ${data.createdTask.scheduledTime}` : ''}`,
              color: 'bg-[#FFD34D] text-[#14130F]',
            },
          ],
        });
        refreshData().catch(() => {});
      }

      if (data.reply) {
        additions.push({
          id: `a-${Date.now()}`,
          sender: 'dalls',
          type: 'text',
          text: data.reply,
        });
      }

      setMessages((prev) => [...prev, ...additions]);
      scheduleScroll();
    } catch (err) {
      setMessages((prev) => prev.map((m) => (m.id === userMsgId ? { ...m, failed: true } : m)));
      showToast(err.message || 'Could not reach Dalls AI');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className={`min-h-screen w-full px-4 pt-6 pb-28 flex flex-col justify-between ${
      isDark ? 'bg-[#0E0E0C] text-white' : 'bg-[#FAF5EA] text-[#14130F]'
    }`}>
      <header className={`pb-4 flex items-center justify-between border-b ${
        isDark ? 'border-[#3A3935]' : 'border-[#E3DAC4]'
      }`}>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={goBack}
            aria-label="Go back"
            className={`w-11 h-11 rounded-full border flex items-center justify-center shrink-0 ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
            }`}
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_back</span>
          </button>
          <img
            src="/assets/dalls-logo.png"
            alt="Dalls"
            draggable={false}
            className="w-9 h-9 rounded-xl object-cover shrink-0 border border-[#5B45E8]/40"
          />
          <div className="flex flex-col">
            <h1 className="font-headline font-extrabold text-lg">Dalls</h1>
            <span className={`text-xs ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>Personal AI advisor</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleNewChat}
              className={`min-h-[44px] px-3 rounded-full border font-label text-xs font-bold flex items-center gap-1 ${
                isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">add_comment</span>
              <span>New</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate('chat-history')}
            className={`min-h-[44px] px-3.5 rounded-full border font-label text-xs font-bold flex items-center gap-1.5 ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">history</span>
            <span>History</span>
          </button>
        </div>
      </header>

      <main className="pt-4 flex-1 flex flex-col gap-4 overflow-y-auto" aria-live="polite" aria-label="Chat messages">
        {loadingHistory ? (
          <div className="my-auto text-center py-8 text-xs opacity-70">Loading conversation...</div>
        ) : messages.length === 0 && !sending ? (
          <div className={`my-auto rounded-3xl p-6 border text-center flex flex-col items-center gap-2 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <span className={`material-symbols-outlined text-3xl ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`} aria-hidden="true">
              chat_bubble_outline
            </span>
            <h2 className="font-headline font-bold text-base">Start a conversation</h2>
            <p className={`text-xs ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
              Ask Dalls to prioritize tasks, break down work, or plan your day.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.sender === 'user') {
              return (
                <div key={msg.id} className="flex flex-col items-end gap-1">
                  <div className={`max-w-[85%] rounded-3xl p-4 ${msg.failed ? 'bg-[#F2784B] text-[#14130F]' : 'bg-[#5B45E8] text-white'}`}>
                    <p className="text-sm font-medium leading-relaxed">{msg.text}</p>
                  </div>
                  {msg.failed && (
                    <button
                      type="button"
                      onClick={() => handleSend(msg.text, msg.id)}
                      className="text-xs font-bold underline px-2 text-[#C7471C] dark:text-[#F2784B]"
                    >
                      Failed to send · Tap to retry
                    </button>
                  )}
                </div>
              );
            }

            if (msg.type === 'confirmations') {
              return (
                <div key={msg.id} className="flex flex-col gap-2.5 max-w-[95%]">
                  {msg.cards.map((c, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        if (c.task) {
                          setSelectedTask(c.task);
                          navigate('task-detail');
                        }
                      }}
                      className={`rounded-2xl p-3.5 flex items-center justify-between gap-3 text-left active:scale-[0.99] transition-transform ${c.color}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-8 h-8 rounded-full bg-black/10 flex items-center justify-center shrink-0">
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                            {c.type === 'DONE' ? 'check' : 'add'}
                          </span>
                        </span>
                        <div className="flex flex-col min-w-0">
                          <span className="font-label text-[10px] uppercase font-extrabold tracking-wider">{c.type}</span>
                          <span className="font-headline font-bold text-sm truncate">{c.title}</span>
                        </div>
                      </div>
                      <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">chevron_right</span>
                    </button>
                  ))}
                </div>
              );
            }

            return (
              <div key={msg.id} className="flex items-end gap-2 justify-start">
                <div
                  className={`max-w-[82%] rounded-3xl p-4 border text-sm leading-relaxed ${
                    isDark
                      ? 'bg-[#1E1D1A] border-[#3A3935] text-white'
                      : 'bg-white border-[#E3DAC4] text-[#14130F]'
                  }`}
                >
                  {msg.text}
                </div>
                <VoiceButton text={msg.text} onError={(msgErr) => showToast(msgErr)} />
              </div>
            );
          })
        )}

        {sending && (
          <div className="flex justify-start">
            <div
              className={`rounded-3xl px-4 py-3 border text-xs flex items-center gap-2 ${
                isDark
                  ? 'bg-[#1E1D1A] border-[#3A3935] text-[#A29E93]'
                  : 'bg-white border-[#E3DAC4] text-[#5E5A52]'
              }`}
            >
              <span className="dot-1 w-1.5 h-1.5 rounded-full bg-current inline-block" />
              <span className="dot-2 w-1.5 h-1.5 rounded-full bg-current inline-block" />
              <span className="dot-3 w-1.5 h-1.5 rounded-full bg-current inline-block" />
              <span>Dalls is thinking</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </main>

      <footer className="flex flex-col gap-3 pt-3">
        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {quickChips.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={sending}
              onClick={() => handleSend(chip)}
              className={`shrink-0 min-h-[44px] px-4 rounded-full font-label text-xs font-semibold border disabled:opacity-50 ${
                isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white hover:bg-[#2A2926]' : 'bg-white border-[#E3DAC4] text-[#14130F] hover:bg-[#F3EDE0]'
              }`}
            >
              {chip}
            </button>
          ))}
        </div>

        <div className={`rounded-full p-1.5 flex items-center gap-2 border ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <label htmlFor="chat-message-input" className="sr-only">
            Message Dalls
          </label>
          <input
            id="chat-message-input"
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) handleSend();
            }}
            placeholder="Talk or type to Dalls..."
            className="flex-1 min-h-[44px] bg-transparent px-4 py-2 font-body text-sm outline-none placeholder:text-[#A29E93]"
          />
          <button
            type="button"
            disabled={sending}
            onClick={() => (inputText.trim() ? handleSend() : openVoiceCapture())}
            aria-label={inputText.trim() ? 'Send message' : 'Start voice capture'}
            className="w-11 h-11 rounded-full bg-[#FFD34D] text-[#14130F] flex items-center justify-center shrink-0 active:scale-95 transition-transform disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              {inputText.trim() ? 'send' : 'mic'}
            </span>
          </button>
        </div>
      </footer>
    </div>
  );
}
