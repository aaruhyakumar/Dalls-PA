const { randomUUID } = require('crypto');
const supabase = require('./supabaseClient');
const handleDatabaseError = require('../utils/handleDatabaseError');

const VALID_CATEGORIES = new Set([
  'food', 'transport', 'shopping', 'health', 'education', 'entertainment', 'bills', 'other'
]);

const makeNotFound = () => {
  const err = new Error('Expense not found');
  err.code = 'EXPENSE_NOT_FOUND';
  err.status = 404;
  return err;
};

const getMonthBounds = (monthKey) => {
  const match = /^(\d{4})-(\d{2})$/.exec(String(monthKey || ''));
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  const start = `${year}-${String(month).padStart(2, '0')}-01`;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const end = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  return { start, end };
};

const normalizeExpense = (row) => {
  if (!row) return row;
  return {
    ...row,
    amount: Number(row.amount),
  };
};

exports.listExpenses = async (userId, filters = {}) => {
  let query = supabase
    .from('expenses')
    .select('*')
    .eq('userId', userId)
    .order('date', { ascending: false })
    .order('createdAt', { ascending: false });

  if (filters.month) {
    const bounds = getMonthBounds(filters.month);
    if (!bounds) {
      const err = new Error('month must be in YYYY-MM format');
      err.code = 'VALIDATION_ERROR';
      err.status = 400;
      throw err;
    }
    query = query.gte('date', bounds.start).lte('date', bounds.end);
  }

  if (filters.category && filters.category !== 'all') {
    query = query.eq('category', String(filters.category).toLowerCase());
  }

  const { data, error } = await query;
  if (error) throw handleDatabaseError(error);
  return (data || []).map(normalizeExpense);
};

exports.createExpense = async (userId, payload = {}) => {
  const title = typeof payload.title === 'string' ? payload.title.trim() : '';
  const amount = Number(payload.amount);
  const category = String(payload.category || 'other').toLowerCase();
  const date = payload.date ? String(payload.date).slice(0, 10) : new Date().toISOString().slice(0, 10);

  if (!title) {
    const err = new Error('Expense title is required');
    err.code = 'VALIDATION_ERROR';
    err.status = 400;
    throw err;
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    const err = new Error('Amount must be greater than 0');
    err.code = 'VALIDATION_ERROR';
    err.status = 400;
    throw err;
  }

  const now = new Date().toISOString();
  const record = {
    id: randomUUID(),
    userId,
    title,
    amount: Number(amount.toFixed(2)),
    category: VALID_CATEGORIES.has(category) ? category : 'other',
    date,
    note: typeof payload.note === 'string' && payload.note.trim() ? payload.note.trim() : null,
    createdAt: now,
    updatedAt: now,
  };

  const { data, error } = await supabase
    .from('expenses')
    .insert([record])
    .select('*')
    .single();

  if (error) throw handleDatabaseError(error);
  return normalizeExpense(data);
};

exports.updateExpense = async (userId, id, payload = {}) => {
  const updates = { updatedAt: new Date().toISOString() };

  if (payload.title !== undefined) {
    const title = typeof payload.title === 'string' ? payload.title.trim() : '';
    if (!title) {
      const err = new Error('Expense title cannot be empty');
      err.code = 'VALIDATION_ERROR';
      err.status = 400;
      throw err;
    }
    updates.title = title;
  }
  if (payload.amount !== undefined) {
    const amount = Number(payload.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      const err = new Error('Amount must be greater than 0');
      err.code = 'VALIDATION_ERROR';
      err.status = 400;
      throw err;
    }
    updates.amount = Number(amount.toFixed(2));
  }
  if (payload.category !== undefined) {
    const category = String(payload.category || 'other').toLowerCase();
    updates.category = VALID_CATEGORIES.has(category) ? category : 'other';
  }
  if (payload.date !== undefined && payload.date !== '') {
    updates.date = String(payload.date).slice(0, 10);
  }
  if (payload.note !== undefined) {
    updates.note = typeof payload.note === 'string' && payload.note.trim() ? payload.note.trim() : null;
  }

  const { data, error } = await supabase
    .from('expenses')
    .update(updates)
    .eq('id', id)
    .eq('userId', userId)
    .select('*')
    .single();

  if (error) {
    if (error.code === 'PGRST116') throw makeNotFound();
    throw handleDatabaseError(error);
  }
  if (!data) throw makeNotFound();
  return normalizeExpense(data);
};

exports.deleteExpense = async (userId, id) => {
  const { data, error } = await supabase
    .from('expenses')
    .delete()
    .eq('id', id)
    .eq('userId', userId)
    .select('id');

  if (error) throw handleDatabaseError(error);
  if (!data || data.length === 0) throw makeNotFound();
  return { deleted: true, id };
};
