'use strict';

const { validationResult } = require('express-validator');
const { StatusCodes } = require('http-status-codes');
const { v4: uuidv4 } = require('uuid');
const messageQueueService = require('../services/messageQueueService');
const whatsappService = require('../services/whatsappService');
const logger = require('../utils/logger');

/**
 * MessageController
 * Handles HTTP request lifecycle for message operations.
 */
const messageController = {
  /**
   * POST /api/messages/send
   * Validates request, enqueues send job, returns job result.
   */
  async sendMessage(req, res, next) {
    try {
      // Validate input
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(StatusCodes.UNPROCESSABLE_ENTITY).json({
          success: false,
          error: 'Validation failed',
          details: errors.array(),
        });
      }

      const { to, message, priority } = req.body;
      const requestId = req.headers['x-request-id'] || uuidv4();

      logger.info('Received send message request', { requestId, to });

      // Guard: WhatsApp must be ready
      if (!whatsappService.isReady) {
        return res.status(StatusCodes.SERVICE_UNAVAILABLE).json({
          success: false,
          error: 'WhatsApp client is not ready. Please authenticate first.',
          status: whatsappService.getStatus(),
        });
      }

      // Optionally verify number is on WhatsApp
      // (can be disabled for performance in high-throughput scenarios)
      if (req.query.verify === 'true') {
        const registered = await whatsappService.isRegistered(to);
        if (!registered) {
          return res.status(StatusCodes.BAD_REQUEST).json({
            success: false,
            error: `Number ${to} is not registered on WhatsApp`,
          });
        }
      }

      // Enqueue and await result
      const result = await messageQueueService.enqueue(to, message, {
        jobId: requestId,
        priority: priority || 0,
      });

      logger.info('Send message request fulfilled', { requestId, result });

      return res.status(StatusCodes.OK).json({
        success: true,
        data: result,
        requestId,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * GET /api/messages/queue/stats
   * Returns current queue statistics.
   */
  async getQueueStats(req, res, next) {
    try {
      const stats = messageQueueService.getStats();
      return res.status(StatusCodes.OK).json({
        success: true,
        data: stats,
      });
    } catch (err) {
      next(err);
    }
  },
};

module.exports = messageController;
