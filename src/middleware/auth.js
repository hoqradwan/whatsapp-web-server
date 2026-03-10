'use strict';

const { StatusCodes } = require('http-status-codes');
const config = require('../config');
const logger = require('../utils/logger');

/**
 * API Key authentication middleware.
 * Reads the key from the Authorization header (Bearer) or X-API-Key header.
 *
 * If API_KEY is not set in env, auth is skipped (useful for local dev).
 */
function apiKeyAuth(req, res, next) {
  // Skip auth if no key configured (development convenience)
  if (!config.security.apiKey) {
    return next();
  }

  const authHeader = req.headers['authorization'] || '';
  const headerKey = req.headers['x-api-key'] || '';

  let providedKey = headerKey;
  if (!providedKey && authHeader.startsWith('Bearer ')) {
    providedKey = authHeader.slice(7);
  }

  if (!providedKey) {
    logger.warn('Auth: missing API key', { ip: req.ip, path: req.path });
    return res.status(StatusCodes.UNAUTHORIZED).json({
      success: false,
      error: 'Missing API key. Provide via X-API-Key header or Authorization: Bearer <key>',
    });
  }

  if (providedKey !== config.security.apiKey) {
    logger.warn('Auth: invalid API key', { ip: req.ip, path: req.path });
    return res.status(StatusCodes.FORBIDDEN).json({
      success: false,
      error: 'Invalid API key',
    });
  }

  next();
}

module.exports = { apiKeyAuth };
