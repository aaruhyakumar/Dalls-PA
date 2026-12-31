const { body, validationResult } = require('express-validator');

/**
 * Validation middleware for handling validation errors
 */
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const list = errors.array();
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: list[0]?.msg || 'Validation failed',
        details: list
      }
    });
  }
  next();
};

const emptyToNull = (value) => (value === '' ? null : value);

/**
 * Common validators
 */
const validators = {
  // Task validators
  taskStatus: body('status')
    .optional()
    .isIn(['inbox', 'scheduled', 'in-progress', 'completed', 'cancelled', 'snoozed', 'skipped'])
    .withMessage('Invalid task status'),

  taskPriority: body('priority')
    .optional()
    .customSanitizer((v) => (typeof v === 'string' ? v.toLowerCase().trim() : v))
    .isIn(['low', 'medium', 'high', 'urgent'])
    .withMessage('Invalid priority'),

  durationMinutes: body('durationMinutes')
    .optional({ values: 'null' })
    .isInt({ min: 0 })
    .withMessage('Duration must be a positive number'),

  isoDate: (field) => [
    body(field).customSanitizer(emptyToNull),
    body(field)
      .optional({ values: 'null' })
      .isISO8601()
      .withMessage(`${field} must be a valid ISO 8601 date`)
  ],

  scheduledTime: [
    body('scheduledTime').customSanitizer(emptyToNull),
    body('scheduledTime')
      .optional({ values: 'null' })
      .matches(/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/)
      .withMessage('scheduledTime must be in HH:MM format')
  ],

  // Habit validators
  habitFrequency: body('frequency')
    .optional()
    .isIn(['daily', 'weekly', 'weekdays', 'custom'])
    .withMessage('Invalid frequency'),

  // Goal validators
  goalStatus: body('status')
    .optional()
    .isIn(['active', 'completed', 'paused', 'cancelled'])
    .withMessage('Invalid goal status'),

  goalType: body('goalType')
    .optional()
    .isIn(['outcome', 'process', 'habit'])
    .withMessage('Invalid goal type'),

  progressCurrent: body('progressCurrent')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Progress current must be a non-negative integer'),

  progressTarget: body('progressTarget')
    .optional({ values: 'null' })
    .isInt({ min: 0 })
    .withMessage('Progress target must be a non-negative integer'),

  // Project validators
  projectStatus: body('status')
    .optional()
    .isIn(['active', 'completed', 'paused', 'cancelled'])
    .withMessage('Invalid project status')
};

/**
 * Validation chains for different endpoints
 */
const validationChains = {
  createTask: [
    body('title').trim().notEmpty().withMessage('Task title is required'),
    validators.taskStatus,
    validators.taskPriority,
    validators.durationMinutes,
    validators.isoDate('scheduledDate'),
    validators.scheduledTime,
    validators.isoDate('deadline'),
    body('sortOrder').optional().isInt().withMessage('Sort order must be an integer'),
    handleValidationErrors
  ],

  updateTask: [
    validators.taskStatus,
    validators.taskPriority,
    validators.durationMinutes,
    validators.isoDate('scheduledDate'),
    validators.scheduledTime,
    validators.isoDate('deadline'),
    body('title').optional().trim().notEmpty().withMessage('Title cannot be empty'),
    body('sortOrder').optional().isInt().withMessage('Sort order must be an integer'),
    handleValidationErrors
  ],

  snoozeTask: [
    validators.isoDate('snoozedUntil'),
    handleValidationErrors
  ],

  createHabit: [
    body('name').trim().notEmpty().withMessage('Habit name is required'),
    validators.habitFrequency,
    body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
    handleValidationErrors
  ],

  updateHabit: [
    validators.habitFrequency,
    body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
    body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
    handleValidationErrors
  ],

  logHabit: [
    validators.isoDate('completedAt'),
    body('skipped').optional().isBoolean().withMessage('skipped must be a boolean'),
    handleValidationErrors
  ],

  createGoal: [
    body('title').trim().notEmpty().withMessage('Goal title is required'),
    validators.goalStatus,
    validators.goalType,
    validators.progressCurrent,
    validators.progressTarget,
    validators.isoDate('targetDate'),
    handleValidationErrors
  ],

  updateGoal: [
    validators.goalStatus,
    validators.goalType,
    validators.progressCurrent,
    validators.progressTarget,
    validators.isoDate('targetDate'),
    body('title').optional().trim().notEmpty().withMessage('Title cannot be empty'),
    handleValidationErrors
  ],

  createProject: [
    body('name').trim().notEmpty().withMessage('Project name is required'),
    validators.projectStatus,
    validators.isoDate('deadline'),
    handleValidationErrors
  ],

  updateProject: [
    validators.projectStatus,
    validators.isoDate('deadline'),
    body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
    handleValidationErrors
  ],

  createArea: [
    body('name').trim().notEmpty().withMessage('Area name is required'),
    body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
    body('sortOrder').optional().isInt().withMessage('Sort order must be an integer'),
    handleValidationErrors
  ],

  updateArea: [
    body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
    body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
    body('sortOrder').optional().isInt().withMessage('Sort order must be an integer'),
    handleValidationErrors
  ],

  createFocusSession: [
    body('taskId').customSanitizer(emptyToNull).optional({ values: 'null' }).isString(),
    validators.isoDate('startedAt'),
    validators.isoDate('endedAt'),
    body('durationSeconds').optional().isInt({ min: 0 }).withMessage('durationSeconds must be >= 0'),
    body('completed').optional().isBoolean(),
    body('interrupted').optional().isBoolean(),
    body('note').optional({ values: 'null' }).isString().isLength({ max: 2000 }),
    handleValidationErrors
  ],

  updateFocusSession: [
    validators.isoDate('endedAt'),
    body('durationSeconds').optional().isInt({ min: 0 }).withMessage('durationSeconds must be >= 0'),
    body('completed').optional().isBoolean(),
    body('interrupted').optional().isBoolean(),
    body('note').optional({ values: 'null' }).isString().isLength({ max: 2000 }),
    handleValidationErrors
  ],

  upsertDailyLog: [
    validators.isoDate('logDate'),
    body('logType').optional().isIn(['morning', 'evening', 'review', 'weekly']).withMessage('Invalid logType'),
    body('mood').optional({ values: 'null' }).isInt({ min: 1, max: 5 }),
    body('energyLevel').optional({ values: 'null' }).isInt({ min: 1, max: 5 }),
    body('productivityRating').optional({ values: 'null' }).isInt({ min: 1, max: 5 }),
    body('notes').optional({ values: 'null' }).isString().isLength({ max: 5000 }),
    body('gratitude').optional({ values: 'null' }).isString().isLength({ max: 2000 }),
    body('tomorrowFocus').optional({ values: 'null' }).isString().isLength({ max: 2000 }),
    body('wins').optional({ values: 'null' }).isArray(),
    body('challenges').optional({ values: 'null' }).isArray(),
    handleValidationErrors
  ],

  createDecision: [
    body('title').isString().trim().notEmpty().withMessage('Decision title is required').isLength({ max: 300 }),
    body('description').optional({ values: 'null' }).isString().isLength({ max: 5000 }),
    body('decisionMade').optional({ values: 'null' }).isString().isLength({ max: 2000 }),
    validators.isoDate('decidedAt'),
    validators.isoDate('deadline'),
    body('status').optional().isIn(['pending', 'committed', 'confirmed', 'reversed', 'cancelled']),
    body('tags').optional().isArray(),
    handleValidationErrors
  ],

  updateDecision: [
    body('title').optional().isString().trim().notEmpty().withMessage('Title cannot be empty').isLength({ max: 300 }),
    body('description').optional({ values: 'null' }).isString().isLength({ max: 5000 }),
    body('decisionMade').optional({ values: 'null' }).isString().isLength({ max: 2000 }),
    validators.isoDate('decidedAt'),
    validators.isoDate('deadline'),
    body('status').optional().isIn(['pending', 'committed', 'confirmed', 'reversed', 'cancelled']),
    body('tags').optional().isArray(),
    handleValidationErrors
  ],

  createIdea: [
    body('title').isString().trim().notEmpty().withMessage('Idea title is required').isLength({ max: 300 }),
    body('projectId').customSanitizer(emptyToNull).optional({ values: 'null' }).isString(),
    body('description').optional({ values: 'null' }).isString().isLength({ max: 5000 }),
    body('category').optional({ values: 'null' }).isString().isLength({ max: 80 }),
    body('status').optional().isIn(['captured', 'active', 'in-progress', 'converted', 'completed', 'archived', 'promised', 'waiting', 'delegated']),
    body('tags').optional().isArray(),
    handleValidationErrors
  ],

  updateIdea: [
    body('title').optional().isString().trim().notEmpty().withMessage('Title cannot be empty').isLength({ max: 300 }),
    body('projectId').customSanitizer(emptyToNull).optional({ values: 'null' }).isString(),
    body('description').optional({ values: 'null' }).isString().isLength({ max: 5000 }),
    body('category').optional({ values: 'null' }).isString().isLength({ max: 80 }),
    body('status').optional().isIn(['captured', 'active', 'in-progress', 'converted', 'completed', 'archived', 'promised', 'waiting', 'delegated']),
    body('tags').optional().isArray(),
    handleValidationErrors
  ],

  createNotification: [
    body('title').isString().trim().notEmpty().withMessage('Notification title is required').isLength({ max: 300 }),
    body('type').optional().isString().isLength({ max: 60 }),
    body('message').optional({ values: 'null' }).isString().isLength({ max: 2000 }),
    body('actionUrl')
      .optional({ values: 'null' })
      .isString()
      .isLength({ max: 500 })
      .matches(/^(https?:\/\/|\/)/i)
      .withMessage('actionUrl must be a relative path or http(s) URL'),
    validators.isoDate('scheduledFor'),
    handleValidationErrors
  ],

  createExpense: [
    body('title').isString().trim().notEmpty().withMessage('Expense title is required').isLength({ max: 200 }),
    body('amount').isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
    body('category').optional().isIn(['food', 'transport', 'shopping', 'health', 'education', 'entertainment', 'bills', 'other']),
    body('date').optional({ values: 'falsy' }).matches(/^\d{4}-\d{2}-\d{2}/).withMessage('date must be YYYY-MM-DD'),
    body('note').optional({ values: 'null' }).isString().isLength({ max: 1000 }),
    handleValidationErrors
  ],

  updateExpense: [
    body('title').optional().isString().trim().notEmpty().withMessage('Title cannot be empty').isLength({ max: 200 }),
    body('amount').optional().isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
    body('category').optional().isIn(['food', 'transport', 'shopping', 'health', 'education', 'entertainment', 'bills', 'other']),
    body('date').optional({ values: 'falsy' }).matches(/^\d{4}-\d{2}-\d{2}/).withMessage('date must be YYYY-MM-DD'),
    body('note').optional({ values: 'null' }).isString().isLength({ max: 1000 }),
    handleValidationErrors
  ]
};

module.exports = {
  handleValidationErrors,
  validators,
  validationChains
};
