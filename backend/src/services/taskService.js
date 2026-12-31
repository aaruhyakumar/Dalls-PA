const { randomUUID } = require('crypto');
const supabase = require('./supabaseClient');
const handleDatabaseError = require('../utils/handleDatabaseError');
const {
  parsePagination,
  escapeLikePattern,
  assertOwnedRecord,
  getDateKeyInTimezone,
} = require('../utils/ownership');

/**
 * List tasks for a user with optional filters and pagination
 */
exports.listTasks = async (userId, filters = {}) => {
  let query = supabase
    .from('tasks')
    .select('*, areas(id, name, color), projects(id, name, color)', { count: 'exact' })
    .eq('userId', userId)
    .order('sortOrder', { ascending: true })
    .order('createdAt', { ascending: false });

  if (filters.status) {
    query = query.eq('status', filters.status);
  }
  if (filters.pendingOnly) {
    query = query.neq('status', 'completed').neq('status', 'cancelled').neq('status', 'skipped');
  }
  if (filters.areaId) {
    query = query.eq('areaId', filters.areaId);
  }
  if (filters.projectId) {
    query = query.eq('projectId', filters.projectId);
  }
  if (filters.search) {
    query = query.ilike('title', `%${escapeLikePattern(filters.search)}%`);
  }
  if (filters.today === 'true' || filters.today === true) {
    const todayKey = getDateKeyInTimezone(new Date(), filters.timezone || 'UTC');
    const dayStart = `${todayKey}T00:00:00.000Z`;
    const dayEnd = `${todayKey}T23:59:59.999Z`;
    query = query
      .neq('status', 'completed')
      .neq('status', 'cancelled')
      .neq('status', 'skipped')
      .or(`and(scheduledDate.gte.${dayStart},scheduledDate.lte.${dayEnd}),scheduledDate.is.null`);
  }

  const { page, limit, offset } = parsePagination(filters);
  query = query.range(offset, offset + limit - 1);

  const { data, error, count } = await query;
  if (error) throw handleDatabaseError(error);

  return {
    tasks: data || [],
    pagination: {
      page,
      limit,
      total: count || 0
    }
  };
};

/**
 * Get a single task by ID
 */
exports.getTaskById = async (userId, taskId) => {
  const { data, error } = await supabase
    .from('tasks')
    .select('*, areas(id, name, color), projects(id, name, color)')
    .eq('id', taskId)
    .eq('userId', userId)
    .single();

  if (error || !data) {
    const err = new Error('Task not found');
    err.code = 'TASK_NOT_FOUND';
    err.status = 404;
    throw err;
  }
  return data;
};

/**
 * Create a new task
 */
exports.createTask = async (userId, payload) => {
  try {
    if (payload.areaId) await assertOwnedRecord('areas', payload.areaId, userId, 'Area');
    if (payload.projectId) await assertOwnedRecord('projects', payload.projectId, userId, 'Project');
    if (payload.parentTaskId) await assertOwnedRecord('tasks', payload.parentTaskId, userId, 'Parent task');

    const now = new Date().toISOString();
    const hasDuration = payload.durationMinutes !== undefined && payload.durationMinutes !== null && payload.durationMinutes !== '';
    const taskRecord = {
      id: randomUUID(),
      userId,
      title: String(payload.title || '').trim(),
      description: payload.description || null,
      areaId: payload.areaId || null,
      projectId: payload.projectId || null,
      parentTaskId: payload.parentTaskId || null,
      scheduledDate: payload.scheduledDate || null,
      scheduledTime: payload.scheduledTime || null,
      durationMinutes: hasDuration ? Number(payload.durationMinutes) : null,
      deadline: payload.deadline || null,
      priority: String(payload.priority || 'medium').toLowerCase(),
      status: payload.status || (payload.scheduledDate ? 'scheduled' : 'inbox'),
      isRecurring: Boolean(payload.isRecurring),
      recurrencePattern: payload.recurrencePattern || null,
      sortOrder: payload.sortOrder || 0,
      createdAt: now,
      updatedAt: now
    };

    const { data, error } = await supabase
      .from('tasks')
      .insert([taskRecord])
      .select('*, areas(id, name, color), projects(id, name, color)')
      .single();

    if (error) throw handleDatabaseError(error);
    return data;
  } catch (error) {
    if (error.status) throw error;
    throw handleDatabaseError(error);
  }
};

/**
 * Update an existing task
 */
exports.updateTask = async (userId, taskId, payload) => {
  try {
    await exports.getTaskById(userId, taskId);

    if (payload.areaId) await assertOwnedRecord('areas', payload.areaId, userId, 'Area');
    if (payload.projectId) await assertOwnedRecord('projects', payload.projectId, userId, 'Project');

    const updates = { updatedAt: new Date().toISOString() };
    const allowedFields = [
      'title', 'description', 'areaId', 'projectId', 'parentTaskId', 'scheduledDate',
      'scheduledTime', 'durationMinutes', 'deadline', 'priority', 'status',
      'isRecurring', 'recurrencePattern', 'sortOrder'
    ];
    const nullableFields = new Set([
      'description', 'areaId', 'projectId', 'parentTaskId', 'scheduledDate',
      'scheduledTime', 'deadline', 'durationMinutes', 'recurrencePattern'
    ]);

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
        } else if (field === 'priority' && typeof payload[field] === 'string') {
          updates[field] = payload[field].toLowerCase();
        } else if (nullableFields.has(field) && payload[field] === '') {
          updates[field] = null;
        } else {
          updates[field] = payload[field];
        }
      }
    }

    if (updates.status === 'completed') {
      updates.completedAt = payload.completedAt || new Date().toISOString();
    } else if (updates.status && updates.status !== 'completed') {
      // Clear stale completedAt when reopening/changing away from completed
      updates.completedAt = null;
    }

    const { data, error } = await supabase
      .from('tasks')
      .update(updates)
      .eq('id', taskId)
      .eq('userId', userId)
      .select('*, areas(id, name, color), projects(id, name, color)')
      .single();

    if (error) throw handleDatabaseError(error);
    return data;
  } catch (error) {
    if (error.status) throw error;
    throw handleDatabaseError(error);
  }
};

const computeNextOccurrenceDate = (baseValue, frequency) => {
  const base = baseValue ? new Date(baseValue) : new Date();
  const safeBase = Number.isNaN(base.getTime()) ? new Date() : base;
  const next = new Date(Date.UTC(
    safeBase.getUTCFullYear(),
    safeBase.getUTCMonth(),
    safeBase.getUTCDate(),
    safeBase.getUTCHours(),
    safeBase.getUTCMinutes(),
    0,
    0
  ));
  const freq = String(frequency || '').toLowerCase();
  if (freq === 'weekly') {
    next.setUTCDate(next.getUTCDate() + 7);
  } else if (freq === 'monthly') {
    next.setUTCMonth(next.getUTCMonth() + 1);
  } else if (freq === 'weekdays') {
    do {
      next.setUTCDate(next.getUTCDate() + 1);
    } while (next.getUTCDay() === 0 || next.getUTCDay() === 6);
  } else {
    next.setUTCDate(next.getUTCDate() + 1);
  }
  return next.toISOString();
};

/**
 * Mark a task as completed (and auto-spawn next occurrence when recurring)
 */
exports.completeTask = async (userId, taskId) => {
  const completed = await exports.updateTask(userId, taskId, {
    status: 'completed',
    completedAt: new Date().toISOString()
  });

  if (completed?.isRecurring && completed?.recurrencePattern?.frequency) {
    try {
      const nextScheduledDate = computeNextOccurrenceDate(
        completed.scheduledDate || new Date().toISOString(),
        completed.recurrencePattern.frequency
      );
      await exports.createTask(userId, {
        title: completed.title,
        description: completed.description || null,
        areaId: completed.areaId || null,
        projectId: completed.projectId || null,
        scheduledDate: nextScheduledDate,
        scheduledTime: completed.scheduledTime || null,
        durationMinutes: completed.durationMinutes || null,
        priority: completed.priority || 'medium',
        status: 'scheduled',
        isRecurring: true,
        recurrencePattern: completed.recurrencePattern,
      });
    } catch (spawnErr) {
      console.warn('Recurring next-task spawn skipped:', spawnErr.message);
    }
  }

  return completed;
};

/**
 * Snooze a task (accepts optional description/reason atomically)
 */
exports.snoozeTask = async (userId, taskId, snoozedUntil, options = {}) => {
  const existing = await exports.getTaskById(userId, taskId);
  const nextDate = snoozedUntil || new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const updateBody = {
    status: 'snoozed',
    snoozedUntil: nextDate,
    scheduledDate: nextDate,
    snoozeCount: (existing.snoozeCount || 0) + 1,
    updatedAt: new Date().toISOString()
  };
  if (typeof options.description === 'string') {
    updateBody.description = options.description;
  }

  const { data, error } = await supabase
    .from('tasks')
    .update(updateBody)
    .eq('id', taskId)
    .eq('userId', userId)
    .select('*, areas(id, name, color), projects(id, name, color)')
    .single();

  if (error) throw handleDatabaseError(error);
  return data;
};

/**
 * Skip a task (accepts optional description/reason atomically)
 */
exports.skipTask = async (userId, taskId, options = {}) => {
  const existing = await exports.getTaskById(userId, taskId);
  const updateBody = {
    status: 'skipped',
    skipCount: (existing.skipCount || 0) + 1,
    updatedAt: new Date().toISOString()
  };
  if (typeof options.description === 'string') {
    updateBody.description = options.description;
  }

  const { data, error } = await supabase
    .from('tasks')
    .update(updateBody)
    .eq('id', taskId)
    .eq('userId', userId)
    .select('*, areas(id, name, color), projects(id, name, color)')
    .single();

  if (error) throw handleDatabaseError(error);
  return data;
};

/**
 * Delete a task
 */
exports.deleteTask = async (userId, taskId) => {
  await exports.getTaskById(userId, taskId);

  const { error } = await supabase
    .from('tasks')
    .delete()
    .eq('id', taskId)
    .eq('userId', userId);

  if (error) throw handleDatabaseError(error);
  return { deleted: true, id: taskId };
};
