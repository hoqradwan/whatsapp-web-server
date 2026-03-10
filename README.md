# WhatsApp Web Backend API

A production-ready Node.js backend that integrates with **WhatsApp Web**, exposes a clean **RESTful API**, and streams the QR authentication code in real-time via **Socket.IO**.

---

## ✨ Features

| Feature | Details |
|---|---|
| **QR Authentication** | Auto-generated, streamed live via Socket.IO |
| **Session Persistence** | `LocalAuth` strategy — no re-scan after restart |
| **Auto-Reconnection** | Exponential backoff, configurable max retries |
| **REST API** | Send messages, query status, inspect queue |
| **Concurrency Queue** | `p-queue` with configurable concurrency & priority |
| **Rate Limiting** | Per-IP, per-endpoint via `express-rate-limit` |
| **API Key Auth** | Bearer or `X-API-Key` header |
| **Structured Logging** | Winston + daily rotating files |
| **Live Dashboard** | Browser UI at `http://localhost:3000` |
| **Graceful Shutdown** | SIGTERM/SIGINT handled cleanly |
| **Validation** | `express-validator` with detailed error messages |

---

## 🗂 Architecture

```
src/
├── index.js                  # Entry point — HTTP + Socket.IO server bootstrap
├── app.js                    # Express app factory (middleware, routes)
├── config/
│   └── index.js              # Centralised env-based configuration
├── controllers/
│   ├── messageController.js  # POST /api/messages/send
│   └── statusController.js   # GET /api/status, GET /health
├── services/
│   ├── whatsappService.js    # WhatsApp Web client (singleton, EventEmitter)
│   └── messageQueueService.js# p-queue wrapper for concurrency management
├── socket/
│   └── socketHandler.js      # Socket.IO event bridge (WA events → clients)
├── routes/
│   ├── messageRoutes.js      # /api/messages/*
│   └── statusRoutes.js       # /api/status
├── middleware/
│   ├── auth.js               # API key authentication
│   ├── validators.js         # express-validator schemas
│   ├── rateLimiter.js        # Global + per-endpoint rate limits
│   └── errorHandler.js       # Centralised 404 + error handler
└── utils/
    └── logger.js             # Winston logger with file rotation
```

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** ≥ 18.0.0
- **npm** ≥ 9
- **Chromium** dependencies (for Puppeteer/WhatsApp Web)
- A smartphone with WhatsApp installed

### 1. Clone & Install

```bash
git clone https://github.com/YOUR_USERNAME/whatsapp-web-backend.git
cd whatsapp-web-backend
npm install
```

### 2. Install Puppeteer system dependencies (Linux)

```bash
sudo apt-get update && sudo apt-get install -y \
  ca-certificates fonts-liberation libappindicator3-1 libasound2 \
  libatk-bridge2.0-0 libatk1.0-0 libc6 libcairo2 libcups2 \
  libdbus-1-3 libexpat1 libfontconfig1 libgbm1 libgcc1 \
  libglib2.0-0 libgtk-3-0 libnspr4 libnss3 libpango-1.0-0 \
  libpangocairo-1.0-0 libstdc++6 libx11-6 libx11-xcb1 libxcb1 \
  libxcomposite1 libxcursor1 libxdamage1 libxext6 libxfixes3 \
  libxi6 libxrandr2 libxrender1 libxss1 libxtst6 lsb-release \
  wget xdg-utils
```

### 3. Configure environment

```bash
cp .env.example .env
# Edit .env with your preferred values (see Environment Variables below)
```

### 4. Start the server

```bash
# Development (with auto-reload)
npm run dev

# Production
npm start
```

### 5. Authenticate via QR

Open **http://localhost:3000** in your browser.

A QR code will appear automatically. Scan it with WhatsApp:
> **WhatsApp → Settings → Linked Devices → Link a Device**

The session is saved to `./session/` — subsequent restarts **skip** QR.

---

## 🌐 API Reference

### Base URL
```
http://localhost:3000/api
```

### Authentication
All protected endpoints require an API key (set `API_KEY` in `.env`):
```
X-API-Key: your-secret-api-key
# or
Authorization: Bearer your-secret-api-key
```
If `API_KEY` is empty, authentication is skipped (development mode).

---

### `POST /api/messages/send`
Send a WhatsApp message.

**Request Body**
```json
{
  "to": "+14155550100",
  "message": "Hello from the API!",
  "priority": 0
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `to` | string | ✅ | International phone number (`+` optional) |
| `message` | string | ✅ | Text body (1–4096 chars) |
| `priority` | number | ❌ | Queue priority 0–10 (higher = processed sooner) |

**Query Parameters**
| Param | Description |
|---|---|
| `verify=true` | Verify number is registered on WhatsApp before sending |

**Success Response `200`**
```json
{
  "success": true,
  "data": {
    "jobId": "550e8400-e29b-41d4-a716-446655440000",
    "messageId": "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
    "to": "14155550100@c.us",
    "timestamp": 1703000000,
    "status": "sent"
  },
  "requestId": "550e8400-e29b-41d4-a716-446655440000"
}
```

**Error Responses**

| Status | Scenario |
|---|---|
| `422` | Validation failed (missing/invalid fields) |
| `401` | Missing API key |
| `403` | Invalid API key |
| `429` | Rate limit exceeded |
| `503` | WhatsApp client not ready |
| `504` | Message send timed out |

---

### `GET /api/status`
Get full system status.

**Response `200`**
```json
{
  "success": true,
  "data": {
    "whatsapp": {
      "isReady": true,
      "isAuthenticated": true,
      "retryCount": 0,
      "phone": "14155550100",
      "pushName": "John Doe",
      "hasQr": false
    },
    "queue": {
      "sent": 42,
      "failed": 1,
      "queued": 43,
      "currentSize": 0,
      "pending": 0,
      "concurrency": 3,
      "isPaused": false
    },
    "server": {
      "uptime": 3600.5,
      "memoryMB": 128,
      "nodeVersion": "v20.10.0",
      "timestamp": "2024-01-01T12:00:00.000Z"
    }
  }
}
```

---

### `GET /api/messages/queue/stats`
Get message queue statistics only.

---

### `GET /health`
Lightweight health probe (no auth, no rate limit).

```json
{ "status": "ok", "timestamp": "...", "uptime": 3600.5 }
```

---

## 🔌 Socket.IO Events

Connect to `ws://localhost:3000` to receive real-time events.

### Server → Client

| Event | Payload | Description |
|---|---|---|
| `whatsapp:qr` | `{ qr: "data:image/png;base64,..." }` | QR code to scan |
| `whatsapp:authenticated` | `{ timestamp }` | QR was scanned |
| `whatsapp:ready` | `{ phone, name, timestamp }` | Client fully ready |
| `whatsapp:disconnected` | `{ reason, timestamp }` | Session lost |
| `whatsapp:loading` | `{ percent, message }` | Initialisation progress |
| `whatsapp:status` | Full status snapshot | Sent on connect |
| `whatsapp:auth_failure` | `{ message }` | Auth failed |
| `whatsapp:error` | `{ message }` | Fatal error |

### Client → Server

| Event | Description |
|---|---|
| `request:status` | Request current status snapshot |

---

## ⚙️ Environment Variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | HTTP server port |
| `NODE_ENV` | `development` | `development` \| `production` \| `test` |
| `API_KEY` | _(empty)_ | API key for protected routes. Leave empty to skip auth in dev |
| `CORS_ORIGINS` | `http://localhost:3000` | Comma-separated allowed CORS origins |
| `SESSION_DIR` | `./session` | Directory for WhatsApp session data |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Rate limit window in milliseconds |
| `RATE_LIMIT_MAX_REQUESTS` | `30` | Max requests per window per IP |
| `QUEUE_CONCURRENCY` | `3` | Parallel message sends |
| `QUEUE_TIMEOUT_MS` | `30000` | Per-job timeout in milliseconds |
| `LOG_LEVEL` | `info` | Winston log level |
| `LOG_DIR` | `./logs` | Log file directory |
| `LOG_MAX_FILES` | `14d` | Log file retention |
| `WA_HEADLESS` | `true` | Run Chromium headless |
| `WA_RECONNECT_MAX_RETRIES` | `5` | Max auto-reconnect attempts |
| `WA_RECONNECT_DELAY_MS` | `5000` | Base delay between retries (exponential backoff applied) |

---

## 🛡 Production Considerations

1. **Reverse Proxy**: Run behind Nginx/Caddy with SSL termination
2. **Process Manager**: Use PM2: `pm2 start src/index.js --name wa-backend`
3. **API Key**: Always set a strong `API_KEY` in production
4. **CORS**: Restrict `CORS_ORIGINS` to your actual frontend domain
5. **Session Backup**: Persist the `./session` directory to survive restarts
6. **Log Rotation**: Logs auto-rotate daily; adjust `LOG_MAX_FILES` as needed

---

## 📦 Tech Stack

| Library | Purpose |
|---|---|
| `express` | HTTP framework |
| `socket.io` | Real-time QR streaming |
| `whatsapp-web.js` | WhatsApp Web automation |
| `puppeteer` | Headless Chromium |
| `p-queue` | Concurrency-limited message queue |
| `express-rate-limit` | Rate limiting |
| `express-validator` | Input validation |
| `winston` | Structured logging |
| `helmet` | HTTP security headers |
| `qrcode` | QR → base64 data URL |
| `uuid` | Request/job ID generation |

---

## 🧪 Example: cURL

```bash
# Send a message
curl -X POST http://localhost:3000/api/messages/send \
  -H "Content-Type: application/json" \
  -H "X-API-Key: your-api-key" \
  -d '{"to": "+14155550100", "message": "Hello!"}'

# Check status
curl http://localhost:3000/api/status

# Queue stats
curl http://localhost:3000/api/messages/queue/stats \
  -H "X-API-Key: your-api-key"
```

---

## 📁 Session Management

WhatsApp session data is stored in `./session/` using `LocalAuth`. This means:
- ✅ No QR re-scan after server restart
- ✅ Session survives process crashes
- ⚠️ Do **not** commit `./session/` to version control (add to `.gitignore`)

---

## License

MIT
