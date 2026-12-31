const { randomUUID } = require('crypto');
const supabase = require('./supabaseClient');
const handleDatabaseError = require('../utils/handleDatabaseError');
const { assertOwnedRecord } = require('../utils/ownership');

const makeNotFound = (label, code) => {
  const err = new Error(`${label} not found`);
  err.code = code;
  err.status = 404;
  return err;
};

const sanitizeEmpty = (v) => (v === '' ? null : v);

/**
 * Focus Sessions
 */
exports.listFocusSessions = async (userId, limit = 50) => {
  const safeLimit = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
  const { data, error } = await supabase
    .from('focus_sessions')
    .select('*')
    .eq('userId', userId)
    .order('startedAt', { ascending: false })
    .limit(safeLimit);

  if (error) throw handleDatabaseError(error);
  return data || [];
};

exports.createFocusSession = async (userId, payload = {}) => {
  try {
    if (payload.taskId) await assertOwnedRecord('tasks', payload.taskId, userId, 'Task');

    const record = {
      id: randomUUID(),
      userId,
      taskId: sanitizeEmpty(payload.taskId) || null,
      startedAt: payload.startedAt || new Date().toISOString(),
      endedAt: payload.endedAt || new Date().toISOString(),
      durationSeconds: Math.max(0, Number(payload.durationSeconds) || 0),
      completed: Boolean(payload.completed),
      interrupted: Boolean(payload.interrupted),
      note: payload.note || null,
    };

    const { data, error } = await supabase
      .from('focus_sessions')
      .insert([record])
      .select('*')
      .single();

    if (error) throw handleDatabaseError(error);
    return data;
  } catch (error) {
    if (error.status) throw error;
    throw handleDatabaseError(error);
  }
};

exports.updateFocusSession = async (userId, id, payload = {}) => {
  const updates = {};
  for (const field of ['endedAt', 'durationSeconds', 'completed', 'interrupted', 'note']) {
    if (payload[field] !== undefined) updates[field] = payload[field];
  }

  const { data, error } = await supabase
    .from('focus_sessions')
    .update(updates)
    .eq('id', id)
    .eq('userId', userId)
    .select('*')
    .single();

  if (error || !data) throw makeNotFound('Focus session', 'FOCUS_SESSION_NOT_FOUND');
  return data;
};

/**
 * Daily Logs (upserts per (userId, logDate, logType) so morning & evening coexist)
 */
exports.listDailyLogs = async (userId, limit = 30) => {
  const safeLimit = Math.min(200, Math.max(1, parseInt(limit, 10) || 30));
  const { data, error } = await supabase
    .from('daily_logs')
    .select('*')
    .eq('userId', userId)
    .order('logDate', { ascending: false })
    .limit(safeLimit);

  if (error) throw handleDatabaseError(error);
  return data || [];
};

exports.upsertDailyLog = async (userId, payload = {}) => {
  try {
    const now = new Date().toISOString();
    let dayKey;
    if (typeof payload.logDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(payload.logDate.trim())) {
      dayKey = payload.logDate.trim();
    } else {
      const rawDate = payload.logDate ? new Date(payload.logDate) : new Date();
      if (Number.isNaN(rawDate.getTime())) {
        const err = new Error('logDate must be a valid date');
        err.code = 'VALIDATION_ERROR';
        err.status = 400;
        throw err;
      }
      dayKey = rawDate.toISOString().slice(0, 10);
    }
    const normalizedLogDate = `${dayKey}T00:00:00.000Z`;
    const logType = payload.logType || 'evening';

    const { data: existing } = await supabase
      .from('daily_logs')
      .select('*')
      .eq('userId', userId)
      .eq('logDate', normalizedLogDate)
      .eq('logType', logType)
      .maybeSingle();

    if (existing) {
      const updates = { updatedAt: now };
      for (const field of [
        'logType', 'mood', 'energyLevel', 'productivityRating',
        'notes', 'gratitude', 'wins', 'challenges', 'tomorrowFocus',
      ]) {
        if (payload[field] !== undefined) updates[field] = payload[field];
      }
      const { data, error } = await supabase
        .from('daily_logs')
        .update(updates)
        .eq('id', existing.id)
        .eq('userId', userId)
        .select('*')
        .single();
      if (error) throw handleDatabaseError(error);
      return data;
    }

    const record = {
      id: randomUUID(),
      userId,
      logDate: normalizedLogDate,
      logType,
      mood: payload.mood ?? null,
      energyLevel: payload.energyLevel ?? null,
      productivityRating: payload.productivityRating ?? null,
      notes: payload.notes || null,
      gratitude: payload.gratitude || null,
      wins: payload.wins || null,
      challenges: payload.challenges || null,
      tomorrowFocus: payload.tomorrowFocus || null,
      createdAt: now,
      updatedAt: now,
    };

    const { data, error } = await supabase
      .from('daily_logs')
      .insert([record])
      .select('*')
      .single();

    if (error) {
      // Handle concurrent insert race cleanly by updating existing row
      if (error.code === '23505') {
        const { data: conflict } = await supabase
          .from('daily_logs')
          .select('id')
          .eq('userId', userId)
          .eq('logDate', normalizedLogDate)
          .eq('logType', logType)
          .maybeSingle();
        if (conflict?.id) {
          const updates = { updatedAt: now };
          for (const field of [
            'logType', 'mood', 'energyLevel', 'productivityRating',
            'notes', 'gratitude', 'wins', 'challenges', 'tomorrowFocus',
          ]) {
            if (payload[field] !== undefined) updates[field] = payload[field];
          }
          const { data: updated, error: updateErr } = await supabase
            .from('daily_logs')
            .update(updates)
            .eq('id', conflict.id)
            .eq('userId', userId)
            .select('*')
            .single();
          if (updateErr) throw handleDatabaseError(updateErr);
          return updated;
        }
      }
      throw handleDatabaseError(error);
    }
    return data;
  } catch (error) {
    if (error.status) throw error;
    throw handleDatabaseError(error);
  }
};

exports.deleteDailyLog = async (userId, id) => {
  const { data, error } = await supabase
    .from('daily_logs')
    .delete()
    .eq('id', id)
    .eq('userId', userId)
    .select('id');

  if (error) throw handleDatabaseError(error);
  if (!data || data.length === 0) throw makeNotFound('Daily log', 'DAILY_LOG_NOT_FOUND');
  return { deleted: true, id };
};

/**
 * Decisions
 */
exports.listDecisions = async (userId) => {
  const { data, error } = await supabase
    .from('decisions')
    .select('*')
    .eq('userId', userId)
    .order('createdAt', { ascending: false });

  if (error) throw handleDatabaseError(error);
  return data || [];
};

exports.createDecision = async (userId, payload) => {
  try {
    const title = typeof payload.title === 'string' ? payload.title.trim() : '';
    if (!title) {
      const err = new Error('Decision title is required');
      err.code = 'VALIDATION_ERROR';
      err.status = 400;
      throw err;
    }
    const now = new Date().toISOString();
    const record = {
      id: randomUUID(),
      userId,
      title,
      description: payload.description || null,
      options: payload.options || null,
      decisionMade: payload.decisionMade || null,
      decidedAt: sanitizeEmpty(payload.decidedAt) || (payload.status === 'committed' ? now : null),
      deadline: sanitizeEmpty(payload.deadline) || null,
      status: payload.status || 'pending',
      tags: Array.isArray(payload.tags) ? payload.tags : [],
      createdAt: now,
      updatedAt: now,
    };

    const { data, error } = await supabase
      .from('decisions')
      .insert([record])
      .select('*')
      .single();

    if (error) throw handleDatabaseError(error);
    return data;
  } catch (error) {
    if (error.status) throw error;
    throw handleDatabaseError(error);
  }
};

exports.updateDecision = async (userId, id, payload) => {
  const updates = { updatedAt: new Date().toISOString() };
  const nullable = new Set(['description', 'decisionMade', 'decidedAt', 'deadline']);
  for (const field of ['title', 'description', 'options', 'decisionMade', 'decidedAt', 'deadline', 'status', 'tags']) {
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
        updates[field] = nullable.has(field) ? sanitizeEmpty(payload[field]) : payload[field];
      }
    }
  }

  if ((updates.status === 'committed' || updates.status === 'confirmed') && updates.decidedAt === undefined) {
    updates.decidedAt = new Date().toISOString();
  } else if (updates.status === 'pending' && updates.decidedAt === undefined) {
    updates.decidedAt = null;
  }

  const { data, error } = await supabase
    .from('decisions')
    .update(updates)
    .eq('id', id)
    .eq('userId', userId)
    .select('*')
    .single();

  if (error || !data) throw makeNotFound('Decision', 'DECISION_NOT_FOUND');
  return data;
};

exports.deleteDecision = async (userId, id) => {
  const { data, error } = await supabase
    .from('decisions')
    .delete()
    .eq('id', id)
    .eq('userId', userId)
    .select('id');

  if (error) throw handleDatabaseError(error);
  if (!data || data.length === 0) throw makeNotFound('Decision', 'DECISION_NOT_FOUND');
  return { deleted: true, id };
};

/**
 * Ideas (also supports categorized entries: idea, study_topic, routine_block, promise)
 */
exports.listIdeas = async (userId, filters = {}) => {
  let query = supabase
    .from('ideas')
    .select('*')
    .eq('userId', userId)
    .order('createdAt', { ascending: false });

  if (filters.category) query = query.eq('category', filters.category);
  if (filters.status) query = query.eq('status', filters.status);

  const { data, error } = await query;
  if (error) throw handleDatabaseError(error);
  return data || [];
};

exports.createIdea = async (userId, payload) => {
  try {
    const title = typeof payload.title === 'string' ? payload.title.trim() : '';
    if (!title) {
      const err = new Error('Idea title is required');
      err.code = 'VALIDATION_ERROR';
      err.status = 400;
      throw err;
    }
    const cleanProjectId = sanitizeEmpty(payload.projectId);
    if (cleanProjectId) await assertOwnedRecord('projects', cleanProjectId, userId, 'Project');

    const now = new Date().toISOString();
    const record = {
      id: randomUUID(),
      userId,
      projectId: cleanProjectId || null,
      title,
      description: payload.description || null,
      category: payload.category || 'idea',
      status: payload.status || 'captured',
      tags: Array.isArray(payload.tags) ? payload.tags : [],
      createdAt: now,
      updatedAt: now,
    };

    const { data, error } = await supabase
      .from('ideas')
      .insert([record])
      .select('*')
      .single();

    if (error) throw handleDatabaseError(error);
    return data;
  } catch (error) {
    if (error.status) throw error;
    throw handleDatabaseError(error);
  }
};

exports.updateIdea = async (userId, id, payload) => {
  const cleanProjectId = payload.projectId !== undefined ? sanitizeEmpty(payload.projectId) : undefined;
  if (cleanProjectId) await assertOwnedRecord('projects', cleanProjectId, userId, 'Project');

  const updates = { updatedAt: new Date().toISOString() };
  for (const field of ['projectId', 'title', 'description', 'category', 'status', 'tags']) {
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
      } else if (field === 'projectId') {
        updates[field] = cleanProjectId || null;
      } else {
        updates[field] = payload[field];
      }
    }
  }

  const { data, error } = await supabase
    .from('ideas')
    .update(updates)
    .eq('id', id)
    .eq('userId', userId)
    .select('*')
    .single();

  if (error || !data) throw makeNotFound('Idea', 'IDEA_NOT_FOUND');
  return data;
};

exports.deleteIdea = async (userId, id) => {
  const { data, error } = await supabase
    .from('ideas')
    .delete()
    .eq('id', id)
    .eq('userId', userId)
    .select('id');

  if (error) throw handleDatabaseError(error);
  if (!data || data.length === 0) throw makeNotFound('Idea', 'IDEA_NOT_FOUND');
  return { deleted: true, id };
};

/**
 * Notifications
 */
exports.listNotifications = async (userId) => {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('userId', userId)
    .order('createdAt', { ascending: false })
    .limit(50);

  if (error) throw handleDatabaseError(error);
  return data || [];
};

exports.createNotification = async (userId, payload) => {
  const title = typeof payload.title === 'string' ? payload.title.trim() : '';
  if (!title) {
    const err = new Error('Notification title is required');
    err.code = 'VALIDATION_ERROR';
    err.status = 400;
    throw err;
  }
  const record = {
    id: randomUUID(),
    userId,
    type: payload.type || 'reminder',
    title,
    message: payload.message || null,
    actionUrl: payload.actionUrl || null,
    isRead: false,
    isSent: Boolean(payload.isSent),
    scheduledFor: sanitizeEmpty(payload.scheduledFor) || null,
    createdAt: new Date().toISOString(),
    readAt: null,
  };

  const { data, error } = await supabase
    .from('notifications')
    .insert([record])
    .select('*')
    .single();

  if (error) throw handleDatabaseError(error);
  return data;
};

exports.markNotificationRead = async (userId, id) => {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from('notifications')
    .update({ isRead: true, readAt: now })
    .eq('id', id)
    .eq('userId', userId)
    .select('*')
    .single();

  if (error || !data) throw makeNotFound('Notification', 'NOTIFICATION_NOT_FOUND');
  return data;
};

exports.markAllNotificationsRead = async (userId) => {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from('notifications')
    .update({ isRead: true, readAt: now })
    .eq('userId', userId)
    .eq('isRead', false)
    .select('id');

  if (error) throw handleDatabaseError(error);
  return { updatedCount: (data || []).length };
};

exports.deleteNotification = async (userId, id) => {
  const { data, error } = await supabase
    .from('notifications')
    .delete()
    .eq('id', id)
    .eq('userId', userId)
    .select('id');

  if (error) throw handleDatabaseError(error);
  if (!data || data.length === 0) throw makeNotFound('Notification', 'NOTIFICATION_NOT_FOUND');
  return { deleted: true, id };
};

/**
 * User Stats
 */
exports.getUserStats = async (userId) => {
  const [tasksRes, habitsRes, sessionsRes] = await Promise.all([
    supabase.from('tasks').select('status, completedAt').eq('userId', userId),
    supabase.from('habits').select('streakCurrent, streakBest').eq('userId', userId),
    supabase.from('focus_sessions').select('durationSeconds, completed').eq('userId', userId),
  ]);

  if (tasksRes.error) throw handleDatabaseError(tasksRes.error);
  if (habitsRes.error) throw handleDatabaseError(habitsRes.error);
  if (sessionsRes.error) throw handleDatabaseError(sessionsRes.error);

  const tasks = tasksRes.data || [];
  const habits = habitsRes.data || [];
  const sessions = sessionsRes.data || [];

  const now = new Date();
  const tz = 'Asia/Kolkata';
  const toLocalKey = (val) => {
    try {
      return new Date(val).toLocaleDateString('en-CA', { timeZone: tz });
    } catch {
      return new Date(val).toISOString().slice(0, 10);
    }
  };
  const todayKey = toLocalKey(now);
  const weekCutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;

  const completedTasks = tasks.filter((t) => t.status === 'completed');
  const tasksCompletedToday = completedTasks.filter(
    (t) => t.completedAt && toLocalKey(t.completedAt) === todayKey
  ).length;
  const tasksCompletedThisWeek = completedTasks.filter(
    (t) => t.completedAt && new Date(t.completedAt).getTime() >= weekCutoff
  ).length;

  const currentStreakDays = habits.reduce((m, h) => Math.max(m, Number(h.streakCurrent) || 0), 0);
  const bestStreakDays = habits.reduce((m, h) => Math.max(m, Number(h.streakBest) || 0), 0);
  const totalFocusMinutes = Math.round(
    sessions.reduce((sum, s) => sum + (Number(s.durationSeconds) || 0), 0) / 60
  );

  return {
    userId,
    totalTasksCompleted: completedTasks.length,
    currentStreakDays,
    bestStreakDays,
    totalFocusMinutes,
    tasksCompletedToday,
    tasksCompletedThisWeek,
    updatedAt: now.toISOString(),
  };
};
