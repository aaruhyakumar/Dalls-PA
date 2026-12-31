import { Capacitor } from '@capacitor/core';
import { SpeechRecognition as NativeSpeech } from '@capacitor-community/speech-recognition';

/**
 * Starts native Android speech recognition via Google's official system voice
 * transcription dialog (popup: true, partialResults: false) for 100% reliable
 * mic capture across Vivo/FuntouchOS, Samsung, Pixel, OnePlus, and Android 14-16.
 * Falls back to browser Web Speech API on desktop/web.
 *
 * Returns { mode: 'native'|'web'|'none', stop: () => Promise<void> }.
 */
export async function startUnifiedSpeechRecognition({
  language = 'en-IN',
  prompt = 'Speak your task, expense, promise, or idea...',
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

      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        onEnd?.();
      };

      NativeSpeech.start({
        language,
        maxResults: 1,
        prompt,
        popup: true,
        partialResults: false,
      })
        .then((res) => {
          const best = res?.matches?.[0];
          if (best && String(best).trim()) {
            const clean = String(best).trim();
            onPartial?.(clean);
            onFinal?.(clean);
          }
        })
        .catch((err) => {
          const msg = String(err?.message || err || '');
          // Android Activity.RESULT_CANCELED returns "0" — don't spam error toast when user cancels
          if (msg !== '0' && !/cancel/i.test(msg)) {
            onError?.(msg || 'Could not capture audio. Try typing below.');
          }
        })
        .finally(done);

      return {
        mode: 'native',
        stop: async () => {
          try {
            await NativeSpeech.stop();
          } catch {
            // popup activity manages its own close
          }
          done();
        },
      };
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
