const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

if (!JWT_SECRET) {
  throw new Error('JWT_SECRET must be configured');
}

if (
  process.env.NODE_ENV === 'production' &&
  (JWT_SECRET.length < 32 || JWT_SECRET.startsWith('replace-with-'))
) {
  throw new Error('JWT_SECRET must be a unique, random value of at least 32 characters in production');
}

/**
 * Generate JWT token
 */
exports.generateToken = (userId) => {
  return jwt.sign({ userId }, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN
  });
};

/**
 * Verify JWT token
 */
exports.verifyToken = (token) => {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (error) {
    throw new Error('Invalid or expired token');
  }
};

/**
 * Extract token from header
 */
exports.extractToken = (authHeader) => {
  if (!authHeader) return null;
  
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') return null;
  
  return parts[1];
};

/**
 * Decode token (without verification)
 */
exports.decodeToken = (token) => {
  return jwt.decode(token);
};
