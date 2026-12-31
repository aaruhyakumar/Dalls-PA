require('dotenv').config();
require('express-async-errors');
const app = require('./app');

const PORT = Number(process.env.PORT) || 5050;
const HOST = process.env.HOST || '0.0.0.0';

const server = app.listen(PORT, HOST, () => {
  console.log(`\n🚀 DALLS Backend Server`);
  console.log(`📍 Running on http://localhost:${PORT}`);
  console.log(`🔗 API: http://localhost:${PORT}/api/v1`);
  console.log(`📝 Environment: ${process.env.NODE_ENV || 'development'}\n`);
});

const shutdown = (signal) => {
  console.log(`\n${signal} received. Closing DALLS server gracefully...`);
  server.close(() => {
    console.log('Server closed.');
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', (err) => {
  console.error('❌ Unhandled Rejection:', err);
  process.exit(1);
});

process.on('uncaughtException', (err) => {
  console.error('❌ Uncaught Exception:', err);
  process.exit(1);
});

module.exports = server;
