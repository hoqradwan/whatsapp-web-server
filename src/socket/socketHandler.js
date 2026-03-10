'use strict';

const logger = require('../utils/logger');
const whatsappService = require('../services/whatsappService');

/**
 * SocketHandler
 * Manages all Socket.IO connections and bridges WhatsApp service events
 * to connected clients in real-time.
 *
 * Events emitted to clients:
 *   whatsapp:qr           - QR code data URL for scanning
 *   whatsapp:authenticated - Auth success
 *   whatsapp:ready         - Client ready with phone info
 *   whatsapp:disconnected  - Client disconnected with reason
 *   whatsapp:loading       - Loading progress
 *   whatsapp:status        - Current status snapshot
 *   whatsapp:auth_failure  - Authentication failed
 */
class SocketHandler {
  constructor(io) {
    this.io = io;
    this._bindWhatsAppEvents();
    this._bindSocketEvents();
  }

  // ─── Bridge WhatsApp → Socket.IO ────────────────────────────────────────────

  _bindWhatsAppEvents() {
    whatsappService.on('qr', (qrDataUrl) => {
      logger.info('Broadcasting QR code to all clients');
      this.io.emit('whatsapp:qr', { qr: qrDataUrl, timestamp: Date.now() });
    });

    whatsappService.on('authenticated', () => {
      this.io.emit('whatsapp:authenticated', { timestamp: Date.now() });
    });

    whatsappService.on('ready', (clientInfo) => {
      this.io.emit('whatsapp:ready', {
        phone: clientInfo?.wid?.user,
        name: clientInfo?.pushname,
        timestamp: Date.now(),
      });
    });

    whatsappService.on('disconnected', (reason) => {
      this.io.emit('whatsapp:disconnected', { reason, timestamp: Date.now() });
    });

    whatsappService.on('loading', ({ percent, message }) => {
      this.io.emit('whatsapp:loading', { percent, message, timestamp: Date.now() });
    });

    whatsappService.on('auth_failure', (msg) => {
      this.io.emit('whatsapp:auth_failure', { message: msg, timestamp: Date.now() });
    });

    whatsappService.on('max_retries_reached', () => {
      this.io.emit('whatsapp:error', {
        message: 'Maximum reconnection retries reached. Manual restart required.',
        timestamp: Date.now(),
      });
    });
  }

  // ─── Per-client socket events ────────────────────────────────────────────────

  _bindSocketEvents() {
    this.io.on('connection', (socket) => {
      const clientIp = socket.handshake.address;
      logger.info('Socket client connected', { socketId: socket.id, ip: clientIp });

      // Immediately send current status to the newly connected client
      const status = whatsappService.getStatus();
      socket.emit('whatsapp:status', { ...status, timestamp: Date.now() });

      // If a QR is already pending, resend it to this specific client
      if (whatsappService.lastQr) {
        socket.emit('whatsapp:qr', {
          qr: whatsappService.lastQr,
          timestamp: Date.now(),
        });
      }

      // Client can request a status update on-demand
      socket.on('request:status', () => {
        const currentStatus = whatsappService.getStatus();
        socket.emit('whatsapp:status', { ...currentStatus, timestamp: Date.now() });
      });

      socket.on('disconnect', (reason) => {
        logger.info('Socket client disconnected', { socketId: socket.id, reason });
      });

      socket.on('error', (err) => {
        logger.error('Socket error', { socketId: socket.id, error: err.message });
      });
    });
  }
}

module.exports = SocketHandler;
