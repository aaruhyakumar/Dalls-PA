import React, { useState, useRef, useEffect } from 'react';
import { synthesizeText } from '../services/voiceService';

export const VoiceButton = ({ text, disabled = false, onPlay, onError }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef(null);
  const audioUrlRef = useRef(null);
  const mountedRef = useRef(true);

  const cleanupAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cleanupAudio();
    };
  }, []);

  const handleToggleVoice = async () => {
    if (isPlaying) {
      cleanupAudio();
      setIsPlaying(false);
      return;
    }

    if (!text || text.trim().length === 0) {
      if (onError) onError('No text to synthesize');
      return;
    }

    cleanupAudio();
    setIsLoading(true);
    try {
      const audioBlob = await synthesizeText(text, {
        language: 'en-IN',
        gender: 'female',
        speed: 1.0,
      });

      if (!mountedRef.current) return;

      const audioUrl = URL.createObjectURL(audioBlob);
      const audio = new Audio(audioUrl);
      audioUrlRef.current = audioUrl;
      audioRef.current = audio;

      audio.onended = () => {
        if (mountedRef.current) setIsPlaying(false);
        cleanupAudio();
      };

      audio.onerror = () => {
        if (mountedRef.current) setIsPlaying(false);
        cleanupAudio();
        if (onError) onError('Failed to play audio');
      };

      await audio.play();
      if (mountedRef.current) {
        setIsPlaying(true);
        if (onPlay) onPlay();
      }
    } catch (error) {
      if (mountedRef.current) setIsPlaying(false);
      cleanupAudio();
      if (onError) onError(error.message || 'Voice synthesis failed');
    } finally {
      if (mountedRef.current) setIsLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggleVoice}
      disabled={disabled || isLoading}
      className="w-9 h-9 rounded-full bg-violet/20 text-lilac hover:bg-violet/30 flex items-center justify-center transition-colors disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-yellow"
      title={isPlaying ? 'Stop voice' : 'Play voice'}
      aria-label={isPlaying ? 'Stop audio response' : 'Play audio response'}
    >
      <span
        className={`material-symbols-outlined ${isLoading ? 'animate-spin' : ''}`}
        style={{ fontSize: '18px' }}
        aria-hidden="true"
      >
        {isLoading ? 'progress_activity' : isPlaying ? 'stop_circle' : 'volume_up'}
      </span>
    </button>
  );
};

export default VoiceButton;
