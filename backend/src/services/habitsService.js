const { randomUUID } = require('crypto');
const supabase = require('./supabaseClient');
const handleDatabaseError = require('../utils/handleDatabaseError');
const { parsePagination, getDateKeyInTimezone } = require('../utils/ownership');

const getDateKeyUTC = (value) => new Date(value).toISOString().slice(0, 10);

const shiftDateKey = (dateKey, deltaDays) => {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
};

const getWeekKey = (dateKey) => {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() - (day - 1));
  return dt.toISOString().slice(0, 10);
};

/**
 * Compute streak from completed habit logs respecting frequency.
 */
const computeCurrentStreak = (logs, now = new Date(), frequency = 'daily', timeZone = 'UTC') => {
  if (!Array.isArray(logs) || logs.length === 0) return 0;

  const uniqueDays = [...new Set(
    logs.map((l) => (l.logDate ? String(l.logDate).slice(0, 10) : getDateKeyInTimezone(l.completedAt, timeZone)))
  )].sort((a, b) => b.localeCompare(a));
  if (uniqueDays.length === 0) return 0;

  const todayKey = getDateKeyInTimezone(now, timeZone);

  if (frequency === 'weekly') {
    const uniqueWeeks = [...new Set(uniqueDays.map(getWeekKey))].sort((a, b) => b.localeCompare(a));
    const thisWeek = getWeekKey(todayKey);
    const lastWeek = getWeekKey(shiftDateKey(todayKey, -7));
    if (uniqueWeeks[0] !== thisWeek && uniqueWeeks[0] !== lastWeek) return 0;
    const weekSet = new Set(uniqueWeeks);
    let streak = 0;
    let cursor = uniqueWeeks[0];
    while (weekSet.has(cursor)) {
      streak += 1;
      cursor = getWeekKey(shiftDateKey(cursor, -7));
    }
    return streak;
  }

  const daySet = new Set(uniqueDays);
  const isWeekday = (dk) => {
    const [y, m, d] = dk.split('-').map(Number);
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    return dow >= 1 && dow <= 5;
  };

  if (frequency === 'weekdays') {
    let cursor = todayKey;
    while (!isWeekday(cursor)) cursor = shiftDateKey(cursor, -1);
    if (!daySet.has(cursor)) {
      cursor = shiftDateKey(cursor, -1);
      while (!isWeekday(cursor)) cursor = shiftDateKey(cursor, -1);
      if (!daySet.has(cursor)) return 0;
    }
    let streak = 0;
    while (daySet.has(cursor)) {
      streak += 1;
      cursor = shiftDateKey(cursor, -1);
      while (!isWeekday(cursor)) cursor = shiftDateKey(cursor, -1);
    }
    return streak;
  }

  // Daily (and custom default)
  const yesterdayKey = shiftDateKey(todayKey, -1);
  if (uniqueDays[0] !== todayKey && uniqueDays[0] !== yesterdayKey) {
    return 0;
  }

  let streak = 0;
  let cursor = uniqueDays[0];
  while (daySet.has(cursor)) {
    streak += 1;
    cursor = shiftDateKey(cursor, -1);
  }
  return streak;
};

/**
 * Enrich habits with live lastCompletedDate, completedToday, and fresh streakCurrent
 * from habit_logs when available.
 */
const enrichHabitsWithLogs = async (userId, habits, timeZone = 'UTC') => {
  if (!Array.isArray(habits) || habits.length === 0) return habits;
  const ids = habits.map((h) => h.id);
  const logQuery = supabase.from('habit_logs');
  if (!logQuery || typeof logQuery.select !== 'function') return habits;

  try {
    const { data: logs, error } = await logQuery
      .select('habitId, completedAt, logDate, skipped')
      .eq('userId', userId)
      .in('habitId', ids)
      .eq('skipped', false)
      .order('completedAt', { ascending: false })
      .limit(2000);

    if (error || !Array.isArray(logs)) return habits;

    const logsByHabit = new Map();
    for (const log of logs) {
      if (!logsByHabit.has(log.habitId)) logsByHabit.set(log.habitId, []);
      logsByHabit.get(log.habitId).push(log);
    }

    const todayKey = getDateKeyInTimezone(new Date(), timeZone);
    return habits.map((h) => {
      const hLogs = logsByHabit.get(h.id) || [];
      const latestKey = hLogs.length > 0
        ? (hLogs[0].logDate ? String(hLogs[0].logDate).slice(0, 10) : getDateKeyInTimezone(hLogs[0].completedAt, timeZone))
        : (h.lastCompletedDate || null);
      const completedToday = hLogs.some((l) =>
        (l.logDate ? String(l.logDate).slice(0, 10) : getDateKeyInTimezone(l.completedAt, timeZone)) === todayKey
      ) || (h.lastCompletedDate ? String(h.lastCompletedDate).slice(0, 10) === todayKey : false);
      const liveStreak = hLogs.length > 0
        ? computeCurrentStreak(hLogs, new Date(), h.frequency, timeZone)
        : 0;
      return {
        ...h,
        lastCompletedDate: latestKey,
        completedToday,
        streakCurrent: hLogs.length > 0 ? liveStreak : (h.streakCurrent || 0),
        streakBest: Math.max(h.streakBest || 0, liveStreak),
      };
    });
  } catch {
    return habits;
  }
};

/**
 * List habits for a user with pagination
 */
exports.listHabits = async (userId, filters = {}) => {
  let query = supabase
    .from('habits')
    .select('*', { count: 'exact' })
    .eq('userId', userId)
    .order('createdAt', { ascending: false });

  if (filters.isActive !== undefined) {
    query = query.eq('isActive', filters.isActive === 'true' || filters.isActive === true);
  }

  const { page, limit, offset } = parsePagination(filters);
  query = query.range(offset, offset + limit - 1);

  const { data, error, count } = await query;
  if (error) throw handleDatabaseError(error);

  const enriched = await enrichHabitsWithLogs(userId, data || [], filters.timeZone || 'UTC');

  return {
    habits: enriched,
    pagination: {
      page,
      limit,
      total: count || 0
    }
  };
};

/**
 * Get a single habit by ID
 */
exports.getHabitById = async (userId, habitId) => {
  const { data, error } = await supabase
    .from('habits')
    .select('*')
    .eq('id', habitId)
    .eq('userId', userId)
    .single();

  if (error || !data) {
    const err = new Error('Habit not found');
    err.code = 'HABIT_NOT_FOUND';
    err.status = 404;
    throw err;
  }
  return data;
};

/**
 * Create a new habit
 */
exports.createHabit = async (userId, payload) => {
  try {
    const now = new Date().toISOString();
    const habitRecord = {
      id: randomUUID(),
      userId,
      name: String(payload.name || '').trim(),
      description: payload.description || null,
      frequency: payload.frequency || 'daily',
      frequencyConfig: payload.frequencyConfig || null,
      streakCurrent: 0,
      streakBest: 0,
      isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
      createdAt: now,
      updatedAt: now
    };

    const { data, error } = await supabase
      .from('habits')
      .insert([habitRecord])
      .select('*')
      .single();

    if (error) throw handleDatabaseError(error);
    return { ...data, lastCompletedDate: null, completedToday: false };
  } catch (error) {
    if (error.status) throw error;
    throw handleDatabaseError(error);
  }
};

/**
 * Update an existing habit
 */
exports.updateHabit = async (userId, habitId, payload) => {
  try {
    await exports.getHabitById(userId, habitId);

    const updates = { updatedAt: new Date().toISOString() };
    const allowedFields = ['name', 'description', 'frequency', 'frequencyConfig', 'isActive'];

    for (const field of allowedFields) {
      if (payload[field] !== undefined) {
        if (field === 'name' && typeof payload[field] === 'string') {
          const trimmed = payload[field].trim();
          if (!trimmed) {
            const err = new Error('Name cannot be empty');
            err.code = 'VALIDATION_ERROR';
            err.status = 400;
            throw err;
          }
          updates[field] = trimmed;
        } else {
          updates[field] = payload[field];
        }
      }
    }

    const { data, error } = await supabase
      .from('habits')
      .update(updates)
      .eq('id', habitId)
      .eq('userId', userId)
      .select('*')
      .single();

    if (error) throw handleDatabaseError(error);
    return data;
  } catch (error) {
    if (error.status) throw error;
    throw handleDatabaseError(error);
  }
};

/**
 * Delete a habit
 */
exports.deleteHabit = async (userId, habitId) => {
  await exports.getHabitById(userId, habitId);

  const { error } = await supabase
    .from('habits')
    .delete()
    .eq('id', habitId)
    .eq('userId', userId);

  if (error) throw handleDatabaseError(error);
  return { deleted: true, id: habitId };
};

/**
 * Log habit completion
 * Only blocks duplicate non-skipped completions on the same day.
 */
exports.logHabitCompletion = async (userId, habitId, payload = {}) => {
  try {
    const habit = await exports.getHabitById(userId, habitId);

    const now = new Date().toISOString();
    const completedAt = payload.completedAt || now;
    const dayKey = getDateKeyUTC(completedAt);
    const dayStart = `${dayKey}T00:00:00.000Z`;
    const dayEnd = `${dayKey}T23:59:59.999Z`;

    if (!payload.skipped) {
      const { data: existingLogs, error: existingError } = await supabase
        .from('habit_logs')
        .select('id, skipped')
        .eq('habitId', habitId)
        .eq('userId', userId)
        .eq('skipped', false)
        .gte('completedAt', dayStart)
        .lte('completedAt', dayEnd)
        .limit(1);

      if (existingError) throw handleDatabaseError(existingError);
      if (existingLogs && existingLogs.length > 0) {
        const err = new Error('Habit already logged for this date');
        err.code = 'DUPLICATE_LOG';
        err.status = 409;
        throw err;
      }
    }

    const logRecord = {
      id: randomUUID(),
      habitId,
      userId,
      completedAt,
      logDate: dayKey,
      note: payload.note || null,
      skipped: Boolean(payload.skipped)
    };

    const { data: logData, error: logError } = await supabase
      .from('habit_logs')
      .insert([logRecord])
      .select('*')
      .single();

    if (logError) {
      if (logError.code === '23505' || logError.message?.includes('duplicate') || logError.message?.includes('unique')) {
        const err = new Error('Habit already logged for this date');
        err.code = 'DUPLICATE_LOG';
        err.status = 409;
        throw err;
      }
      throw handleDatabaseError(logError);
    }

    if (!payload.skipped) {
      const { data: recentLogs, error: recentErr } = await supabase
        .from('habit_logs')
        .select('completedAt, logDate')
        .eq('habitId', habitId)
        .eq('userId', userId)
        .eq('skipped', false)
        .order('completedAt', { ascending: false })
        .limit(2000);

      if (recentErr) throw handleDatabaseError(recentErr);

      const newStreakCurrent = computeCurrentStreak(
        recentLogs && recentLogs.length ? recentLogs : [logData],
        new Date(),
        habit.frequency
      );
      const newStreakBest = Math.max(habit.streakBest || 0, newStreakCurrent);

      const { error: habitUpdateErr } = await supabase
        .from('habits')
        .update({
          streakCurrent: newStreakCurrent,
          streakBest: newStreakBest,
          lastCompletedDate: dayKey,
          updatedAt: now
        })
        .eq('id', habitId)
        .eq('userId', userId);

      if (habitUpdateErr) throw handleDatabaseError(habitUpdateErr);
    }

    return logData;
  } catch (error) {
    if (error.status) throw error;
    throw handleDatabaseError(error);
  }
};

/**
 * Get current streak for a habit
 */
exports.getHabitStreak = async (userId, habitId) => {
  const habit = await exports.getHabitById(userId, habitId);

  const { count: totalCompletions, error: countError } = await supabase
    .from('habit_logs')
    .select('*', { count: 'exact', head: true })
    .eq('habitId', habitId)
    .eq('userId', userId)
    .eq('skipped', false);

  if (countError) throw handleDatabaseError(countError);

  const { data: logs, error } = await supabase
    .from('habit_logs')
    .select('completedAt')
    .eq('habitId', habitId)
    .eq('userId', userId)
    .eq('skipped', false)
    .order('completedAt', { ascending: false })
    .limit(2000);

  if (error) throw handleDatabaseError(error);

  const currentStreak = computeCurrentStreak(logs, new Date(), habit.frequency);

  return {
    habitId: habit.id,
    name: habit.name,
    streakCurrent: currentStreak,
    streakBest: Math.max(habit.streakBest || 0, currentStreak),
    totalCompletions: totalCompletions || 0
  };
};
