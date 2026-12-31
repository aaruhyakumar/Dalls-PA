const express = require('express');
const aiController = require('../controllers/aiController');
const { authenticate } = require('../middleware/auth');
const { aiLimiter, transcribeLimiter } = require('../middleware/security');

const router = express.Router();

router.use(authenticate);

router.post('/chat', aiLimiter, aiController.chat);
router.post('/draft', aiLimiter, aiController.draft);
router.post('/synthesize-voice', aiLimiter, aiController.synthesizeVoice);
router.post('/transcribe', transcribeLimiter, aiController.transcribe);
router.post('/parse-voice', aiLimiter, aiController.parseVoice);
router.post('/plan-day', aiLimiter, aiController.planDay);
router.post('/split-task', aiLimiter, aiController.splitTask);
router.post('/weekly-review', aiLimiter, aiController.weeklyReview);
router.get('/history', aiController.history);
router.delete('/history/:sessionId', aiController.deleteSession);
router.get('/voice-health', aiController.voiceHealth);

module.exports = router;
