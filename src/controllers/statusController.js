'use strict';

const { StatusCodes } = require('http-status-codes');
const whatsappService = require('../services/whatsappService');
const messageQueueService = require('../services/messageQueueService');
const logger = require('../utils/logger');

const statusController = {
  /**
   * GET /api/status
   * Returns WhatsApp client status and queue stats.
   */
  async getStatus(req, res, next) {
    try {
      const waStatus = whatsappService.getStatus();
      const queueStats = messageQueueService.getStats();

      const httpStatus = waStatus.isReady
        ? StatusCodes.OK
        : StatusCodes.SERVICE_UNAVAILABLE;

      return res.status(httpStatus).json({
        success: true,
        data: {
          whatsapp: waStatus,
          queue: queueStats,
          server: {
            uptime: process.uptime(),
            memoryMB: Math.round(process.memoryUsage().rss / 1024 / 1024),
            nodeVersion: process.version,
            timestamp: new Date().toISOString(),
          },
        },
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * GET /health
   * Lightweight health check for load balancers / orchestrators.
   */
  healthCheck(req, res) {
    res.status(StatusCodes.OK).json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    });
  },
};

module.exports = statusController;
