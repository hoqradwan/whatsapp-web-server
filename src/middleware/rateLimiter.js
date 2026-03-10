'use strict';

const rateLimit = require('express-rate-limit');
const { StatusCodes } = require('http-status-codes');
const config = require('../config');
const logger = require('../utils/logger');

/**
 * Default API rate limiter.
 * Applied globally to all /api/* routes.
 */
const apiLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.maxRequests,
  standardHeaders: true,   // Return rate limit info in RateLimit-* headers
  legacyHeaders: false,
  message: {
    success: false,
    error: `Too many requests. Maximum ${config.rateLimit.maxRequests} requests per ${
      config.rateLimit.windowMs / 1000
    }s allowed.`,
  },
  handler(req, res, next, options) {
    logger.warn('Rate limit exceeded', {
      ip: req.ip,
      path: req.path,
      limit: options.max,
    });
    res.status(StatusCodes.TOO_MANY_REQUESTS).json(options.message);
  },
});

/**
 * Stricter limiter for the send endpoint.
 * 10 messages per minute per IP by default.
 */
const sendLimiter = rateLimit({
  windowMs: 60_000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'Too many send requests. Maximum 10 per minute allowed.',
  },
  handler(req, res, next, options) {
    logger.warn('Send rate limit exceeded', { ip: req.ip });
    res.status(StatusCodes.TOO_MANY_REQUESTS).json(options.message);
  },
});

module.exports = { apiLimiter, sendLimiter };
