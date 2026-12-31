const goalsService = require('../../src/services/goalsService.js');
const supabase = require('../../src/services/supabaseClient.js');

jest.mock('../../src/services/supabaseClient.js');

describe('Goals Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('listGoals', () => {
    it('should list all goals for a user', async () => {
      const mockGoals = [
        { id: 'goal-1', title: 'Goal 1', userId: 'user-123' },
        { id: 'goal-2', title: 'Goal 2', userId: 'user-123' },
      ];
      const query = {
        eq: jest.fn(),
        order: jest.fn(),
        range: jest.fn().mockResolvedValue({ data: mockGoals, count: 2, error: null }),
      };
      query.eq.mockReturnValue(query);
      query.order.mockReturnValue(query);

      supabase.from.mockReturnValue({
        select: jest.fn().mockReturnValue(query),
      });

      const result = await goalsService.listGoals('user-123');

      expect(result.goals).toEqual(mockGoals);
      expect(result.pagination.total).toBe(2);
    });

    it('should filter goals by status', async () => {
      const mockGoals = [{ id: 'goal-1', title: 'Active Goal', status: 'active' }];

      const mockChain = {
        eq: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
        range: jest.fn().mockResolvedValue({ data: mockGoals, count: 1, error: null }),
      };
      supabase.from.mockReturnValue({
        select: jest.fn().mockReturnValue(mockChain),
      });

      const result = await goalsService.listGoals('user-123', { status: 'active' });

      expect(result.goals).toEqual(mockGoals);
      expect(result.pagination.total).toBe(1);
    });
  });

  describe('getGoalById', () => {
    it('should return a goal by ID', async () => {
      const mockGoal = { id: 'goal-123', title: 'Test Goal', userId: 'user-123' };

      supabase.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              single: jest.fn().mockResolvedValue({ data: mockGoal, error: null }),
            }),
          }),
        }),
      });

      const result = await goalsService.getGoalById('user-123', 'goal-123');

      expect(result).toEqual(mockGoal);
    });

    it('should throw error if goal not found', async () => {
      supabase.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              single: jest.fn().mockResolvedValue({ data: null, error: { code: 'PGRST116' } }),
            }),
          }),
        }),
      });

      await expect(goalsService.getGoalById('user-123', 'nonexistent')).rejects.toThrow();
    });
  });

  describe('createGoal', () => {
    it('should create a new goal', async () => {
      const mockGoal = {
        id: 'goal-123',
        title: 'New Goal',
        userId: 'user-123',
        status: 'active',
      };

      supabase.from.mockReturnValue({
        insert: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({ data: mockGoal, error: null }),
          }),
        }),
      });

      const result = await goalsService.createGoal('user-123', {
        title: 'New Goal',
      });

      expect(result).toEqual(mockGoal);
    });
  });

  describe('updateGoal', () => {
    it('should update an existing goal', async () => {
      const mockGoal = {
        id: 'goal-123',
        title: 'Updated Goal',
        userId: 'user-123',
      };

      const goalLookup = {
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              single: jest.fn().mockResolvedValue({
                data: { id: 'goal-123', title: 'Old Goal', userId: 'user-123' },
                error: null,
              }),
            }),
          }),
        }),
      };
      const goalUpdate = {
        update: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              select: jest.fn().mockReturnValue({
                single: jest.fn().mockResolvedValue({ data: mockGoal, error: null }),
              }),
            }),
          }),
        }),
      };
      supabase.from.mockReturnValueOnce(goalLookup).mockReturnValueOnce(goalUpdate);

      const result = await goalsService.updateGoal('user-123', 'goal-123', {
        title: 'Updated Goal',
      });

      expect(result).toEqual(mockGoal);
    });
  });

  describe('deleteGoal', () => {
    it('should delete a goal', async () => {
      const goalLookup = {
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              single: jest.fn().mockResolvedValue({
                data: { id: 'goal-123', userId: 'user-123' },
                error: null,
              }),
            }),
          }),
        }),
      };
      const goalDelete = {
        delete: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            eq: jest.fn().mockResolvedValue({ error: null }),
          }),
        }),
      };
      supabase.from.mockReturnValueOnce(goalLookup).mockReturnValueOnce(goalDelete);

      await expect(goalsService.deleteGoal('user-123', 'goal-123')).resolves.toEqual({
        deleted: true,
        id: 'goal-123',
      });
    });
  });
});
