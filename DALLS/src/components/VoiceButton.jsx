import React, { useState, useRef, useEffect } from 'react';
import { speakJarvisReply, stopJarvisSpeech } from '../utils/jarvisAudio';

export const VoiceButton = ({ text, language = 'en-IN', disabled = false, onPlay, onError }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const mountedRef = useRef(true);
  const startedHereRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (startedHereRef.current) {
        startedHereRef.current = false;
        stopJarvisSpeech();
      }
    };
  }, []);

  const handleToggleVoice = async () => {
    if (isPlaying) {
      startedHereRef.current = false;
      stopJarvisSpeech();
      setIsPlaying(false);
      return;
    }

    if (!text || text.trim().length === 0) {
      onError?.('No text to speak');
      return;
    }

    startedHereRef.current = true;
    setIsPlaying(true);
    onPlay?.();
    try {
      await speakJarvisReply(text, { language, enabled: true });
    } catch (error) {
      onError?.(error?.message || 'Voice playback failed');
    } finally {
      startedHereRef.current = false;
      if (mountedRef.current) setIsPlaying(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggleVoice}
      disabled={disabled}
      className="w-9 h-9 rounded-full bg-violet/20 text-lilac hover:bg-violet/30 flex items-center justify-center transition-colors disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-yellow"
      title={isPlaying ? 'Stop voice' : 'Play voice'}
      aria-label={isPlaying ? 'Stop audio response' : 'Play audio response'}
    >
      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
        {isPlaying ? 'stop' : 'volume_up'}
      </span>
    </button>
  );
};

export default VoiceButton;
