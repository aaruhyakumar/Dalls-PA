const expenseService = require('../services/expenseService');

exports.list = async (req, res) => {
  const expenses = await expenseService.listExpenses(req.user.id, req.query);
  res.json({ success: true, data: { expenses } });
};

exports.create = async (req, res) => {
  const expense = await expenseService.createExpense(req.user.id, req.body);
  res.status(201).json({ success: true, data: { expense } });
};

exports.update = async (req, res) => {
  const expense = await expenseService.updateExpense(req.user.id, req.params.id, req.body);
  res.json({ success: true, data: { expense } });
};

exports.remove = async (req, res) => {
  const result = await expenseService.deleteExpense(req.user.id, req.params.id);
  res.json({ success: true, data: result });
};
