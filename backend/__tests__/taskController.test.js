const request = require('supertest');
const app = require('../src/app');
const taskService = require('../src/services/taskService');

jest.mock('../src/services/taskService');

jest.mock('../src/middleware/auth', () => ({
  authenticate: (req, res, next) => {
    req.user = { id: 'test-user-123' };
    next();
  }
}));

describe('Task Controller', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/v1/tasks - listTasks', () => {
    it('should return paginated tasks with relationships (N+1 fix)', async () => {
      const mockData = {
        tasks: [
          { id: 't1', title: 'Task 1', areas: { id: 'a1', name: 'Work' }, projects: null },
          { id: 't2', title: 'Task 2', areas: null, projects: { id: 'p1', name: 'Project Alpha' } }
        ],
        pagination: { page: 1, limit: 100, total: 2 }
      };
      taskService.listTasks.mockResolvedValue(mockData);

      const res = await request(app).get('/api/v1/tasks');

      expect(res.status).toBe(200);
      expect(res.body.data.tasks).toHaveLength(2);
      expect(res.body.data.tasks[0].areas).toBeDefined();
      expect(res.body.data.pagination.total).toBe(2);
      expect(taskService.listTasks).toHaveBeenCalledWith('test-user-123', { timezone: 'UTC' });
    });

    it('should handle pagination correctly', async () => {
      const mockData = {
        tasks: [],
        pagination: { page: 2, limit: 20, total: 50 }
      };
      taskService.listTasks.mockResolvedValue(mockData);

      const res = await request(app).get('/api/v1/tasks?page=2&limit=20');

      expect(res.status).toBe(200);
      expect(res.body.data.pagination.page).toBe(2);
      expect(taskService.listTasks).toHaveBeenCalledWith('test-user-123', { page: '2', limit: '20', timezone: 'UTC' });
    });

    it('should filter by status', async () => {
      const mockData = { tasks: [], pagination: { page: 1, limit: 100, total: 0 } };
      taskService.listTasks.mockResolvedValue(mockData);

      await request(app).get('/api/v1/tasks?status=completed');

      expect(taskService.listTasks).toHaveBeenCalledWith('test-user-123', { status: 'completed', timezone: 'UTC' });
    });

    it('should handle today filter', async () => {
      const mockData = { tasks: [], pagination: { page: 1, limit: 100, total: 0 } };
      taskService.listTasks.mockResolvedValue(mockData);

      await request(app).get('/api/v1/tasks?today=true');

      expect(taskService.listTasks).toHaveBeenCalledWith('test-user-123', { today: 'true', timezone: 'UTC' });
    });
  });

  describe('POST /api/v1/tasks - createTask', () => {
    it('should create a task (happy path)', async () => {
      const newTask = { id: 't3', title: 'New Task', status: 'inbox' };
      taskService.createTask.mockResolvedValue(newTask);

      const res = await request(app)
        .post('/api/v1/tasks')
        .send({ title: 'New Task', priority: 'high' });

      expect(res.status).toBe(201);
      expect(res.body.data.task.title).toBe('New Task');
    });

    it('should validate required title field', async () => {
      const res = await request(app).post('/api/v1/tasks').send({});

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toContain('title is required');
    });

    it('should reject empty title', async () => {
      const res = await request(app).post('/api/v1/tasks').send({ title: '   ' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should handle constraint errors (invalid foreign key)', async () => {
      const error = new Error('Invalid area or project reference');
      error.code = 'CONSTRAINT_ERROR';
      error.status = 400;
      taskService.createTask.mockRejectedValue(error);

      const res = await request(app)
        .post('/api/v1/tasks')
        .send({ title: 'Task', areaId: 'invalid-id' });

      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/v1/tasks/:id/complete - completeTask', () => {
    it('should mark task as completed (happy path)', async () => {
      const completed = { id: 't1', title: 'Task', status: 'completed', completedAt: new Date().toISOString() };
      taskService.completeTask.mockResolvedValue(completed);

      const res = await request(app).post('/api/v1/tasks/t1/complete');

      expect(res.status).toBe(200);
      expect(res.body.data.task.status).toBe('completed');
      expect(res.body.data.task.completedAt).toBeDefined();
    });

    it('should handle not found error', async () => {
      const error = new Error('Task not found');
      error.code = 'TASK_NOT_FOUND';
      error.status = 404;
      taskService.completeTask.mockRejectedValue(error);

      const res = await request(app).post('/api/v1/tasks/invalid/complete');

      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/v1/tasks/:id/snooze - snoozeTask', () => {
    it('should snooze task (happy path)', async () => {
      const snoozed = { 
        id: 't1', 
        status: 'snoozed', 
        snoozeCount: 1, 
        snoozedUntil: new Date(Date.now() + 86400000).toISOString() 
      };
      taskService.snoozeTask.mockResolvedValue(snoozed);

      const res = await request(app).post('/api/v1/tasks/t1/snooze').send({});

      expect(res.status).toBe(200);
      expect(res.body.data.task.status).toBe('snoozed');
      expect(res.body.data.task.snoozeCount).toBe(1);
    });

    it('should accept custom snooze time', async () => {
      const customTime = new Date(Date.now() + 3600000).toISOString();
      const snoozed = { id: 't1', status: 'snoozed', snoozedUntil: customTime };
      taskService.snoozeTask.mockResolvedValue(snoozed);

      const res = await request(app)
        .post('/api/v1/tasks/t1/snooze')
        .send({ snoozedUntil: customTime });

      expect(res.status).toBe(200);
      expect(taskService.snoozeTask).toHaveBeenCalledWith('test-user-123', 't1', customTime);
    });
  });

  describe('POST /api/v1/tasks/:id/skip - skipTask', () => {
    it('should skip task correctly (skipTask semantics test)', async () => {
      const skipped = { id: 't1', status: 'skipped', skipCount: 1 };
      taskService.skipTask.mockResolvedValue(skipped);

      const res = await request(app).post('/api/v1/tasks/t1/skip');

      expect(res.status).toBe(200);
      expect(res.body.data.task.status).toBe('skipped');
      expect(res.body.data.task.skipCount).toBe(1);
    });

    it('should increment skip count on multiple skips', async () => {
      const skipped = { id: 't1', status: 'skipped', skipCount: 3 };
      taskService.skipTask.mockResolvedValue(skipped);

      const res = await request(app).post('/api/v1/tasks/t1/skip');

      expect(res.status).toBe(200);
      expect(res.body.data.task.skipCount).toBe(3);
    });
  });

  describe('PATCH /api/v1/tasks/:id - updateTask', () => {
    it('should update task (happy path)', async () => {
      const updated = { id: 't1', title: 'Updated Title' };
      taskService.updateTask.mockResolvedValue(updated);

      const res = await request(app)
        .patch('/api/v1/tasks/t1')
        .send({ title: 'Updated Title' });

      expect(res.status).toBe(200);
      expect(res.body.data.task.title).toBe('Updated Title');
    });

    it('should handle race condition (concurrent update)', async () => {
      const error = new Error('Task was modified by another request');
      error.code = 'CONCURRENT_UPDATE';
      error.status = 409;
      taskService.updateTask.mockRejectedValue(error);

      const res = await request(app)
        .patch('/api/v1/tasks/t1')
        .send({ title: 'Title' });

      expect(res.status).toBe(409);
    });
  });

  describe('DELETE /api/v1/tasks/:id - deleteTask', () => {
    it('should delete task (happy path)', async () => {
      taskService.deleteTask.mockResolvedValue({ deleted: true, id: 't1' });

      const res = await request(app).delete('/api/v1/tasks/t1');

      expect(res.status).toBe(200);
      expect(res.body.data.deleted).toBe(true);
    });

    it('should handle not found error', async () => {
      const error = new Error('Task not found');
      error.status = 404;
      taskService.deleteTask.mockRejectedValue(error);

      const res = await request(app).delete('/api/v1/tasks/invalid');

      expect(res.status).toBe(404);
    });
  });
});
