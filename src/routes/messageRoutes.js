'use strict';

const { Router } = require('express');
const messageController = require('../controllers/messageController');
const { sendMessageValidation } = require('../middleware/validators');
const { sendLimiter } = require('../middleware/rateLimiter');
const { apiKeyAuth } = require('../middleware/auth');

const router = Router();

/**
 * @route  POST /api/messages/send
 * @desc   Send a WhatsApp message to a target phone number
 * @access Protected (API key)
 *
 * Body:
 *   to       {string}  Recipient in international format (e.g. +14155550100)
 *   message  {string}  Text body (1–4096 chars)
 *   priority {number}  Optional queue priority (0–10, higher = sooner)
 *
 * Query:
 *   verify   {string}  If "true", checks number is registered on WhatsApp first
 */
router.post(
  '/send',
  apiKeyAuth,
  sendLimiter,
  sendMessageValidation,
  messageController.sendMessage
);

/**
 * @route  GET /api/messages/queue/stats
 * @desc   Return message queue statistics
 * @access Protected (API key)
 */
router.get('/queue/stats', apiKeyAuth, messageController.getQueueStats);

module.exports = router;
