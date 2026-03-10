'use strict';

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const morgan = require('morgan');
const path = require('path');
const { StatusCodes } = require('http-status-codes');

const config = require('./config');
const logger = require('./utils/logger');
const { apiLimiter } = require('./middleware/rateLimiter');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const statusController = require('./controllers/statusController');

// Routes
const messageRoutes = require('./routes/messageRoutes');
const statusRoutes = require('./routes/statusRoutes');

function createApp() {
  const app = express();

  // ─── Security ──────────────────────────────────────────────────────────────
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(
    cors({
      origin: config.security.corsOrigins,
      methods: ['GET', 'POST', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key', 'X-Request-ID'],
    })
  );

  // ─── Performance ───────────────────────────────────────────────────────────
  app.use(compression());

  // ─── Body Parsing ──────────────────────────────────────────────────────────
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

    // ─── Static Demo Dashboard
  app.use(express.static(path.join(__dirname, '..', 'public')));

  // ─── HTTP Request Logging ──────────────────────────────────────────────────
  app.use(
    morgan('combined', {
      stream: { write: (msg) => logger.http(msg.trim()) },
      skip: (req) => req.path === '/health', // skip health check noise
    })
  );

  // ─── Trust Proxy (for rate limiting behind reverse proxies) ───────────────
  app.set('trust proxy', 1);

  // ─── Health Check (no rate limit, no auth) ────────────────────────────────
  app.get('/health', statusController.healthCheck);

  // ─── API Routes ───────────────────────────────────────────────────────────
  app.use('/api', apiLimiter);
  app.use('/api/status', statusRoutes);
  app.use('/api/messages', messageRoutes);

  // ─── API Root Info ────────────────────────────────────────────────────────
  app.get('/api', (req, res) => {
    res.status(StatusCodes.OK).json({
      name: 'WhatsApp Web API',
      version: '1.0.0',
      endpoints: {
        health: 'GET /health',
        status: 'GET /api/status',
        sendMessage: 'POST /api/messages/send',
        queueStats: 'GET /api/messages/queue/stats',
      },
    });
  });

  // ─── Error Handling ───────────────────────────────────────────────────────
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
