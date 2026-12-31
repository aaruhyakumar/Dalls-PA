import { API_BASE_URL, getToken, clearToken } from './api';

const requireAuthToken = () => {
  const token = getToken();
  if (!token) {
    throw new Error('Authentication required for voice features');
  }
  return token;
};

/**
 * Play audio from base64 encoded data
 * @param {string} base64Audio - Base64 encoded audio data
 * @param {string} format - Audio format (wav, mp3, etc.)
 */
export const playAudio = async (base64Audio, format = 'wav') => {
  let audioUrl = null;
  try {
    const binaryString = atob(base64Audio);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: `audio/${format}` });
    audioUrl = URL.createObjectURL(blob);

    const cleanup = () => {
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
        audioUrl = null;
      }
    };

    const audio = new Audio(audioUrl);
    audio.onended = cleanup;
    audio.onerror = cleanup;

    await audio.play();
    return audio;
  } catch (error) {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    console.error('Failed to play audio:', error);
    throw error;
  }
};

/**
 * Synthesize text to speech via backend
 * @param {string} text - Text to synthesize
 * @param {object} options - Voice options
 * @returns {Promise<Blob>} - Audio blob
 */
export const synthesizeText = async (text, options = {}) => {
  const { language = 'en-IN', gender = 'female', speed = 1.0 } = options;
  const token = requireAuthToken();

  const response = await fetch(`${API_BASE_URL}/ai/synthesize-voice`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({
      text,
      language,
      gender,
      speed
    })
  });

  if (response.status === 401) {
    clearToken();
    window.dispatchEvent(new CustomEvent('auth:unauthorized'));
  }

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    throw new Error(errBody?.error?.message || `Voice synthesis failed: ${response.statusText}`);
  }

  return await response.blob();
};

/**
 * Check if voice API is healthy
 * @returns {Promise<boolean>}
 */
export const checkVoiceHealth = async () => {
  const token = getToken();
  if (!token) return false;

  try {
    const response = await fetch(`${API_BASE_URL}/ai/voice-health`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    if (!response.ok) return false;

    const data = await response.json();
    return Boolean(data.success && data.data?.voiceApiHealthy);
  } catch (error) {
    console.error('Voice health check failed:', error);
    return false;
  }
};

/**
 * Handle chat message with optional voice response
 * @param {string} message - User message
 * @param {string} sessionId - Chat session ID
 * @param {boolean} includeVoice - Whether to synthesize voice response
 * @returns {Promise<object>} - Chat response with optional audio
 */
export const chatWithVoice = async (message, sessionId, includeVoice = false) => {
  const token = requireAuthToken();

  const response = await fetch(`${API_BASE_URL}/ai/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({
      message,
      sessionId,
      includeVoice
    })
  });

  if (response.status === 401) {
    clearToken();
    window.dispatchEvent(new CustomEvent('auth:unauthorized'));
  }

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    throw new Error(errBody?.error?.message || `Chat failed: ${response.statusText}`);
  }

  return await response.json();
};
