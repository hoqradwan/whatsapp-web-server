'use strict';

const request = require('supertest');
const createApp = require('../src/app');

// Mock whatsapp service so tests don't require a real WA connection
jest.mock('../src/services/whatsappService', () => ({
  isReady: true,
  isAuthenticated: true,
  lastQr: null,
  retryCount: 0,
  clientInfo: { wid: { user: '14155550100' }, pushname: 'Test User' },
  on: jest.fn(),
  getStatus: () => ({
    isReady: true,
    isAuthenticated: true,
    retryCount: 0,
    phone: '14155550100',
    pushName: 'Test User',
    hasQr: false,
  }),
  sendMessage: jest.fn().mockResolvedValue({
    messageId: 'test-msg-id',
    to: '14155550100@c.us',
    timestamp: Date.now(),
    status: 'sent',
  }),
  isRegistered: jest.fn().mockResolvedValue(true),
}));

jest.mock('../src/services/messageQueueService', () => ({
  on: jest.fn(),
  enqueue: jest.fn().mockResolvedValue({
    jobId: 'test-job-id',
    messageId: 'test-msg-id',
    to: '14155550100@c.us',
    timestamp: Date.now(),
    status: 'sent',
  }),
  getStats: () => ({
    sent: 0, failed: 0, queued: 0,
    currentSize: 0, pending: 0, concurrency: 3, isPaused: false,
  }),
}));

let app;

beforeAll(() => {
  process.env.NODE_ENV = 'test';
  app = createApp();
});

describe('GET /health', () => {
  it('returns 200 ok', async () => {
    const res = await request(app).get('/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});

describe('GET /api/status', () => {
  it('returns whatsapp status', async () => {
    const res = await request(app).get('/api/status');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.whatsapp.isReady).toBe(true);
  });
});

describe('POST /api/messages/send', () => {
  it('validates missing fields', async () => {
    const res = await request(app)
      .post('/api/messages/send')
      .send({});
    expect(res.statusCode).toBe(422);
    expect(res.body.success).toBe(false);
  });

  it('validates phone number format', async () => {
    const res = await request(app)
      .post('/api/messages/send')
      .send({ to: 'not-a-number', message: 'Hello' });
    expect(res.statusCode).toBe(422);
  });

  it('sends a valid message', async () => {
    const res = await request(app)
      .post('/api/messages/send')
      .send({ to: '+14155550100', message: 'Test message' });
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.jobId).toBeDefined();
  });
});

describe('GET /api/messages/queue/stats', () => {
  it('returns queue stats', async () => {
    const res = await request(app).get('/api/messages/queue/stats');
    expect(res.statusCode).toBe(200);
    expect(res.body.data.concurrency).toBe(3);
  });
});

describe('404 handler', () => {
  it('returns 404 for unknown routes', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.statusCode).toBe(404);
  });
});
