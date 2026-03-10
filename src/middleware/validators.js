'use strict';

const { body } = require('express-validator');

/**
 * Validation rules for POST /api/messages/send
 */
const sendMessageValidation = [
  body('to')
    .exists({ checkFalsy: true })
    .withMessage('Recipient phone number is required')
    .isString()
    .withMessage('Phone number must be a string')
    .matches(/^\+?[1-9]\d{6,14}$/)
    .withMessage(
      'Phone number must be in international format (e.g. +14155550100 or 14155550100)'
    )
    .trim(),

  body('message')
    .exists({ checkFalsy: true })
    .withMessage('Message body is required')
    .isString()
    .withMessage('Message must be a string')
    .isLength({ min: 1, max: 4096 })
    .withMessage('Message must be between 1 and 4096 characters')
    .trim(),

  body('priority')
    .optional()
    .isInt({ min: 0, max: 10 })
    .withMessage('Priority must be an integer between 0 and 10'),
];

module.exports = { sendMessageValidation };
