const taskService = require('../services/taskService');

exports.listTasks = async (req, res) => {
  const result = await taskService.listTasks(req.user.id, {
    ...req.query,
    timezone: req.user.timezone || 'UTC',
  });
  res.json({ success: true, data: result });
};

exports.getTask = async (req, res) => {
  const task = await taskService.getTaskById(req.user.id, req.params.id);
  res.json({ success: true, data: { task } });
};

exports.createTask = async (req, res) => {
  if (!req.body.title || !req.body.title.trim()) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Task title is required' }
    });
  }

  const task = await taskService.createTask(req.user.id, req.body);
  res.status(201).json({ success: true, data: { task } });
};

exports.updateTask = async (req, res) => {
  const task = await taskService.updateTask(req.user.id, req.params.id, req.body);
  res.json({ success: true, data: { task } });
};

exports.completeTask = async (req, res) => {
  const task = await taskService.completeTask(req.user.id, req.params.id);
  res.json({ success: true, data: { task } });
};

exports.snoozeTask = async (req, res) => {
  const hasDesc = typeof req.body?.description === 'string';
  const task = hasDesc
    ? await taskService.snoozeTask(req.user.id, req.params.id, req.body?.snoozedUntil, { description: req.body.description })
    : await taskService.snoozeTask(req.user.id, req.params.id, req.body?.snoozedUntil);
  res.json({ success: true, data: { task } });
};

exports.skipTask = async (req, res) => {
  const hasDesc = typeof req.body?.description === 'string';
  const task = hasDesc
    ? await taskService.skipTask(req.user.id, req.params.id, { description: req.body.description })
    : await taskService.skipTask(req.user.id, req.params.id);
  res.json({ success: true, data: { task } });
};

exports.deleteTask = async (req, res) => {
  const result = await taskService.deleteTask(req.user.id, req.params.id);
  res.json({ success: true, data: result });
};
