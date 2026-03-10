'use strict';

const { Router } = require('express');
const statusController = require('../controllers/statusController');

const router = Router();

/**
 * @route  GET /api/status
 * @desc   Get WhatsApp connection status and queue statistics
 * @access Public
 */
router.get('/', statusController.getStatus);

module.exports = router;
