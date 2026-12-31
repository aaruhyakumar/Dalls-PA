const aiService = require('../services/aiService');
const voiceService = require('../services/voiceService');

const MAX_MESSAGE_LENGTH = 4000;
const MAX_TTS_LENGTH = 2000;

const sendError = (res, error, fallbackCode) => {
  const status = error.status || 500;
  const isProd = process.env.NODE_ENV === 'production';
  const message = status >= 500 && isProd ? 'Internal Server Error' : error.message;
  res.status(status).json({
    success: false,
    error: { code: error.code || fallbackCode, message }
  });
};

exports.chat = async (req, res) => {
  const { message, sessionId, includeVoice = false, persist = true, allowActions = true } = req.body || {};
  if (typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Message is required' }
    });
  }
  if (message.length > MAX_MESSAGE_LENGTH) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: `Message must be at most ${MAX_MESSAGE_LENGTH} characters` }
    });
  }

  try {
    const result = await aiService.chatWithDalls(req.user.id, message.trim(), sessionId, {
      persist: Boolean(persist),
      allowActions: Boolean(allowActions),
      profile: req.user.profile,
      userName: req.user.fullName || req.user.username || '',
    });

    if (includeVoice && result.reply) {
      try {
        const langMap = { en: 'en-IN', hi: 'hi-IN', te: 'en-IN', auto: 'en-IN' };
        const voiceLang = langMap[req.user?.profile?.replyLanguage] || 'en-IN';
        const audioBuffer = await voiceService.synthesizeText(result.reply, {
          language: voiceLang,
          gender: 'female',
          speed: 1.0
        });
        result.audio = Buffer.from(audioBuffer).toString('base64');
        result.audioFormat = 'wav';
      } catch (voiceError) {
        console.warn('Voice synthesis failed, returning text only:', voiceError.message);
        result.voiceError = process.env.NODE_ENV === 'production'
          ? 'Voice synthesis unavailable'
          : voiceError.message;
      }
    }

    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Chat error:', error.message);
    sendError(res, error, 'CHAT_ERROR');
  }
};

exports.draft = async (req, res) => {
  const { prompt } = req.body || {};
  if (typeof prompt !== 'string' || !prompt.trim()) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Prompt is required' }
    });
  }
  if (prompt.length > MAX_MESSAGE_LENGTH) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: `Prompt must be at most ${MAX_MESSAGE_LENGTH} characters` }
    });
  }

  try {
    const result = await aiService.draftText(req.user.id, prompt.trim(), req.user.profile);
    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Draft error:', error.message);
    sendError(res, error, 'DRAFT_ERROR');
  }
};

exports.synthesizeVoice = async (req, res) => {
  const { text, language = 'en-IN', gender = 'female', speed = 1.0 } = req.body || {};

  if (typeof text !== 'string' || !text.trim()) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Text is required' }
    });
  }
  if (text.length > MAX_TTS_LENGTH) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: `Text must be at most ${MAX_TTS_LENGTH} characters` }
    });
  }

  if (!['en-IN', 'en-US', 'hi-IN'].includes(language)) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Unsupported language' }
    });
  }

  if (!['male', 'female'].includes(gender)) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Gender must be male or female' }
    });
  }

  if (typeof speed !== 'number' || !Number.isFinite(speed) || speed < 0.5 || speed > 2.0) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Speed must be between 0.5 and 2.0' }
    });
  }

  try {
    const audioBuffer = await voiceService.synthesizeText(text.trim(), {
      language,
      gender,
      speed
    });

    res.set('Content-Type', 'audio/wav');
    res.set('Content-Disposition', 'inline; filename="audio.wav"');
    res.send(Buffer.from(audioBuffer));
  } catch (error) {
    console.error('Voice synthesis error:', error.message);
    sendError(res, error, 'VOICE_SYNTHESIS_ERROR');
  }
};

exports.transcribe = async (req, res) => {
  const { audio, mimeType = 'audio/webm', language = 'auto' } = req.body || {};
  if (typeof audio !== 'string' || !audio.trim()) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Audio data is required' },
    });
  }
  try {
    const result = await aiService.transcribeAudio(audio, { mimeType, language });
    res.json({ success: true, data: result });
  } catch (error) {
    sendError(res, error, 'TRANSCRIBE_ERROR');
  }
};

exports.parseVoice = async (req, res) => {
  const { transcript, autoCreate = true } = req.body || {};
  if (typeof transcript !== 'string' || !transcript.trim()) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Transcript is required' }
    });
  }
  if (transcript.length > MAX_MESSAGE_LENGTH) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: `Transcript must be at most ${MAX_MESSAGE_LENGTH} characters` }
    });
  }

  try {
    const result = await aiService.parseVoiceToTask(
      req.user.id,
      transcript.trim(),
      Boolean(autoCreate),
      req.user.profile
    );
    res.json({ success: true, data: result });
  } catch (error) {
    sendError(res, error, 'PARSE_VOICE_ERROR');
  }
};

exports.planDay = async (req, res) => {
  const { dateKey, routineBlocks = [] } = req.body || {};
  try {
    const result = await aiService.planDayWithAI(req.user.id, {
      dateKey: typeof dateKey === 'string' ? dateKey.slice(0, 10) : undefined,
      routineBlocks: Array.isArray(routineBlocks) ? routineBlocks : [],
      profile: req.user.profile,
    });
    res.json({ success: true, data: result });
  } catch (error) {
    sendError(res, error, 'PLAN_DAY_ERROR');
  }
};

exports.splitTask = async (req, res) => {
  const { taskId } = req.body || {};
  if (typeof taskId !== 'string' || !taskId.trim()) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'taskId is required' },
    });
  }
  try {
    const result = await aiService.splitTaskWithAI(req.user.id, taskId.trim(), req.user.profile);
    res.json({ success: true, data: result });
  } catch (error) {
    sendError(res, error, 'SPLIT_TASK_ERROR');
  }
};

exports.weeklyReview = async (req, res) => {
  try {
    const result = await aiService.generateWeeklyReviewWithAI(req.user.id, req.user.profile);
    res.json({ success: true, data: result });
  } catch (error) {
    sendError(res, error, 'WEEKLY_REVIEW_ERROR');
  }
};

exports.history = async (req, res) => {
  const messages = await aiService.getChatHistory(req.user.id, req.query.sessionId);
  res.json({ success: true, data: { messages } });
};

exports.deleteSession = async (req, res) => {
  const result = await aiService.deleteChatSession(req.user.id, req.params.sessionId);
  res.json({ success: true, data: result });
};

exports.voiceHealth = async (req, res) => {
  try {
    const isHealthy = await voiceService.checkHealth().catch(() => false);
    res.json({
      success: true,
      data: {
        sttProvider: 'groq-whisper-large-v3-turbo',
        sttConfigured: Boolean(process.env.GROQ_API_KEY),
        ttsPrimary: 'native-android-tts',
        gnaniHealthy: isHealthy,
        voiceApiHealthy: Boolean(process.env.GROQ_API_KEY) || isHealthy,
      }
    });
  } catch (error) {
    sendError(res, error, 'HEALTH_CHECK_ERROR');
  }
};
