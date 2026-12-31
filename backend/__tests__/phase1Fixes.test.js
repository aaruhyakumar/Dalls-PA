const request = require('supertest');
const express = require('express');
const app = require('../src/app');
const supabase = require('../src/services/supabaseClient');
const taskService = require('../src/services/taskService');
const habitsService = require('../src/services/habitsService');
const areaService = require('../src/services/areaService');
const authService = require('../src/services/authService');
const aiService = require('../src/services/aiService');
const voiceService = require('../src/services/voiceService');
const aiController = require('../src/controllers/aiController');
const authController = require('../src/controllers/authController');
const { validationChains } = require('../src/middleware/validation');

jest.mock('../src/services/supabaseClient');

describe('Phase 1 Fixes Verification', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Validation rules (validation.js)', () => {
    const buildValidatedApp = (chain) => {
      const mini = express();
      mini.use(express.json());
      mini.patch('/test', chain, (req, res) => res.json({ success: true, body: req.body }));
      return mini;
    };

    it('accepts HH:MM scheduledTime and null dates on updateTask', async () => {
      const mini = buildValidatedApp(validationChains.updateTask);
      const res = await request(mini)
        .patch('/test')
        .send({ scheduledTime: '14:30', scheduledDate: null, deadline: '' });

      expect(res.status).toBe(200);
      expect(res.body.body.scheduledTime).toBe('14:30');
      expect(res.body.body.deadline).toBeNull();
    });

    it('rejects malformed scheduledTime on updateTask', async () => {
      const mini = buildValidatedApp(validationChains.updateTask);
      const res = await request(mini)
        .patch('/test')
        .send({ scheduledTime: '25:99' });

      expect(res.status).toBe(400);
    });

    it('accepts weekdays frequency on updateHabit', async () => {
      const mini = buildValidatedApp(validationChains.updateHabit);
      const res = await request(mini)
        .patch('/test')
        .send({ frequency: 'weekdays' });

      expect(res.status).toBe(200);
    });

    it('rejects non-integer progressCurrent and accepts null targetDate on updateGoal', async () => {
      const mini = buildValidatedApp(validationChains.updateGoal);

      const badRes = await request(mini)
        .patch('/test')
        .send({ progressCurrent: 1.5 });
      expect(badRes.status).toBe(400);

      const goodRes = await request(mini)
        .patch('/test')
        .send({ progressCurrent: 5, targetDate: null });
      expect(goodRes.status).toBe(200);
    });
  });

  describe('Auth & Profile normalization', () => {
    it('extracts user_profiles into profile on authController.getCurrentUser', async () => {
      const mini = express();
      mini.use((req, res, next) => {
        req.user = {
          id: 'u1',
          email: 'u1@example.com',
          passwordHash: 'secret',
          user_profiles: [{ userId: 'u1', dallsTone: 3, theme: 'light' }],
        };
        next();
      });
      mini.get('/me', authController.getCurrentUser);

      const res = await request(mini).get('/me');
      expect(res.status).toBe(200);
      expect(res.body.data.profile).toEqual({ userId: 'u1', dallsTone: 3, theme: 'light' });
      expect(res.body.data.user.passwordHash).toBeUndefined();
      expect(res.body.data.user.user_profiles).toBeUndefined();
    });

    it('rejects PostgREST filter injection characters in registerUser', async () => {
      await expect(
        authService.registerUser({
          email: 'a@b.com,id.neq.0',
          username: 'valid_user',
          password: 'Password123',
        })
      ).rejects.toMatchObject({ status: 400, code: 'INVALID_INPUT' });
    });
  });

  describe('AI chat voice synthesis & upstream status', () => {
    it('uses result.reply for synthesizeText when includeVoice is true', async () => {
      jest.spyOn(aiService, 'chatWithDalls').mockResolvedValue({
        sessionId: 's1',
        reply: 'Let us tackle task one.',
        createdTask: null,
      });
      jest.spyOn(voiceService, 'synthesizeText').mockResolvedValue(Buffer.from('RIFF'));

      const mini = express();
      mini.use(express.json());
      mini.use((req, res, next) => {
        req.user = { id: 'u1' };
        next();
      });
      mini.post('/chat', aiController.chat);

      const res = await request(mini)
        .post('/chat')
        .send({ message: 'Hi DALLS', includeVoice: true });

      expect(res.status).toBe(200);
      expect(voiceService.synthesizeText).toHaveBeenCalledWith('Let us tackle task one.', expect.any(Object));
      expect(res.body.data.audio).toBe(Buffer.from('RIFF').toString('base64'));
    });

    it('preserves 502 status when upstream LLM fails', async () => {
      const err = new Error('AI provider error (503)');
      err.status = 502;
      jest.spyOn(aiService, 'chatWithDalls').mockRejectedValue(err);

      const mini = express();
      mini.use(express.json());
      mini.use((req, res, next) => {
        req.user = { id: 'u1' };
        next();
      });
      mini.post('/chat', aiController.chat);

      const res = await request(mini)
        .post('/chat')
        .send({ message: 'Hi DALLS' });

      expect(res.status).toBe(502);
    });
  });

  describe('Tasks, Habits & Areas service fixes', () => {
    it('builds unscheduled-safe OR predicate for today task filter', async () => {
      const query = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
        neq: jest.fn().mockReturnThis(),
        or: jest.fn().mockReturnThis(),
        lte: jest.fn().mockReturnThis(),
        range: jest.fn().mockResolvedValue({ data: [], count: 0, error: null }),
      };
      supabase.from.mockReturnValue(query);

      await taskService.listTasks('u1', { today: 'true' });

      expect(query.or).toHaveBeenCalledWith(expect.stringContaining('and(scheduledDate.gte.'));
      expect(query.or).toHaveBeenCalledWith(expect.stringContaining('scheduledDate.is.null'));
      expect(query.lte).not.toHaveBeenCalled();
    });

    it('preserves yesterday streak before today check-in in getHabitStreak', async () => {
      const now = new Date();
      const yesterday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1));
      const twoDaysAgo = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 2));

      supabase.from
        .mockReturnValueOnce({
          select: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                single: jest.fn().mockResolvedValue({
                  data: { id: 'h1', name: 'Read', streakBest: 2, userId: 'u1' },
                  error: null,
                }),
              }),
            }),
          }),
        })
        .mockReturnValueOnce({
          select: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                eq: jest.fn().mockResolvedValue({ count: 2, error: null }),
              }),
            }),
          }),
        })
        .mockReturnValueOnce({
          select: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                eq: jest.fn().mockReturnValue({
                  order: jest.fn().mockReturnValue({
                    limit: jest.fn().mockResolvedValue({
                      data: [
                        { completedAt: yesterday.toISOString() },
                        { completedAt: twoDaysAgo.toISOString() },
                      ],
                      error: null,
                    }),
                  }),
                }),
              }),
            }),
          }),
        });

      const streak = await habitsService.getHabitStreak('u1', 'h1');
      expect(streak.streakCurrent).toBe(2);
      expect(streak.streakBest).toBe(2);
    });

    it('throws 404 when deleteArea or deleteProject finds no matching row', async () => {
      supabase.from.mockReturnValue({
        delete: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              select: jest.fn().mockResolvedValue({ data: [], error: null }),
            }),
          }),
        }),
      });

      await expect(areaService.deleteArea('u1', 'missing')).rejects.toMatchObject({ status: 404 });
      await expect(areaService.deleteProject('u1', 'missing')).rejects.toMatchObject({ status: 404 });
    });

    it('allows X-CSRF-Token in CORS preflight and exposes /health', async () => {
      const preflight = await request(app)
        .options('/api/v1/auth/register')
        .set('Origin', 'http://localhost:5173')
        .set('Access-Control-Request-Method', 'POST')
        .set('Access-Control-Request-Headers', 'content-type,x-csrf-token');

      expect(preflight.status).toBe(200);
      expect(preflight.headers['access-control-allow-headers']).toMatch(/X-CSRF-Token/i);

      const health = await request(app).get('/health');
      expect(health.status).toBe(200);
      expect(health.body.success).toBe(true);
    });
  });
});
