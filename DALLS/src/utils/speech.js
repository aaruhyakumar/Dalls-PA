import { Capacitor } from '@capacitor/core';
import { SpeechRecognition as NativeSpeech } from '@capacitor-community/speech-recognition';

/**
 * Starts native Android speech recognition when running in Capacitor,
 * falling back to browser Web Speech API on desktop/web.
 * Returns { mode: 'native'|'web', stop: () => Promise<void> }.
 */
export async function startUnifiedSpeechRecognition({
  language = 'en-IN',
  onPartial,
  onFinal,
  onError,
  onEnd,
} = {}) {
  if (Capacitor.isNativePlatform()) {
    try {
      const avail = await NativeSpeech.available();
      if (!avail?.available) {
        onError?.('Device speech recognition unavailable. Type your request below.');
        onEnd?.();
        return { mode: 'none', stop: async () => {} };
      }

      const perms = await NativeSpeech.checkPermissions();
      if (perms.speechRecognition !== 'granted') {
        const req = await NativeSpeech.requestPermissions();
        if (req.speechRecognition !== 'granted') {
          onError?.('Microphone permission denied. Enable it in Android Settings or type below.');
          onEnd?.();
          return { mode: 'none', stop: async () => {} };
        }
      }

      let partialHandle = null;
      let stopped = false;

      if (onPartial) {
        partialHandle = await NativeSpeech.addListener('partialResults', (data) => {
          const text = data?.matches?.[0];
          if (text) onPartial(text);
        });
      }

      const cleanup = async () => {
        if (partialHandle) {
          await partialHandle.remove().catch(() => {});
          partialHandle = null;
        }
      };

      const stop = async () => {
        if (stopped) return;
        stopped = true;
        try {
          await NativeSpeech.stop();
        } catch {
          // ignore
        }
        await cleanup();
        onEnd?.();
      };

      NativeSpeech.start({
        language,
        maxResults: 1,
        popup: false,
        partialResults: true,
      })
        .then((res) => {
          const best = res?.matches?.[0];
          if (best) onFinal?.(best);
        })
        .catch((err) => {
          if (!stopped) onError?.(err?.message || 'Could not capture audio. Try typing below.');
        })
        .finally(async () => {
          if (!stopped) {
            stopped = true;
            await cleanup();
            onEnd?.();
          }
        });

      return { mode: 'native', stop };
    } catch {
      // fall through to web fallback
    }
  }

  const WebSpeech = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
  if (!WebSpeech) {
    onError?.('Speech recognition unavailable here. Type your request below.');
    onEnd?.();
    return { mode: 'none', stop: async () => {} };
  }

  const recognition = new WebSpeech();
  recognition.lang = language;
  recognition.interimResults = true;
  recognition.onresult = (event) => {
    const text = Array.from(event.results)
      .map((r) => r[0].transcript)
      .join(' ');
    if (text) onPartial?.(text);
    const last = event.results[event.results.length - 1];
    if (last?.isFinal && text) onFinal?.(text);
  };
  recognition.onerror = (e) => {
    onError?.(e.error === 'not-allowed' ? 'Microphone permission denied.' : 'Could not capture audio. Try typing below.');
  };
  recognition.onend = () => {
    onEnd?.();
  };

  try {
    recognition.start();
  } catch {
    onError?.('Could not start microphone. Check permissions or type below.');
    onEnd?.();
  }

  return {
    mode: 'web',
    stop: async () => {
      try {
        recognition.stop();
      } catch {
        // ignore
      }
      onEnd?.();
    },
  };
}
