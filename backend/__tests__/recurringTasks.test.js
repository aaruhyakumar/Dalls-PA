const supabase = require('../src/services/supabaseClient');
const taskService = require('../src/services/taskService');

jest.mock('../src/services/supabaseClient');

describe('Recurring task auto-spawn on completion', () => {
  beforeEach(() => jest.clearAllMocks());

  it('spawns next scheduled occurrence when completing a daily recurring task', async () => {
    const baseTask = {
      id: 'rec-1',
      userId: 'u1',
      title: 'Daily Stretch',
      description: '10 mins morning mobility',
      areaId: null,
      projectId: null,
      scheduledDate: '2026-12-31T00:00:00.000Z',
      scheduledTime: '07:00',
      durationMinutes: 15,
      priority: 'medium',
      status: 'scheduled',
      isRecurring: true,
      recurrencePattern: { frequency: 'daily' },
    };
    const completedTask = {
      ...baseTask,
      status: 'completed',
      completedAt: '2026-12-31T07:15:00.000Z',
    };

    const insertSpy = jest.fn().mockReturnValue({
      select: jest.fn().mockReturnValue({
        single: jest.fn().mockResolvedValue({ data: { ...baseTask, id: 'rec-2', scheduledDate: '2027-01-01T00:00:00.000Z' }, error: null }),
      }),
    });

    supabase.from.mockImplementation(() => ({
      select: jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({ data: baseTask, error: null }),
          }),
        }),
      }),
      update: jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            select: jest.fn().mockReturnValue({
              single: jest.fn().mockResolvedValue({ data: completedTask, error: null }),
            }),
          }),
        }),
      }),
      insert: insertSpy,
    }));

    const result = await taskService.completeTask('u1', 'rec-1');
    expect(result.status).toBe('completed');
    expect(insertSpy).toHaveBeenCalledTimes(1);
    const spawned = insertSpy.mock.calls[0][0][0];
    expect(spawned.title).toBe('Daily Stretch');
    expect(spawned.status).toBe('scheduled');
    expect(spawned.isRecurring).toBe(true);
    expect(spawned.scheduledDate).toBe('2027-01-01T00:00:00.000Z');
  });
});
