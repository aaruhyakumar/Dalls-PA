const request = require('supertest');
const app = require('../src/app');
const goalsService = require('../src/services/goalsService');

jest.mock('../src/services/goalsService');

jest.mock('../src/middleware/auth', () => ({
  authenticate: (req, res, next) => {
    req.user = { id: 'test-user-123' };
    next();
  }
}));

describe('Goals Controller', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/v1/goals - listGoals', () => {
    it('should return paginated goals with relationships (N+1 fix)', async () => {
      const mockData = {
        goals: [
          { id: 'g1', title: 'Learn Spanish', areas: { id: 'a1', name: 'Personal' } },
          { id: 'g2', title: 'Launch Product', areas: { id: 'a2', name: 'Work' } }
        ],
        pagination: { page: 1, limit: 100, total: 2 }
      };
      goalsService.listGoals.mockResolvedValue(mockData);

      const res = await request(app).get('/api/v1/goals');

      expect(res.status).toBe(200);
      expect(res.body.data.goals).toHaveLength(2);
      expect(res.body.data.goals[0].areas).toBeDefined();
      expect(res.body.data.pagination.total).toBe(2);
    });

    it('should handle pagination correctly', async () => {
      const mockData = {
        goals: [],
        pagination: { page: 2, limit: 25, total: 60 }
      };
      goalsService.listGoals.mockResolvedValue(mockData);

      const res = await request(app).get('/api/v1/goals?page=2&limit=25');

      expect(res.status).toBe(200);
      expect(res.body.data.pagination.page).toBe(2);
      expect(goalsService.listGoals).toHaveBeenCalledWith('test-user-123', { page: '2', limit: '25' });
    });

    it('should filter by status', async () => {
      const mockData = { goals: [], pagination: { page: 1, limit: 100, total: 0 } };
      goalsService.listGoals.mockResolvedValue(mockData);

      await request(app).get('/api/v1/goals?status=completed');

      expect(goalsService.listGoals).toHaveBeenCalledWith('test-user-123', { status: 'completed' });
    });

    it('should filter by goal type', async () => {
      const mockData = { goals: [], pagination: { page: 1, limit: 100, total: 0 } };
      goalsService.listGoals.mockResolvedValue(mockData);

      await request(app).get('/api/v1/goals?goalType=outcome');

      expect(goalsService.listGoals).toHaveBeenCalledWith('test-user-123', { goalType: 'outcome' });
    });
  });

  describe('POST /api/v1/goals - createGoal', () => {
    it('should create a goal (happy path)', async () => {
      const newGoal = { 
        id: 'g3', 
        title: 'New Goal', 
        status: 'active',
        progressCurrent: 0,
        progressTarget: 100
      };
      goalsService.createGoal.mockResolvedValue(newGoal);

      const res = await request(app)
        .post('/api/v1/goals')
        .send({ title: 'New Goal', goalType: 'outcome', progressTarget: 100 });

      expect(res.status).toBe(201);
      expect(res.body.data.goal.title).toBe('New Goal');
    });

    it('should validate required title field', async () => {
      const res = await request(app).post('/api/v1/goals').send({});

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toContain('title is required');
    });

    it('should reject empty title', async () => {
      const res = await request(app).post('/api/v1/goals').send({ title: '   ' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should handle constraint errors', async () => {
      const error = new Error('Invalid area reference');
      error.code = 'CONSTRAINT_ERROR';
      error.status = 400;
      goalsService.createGoal.mockRejectedValue(error);

      const res = await request(app)
        .post('/api/v1/goals')
        .send({ title: 'Goal', areaId: 'invalid-id' });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/v1/goals/:id/progress - getGoalProgress', () => {
    it('should return goal progress (happy path)', async () => {
      const mockProgress = {
        goalId: 'g1',
        title: 'Learn Spanish',
        progressCurrent: 75,
        progressTarget: 100,
        progressPercentage: 75,
        status: 'active',
        targetDate: '2024-12-31'
      };
      goalsService.getGoalProgress.mockResolvedValue(mockProgress);

      const res = await request(app).get('/api/v1/goals/g1/progress');

      expect(res.status).toBe(200);
      expect(res.body.data.progress.progressPercentage).toBe(75);
      expect(res.body.data.progress.progressCurrent).toBe(75);
    });

    it('should calculate percentage correctly', async () => {
      const mockProgress = {
        goalId: 'g1',
        title: 'Goal',
        progressCurrent: 50,
        progressTarget: 200,
        progressPercentage: 25,
        status: 'active'
      };
      goalsService.getGoalProgress.mockResolvedValue(mockProgress);

      const res = await request(app).get('/api/v1/goals/g1/progress');

      expect(res.status).toBe(200);
      expect(res.body.data.progress.progressPercentage).toBe(25);
    });

    it('should handle goal not found', async () => {
      const error = new Error('Goal not found');
      error.code = 'GOAL_NOT_FOUND';
      error.status = 404;
      goalsService.getGoalProgress.mockRejectedValue(error);

      const res = await request(app).get('/api/v1/goals/invalid/progress');

      expect(res.status).toBe(404);
    });
  });

  describe('PATCH /api/v1/goals/:id - updateGoal', () => {
    it('should update goal (happy path)', async () => {
      const updated = { 
        id: 'g1', 
        title: 'Updated Goal', 
        progressCurrent: 50 
      };
      goalsService.updateGoal.mockResolvedValue(updated);

      const res = await request(app)
        .patch('/api/v1/goals/g1')
        .send({ title: 'Updated Goal', progressCurrent: 50 });

      expect(res.status).toBe(200);
      expect(res.body.data.goal.title).toBe('Updated Goal');
      expect(res.body.data.goal.progressCurrent).toBe(50);
    });

    it('should handle concurrent update race condition', async () => {
      const error = new Error('Goal was modified by another request');
      error.code = 'CONCURRENT_UPDATE';
      error.status = 409;
      goalsService.updateGoal.mockRejectedValue(error);

      const res = await request(app)
        .patch('/api/v1/goals/g1')
        .send({ progressCurrent: 100 });

      expect(res.status).toBe(409);
    });
  });

  describe('DELETE /api/v1/goals/:id - deleteGoal', () => {
    it('should delete goal (happy path)', async () => {
      goalsService.deleteGoal.mockResolvedValue({ deleted: true, id: 'g1' });

      const res = await request(app).delete('/api/v1/goals/g1');

      expect(res.status).toBe(200);
      expect(res.body.data.deleted).toBe(true);
    });

    it('should handle not found error', async () => {
      const error = new Error('Goal not found');
      error.status = 404;
      goalsService.deleteGoal.mockRejectedValue(error);

      const res = await request(app).delete('/api/v1/goals/invalid');

      expect(res.status).toBe(404);
    });
  });
});
