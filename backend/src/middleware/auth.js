const { verifyToken, extractToken } = require('../utils/jwtUtils');
const supabase = require('../services/supabaseClient');

/**
 * Normalize joined Supabase user_profiles relation into user.profile
 */
const normalizeUserProfile = (user) => {
  if (!user) return user;
  if (user.user_profiles !== undefined) {
    const rel = user.user_profiles;
    if (user.profile === undefined) {
      user.profile = Array.isArray(rel) ? rel[0] || null : rel || null;
    }
    delete user.user_profiles;
  }
  return user;
};

/**
 * Authenticate user from JWT token
 */
exports.authenticate = async (req, res, next) => {
  const token = extractToken(req.headers.authorization);

  if (!token) {
    return res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'No authentication token provided'
      }
    });
  }

  let decoded;
  try {
    decoded = verifyToken(token);
  } catch {
    return res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Invalid authentication token'
      }
    });
  }

  try {
    const { data: user, error } = await supabase
      .from('users')
      .select('*, user_profiles(*)')
      .eq('id', decoded.userId)
      .single();

    if (error && error.code !== 'PGRST116') {
      return next(error);
    }

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'User not found or inactive'
        }
      });
    }

    req.user = normalizeUserProfile(user);
    return next();
  } catch (err) {
    return next(err);
  }
};

/**
 * Optional authentication - doesn't fail if no token
 */
exports.optionalAuth = async (req, res, next) => {
  try {
    const token = extractToken(req.headers.authorization);

    if (token) {
      const decoded = verifyToken(token);
      const { data: user, error } = await supabase
        .from('users')
        .select('*, user_profiles(*)')
        .eq('id', decoded.userId)
        .single();

      if (!error && user && user.isActive) {
        req.user = normalizeUserProfile(user);
      }
    }
  } catch {
    // Silently ignore auth errors for optional auth
  }

  next();
};
