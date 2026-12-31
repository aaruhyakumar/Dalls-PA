const axios = require('axios');

const GNANI_API_BASE = 'https://api.gnani.ai/api';
const getApiKey = () => process.env.GNANI_API_KEY || process.env.GNANI_AI_API_KEY;

/**
 * Synthesize text to speech using Gnani.ai API
 * @param {string} text - Text to synthesize
 * @param {object} options - Voice options (language, gender, speed)
 * @returns {Promise<Buffer>} - Audio buffer (WAV format)
 */
exports.synthesizeText = async (text, options = {}) => {
  const apiKey = getApiKey();
  if (!apiKey) {
    const err = new Error('GNANI_API_KEY not configured');
    err.status = 503;
    throw err;
  }

  if (typeof text !== 'string' || !text.trim()) {
    const err = new Error('Text cannot be empty');
    err.status = 400;
    throw err;
  }

  const language = options.language || 'en-IN';
  const gender = options.gender || 'female';
  const speed = Math.max(0.5, Math.min(2.0, Number(options.speed) || 1.0));

  try {
    const response = await axios.post(
      `${GNANI_API_BASE}/v2/tts/synthesize`,
      {
        text: text.trim(),
        language,
        gender,
        speed
      },
      {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        responseType: 'arraybuffer',
        timeout: 30000
      }
    );

    if (!response.data) {
      const err = new Error('No audio data returned from Gnani.ai');
      err.status = 502;
      throw err;
    }

    return Buffer.from(response.data);
  } catch (error) {
    console.error('Gnani.ai voice synthesis error:', {
      status: error.response?.status,
      message: error.message,
      length: text.length
    });

    if (error.response?.status === 401) {
      const err = new Error('Invalid Gnani.ai API key');
      err.status = 502;
      throw err;
    }
    if (error.response?.status === 400) {
      const err = new Error('Invalid text or voice options');
      err.status = 400;
      throw err;
    }
    if (error.code === 'ECONNABORTED') {
      const err = new Error('Voice synthesis timeout (30s)');
      err.status = 504;
      throw err;
    }

    throw error;
  }
};

/**
 * Lightweight Gnani.ai configuration/health check (does not burn paid TTS credits)
 * @returns {Promise<boolean>}
 */
exports.checkHealth = async () => {
  const apiKey = getApiKey();
  if (!apiKey) {
    return false;
  }
  return Boolean(apiKey && apiKey.trim().length > 0 && !apiKey.includes('your-gnani'));
};
