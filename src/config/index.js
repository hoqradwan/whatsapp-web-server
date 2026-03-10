'use strict';

require('dotenv').config();

const config = {
  server: {
    port: parseInt(process.env.PORT, 10) || 3000,
    env: process.env.NODE_ENV || 'development',
    apiBaseUrl: process.env.API_BASE_URL || 'http://localhost:3000',
  },

  security: {
    apiKey: process.env.API_KEY || '',
    corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:3000').split(','),
  },

  session: {
    dir: process.env.SESSION_DIR || './session',
    dataPath: process.env.SESSION_DATA_PATH || './session/session.json',
  },

  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 60_000,
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS, 10) || 30,
  },

  queue: {
    concurrency: parseInt(process.env.QUEUE_CONCURRENCY, 10) || 3,
    timeoutMs: parseInt(process.env.QUEUE_TIMEOUT_MS, 10) || 30_000,
  },

  logging: {
    level: process.env.LOG_LEVEL || 'info',
    dir: process.env.LOG_DIR || './logs',
    maxFiles: process.env.LOG_MAX_FILES || '14d',
    maxSize: process.env.LOG_MAX_SIZE || '20m',
  },

  whatsapp: {
    headless: process.env.WA_HEADLESS !== 'false',
    reconnectMaxRetries: parseInt(process.env.WA_RECONNECT_MAX_RETRIES, 10) || 5,
    reconnectDelayMs: parseInt(process.env.WA_RECONNECT_DELAY_MS, 10) || 5_000,
    timeoutMs: parseInt(process.env.WA_TIMEOUT_MS, 10) || 60_000,
  },
};

module.exports = config;
