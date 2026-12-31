const request = require('supertest');
const app = require('../src/app');
const expenseService = require('../src/services/expenseService');

jest.mock('../src/middleware/auth', () => ({
  authenticate: (req, res, next) => {
    req.user = { id: 'test-user-123', email: 'test@example.com', timezone: 'UTC' };
    next();
  },
  optionalAuth: (req, res, next) => next(),
}));

jest.mock('../src/services/expenseService');

describe('Expense Controller', () => {
  beforeEach(() => jest.clearAllMocks());

  it('GET /api/v1/expenses lists expenses', async () => {
    expenseService.listExpenses.mockResolvedValue([
      { id: 'e1', title: 'Lunch', amount: 250, category: 'food', date: '2026-12-31' },
    ]);
    const res = await request(app).get('/api/v1/expenses?month=2026-12');
    expect(res.status).toBe(200);
    expect(res.body.data.expenses).toHaveLength(1);
    expect(expenseService.listExpenses).toHaveBeenCalledWith('test-user-123', { month: '2026-12' });
  });

  it('POST /api/v1/expenses creates valid expense', async () => {
    expenseService.createExpense.mockResolvedValue({
      id: 'e2', title: 'Metro', amount: 60, category: 'transport', date: '2026-12-31',
    });
    const res = await request(app)
      .post('/api/v1/expenses')
      .send({ title: 'Metro', amount: 60, category: 'transport', date: '2026-12-31' });
    expect(res.status).toBe(201);
    expect(res.body.data.expense.id).toBe('e2');
  });

  it('POST /api/v1/expenses rejects non-positive amount and invalid category', async () => {
    const r1 = await request(app).post('/api/v1/expenses').send({ title: 'Bad', amount: 0 });
    expect(r1.status).toBe(400);
    const r2 = await request(app).post('/api/v1/expenses').send({ title: 'Bad', amount: 10, category: 'crypto' });
    expect(r2.status).toBe(400);
  });

  it('PATCH /api/v1/expenses/:id updates expense', async () => {
    expenseService.updateExpense.mockResolvedValue({
      id: 'e1', title: 'Dinner', amount: 400, category: 'food', date: '2026-12-31',
    });
    const res = await request(app).patch('/api/v1/expenses/e1').send({ title: 'Dinner', amount: 400 });
    expect(res.status).toBe(200);
    expect(res.body.data.expense.amount).toBe(400);
  });

  it('DELETE /api/v1/expenses/:id deletes expense', async () => {
    expenseService.deleteExpense.mockResolvedValue({ deleted: true, id: 'e1' });
    const res = await request(app).delete('/api/v1/expenses/e1');
    expect(res.status).toBe(200);
    expect(expenseService.deleteExpense).toHaveBeenCalledWith('test-user-123', 'e1');
  });
});
