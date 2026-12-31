const habitsService = require('../src/services/habitsService');
const taskService = require('../src/services/taskService');
const supabase = require('../src/services/supabaseClient');

jest.mock('../src/services/supabaseClient', () => ({
  from: jest.fn(),
}));

const makeChain = (res) => {
  const c = {
    select: jest.fn(() => c),
    insert: jest.fn(() => c),
    update: jest.fn(() => c),
    delete: jest.fn(() => c),
    eq: jest.fn(() => c),
    neq: jest.fn(() => c),
    or: jest.fn(() => c),
    ilike: jest.fn(() => c),
    gte: jest.fn(() => c),
    lte: jest.fn(() => c),
    order: jest.fn(() => c),
    limit: jest.fn(() => Promise.resolve(res)),
    range: jest.fn(() => Promise.resolve(res)),
    single: jest.fn(() => Promise.resolve(res)),
    then: (resolve, reject) => Promise.resolve(res).then(resolve, reject),
  };
  return c;
};

describe('habitsService & taskService full CRUD/action coverage', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('habitsService actions', () => {
    it('creates, updates, logs completion, rejects duplicates, and deletes habit', async () => {
      supabase.from.mockReturnValueOnce(makeChain({ data: { id: 'h1', name: 'Meditate' }, error: null }));
      expect((await habitsService.createHabit('u1', { name: 'Meditate' })).id).toBe('h1');

      supabase.from
        .mockReturnValueOnce(makeChain({ data: { id: 'h1' }, error: null }))
        .mockReturnValueOnce(makeChain({ data: { id: 'h1', frequency: 'weekdays' }, error: null }));
      expect((await habitsService.updateHabit('u1', 'h1', { frequency: 'weekdays' })).frequency).toBe('weekdays');

      // Duplicate check 409
      supabase.from
        .mockReturnValueOnce(makeChain({ data: { id: 'h1', streakBest: 1 }, error: null }))
        .mockReturnValueOnce(makeChain({ data: [{ id: 'log1' }], error: null }));
      await expect(habitsService.logHabitCompletion('u1', 'h1', {})).rejects.toMatchObject({ status: 409 });

      // Happy log completion + streak recompute
      const todayIso = new Date().toISOString();
      const yesterdayIso = new Date(Date.now() - 86400000).toISOString();
      supabase.from
        .mockReturnValueOnce(makeChain({ data: { id: 'h1', streakBest: 1 }, error: null }))
        .mockReturnValueOnce(makeChain({ data: [], error: null }))
        .mockReturnValueOnce(makeChain({ data: { id: 'log2', completedAt: todayIso }, error: null }))
        .mockReturnValueOnce(makeChain({ data: [{ completedAt: todayIso }, { completedAt: yesterdayIso }], error: null }))
        .mockReturnValueOnce(makeChain({ data: { id: 'h1' }, error: null }));
      const log = await habitsService.logHabitCompletion('u1', 'h1', {});
      expect(log.id).toBe('log2');

      supabase.from
        .mockReturnValueOnce(makeChain({ data: { id: 'h1' }, error: null }))
        .mockReturnValueOnce(makeChain({ error: null }));
      expect(await habitsService.deleteHabit('u1', 'h1')).toEqual({ deleted: true, id: 'h1' });
    });
  });

  describe('taskService actions', () => {
    it('updates, completes, snoozes, skips, and deletes task', async () => {
      supabase.from
        .mockReturnValueOnce(makeChain({ data: { id: 't1', snoozeCount: 0, skipCount: 0 }, error: null }))
        .mockReturnValueOnce(makeChain({ data: { id: 't1', status: 'completed' }, error: null }));
      expect((await taskService.completeTask('u1', 't1')).status).toBe('completed');

      supabase.from
        .mockReturnValueOnce(makeChain({ data: { id: 't1', snoozeCount: 1 }, error: null }))
        .mockReturnValueOnce(makeChain({ data: { id: 't1', status: 'snoozed', snoozeCount: 2 }, error: null }));
      expect((await taskService.snoozeTask('u1', 't1')).snoozeCount).toBe(2);

      supabase.from
        .mockReturnValueOnce(makeChain({ data: { id: 't1', skipCount: 0 }, error: null }))
        .mockReturnValueOnce(makeChain({ data: { id: 't1', status: 'skipped', skipCount: 1 }, error: null }));
      expect((await taskService.skipTask('u1', 't1')).skipCount).toBe(1);

      supabase.from
        .mockReturnValueOnce(makeChain({ data: { id: 't1' }, error: null }))
        .mockReturnValueOnce(makeChain({ error: null }));
      expect(await taskService.deleteTask('u1', 't1')).toEqual({ deleted: true, id: 't1' });

      // updateTask nullable field normalization and listTasks filters
      supabase.from
        .mockReturnValueOnce(makeChain({ data: { id: 't1' }, error: null }))
        .mockReturnValueOnce(makeChain({ data: { id: 't1', priority: 'high', scheduledDate: null }, error: null }));
      const upd = await taskService.updateTask('u1', 't1', { priority: 'HIGH', scheduledDate: '', deadline: '' });
      expect(upd.priority).toBe('high');

      supabase.from.mockReturnValueOnce(makeChain({ data: [{ id: 't1' }], count: 1, error: null }));
      const listed = await taskService.listTasks('u1', { status: 'inbox', areaId: 'a1', priority: 'high', search: 'doc', today: true });
      expect(listed.tasks).toHaveLength(1);
    });
  });
});
