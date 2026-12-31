const workspaceService = require('../services/workspaceService');

const requireField = (res, value, message) => {
  if (!value || !String(value).trim()) {
    res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message },
    });
    return false;
  }
  return true;
};

exports.listFocusSessions = async (req, res) => {
  const sessions = await workspaceService.listFocusSessions(req.user.id, req.query.limit);
  res.json({ success: true, data: { sessions } });
};

exports.createFocusSession = async (req, res) => {
  const session = await workspaceService.createFocusSession(req.user.id, req.body);
  res.status(201).json({ success: true, data: { session } });
};

exports.updateFocusSession = async (req, res) => {
  const session = await workspaceService.updateFocusSession(req.user.id, req.params.id, req.body);
  res.json({ success: true, data: { session } });
};

exports.listDailyLogs = async (req, res) => {
  const logs = await workspaceService.listDailyLogs(req.user.id, req.query.limit);
  res.json({ success: true, data: { logs } });
};

exports.upsertDailyLog = async (req, res) => {
  const log = await workspaceService.upsertDailyLog(req.user.id, req.body);
  res.status(201).json({ success: true, data: { log } });
};

exports.deleteDailyLog = async (req, res) => {
  const result = await workspaceService.deleteDailyLog(req.user.id, req.params.id);
  res.json({ success: true, data: result });
};

exports.listDecisions = async (req, res) => {
  const decisions = await workspaceService.listDecisions(req.user.id);
  res.json({ success: true, data: { decisions } });
};

exports.createDecision = async (req, res) => {
  if (!requireField(res, req.body.title, 'Decision title is required')) return;
  const decision = await workspaceService.createDecision(req.user.id, req.body);
  res.status(201).json({ success: true, data: { decision } });
};

exports.updateDecision = async (req, res) => {
  const decision = await workspaceService.updateDecision(req.user.id, req.params.id, req.body);
  res.json({ success: true, data: { decision } });
};

exports.deleteDecision = async (req, res) => {
  const result = await workspaceService.deleteDecision(req.user.id, req.params.id);
  res.json({ success: true, data: result });
};

exports.listIdeas = async (req, res) => {
  const ideas = await workspaceService.listIdeas(req.user.id, req.query);
  res.json({ success: true, data: { ideas } });
};

exports.createIdea = async (req, res) => {
  if (!requireField(res, req.body.title, 'Idea title is required')) return;
  const idea = await workspaceService.createIdea(req.user.id, req.body);
  res.status(201).json({ success: true, data: { idea } });
};

exports.updateIdea = async (req, res) => {
  const idea = await workspaceService.updateIdea(req.user.id, req.params.id, req.body);
  res.json({ success: true, data: { idea } });
};

exports.deleteIdea = async (req, res) => {
  const result = await workspaceService.deleteIdea(req.user.id, req.params.id);
  res.json({ success: true, data: result });
};

exports.listNotifications = async (req, res) => {
  const notifications = await workspaceService.listNotifications(req.user.id);
  res.json({ success: true, data: { notifications } });
};

exports.createNotification = async (req, res) => {
  if (!requireField(res, req.body.title, 'Notification title is required')) return;
  const notification = await workspaceService.createNotification(req.user.id, req.body);
  res.status(201).json({ success: true, data: { notification } });
};

exports.markNotificationRead = async (req, res) => {
  const notification = await workspaceService.markNotificationRead(req.user.id, req.params.id);
  res.json({ success: true, data: { notification } });
};

exports.markAllNotificationsRead = async (req, res) => {
  const result = await workspaceService.markAllNotificationsRead(req.user.id);
  res.json({ success: true, data: result });
};

exports.deleteNotification = async (req, res) => {
  const result = await workspaceService.deleteNotification(req.user.id, req.params.id);
  res.json({ success: true, data: result });
};

exports.getUserStats = async (req, res) => {
  const stats = await workspaceService.getUserStats(req.user.id);
  res.json({ success: true, data: { stats } });
};
