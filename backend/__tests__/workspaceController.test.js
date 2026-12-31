const request = require('supertest');
const express = require('express');
require('express-async-errors');
const workspaceController = require('../src/controllers/workspaceController');
const workspaceService = require('../src/services/workspaceService');

jest.mock('../src/services/workspaceService');

const app = express();
app.use(express.json());
app.use((req, _res, next) => {
  req.user = { id: 'user-123' };
  next();
});

app.get('/focus-sessions', workspaceController.listFocusSessions);
app.post('/focus-sessions', workspaceController.createFocusSession);
app.patch('/focus-sessions/:id', workspaceController.updateFocusSession);
app.get('/daily-logs', workspaceController.listDailyLogs);
app.post('/daily-logs', workspaceController.upsertDailyLog);
app.delete('/daily-logs/:id', workspaceController.deleteDailyLog);
app.get('/decisions', workspaceController.listDecisions);
app.post('/decisions', workspaceController.createDecision);
app.patch('/decisions/:id', workspaceController.updateDecision);
app.delete('/decisions/:id', workspaceController.deleteDecision);
app.get('/ideas', workspaceController.listIdeas);
app.post('/ideas', workspaceController.createIdea);
app.patch('/ideas/:id', workspaceController.updateIdea);
app.delete('/ideas/:id', workspaceController.deleteIdea);
app.get('/notifications', workspaceController.listNotifications);
app.post('/notifications', workspaceController.createNotification);
app.patch('/notifications/:id/read', workspaceController.markNotificationRead);
app.delete('/notifications/:id', workspaceController.deleteNotification);
app.get('/stats', workspaceController.getUserStats);

app.use((err, _req, res, _next) => {
  res.status(err.status || 500).json({ success: false, error: { message: err.message } });
});

describe('workspaceController endpoints', () => {
  beforeEach(() => jest.clearAllMocks());

  it('handles focus sessions CRUD', async () => {
    workspaceService.listFocusSessions.mockResolvedValue([{ id: 'fs1' }]);
    workspaceService.createFocusSession.mockResolvedValue({ id: 'fs1' });
    workspaceService.updateFocusSession.mockResolvedValue({ id: 'fs1', completed: true });

    const l = await request(app).get('/focus-sessions');
    expect(l.status).toBe(200);
    expect(l.body.data.sessions).toHaveLength(1);

    const c = await request(app).post('/focus-sessions').send({ durationSeconds: 300 });
    expect(c.status).toBe(201);

    const u = await request(app).patch('/focus-sessions/fs1').send({ completed: true });
    expect(u.status).toBe(200);
  });

  it('handles daily logs CRUD', async () => {
    workspaceService.listDailyLogs.mockResolvedValue([{ id: 'dl1' }]);
    workspaceService.upsertDailyLog.mockResolvedValue({ id: 'dl1', mood: 5 });
    workspaceService.deleteDailyLog.mockResolvedValue({ deleted: true, id: 'dl1' });

    expect((await request(app).get('/daily-logs')).status).toBe(200);
    expect((await request(app).post('/daily-logs').send({ mood: 5 })).status).toBe(201);
    expect((await request(app).delete('/daily-logs/dl1')).status).toBe(200);
  });

  it('validates and handles decisions CRUD', async () => {
    workspaceService.listDecisions.mockResolvedValue([]);
    workspaceService.createDecision.mockResolvedValue({ id: 'd1', title: 'Ship' });
    workspaceService.updateDecision.mockResolvedValue({ id: 'd1', status: 'committed' });
    workspaceService.deleteDecision.mockResolvedValue({ deleted: true });

    expect((await request(app).get('/decisions')).status).toBe(200);
    expect((await request(app).post('/decisions').send({ title: '' })).status).toBe(400);
    expect((await request(app).post('/decisions').send({ title: 'Ship' })).status).toBe(201);
    expect((await request(app).patch('/decisions/d1').send({ status: 'committed' })).status).toBe(200);
    expect((await request(app).delete('/decisions/d1')).status).toBe(200);
  });

  it('validates and handles ideas CRUD', async () => {
    workspaceService.listIdeas.mockResolvedValue([]);
    workspaceService.createIdea.mockResolvedValue({ id: 'i1', title: 'App idea' });
    workspaceService.updateIdea.mockResolvedValue({ id: 'i1', status: 'active' });
    workspaceService.deleteIdea.mockResolvedValue({ deleted: true });

    expect((await request(app).get('/ideas')).status).toBe(200);
    expect((await request(app).post('/ideas').send({})).status).toBe(400);
    expect((await request(app).post('/ideas').send({ title: 'App idea' })).status).toBe(201);
    expect((await request(app).patch('/ideas/i1').send({ status: 'active' })).status).toBe(200);
    expect((await request(app).delete('/ideas/i1')).status).toBe(200);
  });

  it('validates and handles notifications and stats', async () => {
    workspaceService.listNotifications.mockResolvedValue([]);
    workspaceService.createNotification.mockResolvedValue({ id: 'n1', title: 'Ping' });
    workspaceService.markNotificationRead.mockResolvedValue({ id: 'n1', isRead: true });
    workspaceService.deleteNotification.mockResolvedValue({ deleted: true });
    workspaceService.getUserStats.mockResolvedValue({ totalTasksCompleted: 3 });

    expect((await request(app).get('/notifications')).status).toBe(200);
    expect((await request(app).post('/notifications').send({ title: ' ' })).status).toBe(400);
    expect((await request(app).post('/notifications').send({ title: 'Ping' })).status).toBe(201);
    expect((await request(app).patch('/notifications/n1/read')).status).toBe(200);
    expect((await request(app).delete('/notifications/n1')).status).toBe(200);

    const statsRes = await request(app).get('/stats');
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data.stats.totalTasksCompleted).toBe(3);
  });
});
