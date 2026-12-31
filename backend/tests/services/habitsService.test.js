const habitsService = require('../../src/services/habitsService.js');
const supabase = require('../../src/services/supabaseClient.js');

jest.mock('../../src/services/supabaseClient.js');

describe('Habits Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('listHabits', () => {
    it('should list all habits for a user', async () => {
      const mockHabits = [
        { id: 'habit-1', name: 'Habit 1', userId: 'user-123' },
        { id: 'habit-2', name: 'Habit 2', userId: 'user-123' },
      ];
      const query = {
        eq: jest.fn(),
        order: jest.fn(),
        range: jest.fn().mockResolvedValue({ data: mockHabits, count: 2, error: null }),
      };
      query.eq.mockReturnValue(query);
      query.order.mockReturnValue(query);

      supabase.from.mockReturnValue({
        select: jest.fn().mockReturnValue(query),
      });

      const result = await habitsService.listHabits('user-123');

      expect(result.habits).toEqual(mockHabits);
      expect(result.pagination.total).toBe(2);
    });
  });

  describe('getHabitById', () => {
    it('should return a habit by ID', async () => {
      const mockHabit = { id: 'habit-123', name: 'Test Habit', userId: 'user-123' };

      supabase.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              single: jest.fn().mockResolvedValue({ data: mockHabit, error: null }),
            }),
          }),
        }),
      });

      const result = await habitsService.getHabitById('user-123', 'habit-123');

      expect(result).toEqual(mockHabit);
    });
  });
});
