const taskService = require('../../src/services/taskService.js');
const supabase = require('../../src/services/supabaseClient.js');

jest.mock('../../src/services/supabaseClient.js');

describe('Task Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('listTasks', () => {
    it('should list all tasks for a user', async () => {
      const mockTasks = [
        { id: 'task-1', title: 'Task 1', userId: 'user-123' },
        { id: 'task-2', title: 'Task 2', userId: 'user-123' },
      ];
      const query = {
        eq: jest.fn(),
        order: jest.fn(),
        range: jest.fn().mockResolvedValue({ data: mockTasks, count: 2, error: null }),
      };
      query.eq.mockReturnValue(query);
      query.order.mockReturnValue(query);

      supabase.from.mockReturnValue({
        select: jest.fn().mockReturnValue(query),
      });

      const result = await taskService.listTasks('user-123');

      expect(result.tasks).toEqual(mockTasks);
      expect(result.pagination.total).toBe(2);
    });

    it('should filter tasks by status', async () => {
      const mockTasks = [{ id: 'task-1', title: 'Task 1', status: 'completed' }];
      const query = {
        eq: jest.fn(),
        order: jest.fn(),
        range: jest.fn().mockResolvedValue({ data: mockTasks, count: 1, error: null }),
      };
      query.eq.mockReturnValue(query);
      query.order.mockReturnValue(query);

      supabase.from.mockReturnValue({
        select: jest.fn().mockReturnValue(query),
      });

      const result = await taskService.listTasks('user-123', { status: 'completed' });

      expect(result.tasks).toEqual(mockTasks);
      expect(query.eq).toHaveBeenCalledWith('status', 'completed');
    });
  });

  describe('getTaskById', () => {
    it('should return a task by ID', async () => {
      const mockTask = { id: 'task-123', title: 'Test Task', userId: 'user-123' };

      supabase.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              single: jest.fn().mockResolvedValue({ data: mockTask, error: null }),
            }),
          }),
        }),
      });

      const result = await taskService.getTaskById('user-123', 'task-123');

      expect(result).toEqual(mockTask);
    });

    it('should throw error if task not found', async () => {
      supabase.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              single: jest.fn().mockResolvedValue({ data: null, error: { code: 'PGRST116' } }),
            }),
          }),
        }),
      });

      await expect(taskService.getTaskById('user-123', 'nonexistent')).rejects.toThrow(
        'Task not found'
      );
    });
  });

  describe('createTask', () => {
    it('should create a new task', async () => {
      const mockTask = {
        id: 'task-123',
        title: 'New Task',
        userId: 'user-123',
        status: 'inbox',
      };

      supabase.from.mockReturnValue({
        insert: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({ data: mockTask, error: null }),
          }),
        }),
      });

      const result = await taskService.createTask('user-123', {
        title: 'New Task',
      });

      expect(result).toEqual(mockTask);
    });

    it('should create task with scheduled date', async () => {
      const mockTask = {
        id: 'task-123',
        title: 'Scheduled Task',
        userId: 'user-123',
        status: 'scheduled',
        scheduledDate: '2024-01-01',
      };

      supabase.from.mockReturnValue({
        insert: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({ data: mockTask, error: null }),
          }),
        }),
      });

      const result = await taskService.createTask('user-123', {
        title: 'Scheduled Task',
        scheduledDate: '2024-01-01',
      });

      expect(result.status).toBe('scheduled');
    });
  });
});
