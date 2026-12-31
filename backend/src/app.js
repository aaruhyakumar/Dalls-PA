require('express-async-errors');

const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/authRoutes');
const taskRoutes = require('./routes/taskRoutes');
const areaRoutes = require('./routes/areaRoutes');
const projectRoutes = require('./routes/projectRoutes');
const goalsRoutes = require('./routes/goalsRoutes');
const habitsRoutes = require('./routes/habitsRoutes');
const aiRoutes = require('./routes/aiRoutes');
const expenseRoutes = require('./routes/expenseRoutes');
const {
  focusRouter,
  dailyLogsRouter,
  decisionsRouter,
  ideasRouter,
  notificationsRouter,
  statsRouter,
} = require('./routes/workspaceRoutes');
const {
  helmetConfig,
  globalLimiter,
  xssProtection,
  secureAuthHeaders
} = require('./middleware/security');

const app = express();
if (process.env.TRUST_PROXY === '1' || process.env.TRUST_PROXY === 'true') {
  app.set('trust proxy', 1);
}
const localOrigins = [
  'http://localhost:5173',
  'http://localhost:3000',
  'http://localhost',
  'https://localhost',
  'capacitor://localhost'
];
const allowedOrigins = (
  process.env.CORS_ORIGINS ||
  (process.env.NODE_ENV === 'production' ? '' : localOrigins.join(','))
).split(',').map((origin) => origin.trim()).filter(Boolean);

if (process.env.NODE_ENV === 'production' && allowedOrigins.length === 0) {
  throw new Error('CORS_ORIGINS must be configured in production');
}

// ============================================
// SECURITY MIDDLEWARE
// ============================================

// Helmet - Security Headers
app.use(helmetConfig);

// Global Rate Limiting
app.use(globalLimiter);

// XSS Protection
app.use(xssProtection);

// ============================================
// MIDDLEWARE
// ============================================

// Allow larger base64 audio payload ONLY for Whisper transcription
app.use('/api/v1/ai/transcribe', express.json({ limit: '8mb' }));

// Body Parser with 100kb limit for all other JSON payloads
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

// CORS (includes Capacitor Android https://localhost origin)
app.use(cors({
  origin: (origin, callback) => callback(null, !origin || allowedOrigins.includes(origin)),
  optionsSuccessStatus: 200,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token']
}));

// ============================================
// ROUTES
// ============================================

// Health check
app.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Server is running',
    timestamp: new Date().toISOString()
  });
});

// API Routes
// Auth routes with secure headers (authLimiter applied inside authRoutes to login/register)
app.use('/api/v1/auth', secureAuthHeaders, authRoutes);
app.use('/api/v1/tasks', taskRoutes);
app.use('/api/v1/areas', areaRoutes);
app.use('/api/v1/projects', projectRoutes);
app.use('/api/v1/goals', goalsRoutes);
app.use('/api/v1/habits', habitsRoutes);
app.use('/api/v1/ai', aiRoutes);
app.use('/api/v1/focus-sessions', focusRouter);
app.use('/api/v1/daily-logs', dailyLogsRouter);
app.use('/api/v1/decisions', decisionsRouter);
app.use('/api/v1/ideas', ideasRouter);
app.use('/api/v1/notifications', notificationsRouter);
app.use('/api/v1/stats', statsRouter);
app.use('/api/v1/expenses', expenseRoutes);

// ============================================
// ERROR HANDLING
// ============================================

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.path} not found`
    }
  });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('❌ Error:', err);

  const status = err.status || 500;
  const isProd = process.env.NODE_ENV === 'production';
  const message = status >= 500 && isProd ? 'Internal Server Error' : (err.message || 'Internal Server Error');

  res.status(status).json({
    success: false,
    error: {
      code: err.code || 'INTERNAL_ERROR',
      message,
      ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    }
  });
});

module.exports = app;
