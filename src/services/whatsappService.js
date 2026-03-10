'use strict';

const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode');
const { EventEmitter } = require('events');
const config = require('../config');
const logger = require('../utils/logger');

/**
 * WhatsAppService
 * Manages the WhatsApp Web client lifecycle:
 *   - QR code generation & emission
 *   - Session persistence via LocalAuth
 *   - Auto-reconnection with exponential backoff
 *   - Ready/authenticated state tracking
 */
class WhatsAppService extends EventEmitter {
  constructor() {
    super();
    this.client = null;
    this.isReady = false;
    this.isAuthenticated = false;
    this.retryCount = 0;
    this.retryTimer = null;
    this.lastQr = null;
    this.clientInfo = null;
    this._initClient();
  }

  // ─── Client Initialisation ──────────────────────────────────────────────────

  _initClient() {
    logger.info('Initialising WhatsApp client...');

    this.client = new Client({
      authStrategy: new LocalAuth({
        dataPath: config.session.dir,
        clientId: 'wa-backend-session',
      }),
      puppeteer: {
        headless: config.whatsapp.headless,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--no-first-run',
          '--no-zygote',
          '--disable-gpu',
          '--single-process',
        ],
      },
    });

    this._bindEvents();
    this.client.initialize().catch((err) => {
      logger.error('Client initialisation error', { error: err.message });
      this._scheduleReconnect();
    });
  }

  // ─── Event Binding ──────────────────────────────────────────────────────────

  _bindEvents() {
    // QR code received — convert to data URL and emit
    this.client.on('qr', async (qr) => {
      logger.info('QR code received — awaiting scan');
      try {
        const qrDataUrl = await qrcode.toDataURL(qr);
        this.lastQr = qrDataUrl;
        this.emit('qr', qrDataUrl);
      } catch (err) {
        logger.error('Failed to generate QR data URL', { error: err.message });
      }
    });

    // Loading screen
    this.client.on('loading_screen', (percent, message) => {
      logger.info('Loading WhatsApp', { percent, message });
      this.emit('loading', { percent, message });
    });

    // Authenticated (session restored or QR scanned)
    this.client.on('authenticated', (session) => {
      logger.info('WhatsApp client authenticated');
      this.isAuthenticated = true;
      this.lastQr = null;
      this.emit('authenticated');
    });

    // Auth failure
    this.client.on('auth_failure', (msg) => {
      logger.error('WhatsApp authentication failure', { msg });
      this.isAuthenticated = false;
      this.isReady = false;
      this.emit('auth_failure', msg);
      this._scheduleReconnect();
    });

    // Client ready
    this.client.on('ready', () => {
      this.isReady = true;
      this.retryCount = 0;
      this.clientInfo = this.client.info;
      logger.info('WhatsApp client ready', {
        phone: this.clientInfo?.wid?.user,
        name: this.clientInfo?.pushname,
      });
      this.emit('ready', this.clientInfo);
    });

    // Disconnected
    this.client.on('disconnected', (reason) => {
      logger.warn('WhatsApp client disconnected', { reason });
      this.isReady = false;
      this.isAuthenticated = false;
      this.emit('disconnected', reason);
      this._scheduleReconnect();
    });

    // Message received (optional — useful for webhooks/future extension)
    this.client.on('message', (msg) => {
      logger.debug('Incoming message', { from: msg.from, type: msg.type });
      this.emit('message_received', msg);
    });
  }

  // ─── Reconnect Logic ────────────────────────────────────────────────────────

  _scheduleReconnect() {
    if (this.retryCount >= config.whatsapp.reconnectMaxRetries) {
      logger.error('Max reconnect retries reached — giving up', {
        retries: this.retryCount,
      });
      this.emit('max_retries_reached');
      return;
    }

    const delay =
      config.whatsapp.reconnectDelayMs * Math.pow(2, this.retryCount); // exponential backoff
    this.retryCount += 1;

    logger.info(`Scheduling reconnect attempt ${this.retryCount}`, {
      delayMs: delay,
    });

    clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => {
      this._destroyAndReinit();
    }, delay);
  }

  async _destroyAndReinit() {
    logger.info('Destroying client before reinitialisation...');
    try {
      if (this.client) {
        await this.client.destroy();
      }
    } catch (err) {
      logger.warn('Error destroying client', { error: err.message });
    }
    this._initClient();
  }

  // ─── Public API ─────────────────────────────────────────────────────────────

  /**
   * Send a WhatsApp message.
   * @param {string} to   - Phone number in international format (e.g. 14155550100)
   * @param {string} body - Message text
   * @returns {Promise<object>} WhatsApp message object
   */
  async sendMessage(to, body) {
    if (!this.isReady) {
      throw new Error('WhatsApp client is not ready');
    }

    // Normalise number → chatId format
    const chatId = this._normaliseChatId(to);
    logger.info('Sending message', { to: chatId });

    const message = await this.client.sendMessage(chatId, body);

    logger.info('Message sent successfully', {
      to: chatId,
      messageId: message.id?.id,
    });

    return {
      messageId: message.id?.id,
      to: chatId,
      timestamp: message.timestamp,
      status: 'sent',
    };
  }

  /**
   * Validate that a number exists on WhatsApp.
   * @param {string} number
   * @returns {Promise<boolean>}
   */
  async isRegistered(number) {
    if (!this.isReady) {
      throw new Error('WhatsApp client is not ready');
    }
    const chatId = this._normaliseChatId(number);
    return await this.client.isRegisteredUser(chatId);
  }

  /**
   * Normalise a phone number string to WhatsApp chatId format.
   * Strips non-digits and appends @c.us
   */
  _normaliseChatId(number) {
    const digits = number.replace(/\D/g, '');
    return `${digits}@c.us`;
  }

  getStatus() {
    return {
      isReady: this.isReady,
      isAuthenticated: this.isAuthenticated,
      retryCount: this.retryCount,
      phone: this.clientInfo?.wid?.user || null,
      pushName: this.clientInfo?.pushname || null,
      hasQr: !!this.lastQr,
    };
  }
}

// Export singleton
module.exports = new WhatsAppService();
