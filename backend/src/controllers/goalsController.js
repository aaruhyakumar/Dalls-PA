const goalsService = require('../services/goalsService');

exports.listGoals = async (req, res) => {
  const result = await goalsService.listGoals(req.user.id, req.query);
  res.json({ success: true, data: result });
};

exports.getGoal = async (req, res) => {
  const goal = await goalsService.getGoalById(req.user.id, req.params.id);
  res.json({ success: true, data: { goal } });
};

exports.createGoal = async (req, res) => {
  if (!req.body.title || !req.body.title.trim()) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Goal title is required' }
    });
  }

  const goal = await goalsService.createGoal(req.user.id, req.body);
  res.status(201).json({ success: true, data: { goal } });
};

exports.updateGoal = async (req, res) => {
  const goal = await goalsService.updateGoal(req.user.id, req.params.id, req.body);
  res.json({ success: true, data: { goal } });
};

exports.deleteGoal = async (req, res) => {
  const result = await goalsService.deleteGoal(req.user.id, req.params.id);
  res.json({ success: true, data: result });
};

exports.getGoalProgress = async (req, res) => {
  const progress = await goalsService.getGoalProgress(req.user.id, req.params.id);
  res.json({ success: true, data: { progress } });
};
