const express = require('express');
const workspaceController = require('../controllers/workspaceController');
const { authenticate } = require('../middleware/auth');
const { validationChains } = require('../middleware/validation');

const buildFocusRouter = () => {
  const r = express.Router();
  r.use(authenticate);
  r.get('/', workspaceController.listFocusSessions);
  r.post('/', validationChains.createFocusSession, workspaceController.createFocusSession);
  r.patch('/:id', validationChains.updateFocusSession, workspaceController.updateFocusSession);
  return r;
};

const buildDailyLogsRouter = () => {
  const r = express.Router();
  r.use(authenticate);
  r.get('/', workspaceController.listDailyLogs);
  r.post('/', validationChains.upsertDailyLog, workspaceController.upsertDailyLog);
  r.delete('/:id', workspaceController.deleteDailyLog);
  return r;
};

const buildDecisionsRouter = () => {
  const r = express.Router();
  r.use(authenticate);
  r.get('/', workspaceController.listDecisions);
  r.post('/', validationChains.createDecision, workspaceController.createDecision);
  r.put('/:id', validationChains.updateDecision, workspaceController.updateDecision);
  r.patch('/:id', validationChains.updateDecision, workspaceController.updateDecision);
  r.delete('/:id', workspaceController.deleteDecision);
  return r;
};

const buildIdeasRouter = () => {
  const r = express.Router();
  r.use(authenticate);
  r.get('/', workspaceController.listIdeas);
  r.post('/', validationChains.createIdea, workspaceController.createIdea);
  r.put('/:id', validationChains.updateIdea, workspaceController.updateIdea);
  r.patch('/:id', validationChains.updateIdea, workspaceController.updateIdea);
  r.delete('/:id', workspaceController.deleteIdea);
  return r;
};

const buildNotificationsRouter = () => {
  const r = express.Router();
  r.use(authenticate);
  r.get('/', workspaceController.listNotifications);
  r.post('/', validationChains.createNotification, workspaceController.createNotification);
  r.post('/read-all', workspaceController.markAllNotificationsRead);
  r.patch('/:id/read', workspaceController.markNotificationRead);
  r.delete('/:id', workspaceController.deleteNotification);
  return r;
};

const buildStatsRouter = () => {
  const r = express.Router();
  r.use(authenticate);
  r.get('/', workspaceController.getUserStats);
  return r;
};

module.exports = {
  focusRouter: buildFocusRouter(),
  dailyLogsRouter: buildDailyLogsRouter(),
  decisionsRouter: buildDecisionsRouter(),
  ideasRouter: buildIdeasRouter(),
  notificationsRouter: buildNotificationsRouter(),
  statsRouter: buildStatsRouter(),
};
