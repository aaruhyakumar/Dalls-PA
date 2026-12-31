const { randomUUID } = require('crypto');
const supabase = require('./supabaseClient');
const handleDatabaseError = require('../utils/handleDatabaseError');
const { parsePagination, assertOwnedRecord } = require('../utils/ownership');

/**
 * List goals for a user with optional filters and pagination
 */
exports.listGoals = async (userId, filters = {}) => {
  let query = supabase
    .from('goals')
    .select('*, areas(id, name, color)', { count: 'exact' })
    .eq('userId', userId)
    .order('createdAt', { ascending: false });

  if (filters.status) query = query.eq('status', filters.status);
  if (filters.areaId) query = query.eq('areaId', filters.areaId);
  if (filters.goalType) query = query.eq('goalType', filters.goalType);

  const { page, limit, offset } = parsePagination(filters);
  query = query.range(offset, offset + limit - 1);

  const { data, error, count } = await query;
  if (error) throw handleDatabaseError(error);

  return {
    goals: data || [],
    pagination: {
      page,
      limit,
      total: count || 0
    }
  };
};

/**
 * Get a single goal by ID
 */
exports.getGoalById = async (userId, goalId) => {
  const { data, error } = await supabase
    .from('goals')
    .select('*, areas(id, name, color)')
    .eq('id', goalId)
    .eq('userId', userId)
    .single();

  if (error || !data) {
    const err = new Error('Goal not found');
    err.code = 'GOAL_NOT_FOUND';
    err.status = 404;
    throw err;
  }
  return data;
};

/**
 * Create a new goal
 */
exports.createGoal = async (userId, payload) => {
  try {
    if (payload.areaId) await assertOwnedRecord('areas', payload.areaId, userId, 'Area');

    const now = new Date().toISOString();
    const hasTarget = payload.progressTarget !== undefined && payload.progressTarget !== null && payload.progressTarget !== '';
    const goalRecord = {
      id: randomUUID(),
      userId,
      areaId: payload.areaId || null,
      title: String(payload.title || '').trim(),
      description: payload.description || null,
      goalType: payload.goalType || 'outcome',
      targetDate: payload.targetDate || null,
      status: payload.status || 'active',
      progressCurrent: payload.progressCurrent !== undefined ? Number(payload.progressCurrent) || 0 : 0,
      progressTarget: hasTarget ? Number(payload.progressTarget) : null,
      createdAt: now,
      updatedAt: now
    };

    const { data, error } = await supabase
      .from('goals')
      .insert([goalRecord])
      .select('*, areas(id, name, color)')
      .single();

    if (error) throw handleDatabaseError(error);
    return data;
  } catch (error) {
    if (error.status) throw error;
    throw handleDatabaseError(error);
  }
};

/**
 * Update an existing goal
 */
exports.updateGoal = async (userId, goalId, payload) => {
  try {
    await exports.getGoalById(userId, goalId);
    if (payload.areaId) await assertOwnedRecord('areas', payload.areaId, userId, 'Area');

    const updates = { updatedAt: new Date().toISOString() };
    const allowedFields = [
      'title', 'description', 'areaId', 'goalType', 'targetDate',
      'status', 'progressCurrent', 'progressTarget'
    ];
    const nullableFields = new Set(['description', 'areaId', 'targetDate', 'progressTarget']);

    for (const field of allowedFields) {
      if (payload[field] !== undefined) {
        if (field === 'title' && typeof payload[field] === 'string') {
          const trimmed = payload[field].trim();
          if (!trimmed) {
            const err = new Error('Title cannot be empty');
            err.code = 'VALIDATION_ERROR';
            err.status = 400;
            throw err;
          }
          updates[field] = trimmed;
        } else {
          updates[field] = nullableFields.has(field) && payload[field] === '' ? null : payload[field];
        }
      }
    }

    const { data, error } = await supabase
      .from('goals')
      .update(updates)
      .eq('id', goalId)
      .eq('userId', userId)
      .select('*, areas(id, name, color)')
      .single();

    if (error) throw handleDatabaseError(error);
    return data;
  } catch (error) {
    if (error.status) throw error;
    throw handleDatabaseError(error);
  }
};

/**
 * Delete a goal
 */
exports.deleteGoal = async (userId, goalId) => {
  await exports.getGoalById(userId, goalId);

  const { error } = await supabase
    .from('goals')
    .delete()
    .eq('id', goalId)
    .eq('userId', userId);

  if (error) throw handleDatabaseError(error);
  return { deleted: true, id: goalId };
};

/**
 * Get goal progress
 */
exports.getGoalProgress = async (userId, goalId) => {
  const goal = await exports.getGoalById(userId, goalId);

  const progressPercentage = goal.progressTarget && goal.progressTarget > 0
    ? Math.min(100, Math.round((goal.progressCurrent / goal.progressTarget) * 100))
    : 0;

  return {
    goalId: goal.id,
    title: goal.title,
    progressCurrent: goal.progressCurrent,
    progressTarget: goal.progressTarget,
    progressPercentage,
    status: goal.status,
    targetDate: goal.targetDate
  };
};
