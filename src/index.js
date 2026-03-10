'use strict';

require('dotenv').config();

const http = require('http');
const { Server } = require('socket.io');

const createApp = require('./app');
const config = require('./config');
const logger = require('./utils/logger');
const SocketHandler = require('./socket/socketHandler');

// ─── Initialise Express + HTTP Server ─────────────────────────────────────────

const app = createApp();
const server = http.createServer(app);

// ─── Initialise Socket.IO ─────────────────────────────────────────────────────

const io = new Server(server, {
  cors: {
    origin: config.security.corsOrigins,
    methods: ['GET', 'POST'],
  },
  transports: ['websocket', 'polling'],
});

// Attach socket handler (bridges WhatsApp events → connected clients)
new SocketHandler(io);

// ─── Start Listening ──────────────────────────────────────────────────────────

const { port, env } = config.server;

server.listen(port, () => {
  logger.info(`🚀 WhatsApp Backend running`, {
    port,
    env,
    pid: process.pid,
  });
  logger.info(`📡 REST API: http://localhost:${port}/api`);
  logger.info(`🔌 Socket.IO: ws://localhost:${port}`);
  logger.info(`❤️  Health:   http://localhost:${port}/health`);
});

// ─── Graceful Shutdown ────────────────────────────────────────────────────────

function gracefulShutdown(signal) {
  logger.info(`Received ${signal} — starting graceful shutdown...`);

  server.close((err) => {
    if (err) {
      logger.error('Error during server close', { error: err.message });
      process.exit(1);
    }
    logger.info('HTTP server closed. Exiting.');
    process.exit(0);
  });

  // Force exit after 10 seconds if server hasn't closed
  setTimeout(() => {
    logger.warn('Forced shutdown after timeout');
    process.exit(1);
  }, 10_000);
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// ─── Unhandled Rejection / Exception Guards ──────────────────────────────────

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Promise Rejection', {
    reason: reason?.message || reason,
    stack: reason?.stack,
  });
});

process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception — shutting down', {
    error: err.message,
    stack: err.stack,
  });
  process.exit(1);
});

module.exports = server; // for testing
