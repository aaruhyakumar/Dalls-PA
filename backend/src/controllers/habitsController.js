const habitsService = require('../services/habitsService');

exports.listHabits = async (req, res) => {
  const tz = req.user?.timezone;
  const filters = tz && tz !== 'UTC' ? { ...req.query, timeZone: tz } : req.query;
  const result = await habitsService.listHabits(req.user.id, filters);
  res.json({ success: true, data: result });
};

exports.getHabit = async (req, res) => {
  const habit = await habitsService.getHabitById(req.user.id, req.params.id);
  res.json({ success: true, data: { habit } });
};

exports.createHabit = async (req, res) => {
  if (!req.body.name || !req.body.name.trim()) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Habit name is required' }
    });
  }

  const habit = await habitsService.createHabit(req.user.id, req.body);
  res.status(201).json({ success: true, data: { habit } });
};

exports.updateHabit = async (req, res) => {
  const habit = await habitsService.updateHabit(req.user.id, req.params.id, req.body);
  res.json({ success: true, data: { habit } });
};

exports.deleteHabit = async (req, res) => {
  const result = await habitsService.deleteHabit(req.user.id, req.params.id);
  res.json({ success: true, data: result });
};

exports.logHabitCompletion = async (req, res) => {
  const log = await habitsService.logHabitCompletion(req.user.id, req.params.id, req.body);
  res.status(201).json({ success: true, data: { log } });
};

exports.getHabitStreak = async (req, res) => {
  const streak = await habitsService.getHabitStreak(req.user.id, req.params.id);
  res.json({ success: true, data: { streak } });
};
