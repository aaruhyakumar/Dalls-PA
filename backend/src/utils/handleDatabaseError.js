/**
 * Handle database constraint errors and map them to appropriate HTTP status codes
 */
function handleDatabaseError(error) {
  const safeError = error || {};
  const errorCode = safeError.code || safeError.error?.code;
  const errorMessage = safeError.message || safeError.error?.message || 'Database error';

  // Unique constraint violation (23505)
  if (errorCode === '23505' || errorMessage.includes('duplicate key') || errorMessage.includes('unique constraint')) {
    const err = new Error('A record with this value already exists');
    err.code = 'DUPLICATE_RECORD';
    err.status = 409;
    return err;
  }

  // Foreign key violation (23503)
  if (errorCode === '23503' || errorMessage.includes('foreign key') || errorMessage.includes('violates foreign key constraint')) {
    const err = new Error('Referenced record does not exist');
    err.code = 'FOREIGN_KEY_VIOLATION';
    err.status = 404;
    return err;
  }

  // PostgREST single row not found (PGRST116)
  if (errorCode === 'PGRST116') {
    const err = new Error('Record not found');
    err.code = 'NOT_FOUND';
    err.status = 404;
    return err;
  }

  // Invalid input syntax / datetime / numeric out of range
  if (errorCode === '22P02' || errorCode === '22007' || errorCode === '22003') {
    const err = new Error('Invalid input value format');
    err.code = 'INVALID_VALUE';
    err.status = 400;
    return err;
  }

  // Check constraint violation (23514)
  if (errorCode === '23514' || errorMessage.includes('check constraint') || errorMessage.includes('violates check constraint')) {
    const err = new Error('Invalid value for field');
    err.code = 'INVALID_VALUE';
    err.status = 400;
    return err;
  }

  // Not null violation (23502)
  if (errorCode === '23502' || errorMessage.includes('null value') || errorMessage.includes('violates not-null constraint')) {
    const err = new Error('Required field is missing');
    err.code = 'MISSING_REQUIRED_FIELD';
    err.status = 400;
    return err;
  }

  // Default: return as 500 Internal Server Error
  const err = new Error(errorMessage);
  err.code = errorCode || 'DATABASE_ERROR';
  err.status = 500;
  return err;
}

module.exports = handleDatabaseError;
