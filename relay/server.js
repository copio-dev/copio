// SPDX-License-Identifier: AGPL-3.0
/**
 * Copio Relay — Self-Hostable WebRTC Signaling & TURN Credential Server (CPO-092 / CPO-35)
 *
 * Implements:
 * 1. PeerJS signaling protocol (HTTP + WebSocket) with payload caps, rate limits, and hijack protection
 * 2. Dynamic or static coturn STUN/TURN ICE credential provider (/ice) with short-lived credentials
 * 3. Health & diagnostics endpoint (/health)
 * 4. Configurable CORS allowlist (`ALLOWED_ORIGINS` / `options.allowedOrigins`)
 */

import http from 'http';
import crypto from 'crypto';
import wsPkg from 'ws';

const WebSocket = wsPkg.default || wsPkg;
const WebSocketServer = WebSocket.Server || WebSocket.WebSocketServer || wsPkg.WebSocketServer;

const DEFAULT_TURN_TTL_SECONDS = 3600; // 1 hour (short-lived TURN credentials)
const DEFAULT_MAX_PAYLOAD_BYTES = 64 * 1024; // 64 KB (signaling SDP/ICE payloads)
const DEFAULT_MAX_PEERS = 1000;
const DEFAULT_HTTP_RATE_LIMIT_PER_MIN = 120;
const DEFAULT_WS_RATE_LIMIT_PER_MIN = 300;
const PEER_ID_RE = /^[A-Za-z0-9_.-]{1,128}$/;

/**
 * Generates Coturn time-limited REST API credentials (RFC 5766 HMAC-SHA1).
 * @param {string} secret
 * @param {string} [usernamePrefix='copio']
 * @param {number} [ttlSeconds=3600]
 * @returns {{ username: string, credential: string }}
 */
export function generateTurnCredentials(
  secret,
  usernamePrefix = 'copio',
  ttlSeconds = DEFAULT_TURN_TTL_SECONDS,
) {
  const safeTtl = Number.isFinite(ttlSeconds) && ttlSeconds > 0 ? Math.floor(ttlSeconds) : DEFAULT_TURN_TTL_SECONDS;
  const expiry = Math.floor(Date.now() / 1000) + safeTtl;
  const username = `${expiry}:${usernamePrefix}`;
  const hmac = crypto.createHmac('sha1', secret);
  hmac.update(username);
  const credential = hmac.digest('base64');
  return { username, credential };
}

/**
 * Builds the ICE server list from environment configuration or parameters.
 * @param {Object} [config]
 * @returns {Array<RTCIceServer>}
 */
export function getIceServerConfig(config = {}) {
  const coturnHost = config.coturnHost || process.env.COTURN_HOST || 'localhost';
  const coturnPort = parseInt(config.coturnPort || process.env.COTURN_PORT || '3478', 10);
  const coturnTlsPort = parseInt(config.coturnTlsPort || process.env.COTURN_TLS_PORT || '5349', 10);
  const secret = config.coturnSecret || process.env.COTURN_SECRET;
  const staticUser = config.coturnUser || process.env.COTURN_USER;
  const staticPassword = config.coturnPassword || process.env.COTURN_PASSWORD;
  const turnTtlSeconds = config.turnTtlSeconds !== undefined
    ? Number(config.turnTtlSeconds)
    : parseInt(process.env.TURN_TTL_SECONDS || String(DEFAULT_TURN_TTL_SECONDS), 10);

  const servers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: `stun:${coturnHost}:${coturnPort}` },
  ];

  if (secret) {
    const { username, credential } = generateTurnCredentials(secret, 'copio', turnTtlSeconds);
    servers.push({
      urls: [
        `turn:${coturnHost}:${coturnPort}?transport=udp`,
        `turn:${coturnHost}:${coturnPort}?transport=tcp`,
        `turns:${coturnHost}:${coturnTlsPort}?transport=tcp`,
      ],
      username,
      credential,
    });
  } else if (staticUser && staticPassword) {
    servers.push({
      urls: [
        `turn:${coturnHost}:${coturnPort}?transport=udp`,
        `turn:${coturnHost}:${coturnPort}?transport=tcp`,
      ],
      username: staticUser,
      credential: staticPassword,
    });
  }

  return servers;
}

/**
 * Parse allowed origins from options or ALLOWED_ORIGINS env var.
 * Returns null if wildcard (*) mode is active.
 * @param {string[] | string | undefined} raw
 * @returns {Set<string> | null}
 */
function parseAllowedOrigins(raw) {
  const source = raw !== undefined ? raw : process.env.ALLOWED_ORIGINS;
  if (!source) return null;
  const list = Array.isArray(source) ? source : String(source).split(',');
  const cleaned = list.map((s) => String(s).trim()).filter(Boolean);
  if (cleaned.length === 0 || cleaned.includes('*')) return null;
  return new Set(cleaned);
}

/**
 * Resolve the client IP address from an incoming HTTP request.
 * @param {http.IncomingMessage} req
 * @returns {string}
 */
function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

/**
 * Fixed-window per-key rate limiter.
 * @param {Map<string, { count: number, resetAt: number }>} buckets
 * @param {string} key
 * @param {number} limit
 * @param {number} windowMs
 * @returns {boolean} true if allowed, false if rate-limited
 */
function consumeRateLimit(buckets, key, limit, windowMs = 60_000) {
  if (!Number.isFinite(limit) || limit <= 0) return true;
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }
  bucket.count += 1;
  return bucket.count <= limit;
}

/**
 * Creates and starts the Copio Relay server instance.
 * @param {Object} [options]
 * @param {number} [options.port=9000]
 * @param {string} [options.host='0.0.0.0']
 * @param {string} [options.coturnHost]
 * @param {number} [options.coturnPort]
 * @param {string} [options.coturnSecret]
 * @param {number} [options.turnTtlSeconds=3600]
 * @param {string[] | string} [options.allowedOrigins]
 * @param {number} [options.maxPayloadBytes=65536]
 * @param {number} [options.maxPeers=1000]
 * @param {number} [options.httpRateLimitPerMin=120]
 * @param {number} [options.wsRateLimitPerMin=300]
 * @returns {Promise<{ server: http.Server, wss: WebSocketServer, port: number, close: Function }>}
 */
export function createRelayServer(options = {}) {
  const port = options.port !== undefined ? options.port : parseInt(process.env.PORT || '9000', 10);
  const host = options.host || process.env.HOST || '0.0.0.0';
  const allowedOrigins = parseAllowedOrigins(options.allowedOrigins);
  const maxPayloadBytes = options.maxPayloadBytes !== undefined
    ? Number(options.maxPayloadBytes)
    : parseInt(process.env.MAX_PAYLOAD_BYTES || String(DEFAULT_MAX_PAYLOAD_BYTES), 10);
  const maxPeers = options.maxPeers !== undefined
    ? Number(options.maxPeers)
    : parseInt(process.env.MAX_PEERS || String(DEFAULT_MAX_PEERS), 10);
  const httpRateLimitPerMin = options.httpRateLimitPerMin !== undefined
    ? Number(options.httpRateLimitPerMin)
    : parseInt(process.env.HTTP_RATE_LIMIT_PER_MIN || String(DEFAULT_HTTP_RATE_LIMIT_PER_MIN), 10);
  const wsRateLimitPerMin = options.wsRateLimitPerMin !== undefined
    ? Number(options.wsRateLimitPerMin)
    : parseInt(process.env.WS_RATE_LIMIT_PER_MIN || String(DEFAULT_WS_RATE_LIMIT_PER_MIN), 10);

  /** @type {Map<string, { ws: WebSocket, token: string }>} */
  const peers = new Map();
  /** @type {Map<string, { count: number, resetAt: number }>} */
  const httpRateBuckets = new Map();

  // Periodically prune expired HTTP rate-limit buckets so memory stays bounded
  const pruneTimer = setInterval(() => {
    const now = Date.now();
    for (const [ip, bucket] of httpRateBuckets.entries()) {
      if (now >= bucket.resetAt) {
        httpRateBuckets.delete(ip);
      }
    }
  }, 60_000);
  if (typeof pruneTimer.unref === 'function') {
    pruneTimer.unref();
  }

  /**
   * Apply CORS headers and verify origin when an allowlist is configured.
   * @param {http.IncomingMessage} req
   * @param {http.ServerResponse} res
   * @returns {boolean} true if origin is allowed
   */
  function applyCors(req, res) {
    const origin = req.headers.origin;
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (!allowedOrigins) {
      res.setHeader('Access-Control-Allow-Origin', '*');
      return true;
    }

    res.setHeader('Vary', 'Origin');
    if (!origin) {
      // Non-browser / server-to-server requests without Origin header
      return true;
    }
    if (allowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      return true;
    }
    return false;
  }

  const server = http.createServer((req, res) => {
    const originAllowed = applyCors(req, res);

    if (!originAllowed) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Origin not allowed' }));
      return;
    }

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const clientIp = getClientIp(req);
    if (!consumeRateLimit(httpRateBuckets, clientIp, httpRateLimitPerMin)) {
      res.writeHead(429, { 'Content-Type': 'application/json', 'Retry-After': '60' });
      res.end(JSON.stringify({ error: 'Too many requests' }));
      return;
    }

    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;

    // Health check endpoint
    if (pathname === '/health' || pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(
        JSON.stringify({
          status: 'ok',
          service: 'copio-relay',
          version: '0.1.0',
          uptime: process.uptime(),
          connectedPeers: peers.size,
        }),
      );
      return;
    }

    // ICE credentials endpoint (/ice, /:key/ice, /api/v1/ice)
    if (pathname === '/ice' || pathname.endsWith('/ice')) {
      const iceServers = getIceServerConfig(options);
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(iceServers));
      return;
    }

    // PeerJS ID allocation endpoint (GET /:key/id)
    if (pathname.endsWith('/id')) {
      const randomId = `peer_${Date.now().toString(36)}_${crypto.randomBytes(6).toString('hex')}`;
      res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' });
      res.end(randomId);
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
  });

  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: maxPayloadBytes,
  });

  server.on('upgrade', (request, socket, head) => {
    const origin = request.headers.origin;
    if (allowedOrigins && origin && !allowedOrigins.has(origin)) {
      socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    if (peers.size >= maxPeers) {
      socket.write('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  });

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const parts = url.pathname.split('/').filter(Boolean);

    // PeerJS URL structure: /:key/:id/:token/ws or /copio/:id/:token/ws
    let peerId = null;
    let token = null;

    if (parts.length >= 3) {
      peerId = parts[1];
      token = parts[2];
    } else {
      peerId = url.searchParams.get('id') || `peer_${crypto.randomBytes(6).toString('hex')}`;
      token = url.searchParams.get('token') || crypto.randomBytes(8).toString('hex');
    }

    if (!PEER_ID_RE.test(peerId) || !PEER_ID_RE.test(token)) {
      ws.close(1008, 'Invalid peer identifier or token');
      return;
    }

    // Prevent active peerId hijacking by a different token
    const existing = peers.get(peerId);
    if (existing && existing.ws.readyState === WebSocket.OPEN && existing.token !== token) {
      ws.close(4001, 'Peer ID already in use');
      return;
    }

    // Register peer
    peers.set(peerId, { ws, token });

    // Send PeerJS OPEN acknowledgment
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'OPEN' }));
    }

    let wsMsgCount = 0;
    let wsWindowResetAt = Date.now() + 60_000;

    ws.on('message', (raw) => {
      const now = Date.now();
      if (now >= wsWindowResetAt) {
        wsMsgCount = 0;
        wsWindowResetAt = now + 60_000;
      }
      wsMsgCount += 1;
      if (wsRateLimitPerMin > 0 && wsMsgCount > wsRateLimitPerMin) {
        ws.close(1008, 'Rate limit exceeded');
        return;
      }

      try {
        const msg = JSON.parse(raw.toString(), (key, value) => {
          if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
            return undefined;
          }
          return value;
        });
        if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;

        // Heartbeats
        if (msg.type === 'HEARTBEAT') {
          return;
        }

        // Route signaling messages (OFFER, ANSWER, CANDIDATE, LEAVE) to destination peer
        const targetId = typeof msg.dst === 'string' ? msg.dst : null;
        if (targetId && peers.has(targetId)) {
          const target = peers.get(targetId);
          if (target?.ws.readyState === WebSocket.OPEN) {
            target.ws.send(JSON.stringify({ ...msg, src: peerId }));
          }
        }
      } catch (err) {
        console.warn('[CopioRelay] message parse error:', err);
      }
    });

    const cleanup = () => {
      if (peers.get(peerId)?.ws === ws) {
        peers.delete(peerId);
      }
    };

    ws.on('close', cleanup);
    ws.on('error', cleanup);
  });

  return new Promise((resolve, reject) => {
    server.listen(port, host, () => {
      const actualPort = /** @type {import('net').AddressInfo} */ (server.address()).port;
      resolve({
        server,
        wss,
        port: actualPort,
        close: () =>
          new Promise((done) => {
            clearInterval(pruneTimer);
            for (const peer of peers.values()) {
              try {
                peer.ws.terminate();
              } catch {
                // ignore
              }
            }
            peers.clear();
            httpRateBuckets.clear();
            if (typeof server.closeAllConnections === 'function') {
              server.closeAllConnections();
            }
            wss.close(() => {
              server.close(() => done());
            });
          }),
      });
    });
    server.on('error', reject);
  });
}

// Standalone CLI execution
if (process.argv[1] && process.argv[1].endsWith('server.js')) {
  createRelayServer().then(({ port }) => {
    console.log(`📡 Copio Relay signaling server running on port ${port}`);
    console.log(`   - Health check: http://localhost:${port}/health`);
    console.log(`   - ICE servers:  http://localhost:${port}/ice`);
  }).catch((err) => {
    console.error('Failed to start Copio Relay:', err);
    process.exit(1);
  });
}
