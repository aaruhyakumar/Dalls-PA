const request = require('supertest');
const app = require('../src/app');
const habitsService = require('../src/services/habitsService');

jest.mock('../src/services/habitsService');

// Mock authentication middleware
jest.mock('../src/middleware/auth', () => ({
  authenticate: (req, res, next) => {
    req.user = { id: 'test-user-123' };
    next();
  }
}));

describe('Habits Controller', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/v1/habits - listHabits', () => {
    it('should return paginated habits list (happy path)', async () => {
      const mockData = {
        habits: [
          { id: 'h1', name: 'Exercise', streakCurrent: 5 },
          { id: 'h2', name: 'Read', streakCurrent: 10 }
        ],
        pagination: { page: 1, limit: 100, total: 2 }
      };
      habitsService.listHabits.mockResolvedValue(mockData);

      const res = await request(app).get('/api/v1/habits');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.habits).toHaveLength(2);
      expect(res.body.data.pagination.total).toBe(2);
      expect(habitsService.listHabits).toHaveBeenCalledWith('test-user-123', {});
    });

    it('should handle pagination parameters', async () => {
      const mockData = {
        habits: [],
        pagination: { page: 2, limit: 10, total: 25 }
      };
      habitsService.listHabits.mockResolvedValue(mockData);

      const res = await request(app).get('/api/v1/habits?page=2&limit=10');

      expect(res.status).toBe(200);
      expect(habitsService.listHabits).toHaveBeenCalledWith('test-user-123', { page: '2', limit: '10' });
    });

    it('should handle service errors', async () => {
      habitsService.listHabits.mockRejectedValue(new Error('Database error'));

      const res = await request(app).get('/api/v1/habits');

      expect(res.status).toBe(500);
      expect(res.body.success).toBe(false);
    });
  });

  describe('POST /api/v1/habits - createHabit', () => {
    it('should create a habit (happy path)', async () => {
      const newHabit = { id: 'h3', name: 'Meditate', streakCurrent: 0 };
      habitsService.createHabit.mockResolvedValue(newHabit);

      const res = await request(app)
        .post('/api/v1/habits')
        .send({ name: 'Meditate', frequency: 'daily' });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.habit.name).toBe('Meditate');
    });

    it('should validate required name field', async () => {
      const res = await request(app).post('/api/v1/habits').send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toContain('name is required');
    });

    it('should reject empty name', async () => {
      const res = await request(app).post('/api/v1/habits').send({ name: '   ' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should handle constraint errors (duplicate name)', async () => {
      const error = new Error('Duplicate habit name');
      error.code = 'CONSTRAINT_ERROR';
      error.status = 409;
      habitsService.createHabit.mockRejectedValue(error);

      const res = await request(app)
        .post('/api/v1/habits')
        .send({ name: 'Existing Habit' });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
    });
  });

  describe('POST /api/v1/habits/:id/log - logHabitCompletion', () => {
    it('should log habit completion (happy path)', async () => {
      const mockLog = { id: 'log1', habitId: 'h1', completedAt: new Date().toISOString() };
      habitsService.logHabitCompletion.mockResolvedValue(mockLog);

      const res = await request(app).post('/api/v1/habits/h1/log').send({});

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.log).toBeDefined();
    });

    it('should handle duplicate log (race condition)', async () => {
      const error = new Error('Habit already logged for this date');
      error.code = 'DUPLICATE_LOG';
      error.status = 409;
      habitsService.logHabitCompletion.mockRejectedValue(error);

      const res = await request(app).post('/api/v1/habits/h1/log').send({});

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('DUPLICATE_LOG');
    });

    it('should handle skipped completion', async () => {
      const mockLog = { id: 'log2', habitId: 'h1', skipped: true };
      habitsService.logHabitCompletion.mockResolvedValue(mockLog);

      const res = await request(app)
        .post('/api/v1/habits/h1/log')
        .send({ skipped: true });

      expect(res.status).toBe(201);
      expect(habitsService.logHabitCompletion).toHaveBeenCalledWith(
        'test-user-123',
        'h1',
        { skipped: true }
      );
    });
  });

  describe('GET /api/v1/habits/:id/streak - getHabitStreak', () => {
    it('should return accurate streak count (happy path)', async () => {
      const mockStreak = {
        habitId: 'h1',
        name: 'Exercise',
        streakCurrent: 7,
        streakBest: 15,
        totalCompletions: 42
      };
      habitsService.getHabitStreak.mockResolvedValue(mockStreak);

      const res = await request(app).get('/api/v1/habits/h1/streak');

      expect(res.status).toBe(200);
      expect(res.body.data.streak.streakCurrent).toBe(7);
      expect(res.body.data.streak.totalCompletions).toBe(42);
    });

    it('should handle habit not found', async () => {
      const error = new Error('Habit not found');
      error.code = 'HABIT_NOT_FOUND';
      error.status = 404;
      habitsService.getHabitStreak.mockRejectedValue(error);

      const res = await request(app).get('/api/v1/habits/invalid-id/streak');

      expect(res.status).toBe(404);
    });
  });

  describe('PATCH /api/v1/habits/:id - updateHabit', () => {
    it('should update habit (happy path)', async () => {
      const updated = { id: 'h1', name: 'Updated Name' };
      habitsService.updateHabit.mockResolvedValue(updated);

      const res = await request(app)
        .patch('/api/v1/habits/h1')
        .send({ name: 'Updated Name' });

      expect(res.status).toBe(200);
      expect(res.body.data.habit.name).toBe('Updated Name');
    });
  });

  describe('DELETE /api/v1/habits/:id - deleteHabit', () => {
    it('should delete habit (happy path)', async () => {
      habitsService.deleteHabit.mockResolvedValue({ deleted: true, id: 'h1' });

      const res = await request(app).delete('/api/v1/habits/h1');

      expect(res.status).toBe(200);
      expect(res.body.data.deleted).toBe(true);
    });

    it('should handle not found error', async () => {
      const error = new Error('Habit not found');
      error.status = 404;
      habitsService.deleteHabit.mockRejectedValue(error);

      const res = await request(app).delete('/api/v1/habits/invalid');

      expect(res.status).toBe(404);
    });
  });
});
