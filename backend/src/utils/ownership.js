const supabase = require('../services/supabaseClient');

/**
 * Clamp pagination values to safe bounds
 */
const parsePagination = (filters = {}) => {
  const page = Math.max(1, parseInt(filters.page, 10) || 1);
  const limit = Math.min(200, Math.max(1, parseInt(filters.limit, 10) || 100));
  const offset = (page - 1) * limit;
  return { page, limit, offset };
};

/**
 * Format a Date/timestamp into YYYY-MM-DD in the user's IANA timezone (fallback UTC)
 */
const getDateKeyInTimezone = (value = new Date(), timeZone = 'UTC') => {
  let date;
  if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'string') {
    const trimmed = value.trim();
    const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
    const isoLike = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(trimmed);
    date = new Date(isoLike && !hasTz ? `${trimmed.replace(' ', 'T')}Z` : trimmed);
  } else {
    date = new Date(value);
  }
  if (Number.isNaN(date.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timeZone || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
};

/**
 * Escape SQL ILIKE wildcards so user search strings match literally
 */
const escapeLikePattern = (input) =>
  String(input || '').replace(/[\\%_]/g, '\\$&');

/**
 * Verify that an optional foreign-key record belongs to the authenticated user.
 * Prevents cross-tenant IDOR when using service-role Supabase client.
 */
const assertOwnedRecord = async (table, id, userId, label = 'Record') => {
  if (!id) return;
  const query = supabase.from(table);
  if (!query || typeof query.select !== 'function') return;
  const builder = query.select('id').eq('id', id).eq('userId', userId);
  const result = typeof builder.maybeSingle === 'function'
    ? await builder.maybeSingle()
    : await builder.single();

  if (result?.error || !result?.data) {
    const err = new Error(`${label} not found`);
    err.code = 'FOREIGN_KEY_NOT_FOUND';
    err.status = 404;
    throw err;
  }
};

/**
 * Check if string is a valid IANA timezone identifier
 */
const isValidTimezone = (tz) => {
  if (typeof tz !== 'string' || !tz.trim()) return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz.trim() });
    return true;
  } catch {
    return false;
  }
};

module.exports = {
  parsePagination,
  getDateKeyInTimezone,
  escapeLikePattern,
  assertOwnedRecord,
  isValidTimezone,
};
