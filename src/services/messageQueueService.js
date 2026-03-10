'use strict';

const PQueue = require('p-queue').default;
const { v4: uuidv4 } = require('uuid');
const config = require('../config');
const logger = require('../utils/logger');
const whatsappService = require('./whatsappService');

/**
 * MessageQueueService
 * Wraps all outgoing message sends in a PQueue to enforce concurrency limits.
 * Each job is tracked with a unique jobId for observability.
 */
class MessageQueueService {
  constructor() {
    this.queue = new PQueue({
      concurrency: config.queue.concurrency,
      timeout: config.queue.timeoutMs,
      throwOnTimeout: true,
    });

    this.stats = {
      sent: 0,
      failed: 0,
      queued: 0,
    };

    this._bindQueueEvents();
  }

  _bindQueueEvents() {
    this.queue.on('active', () => {
      logger.debug('Queue worker activated', {
        size: this.queue.size,
        pending: this.queue.pending,
      });
    });

    this.queue.on('idle', () => {
      logger.debug('Queue is idle — all jobs completed');
    });

    this.queue.on('error', (err) => {
      logger.error('Queue error', { error: err.message });
    });
  }

  /**
   * Enqueue a message send job.
   * @param {string} to      - Recipient phone number
   * @param {string} message - Message body
   * @param {object} [meta]  - Optional metadata (requestId, etc.)
   * @returns {Promise<object>} Result of the send operation
   */
  async enqueue(to, message, meta = {}) {
    const jobId = meta.jobId || uuidv4();
    this.stats.queued += 1;

    logger.info('Message enqueued', {
      jobId,
      to,
      queueSize: this.queue.size + 1,
    });

    try {
      const result = await this.queue.add(
        async () => {
          logger.info('Processing message job', { jobId, to });
          return await whatsappService.sendMessage(to, message);
        },
        { priority: meta.priority || 0 }
      );

      this.stats.sent += 1;
      logger.info('Message job completed', { jobId, result });
      return { jobId, ...result };
    } catch (err) {
      this.stats.failed += 1;
      logger.error('Message job failed', { jobId, to, error: err.message });
      throw err;
    }
  }

  getStats() {
    return {
      ...this.stats,
      currentSize: this.queue.size,
      pending: this.queue.pending,
      concurrency: this.queue.concurrency,
      isPaused: this.queue.isPaused,
    };
  }

  pause() {
    this.queue.pause();
    logger.info('Message queue paused');
  }

  resume() {
    this.queue.start();
    logger.info('Message queue resumed');
  }

  async clear() {
    this.queue.clear();
    logger.info('Message queue cleared');
  }
}

module.exports = new MessageQueueService();
