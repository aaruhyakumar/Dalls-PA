const workspaceService = require('../src/services/workspaceService');
const supabase = require('../src/services/supabaseClient');

jest.mock('../src/services/supabaseClient', () => ({
  from: jest.fn(),
}));

const makeChain = (finalResult) => {
  const chain = {
    select: jest.fn(() => chain),
    insert: jest.fn(() => chain),
    update: jest.fn(() => chain),
    delete: jest.fn(() => chain),
    eq: jest.fn(() => chain),
    order: jest.fn(() => chain),
    limit: jest.fn(() => Promise.resolve(finalResult)),
    maybeSingle: jest.fn(() => Promise.resolve(finalResult)),
    single: jest.fn(() => Promise.resolve(finalResult)),
    then: (resolve, reject) => Promise.resolve(finalResult).then(resolve, reject),
  };
  return chain;
};

describe('workspaceService unit tests', () => {
  const userId = 'user-123';

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Focus sessions', () => {
    it('lists, creates, updates and throws 404 when missing', async () => {
      supabase.from.mockReturnValueOnce(makeChain({ data: [{ id: 'fs1' }], error: null }));
      expect(await workspaceService.listFocusSessions(userId, 10)).toEqual([{ id: 'fs1' }]);

      supabase.from.mockReturnValueOnce(makeChain({ data: null, error: { code: '23502', message: 'missing' } }));
      await expect(workspaceService.listFocusSessions(userId)).rejects.toMatchObject({ status: 400 });

      supabase.from.mockReturnValueOnce(makeChain({ data: { id: 'fs2', durationSeconds: 600 }, error: null }));
      const created = await workspaceService.createFocusSession(userId, { durationSeconds: 600, completed: true });
      expect(created.id).toBe('fs2');

      supabase.from.mockReturnValueOnce(makeChain({ data: { id: 'fs2', completed: true }, error: null }));
      const updated = await workspaceService.updateFocusSession(userId, 'fs2', { completed: true, note: 'Done' });
      expect(updated.completed).toBe(true);

      supabase.from.mockReturnValueOnce(makeChain({ data: null, error: { message: 'none' } }));
      await expect(workspaceService.updateFocusSession(userId, 'missing', {})).rejects.toMatchObject({ status: 404 });
    });
  });

  describe('Daily logs', () => {
    it('lists, inserts new day log, updates existing day log, and deletes', async () => {
      supabase.from.mockReturnValueOnce(makeChain({ data: [{ id: 'dl1' }], error: null }));
      expect(await workspaceService.listDailyLogs(userId, 5)).toEqual([{ id: 'dl1' }]);

      // Insert path when no existing row
      supabase.from
        .mockReturnValueOnce(makeChain({ data: null, error: null }))
        .mockReturnValueOnce(makeChain({ data: { id: 'dl2', mood: 4 }, error: null }));
      const inserted = await workspaceService.upsertDailyLog(userId, { logDate: '2026-12-09', mood: 4 });
      expect(inserted.mood).toBe(4);

      // Update path when row exists
      supabase.from
        .mockReturnValueOnce(makeChain({ data: { id: 'dl2' }, error: null }))
        .mockReturnValueOnce(makeChain({ data: { id: 'dl2', wins: 'Shipped' }, error: null }));
      const updated = await workspaceService.upsertDailyLog(userId, { wins: 'Shipped' });
      expect(updated.wins).toBe('Shipped');

      supabase.from.mockReturnValueOnce(makeChain({ data: [{ id: 'dl2' }], error: null }));
      expect(await workspaceService.deleteDailyLog(userId, 'dl2')).toEqual({ deleted: true, id: 'dl2' });

      supabase.from.mockReturnValueOnce(makeChain({ data: [], error: null }));
      await expect(workspaceService.deleteDailyLog(userId, 'missing')).rejects.toMatchObject({ status: 404 });
    });
  });

  describe('Decisions', () => {
    it('handles CRUD and 404 errors', async () => {
      supabase.from.mockReturnValueOnce(makeChain({ data: [{ id: 'd1' }], error: null }));
      expect(await workspaceService.listDecisions(userId)).toEqual([{ id: 'd1' }]);

      supabase.from.mockReturnValueOnce(makeChain({ data: { id: 'd2', status: 'committed' }, error: null }));
      const dec = await workspaceService.createDecision(userId, { title: 'Pick stack', status: 'committed' });
      expect(dec.status).toBe('committed');

      supabase.from.mockReturnValueOnce(makeChain({ data: { id: 'd2', title: 'Updated' }, error: null }));
      expect((await workspaceService.updateDecision(userId, 'd2', { title: 'Updated' })).title).toBe('Updated');

      supabase.from.mockReturnValueOnce(makeChain({ data: null, error: { message: 'none' } }));
      await expect(workspaceService.updateDecision(userId, 'none', {})).rejects.toMatchObject({ status: 404 });

      supabase.from.mockReturnValueOnce(makeChain({ data: [{ id: 'd2' }], error: null }));
      expect(await workspaceService.deleteDecision(userId, 'd2')).toEqual({ deleted: true, id: 'd2' });

      supabase.from.mockReturnValueOnce(makeChain({ data: [], error: null }));
      await expect(workspaceService.deleteDecision(userId, 'none')).rejects.toMatchObject({ status: 404 });
    });
  });

  describe('Ideas', () => {
    it('supports category/status filtering, create, update, and delete', async () => {
      supabase.from.mockReturnValueOnce(makeChain({ data: [{ id: 'i1', category: 'promise' }], error: null }));
      expect(await workspaceService.listIdeas(userId, { category: 'promise', status: 'promised' })).toHaveLength(1);

      supabase.from.mockReturnValueOnce(makeChain({ data: { id: 'i2', title: 'Idea 2' }, error: null }));
      expect((await workspaceService.createIdea(userId, { title: 'Idea 2', tags: ['work'] })).id).toBe('i2');

      supabase.from.mockReturnValueOnce(makeChain({ data: { id: 'i2', status: 'archived' }, error: null }));
      expect((await workspaceService.updateIdea(userId, 'i2', { status: 'archived' })).status).toBe('archived');

      supabase.from.mockReturnValueOnce(makeChain({ data: null, error: { message: 'none' } }));
      await expect(workspaceService.updateIdea(userId, 'none', {})).rejects.toMatchObject({ status: 404 });

      supabase.from.mockReturnValueOnce(makeChain({ data: [{ id: 'i2' }], error: null }));
      expect(await workspaceService.deleteIdea(userId, 'i2')).toEqual({ deleted: true, id: 'i2' });

      supabase.from.mockReturnValueOnce(makeChain({ data: [], error: null }));
      await expect(workspaceService.deleteIdea(userId, 'none')).rejects.toMatchObject({ status: 404 });
    });
  });

  describe('Notifications & Stats', () => {
    it('handles notification lifecycle and aggregates stats', async () => {
      supabase.from.mockReturnValueOnce(makeChain({ data: [{ id: 'n1' }], error: null }));
      expect(await workspaceService.listNotifications(userId)).toEqual([{ id: 'n1' }]);

      supabase.from.mockReturnValueOnce(makeChain({ data: { id: 'n2', title: 'Alert' }, error: null }));
      expect((await workspaceService.createNotification(userId, { title: 'Alert' })).id).toBe('n2');

      supabase.from.mockReturnValueOnce(makeChain({ data: { id: 'n2', isRead: true }, error: null }));
      expect((await workspaceService.markNotificationRead(userId, 'n2')).isRead).toBe(true);

      supabase.from.mockReturnValueOnce(makeChain({ data: null, error: { message: 'none' } }));
      await expect(workspaceService.markNotificationRead(userId, 'none')).rejects.toMatchObject({ status: 404 });

      supabase.from.mockReturnValueOnce(makeChain({ data: [{ id: 'n2' }], error: null }));
      expect(await workspaceService.deleteNotification(userId, 'n2')).toEqual({ deleted: true, id: 'n2' });

      supabase.from.mockReturnValueOnce(makeChain({ data: [], error: null }));
      await expect(workspaceService.deleteNotification(userId, 'none')).rejects.toMatchObject({ status: 404 });

      const todayIso = new Date().toISOString();
      supabase.from
        .mockReturnValueOnce(makeChain({ data: [{ status: 'completed', completedAt: todayIso }, { status: 'inbox' }], error: null }))
        .mockReturnValueOnce(makeChain({ data: [{ streakCurrent: 4, streakBest: 7 }], error: null }))
        .mockReturnValueOnce(makeChain({ data: [{ durationSeconds: 1800, completed: true }], error: null }));

      const stats = await workspaceService.getUserStats(userId);
      expect(stats).toMatchObject({
        totalTasksCompleted: 1,
        tasksCompletedToday: 1,
        tasksCompletedThisWeek: 1,
        currentStreakDays: 4,
        bestStreakDays: 7,
        totalFocusMinutes: 30,
      });
    });
  });
});
