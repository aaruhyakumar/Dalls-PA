process.env.GROQ_API_KEY = 'test-groq-key';
const request = require('supertest');
const express = require('express');

jest.mock('axios');
const axios = require('axios');

jest.mock('../src/services/supabaseClient', () => ({
  from: jest.fn(),
}));
jest.mock('../src/services/taskService');
jest.mock('../src/services/areaService');
jest.mock('../src/services/habitsService');
jest.mock('../src/services/goalsService');
jest.mock('../src/services/workspaceService');
jest.mock('../src/services/expenseService');

const supabase = require('../src/services/supabaseClient');
const taskService = require('../src/services/taskService');
const areaService = require('../src/services/areaService');
const habitsService = require('../src/services/habitsService');
const goalsService = require('../src/services/goalsService');
const workspaceService = require('../src/services/workspaceService');
const expenseService = require('../src/services/expenseService');

describe('AI Service, Controller & Voice Service', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.GROQ_API_KEY = 'test-groq-key';
    global.fetch = jest.fn();
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  describe('aiService', () => {
    const aiService = require('../src/services/aiService');

    it('parseVoiceToTask parses LLM JSON and auto-creates task', async () => {
      areaService.listAreas.mockResolvedValue([{ id: 'area-1', name: 'Work' }]);
      taskService.createTask.mockResolvedValue({ id: 'task-1', title: 'Call sponsor' });
      global.fetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [{
            message: {
              content: JSON.stringify({
                title: 'Call sponsor',
                area: 'Work',
                dayOffset: 1,
                scheduledTime: '16:00',
                durationMinutes: 15,
                priority: 'high',
              }),
            },
          }],
        }),
      });

      const res = await aiService.parseVoiceToTask('u1', 'Call sponsor tomorrow at 4', true);
      expect(res.parsed.title).toBe('Call sponsor');
      expect(res.createdTask.id).toBe('task-1');
    });

    it('parseVoiceToTask falls back cleanly on non-JSON LLM output and handles provider 502 error', async () => {
      areaService.listAreas.mockResolvedValue([]);
      global.fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ choices: [{ message: { content: 'not json' } }] }),
      });

      const fallback = await aiService.parseVoiceToTask('u1', 'Buy milk', false);
      expect(fallback.parsed.title).toBe('Buy milk');
      expect(fallback.createdTask).toBeNull();

      global.fetch.mockResolvedValue({
        ok: false,
        status: 503,
        json: async () => ({ error: { message: 'Upstream unavailable' } }),
      });
      await expect(aiService.parseVoiceToTask('u1', 'Test error', false)).rejects.toMatchObject({ status: 502 });
    });

    it('chatWithDalls sends task context + recent history and optionally creates newTask', async () => {
      taskService.listTasks.mockResolvedValue({
        tasks: [
          { id: 't1', title: 'Active Task', status: 'scheduled', priority: 'high', areas: { name: 'Work' } },
          { id: 't2', title: 'Done Task', status: 'completed', priority: 'low' },
        ],
      });
      areaService.listAreas.mockResolvedValue([{ id: 'a1', name: 'Personal' }]);
      taskService.createTask.mockResolvedValue({ id: 't-new', title: 'Pay rent' });
      habitsService.listHabits.mockResolvedValue([{ name: 'Hydrate', streakCurrent: 5, streakBest: 9 }]);
      goalsService.listGoals.mockResolvedValue([{ title: 'Ship app', progressCurrent: 4, progressTarget: 5 }]);
      expenseService.listExpenses.mockResolvedValue([{ title: 'Coffee', amount: 120, category: 'food' }]);
      workspaceService.listIdeas.mockResolvedValue([{ title: 'Call Rahul', status: 'promised' }]);
      workspaceService.listDailyLogs.mockResolvedValue([{ date: '2026-12-31', mood: 'good', energy: 4 }]);

      const historyChain = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
        limit: jest.fn().mockResolvedValue({ data: [{ role: 'user', content: 'Hi' }] }),
      };
      const insertChain = {
        insert: jest.fn().mockResolvedValue({ data: [], error: null }),
      };
      supabase.from
        .mockReturnValueOnce(historyChain)
        .mockReturnValueOnce(insertChain);

      global.fetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [{
            message: {
              content: JSON.stringify({
                reply: 'Added Pay rent for today.',
                newTask: { title: 'Pay rent', area: 'Personal', priority: 'high', durationMinutes: 10 },
              }),
            },
          }],
        }),
      });

      const out = await aiService.chatWithDalls('u1', 'Remind me to pay rent', 'session-abc');
      expect(out.sessionId).toBe('session-abc');
      expect(out.reply).toBe('Added Pay rent for today.');
      expect(out.createdTask.id).toBe('t-new');
    });

    it('getChatHistory and deleteChatSession query chat_messages', async () => {
      const selectChain = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        then: (resolve) => resolve({ data: [{ id: 'm1' }], error: null }),
      };
      supabase.from.mockReturnValueOnce(selectChain);
      expect(await aiService.getChatHistory('u1', 's1')).toEqual([{ id: 'm1' }]);

      const deleteChain = {
        delete: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        select: jest.fn().mockResolvedValue({ data: [{ id: 'm1' }, { id: 'm2' }], error: null }),
      };
      supabase.from.mockReturnValueOnce(deleteChain);
      expect(await aiService.deleteChatSession('u1', 's1')).toEqual({ deletedCount: 2, sessionId: 's1' });
    });
  });

  describe('voiceService', () => {
    it('validates input, synthesizes audio, maps upstream errors, and checks health', async () => {
      process.env.GNANI_API_KEY = 'gnani-key';
      jest.resetModules();
      const freshAxios = require('axios');
      const voiceService = require('../src/services/voiceService');

      await expect(voiceService.synthesizeText('')).rejects.toThrow('Text cannot be empty');

      freshAxios.post.mockResolvedValueOnce({ data: Buffer.from('wavdata') });
      const buf = await voiceService.synthesizeText('Hello world', { language: 'en-IN', gender: 'female', speed: 1.0 });
      expect(Buffer.isBuffer(buf)).toBe(true);

      freshAxios.post.mockRejectedValueOnce({ response: { status: 401 }, message: 'Unauthorized' });
      await expect(voiceService.synthesizeText('Hello')).rejects.toThrow('Invalid Gnani.ai API key');

      freshAxios.post.mockRejectedValueOnce({ response: { status: 400 }, message: 'Bad' });
      await expect(voiceService.synthesizeText('Hello')).rejects.toThrow('Invalid text or voice options');

      freshAxios.post.mockRejectedValueOnce({ code: 'ECONNABORTED', message: 'Timeout' });
      await expect(voiceService.synthesizeText('Hello')).rejects.toThrow('Voice synthesis timeout');

      expect(await voiceService.checkHealth()).toBe(true);

      delete process.env.GNANI_API_KEY;
      expect(await voiceService.checkHealth()).toBe(false);
    });
  });

  describe('aiController HTTP routes', () => {
    const aiController = require('../src/controllers/aiController');
    const aiService = require('../src/services/aiService');
    const voiceService = require('../src/services/voiceService');

    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => { req.user = { id: 'u1' }; next(); });
    app.post('/chat', aiController.chat);
    app.post('/voice/synthesize', aiController.synthesizeVoice);
    app.post('/parse-voice', aiController.parseVoice);
    app.get('/history', aiController.history);
    app.get('/voice/health', aiController.voiceHealth);
    app.delete('/history/:sessionId', aiController.deleteSession);

    it('handles chat, synthesizeVoice validation/response, parseVoice, and history routes', async () => {
      expect((await request(app).post('/chat').send({ message: '   ' })).status).toBe(400);

      jest.spyOn(aiService, 'chatWithDalls').mockResolvedValue({ reply: 'Hi there', sessionId: 's1' });
      jest.spyOn(voiceService, 'synthesizeText').mockResolvedValue(Buffer.from('wav'));
      const chatRes = await request(app).post('/chat').send({ message: 'Hello', includeVoice: true });
      expect(chatRes.status).toBe(200);
      expect(chatRes.body.data.audioFormat).toBe('wav');

      expect((await request(app).post('/voice/synthesize').send({ text: '' })).status).toBe(400);
      expect((await request(app).post('/voice/synthesize').send({ text: 'Hi', language: 'xx' })).status).toBe(400);
      expect((await request(app).post('/voice/synthesize').send({ text: 'Hi', gender: 'other' })).status).toBe(400);
      expect((await request(app).post('/voice/synthesize').send({ text: 'Hi', speed: 5 })).status).toBe(400);
      expect((await request(app).post('/voice/synthesize').send({ text: 'Hi' })).status).toBe(200);

      expect((await request(app).post('/parse-voice').send({ transcript: '' })).status).toBe(400);
      jest.spyOn(aiService, 'parseVoiceToTask').mockResolvedValue({ parsed: { title: 'Test' }, createdTask: null });
      expect((await request(app).post('/parse-voice').send({ transcript: 'Test' })).status).toBe(200);

      jest.spyOn(aiService, 'getChatHistory').mockResolvedValue([]);
      expect((await request(app).get('/history')).status).toBe(200);

      jest.spyOn(aiService, 'deleteChatSession').mockResolvedValue({ deletedCount: 1, sessionId: 's1' });
      expect((await request(app).delete('/history/s1')).status).toBe(200);

      jest.spyOn(voiceService, 'checkHealth').mockResolvedValue(true);
      expect((await request(app).get('/voice/health')).status).toBe(200);
    });
  });
});
