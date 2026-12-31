const { body, validationResult } = require('express-validator');
const authService = require('../services/authService');
const { isValidTimezone } = require('../utils/ownership');

const handleValidation = (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_INPUT',
        message: errors.array()[0]?.msg || 'Validation failed',
        details: errors.array()
      }
    });
    return false;
  }
  return true;
};

const sendError = (res, error, fallbackCode) => {
  const status = error.status || 500;
  const isProd = process.env.NODE_ENV === 'production';
  const message = status >= 500 && isProd ? 'Internal Server Error' : error.message;
  res.status(status).json({
    success: false,
    error: {
      code: error.code || fallbackCode,
      message
    }
  });
};

/**
 * Register new user
 */
exports.register = [
  body('email')
    .isEmail()
    .normalizeEmail({ gmail_remove_dots: false, gmail_remove_subaddress: false })
    .withMessage('Valid email is required'),
  body('username')
    .trim()
    .isLength({ min: 3, max: 20 })
    .matches(/^[a-zA-Z0-9_-]+$/)
    .withMessage('Username must be 3-20 characters (letters, numbers, hyphens, underscores)'),
  body('password')
    .isLength({ min: 8, max: 128 })
    .matches(/[A-Z]/)
    .matches(/[a-z]/)
    .matches(/[0-9]/)
    .withMessage('Password must be 8-128 characters and include uppercase, lowercase, and a number'),
  body('fullName').optional().trim().isLength({ max: 100 }),
  body('timezone').optional().trim().custom((v) => !v || isValidTimezone(v)).withMessage('Invalid timezone'),

  async (req, res) => {
    if (!handleValidation(req, res)) return;
    try {
      const { email, username, password, fullName, timezone } = req.body;
      const result = await authService.registerUser({
        email,
        username,
        password,
        fullName,
        timezone
      });
      res.status(201).json({ success: true, data: result });
    } catch (error) {
      sendError(res, error, 'REGISTER_ERROR');
    }
  }
];

/**
 * Login user
 */
exports.login = [
  body('email')
    .isEmail()
    .normalizeEmail({ gmail_remove_dots: false, gmail_remove_subaddress: false })
    .withMessage('Valid email is required'),
  body('password').notEmpty().withMessage('Password is required'),

  async (req, res) => {
    if (!handleValidation(req, res)) return;
    try {
      const { email, password } = req.body;
      const result = await authService.loginUser(email, password);
      res.json({ success: true, data: result });
    } catch (error) {
      sendError(res, error, 'LOGIN_ERROR');
    }
  }
];

/**
 * Get current user
 */
exports.getCurrentUser = async (req, res) => {
  try {
    const user = req.user;
    const rel = user.user_profiles;
    const profile = user.profile ?? (Array.isArray(rel) ? rel[0] || null : rel || null);
    res.json({
      success: true,
      data: {
        user: authService.formatUser(user),
        profile
      }
    });
  } catch (error) {
    sendError(res, error, 'GET_USER_ERROR');
  }
};

/**
 * Update profile (supports fullName, username, timezone, avatarUrl)
 */
exports.updateProfile = [
  body('fullName').optional().trim().isLength({ max: 100 }),
  body('username')
    .optional()
    .trim()
    .isLength({ min: 3, max: 20 })
    .matches(/^[a-zA-Z0-9_-]+$/)
    .withMessage('Username must be 3-20 characters (letters, numbers, hyphens, underscores)'),
  body('timezone').optional().trim().custom((v) => !v || isValidTimezone(v)).withMessage('Invalid timezone'),
  body('avatarUrl')
    .customSanitizer((v) => (v === '' ? null : v))
    .optional({ values: 'falsy' })
    .isURL({ protocols: ['http', 'https'], require_protocol: true })
    .withMessage('avatarUrl must be a valid http/https URL'),

  async (req, res) => {
    if (!handleValidation(req, res)) return;
    try {
      const user = await authService.updateUserProfile(req.user.id, req.body);
      res.json({
        success: true,
        data: { user: authService.formatUser(user) }
      });
    } catch (error) {
      sendError(res, error, 'UPDATE_PROFILE_ERROR');
    }
  }
];

/**
 * Update settings
 */
exports.updateSettings = [
  body('dallsTone').optional().isIn([1, 2, 3]),
  body('theme').optional().isIn(['dark', 'light']),
  body('focusDuration').optional().isInt({ min: 300, max: 3600 }),
  body('dailyGoalTasks').optional().isInt({ min: 1, max: 20 }),
  body('notificationEnabled').optional().isBoolean(),
  body('soundEnabled').optional().isBoolean(),
  body('workHoursStart').optional().matches(/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/),
  body('workHoursEnd').optional().matches(/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/),
  body('areaStrictness').optional().isIn(['relaxed', 'balanced', 'strict']),
  body('replyLanguage').optional().isIn(['en', 'te', 'hi', 'auto']),

  async (req, res) => {
    if (!handleValidation(req, res)) return;
    try {
      const profile = await authService.updateUserSettings(req.user.id, req.body);
      res.json({ success: true, data: { profile } });
    } catch (error) {
      sendError(res, error, 'UPDATE_SETTINGS_ERROR');
    }
  }
];

/**
 * Change password for authenticated user
 */
exports.changePassword = [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  body('newPassword')
    .isLength({ min: 8, max: 128 })
    .matches(/[A-Z]/)
    .matches(/[a-z]/)
    .matches(/[0-9]/)
    .withMessage('New password must be 8-128 characters and include uppercase, lowercase, and a number'),

  async (req, res) => {
    if (!handleValidation(req, res)) return;
    try {
      const result = await authService.changePassword(
        req.user.id,
        req.body.currentPassword,
        req.body.newPassword
      );
      res.json({ success: true, data: result });
    } catch (error) {
      sendError(res, error, 'CHANGE_PASSWORD_ERROR');
    }
  }
];

/**
 * Logout user
 */
exports.logout = (req, res) => {
  res.json({
    success: true,
    message: 'Logged out successfully'
  });
};
