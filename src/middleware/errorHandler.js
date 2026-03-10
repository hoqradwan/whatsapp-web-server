'use strict';

const { StatusCodes } = require('http-status-codes');
const logger = require('../utils/logger');

/**
 * 404 Not Found handler — placed after all routes.
 */
function notFoundHandler(req, res) {
  res.status(StatusCodes.NOT_FOUND).json({
    success: false,
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

/**
 * Centralised error handler — receives errors from next(err) calls.
 * Maps known error types to appropriate HTTP status codes.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  logger.error('Unhandled error', {
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
    ip: req.ip,
  });

  // PQueue timeout
  if (err.name === 'TimeoutError' || err.message?.includes('timed out')) {
    return res.status(StatusCodes.GATEWAY_TIMEOUT).json({
      success: false,
      error: 'Message send timed out. The queue may be overloaded.',
    });
  }

  // WhatsApp not ready
  if (err.message?.includes('not ready') || err.message?.includes('not authenticated')) {
    return res.status(StatusCodes.SERVICE_UNAVAILABLE).json({
      success: false,
      error: err.message,
    });
  }

  // Validation / bad request
  if (err.status === 400 || err.name === 'ValidationError') {
    return res.status(StatusCodes.BAD_REQUEST).json({
      success: false,
      error: err.message,
    });
  }

  // Default — 500 Internal Server Error
  const isDev = process.env.NODE_ENV !== 'production';
  return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
    success: false,
    error: isDev ? err.message : 'An internal server error occurred',
    ...(isDev && { stack: err.stack }),
  });
}

module.exports = { notFoundHandler, errorHandler };
