// SPDX-License-Identifier: AGPL-3.0
/**
 * Security & Hardening Regression Tests (Node) — CPO-35
 *
 * Covers:
 * 1. Static audit: zero eval / new Function / javascript: URLs in first-party SDK & relay code
 * 2. PDF.js CVE-2024-4367 mitigation (version >= 4.2.67 and isEvalSupported: false)
 * 3. License token parser hardening (max length cap & prototype-pollution resistance)
 * 4. Handoff crypto & session token hardening (IV length enforcement, fragment transport, safe JSON)
 * 5. Relay server hardening (CORS allowlist, HTTP rate limiting, WS payload cap, peerId hijack guard,
 *    short-lived TURN TTL, anti-SSRF coturn config, non-root Dockerfile)
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import wsPkg from 'ws';

import { parseLicenseToken, verifyLicenseToken, base64UrlEncode } from '../sdk/license-token.js';
import {
  generateEcdhKeyPair,
  deriveSharedKey,
  encryptPayload,
  decryptPayload,
  decryptJsonPayload,
} from '../js/services/handoff-crypto.js';
import {
  buildHandoffUrl,
  decodeSessionToken,
} from '../js/services/handoff-session.js';
import { createRelayServer, generateTurnCredentials } from '../relay/server.js';

const WebSocket = wsPkg.default || wsPkg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function collectJsFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'lib' || entry.name === 'node_modules') continue;
      results.push(...collectJsFiles(full));
    } else if (entry.name.endsWith('.js') || entry.name.endsWith('.mjs')) {
      results.push(full);
    }
  }
  return results;
}

test('first-party SDK, services, routes, and relay contain zero eval(), new Function(), or javascript: URLs', () => {
  const dirs = ['sdk', 'js/services', 'js/routes', 'js/utils', 'relay'];
  const files = dirs.flatMap((d) => collectJsFiles(path.join(rootDir, d)));
  assert.ok(files.length > 10, 'Expected to scan >10 first-party JS files');

  const forbidden = /\beval\s*\(|new\s+Function\s*\(|['"`]\s*javascript:/i;
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(rootDir, file);
    assert.equal(
      forbidden.test(content),
      false,
      `Forbidden dynamic execution or javascript: URL found in ${rel}`,
    );
  }
});

test('PDF.js is upgraded past CVE-2024-4367 (>= 4.2.67) and disables isEvalSupported', () => {
  const pdfUtils = fs.readFileSync(path.join(rootDir, 'js/utils/pdf-utils.js'), 'utf8');
  assert.match(pdfUtils, /isEvalSupported\s*:\s*false/);

  const pdfLib = fs.readFileSync(path.join(rootDir, 'js/lib/pdf.min.mjs'), 'utf8');
  assert.ok(pdfLib.includes('4.10.38'), 'Expected vendored pdf.min.mjs to be 4.10.38');
});

test('unused vendored sortable.esm.js is removed from repository', () => {
  assert.equal(fs.existsSync(path.join(rootDir, 'js/lib/sortable.esm.js')), false);
});

test('parseLicenseToken rejects oversized tokens and resists prototype pollution', async () => {
  const huge = 'copio_lic_v1.' + 'A'.repeat(20000) + '.' + 'B'.repeat(86);
  const resHuge = parseLicenseToken(huge);
  assert.equal(resHuge.ok, false);
  assert.equal(resHuge.code, 'malformed');

  const pollutedJson =
    '{"__proto__":{"copioPolluted":true},"constructor":{"prototype":{"copioPolluted2":true}},' +
    '"v":1,"keyId":"k2026-01","customer":"Acme","tier":"pro","issuedAt":"2026-01-01","updatesUntil":"2027-01-01"}';
  const payloadB64 = base64UrlEncode(new TextEncoder().encode(pollutedJson));
  const sigB64 = base64UrlEncode(new Uint8Array(64));
  const token = `copio_lic_v1.${payloadB64}.${sigB64}`;

  const parsed = parseLicenseToken(token);
  assert.equal(parsed.ok, true);
  assert.equal(/** @type {any} */ ({}).copioPolluted, undefined);
  assert.equal(/** @type {any} */ ({}).copioPolluted2, undefined);

  const verified = await verifyLicenseToken(token);
  assert.equal(verified.valid, false);
  assert.equal(verified.code, 'invalid-signature');
});

test('handoff-crypto enforces 12-byte AES-GCM IV and strips prototype-polluting JSON keys', async () => {
  const alice = await generateEcdhKeyPair();
  const bob = await generateEcdhKeyPair();
  const key = await deriveSharedKey(alice.privateKey, bob.publicKey);

  const { iv, ciphertext } = await encryptPayload(
    key,
    '{"__proto__":{"polluted":true},"constructor":{"x":1},"page":1}',
  );

  // Wrong IV length must fail
  await assert.rejects(
    () => decryptPayload(key, new Uint8Array(8), ciphertext),
    /Invalid AES-GCM IV length/,
  );

  // Decrypted JSON must not contain __proto__ / constructor own properties
  const decoded = await decryptJsonPayload(key, iv, ciphertext);
  assert.equal(decoded.page, 1);
  assert.equal(Object.prototype.hasOwnProperty.call(decoded, '__proto__'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(decoded, 'constructor'), false);
  assert.equal(/** @type {any} */ ({}).polluted, undefined);
});

test('buildHandoffUrl transports key material strictly in URL fragment (#), never query string', () => {
  const url = buildHandoffUrl('https://app.example.com/scan?mode=doc', {
    sessionId: 'hnd_123',
    peerId: 'peer_abc',
    pubKey: 'BASE64URL_PUBKEY',
    expiresAt: Date.now() + 60_000,
  });
  const parsed = new URL(url);
  assert.equal(parsed.searchParams.has('handoff'), false);
  assert.ok(parsed.hash.startsWith('#handoff='));
});

test('decodeSessionToken resists prototype pollution and rejects invalid field types', () => {
  const raw = JSON.stringify({
    __proto__: { handoffPolluted: true },
    sessionId: 's1',
    peerId: 'p1',
    pubKey: 'k1',
    expiresAt: Date.now() + 60_000,
  });
  const token = decodeSessionToken(raw);
  assert.equal(token.sessionId, 's1');
  assert.equal(/** @type {any} */ ({}).handoffPolluted, undefined);

  assert.throws(
    () => decodeSessionToken(JSON.stringify({ sessionId: 123, peerId: 'p', pubKey: 'k', expiresAt: Date.now() + 1000 })),
    /Malformed handoff token/,
  );
});

test('relay server enforces CORS allowlist, HTTP rate limiting, WS payload cap, and peerId hijack protection', async () => {
  const relay = await createRelayServer({
    port: 0,
    coturnHost: 'localhost',
    coturnSecret: 'relay_secret_test',
    allowedOrigins: ['https://allowed.example.com'],
    httpRateLimitPerMin: 5,
    maxPayloadBytes: 512,
  });

  const baseUrl = `http://localhost:${relay.port}`;
  const wsUrl = `ws://localhost:${relay.port}`;

  try {
    // 1. Disallowed Origin rejected with 403
    const blockedRes = await fetch(`${baseUrl}/health`, {
      headers: { Origin: 'https://evil.example.com' },
    });
    assert.equal(blockedRes.status, 403);

    // 2. Allowed Origin succeeds with security headers & Cache-Control: no-store
    const iceRes = await fetch(`${baseUrl}/ice`, {
      headers: { Origin: 'https://allowed.example.com' },
    });
    assert.equal(iceRes.status, 200);
    assert.equal(iceRes.headers.get('access-control-allow-origin'), 'https://allowed.example.com');
    assert.equal(iceRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(iceRes.headers.get('cache-control'), 'no-store');

    // 3. Default TURN TTL is short-lived (<= 3600s)
    const creds = generateTurnCredentials('relay_secret_test');
    const expiry = Number(creds.username.split(':')[0]);
    const nowSec = Math.floor(Date.now() / 1000);
    assert.ok(expiry - nowSec <= 3605 && expiry - nowSec >= 3590);

    // 4. Peer ID hijack protection (second socket with same peerId, different token -> 4001)
    const ws1 = new WebSocket(`${wsUrl}/copio/peer_alpha/token_owner/ws`, {
      headers: { Origin: 'https://allowed.example.com' },
    });
    await new Promise((resolve) => {
      ws1.on('message', (d) => {
        if (JSON.parse(d.toString()).type === 'OPEN') resolve();
      });
    });

    const hijackCode = await new Promise((resolve) => {
      const ws2 = new WebSocket(`${wsUrl}/copio/peer_alpha/token_attacker/ws`, {
        headers: { Origin: 'https://allowed.example.com' },
      });
      ws2.on('close', (code) => resolve(code));
    });
    assert.equal(hijackCode, 4001);

    // 5. Disallowed Origin on WebSocket upgrade is rejected
    const wsOriginBlocked = await new Promise((resolve) => {
      const wsBad = new WebSocket(`${wsUrl}/copio/peer_beta/tok/ws`, {
        headers: { Origin: 'https://evil.example.com' },
      });
      wsBad.on('unexpected-response', (_req, res) => resolve(res.statusCode));
      wsBad.on('error', () => {});
    });
    assert.equal(wsOriginBlocked, 403);

    // 6. Oversized WS payload triggers close
    const oversizedClosed = new Promise((resolve) => {
      ws1.on('close', (code) => resolve(code));
      ws1.on('error', () => {});
    });
    ws1.send(JSON.stringify({ type: 'OFFER', dst: 'x', payload: 'A'.repeat(2048) }));
    const closeCode = await oversizedClosed;
    assert.equal(closeCode, 1009);

    // 7. HTTP rate limiting triggers 429 after limit exceeded
    let saw429 = false;
    for (let i = 0; i < 8; i++) {
      const r = await fetch(`${baseUrl}/health`, {
        headers: { Origin: 'https://allowed.example.com' },
      });
      if (r.status === 429) {
        saw429 = true;
        break;
      }
    }
    assert.equal(saw429, true, 'Expected HTTP 429 once rate limit is exceeded');
  } finally {
    await relay.close();
  }
});

test('relay Dockerfile runs as non-root user and turnserver.conf denies private/loopback peers', () => {
  const dockerfile = fs.readFileSync(path.join(rootDir, 'relay/Dockerfile'), 'utf8');
  assert.match(dockerfile, /^USER\s+node\b/m);

  const turnConf = fs.readFileSync(path.join(rootDir, 'relay/turnserver.conf'), 'utf8');
  assert.match(turnConf, /denied-peer-ip=127\.0\.0\.0-127\.255\.255\.255/);
  assert.match(turnConf, /denied-peer-ip=169\.254\.0\.0-169\.254\.255\.255/);
  assert.match(turnConf, /denied-peer-ip=10\.0\.0\.0-10\.255\.255\.255/);
});
