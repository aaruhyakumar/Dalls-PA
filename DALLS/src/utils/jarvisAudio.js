import { API_BASE_URL, getToken } from '../services/api';

const pickMimeType = () => {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
  ];
  for (const t of candidates) {
    if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(t)) {
      return t;
    }
  }
  return '';
};

const blobToBase64 = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read audio recording'));
    reader.readAsDataURL(blob);
  });

export const canRecordInApp = () =>
  typeof navigator !== 'undefined' &&
  Boolean(navigator.mediaDevices?.getUserMedia) &&
  typeof MediaRecorder !== 'undefined';

/**
 * Records an in-app voice clip with real-time RMS audio levels for waveform UI
 * and automatic silence stop (VAD). Zero system popups.
 */
export async function startInAppVoiceRecording({
  onLevel,
  onComplete,
  onError,
  silenceMs = 1300,
  maxMs = 12000,
  speechThreshold = 0.014,
  minSpeechMs = 140,
} = {}) {
  if (!canRecordInApp()) {
    onError?.('In-app recorder unavailable');
    return null;
  }

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
  } catch (err) {
    onError?.(err?.name === 'NotAllowedError'
      ? 'Microphone permission denied. Allow mic in Android Settings.'
      : 'Could not open microphone.');
    return null;
  }

  const mimeType = pickMimeType();
  let recorder;
  try {
    recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
  } catch {
    stream.getTracks().forEach((t) => t.stop());
    onError?.('Audio recorder could not initialize.');
    return null;
  }

  const chunks = [];
  let finished = false;
  let cancelled = false;
  let rafId = null;
  let maxTimer = null;
  let audioCtx = null;
  let hadSpeech = false;
  let speechMs = 0;
  let silenceStart = null;
  let lastFrame = performance.now();
  const startedAt = Date.now();

  const cleanupStreams = () => {
    if (rafId) cancelAnimationFrame(rafId);
    if (maxTimer) clearTimeout(maxTimer);
    rafId = null;
    maxTimer = null;
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    stream.getTracks().forEach((t) => t.stop());
  };

  const stop = () => {
    if (finished) return;
    if (recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        cleanupStreams();
      }
    }
  };

  const cancel = () => {
    cancelled = true;
    finished = true;
    if (recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // ignore
      }
    }
    cleanupStreams();
  };

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  recorder.onstop = async () => {
    cleanupStreams();
    if (cancelled || finished) return;
    finished = true;
    const durationMs = Date.now() - startedAt;
    const finalMime = recorder.mimeType || mimeType || 'audio/webm';
    const blob = new Blob(chunks, { type: finalMime });
    if (blob.size < 300) {
      onComplete?.({ base64: '', mimeType: finalMime, durationMs, hadSpeech: false });
      return;
    }
    try {
      const base64 = await blobToBase64(blob);
      onComplete?.({ base64, mimeType: finalMime, durationMs, hadSpeech });
    } catch (err) {
      onError?.(err.message || 'Could not process audio clip');
    }
  };

  recorder.onerror = () => {
    cleanupStreams();
    if (!cancelled && !finished) {
      finished = true;
      onError?.('Recording error occurred.');
    }
  };

  // Real-time audio analyser for live waveform bars + silence auto-stop
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      const data = new Uint8Array(analyser.fftSize);

      const tick = () => {
        if (finished || cancelled) return;
        const now = performance.now();
        const dt = now - lastFrame;
        lastFrame = now;

        analyser.getByteTimeDomainData(data);
        let sumSq = 0;
        for (let i = 0; i < data.length; i += 1) {
          const v = (data[i] - 128) / 128;
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / data.length);
        const normalized = Math.min(1, rms * 6.5);
        onLevel?.(normalized);

        if (rms >= speechThreshold) {
          speechMs += dt;
          if (speechMs >= minSpeechMs) hadSpeech = true;
          silenceStart = null;
        } else if (hadSpeech) {
          if (silenceStart === null) silenceStart = now;
          else if (now - silenceStart >= silenceMs) {
            stop();
            return;
          }
        }
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    }
  } catch {
    // Still record fine even if AudioContext analyser isn't available
  }

  maxTimer = setTimeout(stop, maxMs);
  recorder.start(120);

  return { stop, cancel };
}

let activeAudioEl = null;

export function stopJarvisSpeech() {
  if (typeof window !== 'undefined' && window.DallsTTS?.stop) {
    try {
      window.DallsTTS.stop();
    } catch {
      // ignore
    }
  }
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl = null;
    } catch {
      // ignore
    }
  }
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

/**
 * Speaks Jarvis's reply aloud!
 * Priority order:
 *   1) Native Android TextToSpeech bridge (window.DallsTTS) — crisp Google Indian English/Hindi/Telugu,
 *      zero network latency, plays on STREAM_MUSIC even when WebView has no speechSynthesis.
 *   2) Browser SpeechSynthesis (desktop web).
 *   3) Backend Gnani TTS fallback (if ever configured with a reachable endpoint).
 */
const cleanTextForSpeech = (text) =>
  String(text || '')
    .replace(/[*_`#>~]+/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

export async function speakJarvisReply(text, { language = 'en-IN', enabled = true, rate = 0.98 } = {}) {
  const clean = cleanTextForSpeech(text);
  if (!enabled || !clean) return;
  stopJarvisSpeech();

  // 1) Native Android TextToSpeech (instant, guaranteed loud on Android!)
  if (typeof window !== 'undefined' && window.DallsTTS && typeof window.DallsTTS.speak === 'function') {
    if (typeof window.DallsTTS.setSpeechRate === 'function' && Number.isFinite(Number(rate))) {
      try {
        window.DallsTTS.setSpeechRate(Number(rate));
      } catch {
        // ignore
      }
    }
    const spokenId = window.DallsTTS.speak(clean.slice(0, 1200), language || 'en-IN');
    if (spokenId) {
      await new Promise((resolve) => {
        let settled = false;
        let safetyTimer = null;
        const finish = () => {
          if (settled) return;
          settled = true;
          if (safetyTimer) clearTimeout(safetyTimer);
          window.removeEventListener('dalls:tts-start', onStart);
          window.removeEventListener('dalls:tts-done', onDone);
          resolve();
        };
        const armTimer = (ms) => {
          if (safetyTimer) clearTimeout(safetyTimer);
          safetyTimer = setTimeout(finish, ms);
        };
        const onStart = (e) => {
          if (!e?.detail?.id || e.detail.id === spokenId) {
            // Once audio actually starts playing, allow plenty of time for long replies (up to 60s)
            armTimer(Math.min(60000, Math.max(8000, clean.length * 140)));
          }
        };
        const onDone = (e) => {
          if (!e?.detail?.id || e.detail.id === spokenId) {
            finish();
          }
        };
        window.addEventListener('dalls:tts-start', onStart);
        window.addEventListener('dalls:tts-done', onDone);
        // Allow up to 12s for online neural voices to connect & start buffering before timing out
        armTimer(Math.min(60000, Math.max(12000, clean.length * 140)));
      });
      return;
    }
  }

  // 2) Browser / desktop SpeechSynthesis
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    await new Promise((resolve) => {
      try {
        const utter = new SpeechSynthesisUtterance(clean);
        utter.lang = language || 'en-IN';
        utter.rate = Number.isFinite(Number(rate)) ? Number(rate) : 1.0;
        utter.onend = () => resolve();
        utter.onerror = () => resolve();
        window.speechSynthesis.speak(utter);
      } catch {
        resolve();
      }
    });
    return;
  }

  // 3) Backend TTS fallback
  const token = getToken();
  if (token) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(`${API_BASE_URL}/ai/synthesize-voice`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          text: clean.slice(0, 600),
          language: ['en-IN', 'en-US', 'hi-IN'].includes(language) ? language : 'en-IN',
          gender: 'female',
          speed: 1.05,
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        await new Promise((resolve) => {
          const audio = new Audio(url);
          activeAudioEl = audio;
          const finish = () => {
            if (activeAudioEl === audio) activeAudioEl = null;
            URL.revokeObjectURL(url);
            resolve();
          };
          audio.onended = finish;
          audio.onerror = finish;
          audio.play().catch(finish);
        });
      }
    } catch {
      // ignore if backend TTS unreachable
    }
  }
}

/**
 * Filters out common Whisper silence/noise hallucinations so DALLS never replies
 * randomly to fans, TV hiss, or trailing silence.
 */
export function isWhisperHallucination(rawText) {
  const clean = String(rawText || '')
    .trim()
    .toLowerCase()
    .replace(/[.!?,;:"'()[\]{}]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean || clean.length < 3) return true;
  if (/^(uh+|um+|hm+|hmm+|mm+|ah+|oh+|eh+|shh+|music|applause|laughter|silence|blank audio)$/.test(clean)) {
    return true;
  }
  const exactNoise = new Set([
    'thank you',
    'thank you very much',
    'thank you so much',
    'thanks',
    'thanks for watching',
    'thank you for watching',
    'please subscribe',
    'subscribe',
    'like and subscribe',
    'see you next time',
    'see you soon',
    'bye',
    'bye bye',
    'goodbye',
    'you',
    'okay',
    'ok',
    'so',
    'the',
    'and',
    'subtitles by the amara org community',
    'captions by',
  ]);
  if (exactNoise.has(clean)) return true;
  if (/thank(s| you) for watching|subtitles by|amara\.org|please subscribe/.test(clean)) return true;
  return false;
}

/**
 * Strictly checks for "Hey Dalls" / "Dalls AI" / "Hey Jarvis" wake phrases.
 * Requires either a wake prefix (hey/hi/ok/okay/yo/hello) OR the "AI" suffix,
 * with strict word boundaries on both sides so words like "dollar", "dolphin",
 * or random room chatter never trigger DALLS.
 */
export function matchWakeWord(rawText) {
  const clean = String(rawText || '').trim();
  if (!clean || isWhisperHallucination(clean)) return { matched: false, command: '' };
  const nameGroup = '(?:dalls|daals|dolls|dals|darls|dallas|dhals|dhal|dols)';
  const re = new RegExp(
    `(?:^|\\b)(?:(?:hey|hi|ok|okay|yo|hello)[\\s,.:!?-]+(?:${nameGroup}|jarvis)(?:[\\s,.:!?-]+ai)?|${nameGroup}[\\s,.:!?-]+ai)(?:\\b|$)[\\s,.:!?-]*`,
    'i'
  );
  const m = clean.match(re);
  if (!m) return { matched: false, command: '' };
  const after = clean.slice(m.index + m[0].length).trim();
  return { matched: true, command: isWhisperHallucination(after) ? '' : after };
}

const WAKE_ENABLED_KEY = 'dalls_wake_word_enabled_v1';

export function isWakeWordEnabled() {
  try {
    return localStorage.getItem(WAKE_ENABLED_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function setWakeWordEnabled(enabled) {
  try {
    localStorage.setItem(WAKE_ENABLED_KEY, enabled ? 'true' : 'false');
    window.dispatchEvent(new CustomEvent('dalls:wake-setting', { detail: { enabled: Boolean(enabled) } }));
  } catch {
    // ignore storage errors
  }
}
