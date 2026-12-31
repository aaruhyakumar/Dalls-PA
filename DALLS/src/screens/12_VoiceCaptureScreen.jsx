import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import { aiApi } from '../services/api';
import { startUnifiedSpeechRecognition } from '../utils/speech';

export default function VoiceCaptureScreen() {
  const { navigate, goBack, theme, showToast, isAuthenticated, refreshData, openAddTaskWithDefaults } = useApp();
  const isDark = theme === 'dark';
  const [transcript, setTranscript] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const recognitionRef = useRef(null);

  const stopRecognition = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop?.();
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  useEffect(() => () => stopRecognition(), [stopRecognition]);

  const toggleSpeechRecognition = async () => {
    if (isListening) {
      stopRecognition();
      return;
    }

    setErrorMsg('');
    setIsListening(true);
    const session = await startUnifiedSpeechRecognition({
      language: 'en-IN',
      onPartial: (text) => setTranscript(text),
      onFinal: (text) => setTranscript(text),
      onError: (msg) => setErrorMsg(msg),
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
      showToast('Speak or enter a task first');
      return;
    }
    if (!isAuthenticated) {
      showToast('Please log in to create tasks');
      navigate('login');
      return;
    }
    stopRecognition();
    setParsing(true);
    setErrorMsg('');
    try {
      const result = await aiApi.parseVoice(transcript.trim(), true);
      if (result?.intent === 'expense' && result?.createdExpense) {
        const exp = result.createdExpense;
        showToast(`Expense logged: ${exp.title} (₹${Number(exp.amount).toFixed(2)})`);
        navigate('expenses');
        return;
      }
      if (result?.intent === 'promise') {
        showToast(`Promise saved: ${result?.parsed?.title || 'Commitment'}`);
        navigate('promises');
        return;
      }
      if (result?.intent === 'idea') {
        showToast(`Idea saved: ${result?.parsed?.title || 'Idea'}`);
        navigate('decisions-ideas');
        return;
      }
      if (result?.intent === 'study') {
        showToast(`Study topic added: ${result?.parsed?.title || 'Topic'}`);
        navigate('study-tracker');
        return;
      }
      showToast(`Added: ${result?.createdTask?.title || result?.parsed?.title || 'Task saved'}`);
      refreshData().catch(() => {});
      navigate('today');
    } catch (err) {
      setErrorMsg(err.message || 'Could not parse task');
    } finally {
      setParsing(false);
    }
  };

  return (
    <div className={`min-h-screen w-full px-4 py-6 flex flex-col justify-between ${
      isDark ? 'bg-[#0E0E0C] text-white' : 'bg-[#FAF5EA] text-[#14130F]'
    }`}>
      <header className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            stopRecognition();
            goBack();
          }}
          aria-label="Close voice capture"
          className={`w-11 h-11 rounded-full border flex items-center justify-center ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
        </button>
        <h1 className={`font-label text-xs uppercase font-extrabold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>
          VOICE CAPTURE
        </h1>
        <div className="w-11" />
      </header>

      <main className="flex-1 flex flex-col justify-center items-center gap-6 my-6">
        <button
          type="button"
          onClick={toggleSpeechRecognition}
          className="relative flex items-center justify-center"
          aria-label={isListening ? 'Stop listening' : 'Start listening'}
        >
          <div className={`w-28 h-28 rounded-full flex items-center justify-center transition-all ${
            isListening ? 'bg-[#FFD34D] animate-pulse' : 'bg-[#B9E6B8]'
          }`}>
            <span className="material-symbols-outlined text-4xl text-[#14130F]" aria-hidden="true">
              {isListening ? 'graphic_eq' : 'mic'}
            </span>
          </div>
          {isListening && (
            <div className="absolute inset-0 rounded-full border-4 border-[#FFD34D] opacity-40 scale-125 animate-ping pointer-events-none" />
          )}
        </button>

        <div className="w-full max-w-md flex flex-col gap-4">
          <div className={`rounded-3xl p-5 border flex flex-col gap-2 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <label
              htmlFor="voice-screen-transcript"
              className={`font-label text-[10px] uppercase font-bold tracking-wider ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}
            >
              {isListening ? 'LISTENING... (TAP MIC TO STOP)' : 'TAP MIC OR TYPE YOUR TASK'}
            </label>
            <textarea
              id="voice-screen-transcript"
              rows={3}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Say or type what you need to do (e.g. Remind me to review slides tomorrow at 4 PM)..."
              className="w-full bg-transparent font-body text-sm outline-none resize-none"
            />
          </div>

          {errorMsg && (
            <p className="text-xs text-[#F2784B] text-center font-semibold">{errorMsg}</p>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleParseAndSave}
              disabled={parsing || !transcript.trim()}
              className="min-h-[44px] rounded-full bg-[#FFD34D] text-[#14130F] font-label text-sm font-bold flex items-center justify-center gap-1 disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">check</span>
              <span>{parsing ? 'Saving...' : 'Create Task'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                stopRecognition();
                openAddTaskWithDefaults(transcript.trim() ? { title: transcript.trim() } : null);
              }}
              className={`min-h-[44px] rounded-full border font-label text-sm font-bold flex items-center justify-center gap-1 ${
                isDark ? 'border-[#3A3935] text-white' : 'border-[#E3DAC4] text-[#14130F]'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">edit</span>
              <span>Manual Form</span>
            </button>
          </div>
        </div>
      </main>

      <footer className="text-center py-2">
        <p className={`text-xs ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
          Dalls parses natural language into structured tasks.
        </p>
      </footer>
    </div>
  );
}
