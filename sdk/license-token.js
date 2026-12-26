// SPDX-License-Identifier: AGPL-3.0
/**
 * Copio SDK — Offline Ed25519 Licence Key Format, Signing & Verification (CPO-052)
 *
 * Token wire format:
 *   copio_lic_v1.<base64url(payloadJson)>.<base64url(ed25519Signature)>
 *
 * Signed input:
 *   UTF-8 bytes of "copio_lic_v1.<base64url(payloadJson)>"
 *
 * Zero external dependencies — runs identically in browsers and Node.js (v20+)
 * via standard WebCrypto (crypto.subtle Ed25519).
 */

import { BUILD_DATE } from './version.js';

export const LICENSE_TOKEN_PREFIX = 'copio_lic_v1';
export const LICENSE_TOKEN_VERSION = 1;

/** @type {readonly ['indie', 'pro', 'enterprise']} */
export const LICENSE_TIERS = Object.freeze(['indie', 'pro', 'enterprise']);

/**
 * Embedded Ed25519 public key ring keyed by `keyId`.
 * Each value is an unpadded base64url-encoded raw 32-byte Ed25519 public key.
 *
 * Key rotation procedure:
 * 1. Generate a keypair offline: `node scripts/license/issue.mjs --keygen --key-id k2026-01`
 * 2. Append the new `keyId: '<base64url>'` entry here.
 * 3. Keep older entries so existing perpetual licences continue to verify forever.
 *
 * @type {Readonly<Record<string, string>>}
 */
export const LICENSE_PUBLIC_KEYS = Object.freeze({
  'k2026-01': 'UmuO2ieiwwM-3EIKIMrwzF1-KIjf6XwjyL4NrQ33sN0',
});

const ED25519_ALGORITHM = Object.freeze({ name: 'Ed25519' });
const ED25519_PUBLIC_KEY_BYTES = 32;
const ED25519_SIGNATURE_BYTES = 64;
const MAX_LICENSE_TOKEN_LENGTH = 16384;
const BASE64URL_RE = /^[A-Za-z0-9_-]+$/;
const ISO_DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: true });

/**
 * @typedef {'indie' | 'pro' | 'enterprise'} LicenseTier
 */

/**
 * @typedef {object} LicensePayload
 * @property {1} v
 * @property {string} keyId
 * @property {string} customer
 * @property {LicenseTier} tier
 * @property {string} issuedAt
 * @property {string} updatesUntil
 * @property {string[]} [projects]
 * @property {string[]} [domains]
 */

/**
 * @typedef {'valid' | 'missing' | 'malformed' | 'invalid-payload' | 'unknown-key-id' | 'invalid-signature' | 'expired' | 'domain-mismatch' | 'crypto-unavailable'} LicenseVerificationCode
 */

/**
 * @typedef {object} LicenseVerificationResult
 * @property {boolean} valid
 * @property {LicenseVerificationCode} code
 * @property {string} reason
 * @property {LicensePayload | null} payload
 * @property {boolean} expiredForBuild
 * @property {string} buildDate
 */

/**
 * @typedef {object} ParsedLicenseToken
 * @property {string} prefix
 * @property {string} payloadB64
 * @property {string} signatureB64
 * @property {string} signingInput
 * @property {LicensePayload} payload
 * @property {Uint8Array} signatureBytes
 */

/**
 * Encode raw bytes to unpadded RFC 4648 §5 base64url.
 * @param {Uint8Array} bytes
 * @returns {string}
 */
export function base64UrlEncode(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

/**
 * Decode an unpadded base64url string into raw bytes.
 * Throws if the input contains invalid characters or illegal length.
 * @param {string} input
 * @returns {Uint8Array}
 */
export function base64UrlDecode(input) {
  if (typeof input !== 'string' || input.length === 0 || !BASE64URL_RE.test(input)) {
    throw new Error('Invalid base64url string');
  }
  const remainder = input.length % 4;
  if (remainder === 1) {
    throw new Error('Invalid base64url length');
  }
  const padded = remainder === 0
    ? input
    : input + '='.repeat(4 - remainder);
  const base64 = padded.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Decode a standard base64 or PEM-wrapped base64 string into raw bytes.
 * @param {string} pemOrBase64
 * @returns {Uint8Array}
 */
function decodePemOrBase64Url(pemOrBase64) {
  const trimmed = pemOrBase64.trim();
  if (trimmed.includes('-----BEGIN')) {
    const body = trimmed
      .replace(/-----BEGIN [A-Z0-9 ]+-----/g, '')
      .replace(/-----END [A-Z0-9 ]+-----/g, '')
      .replace(/\s+/g, '');
    const binary = atob(body);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
  return base64UrlDecode(trimmed);
}

/**
 * Parse a strict ISO-8601 date (`YYYY-MM-DD`) or timestamp into UTC milliseconds.
 * Returns `null` if invalid (including impossible calendar dates like `2026-02-30`).
 *
 * @param {string} value
 * @param {boolean} [endOfDayIfDateOnly=false]
 * @returns {number | null}
 */
export function parseIsoDateToMs(value, endOfDayIfDateOnly = false) {
  if (typeof value !== 'string') return null;
  const dateOnly = ISO_DATE_ONLY_RE.exec(value);
  if (dateOnly) {
    const year = Number(dateOnly[1]);
    const month = Number(dateOnly[2]);
    const day = Number(dateOnly[3]);
    const probe = new Date(Date.UTC(year, month - 1, day));
    if (
      probe.getUTCFullYear() !== year
      || probe.getUTCMonth() !== month - 1
      || probe.getUTCDate() !== day
    ) {
      return null;
    }
    return endOfDayIfDateOnly
      ? Date.UTC(year, month - 1, day, 23, 59, 59, 999)
      : Date.UTC(year, month - 1, day, 0, 0, 0, 0);
  }
  if (!ISO_TIMESTAMP_RE.test(value)) {
    return null;
  }
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
}

/**
 * Check whether an SDK build date is covered by a licence's `updatesUntil` date.
 * Perpetual licence semantics: a key is valid forever for any SDK version built
 * on or before `updatesUntil`.
 *
 * @param {string} buildDate
 * @param {string} updatesUntil
 * @returns {boolean}
 */
export function isBuildCoveredByUpdatesUntil(buildDate, updatesUntil) {
  const buildMs = parseIsoDateToMs(buildDate, false);
  const updatesUntilMs = parseIsoDateToMs(updatesUntil, true);
  if (buildMs === null || updatesUntilMs === null) {
    return false;
  }
  return buildMs <= updatesUntilMs;
}

/**
 * Validate and normalize a licence payload object.
 * Returns `{ valid: true, payload }` or `{ valid: false, error }`.
 *
 * @param {unknown} raw
 * @returns {{ valid: boolean, payload?: LicensePayload, error?: string }}
 */
export function validateLicensePayload(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'Payload must be a JSON object' };
  }

  const obj = /** @type {Record<string, unknown>} */ (raw);

  if (obj.v !== LICENSE_TOKEN_VERSION) {
    return { valid: false, error: `Unsupported payload version: ${String(obj.v)}` };
  }

  if (typeof obj.keyId !== 'string' || obj.keyId.trim().length === 0) {
    return { valid: false, error: 'Payload field "keyId" must be a non-empty string' };
  }

  if (typeof obj.customer !== 'string' || obj.customer.trim().length === 0) {
    return { valid: false, error: 'Payload field "customer" must be a non-empty string' };
  }

  if (typeof obj.tier !== 'string' || !LICENSE_TIERS.includes(/** @type {LicenseTier} */ (obj.tier))) {
    return {
      valid: false,
      error: `Payload field "tier" must be one of: ${LICENSE_TIERS.join(', ')}`,
    };
  }

  const issuedAtMs = typeof obj.issuedAt === 'string' ? parseIsoDateToMs(obj.issuedAt, false) : null;
  if (issuedAtMs === null) {
    return { valid: false, error: 'Payload field "issuedAt" must be a valid ISO-8601 date or timestamp' };
  }

  const updatesUntilMs = typeof obj.updatesUntil === 'string'
    ? parseIsoDateToMs(obj.updatesUntil, true)
    : null;
  if (updatesUntilMs === null) {
    return { valid: false, error: 'Payload field "updatesUntil" must be a valid ISO-8601 date or timestamp' };
  }

  if (updatesUntilMs < issuedAtMs) {
    return { valid: false, error: 'Payload field "updatesUntil" cannot be earlier than "issuedAt"' };
  }

  /** @type {LicensePayload} */
  const normalized = {
    v: LICENSE_TOKEN_VERSION,
    keyId: obj.keyId.trim(),
    customer: obj.customer.trim(),
    tier: /** @type {LicenseTier} */ (obj.tier),
    issuedAt: /** @type {string} */ (obj.issuedAt),
    updatesUntil: /** @type {string} */ (obj.updatesUntil),
  };

  if (obj.projects !== undefined) {
    if (!Array.isArray(obj.projects) || !obj.projects.every((p) => typeof p === 'string' && p.trim().length > 0)) {
      return { valid: false, error: 'Payload field "projects" must be an array of non-empty strings' };
    }
    if (obj.projects.length > 0) {
      normalized.projects = obj.projects.map((p) => p.trim());
    }
  }

  if (obj.domains !== undefined) {
    if (!Array.isArray(obj.domains) || !obj.domains.every((d) => typeof d === 'string' && d.trim().length > 0)) {
      return { valid: false, error: 'Payload field "domains" must be an array of non-empty strings' };
    }
    if (obj.domains.length > 0) {
      normalized.domains = obj.domains.map((d) => d.trim());
    }
  }

  return { valid: true, payload: normalized };
}

/**
 * Parse a Copio licence token without verifying its cryptographic signature.
 *
 * @param {string} token
 * @returns {{ ok: boolean, parsed?: ParsedLicenseToken, code?: 'missing' | 'malformed' | 'invalid-payload', reason?: string }}
 */
export function parseLicenseToken(token) {
  if (typeof token !== 'string' || token.trim().length === 0) {
    return { ok: false, code: 'missing', reason: 'No licence key provided' };
  }

  const trimmed = token.trim();
  if (trimmed.length > MAX_LICENSE_TOKEN_LENGTH) {
    return { ok: false, code: 'malformed', reason: 'Licence key exceeds maximum supported length' };
  }
  const parts = trimmed.split('.');
  if (parts.length !== 3) {
    return { ok: false, code: 'malformed', reason: 'Licence key must have 3 dot-separated segments' };
  }

  const [prefix, payloadB64, signatureB64] = parts;
  if (prefix !== LICENSE_TOKEN_PREFIX) {
    return { ok: false, code: 'malformed', reason: `Unsupported licence key prefix: ${prefix}` };
  }

  let payloadBytes;
  let signatureBytes;
  try {
    payloadBytes = base64UrlDecode(payloadB64);
    signatureBytes = base64UrlDecode(signatureB64);
  } catch {
    return { ok: false, code: 'malformed', reason: 'Licence key contains invalid base64url encoding' };
  }

  if (signatureBytes.length !== ED25519_SIGNATURE_BYTES) {
    return { ok: false, code: 'malformed', reason: 'Licence key signature must be 64 bytes (Ed25519)' };
  }

  let rawPayload;
  try {
    rawPayload = JSON.parse(textDecoder.decode(payloadBytes), (key, value) => {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
        return undefined;
      }
      return value;
    });
  } catch {
    return { ok: false, code: 'malformed', reason: 'Licence key payload is not valid UTF-8 JSON' };
  }

  const validation = validateLicensePayload(rawPayload);
  if (!validation.valid) {
    return { ok: false, code: 'invalid-payload', reason: validation.error };
  }

  return {
    ok: true,
    parsed: {
      prefix,
      payloadB64,
      signatureB64,
      signingInput: `${prefix}.${payloadB64}`,
      payload: validation.payload,
      signatureBytes,
    },
  };
}

/**
 * Get the WebCrypto SubtleCrypto implementation, or null if unavailable.
 * @returns {SubtleCrypto | null}
 */
function getSubtleCrypto() {
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto && globalThis.crypto.subtle) {
    return globalThis.crypto.subtle;
  }
  return null;
}

/**
 * Import an Ed25519 public key from raw 32-byte Uint8Array or base64url string.
 * @param {string | Uint8Array | CryptoKey} keyInput
 * @returns {Promise<CryptoKey>}
 */
export async function importPublicKey(keyInput) {
  if (typeof CryptoKey !== 'undefined' && keyInput instanceof CryptoKey) {
    return keyInput;
  }
  const subtle = getSubtleCrypto();
  if (!subtle) {
    throw new Error('WebCrypto SubtleCrypto is unavailable in this environment');
  }
  const rawBytes = typeof keyInput === 'string' ? base64UrlDecode(keyInput) : keyInput;
  if (!(rawBytes instanceof Uint8Array) || rawBytes.length !== ED25519_PUBLIC_KEY_BYTES) {
    throw new Error(`Ed25519 public key must be ${ED25519_PUBLIC_KEY_BYTES} raw bytes`);
  }
  return subtle.importKey(
    'raw',
    /** @type {BufferSource} */ (rawBytes),
    ED25519_ALGORITHM,
    false,
    ['verify'],
  );
}

/**
 * Import an Ed25519 private key from PKCS#8 PEM, base64url PKCS#8 DER, or Uint8Array.
 * @param {string | Uint8Array | CryptoKey} keyInput
 * @returns {Promise<CryptoKey>}
 */
export async function importPrivateKey(keyInput) {
  if (typeof CryptoKey !== 'undefined' && keyInput instanceof CryptoKey) {
    return keyInput;
  }
  const subtle = getSubtleCrypto();
  if (!subtle) {
    throw new Error('WebCrypto SubtleCrypto is unavailable in this environment');
  }
  const pkcs8Bytes = typeof keyInput === 'string' ? decodePemOrBase64Url(keyInput) : keyInput;
  if (!(pkcs8Bytes instanceof Uint8Array) || pkcs8Bytes.length === 0) {
    throw new Error('Ed25519 private key must be non-empty PKCS#8 DER bytes or PEM');
  }
  return subtle.importKey(
    'pkcs8',
    /** @type {BufferSource} */ (pkcs8Bytes),
    ED25519_ALGORITHM,
    false,
    ['sign'],
  );
}

/**
 * Generate a new Ed25519 keypair for issuing and verifying Copio licence tokens.
 * Returns both CryptoKey objects and portable encodings (base64url raw public key,
 * base64url PKCS#8 private key, and PKCS#8 PEM private key).
 *
 * @returns {Promise<{
 *   publicKey: CryptoKey,
 *   privateKey: CryptoKey,
 *   publicKeyBase64Url: string,
 *   privateKeyBase64Url: string,
 *   privateKeyPem: string
 * }>}
 */
export async function generateLicenseKeyPair() {
  const subtle = getSubtleCrypto();
  if (!subtle) {
    throw new Error('WebCrypto SubtleCrypto is unavailable in this environment');
  }
  const pair = /** @type {CryptoKeyPair} */ (await subtle.generateKey(
    ED25519_ALGORITHM,
    true,
    ['sign', 'verify'],
  ));
  const rawPublic = new Uint8Array(await subtle.exportKey('raw', pair.publicKey));
  const pkcs8Private = new Uint8Array(await subtle.exportKey('pkcs8', pair.privateKey));

  const publicKeyBase64Url = base64UrlEncode(rawPublic);
  const privateKeyBase64Url = base64UrlEncode(pkcs8Private);

  let binary = '';
  for (let i = 0; i < pkcs8Private.length; i += 1) {
    binary += String.fromCharCode(pkcs8Private[i]);
  }
  const stdBase64 = btoa(binary);
  const wrappedLines = stdBase64.match(/.{1,64}/g)?.join('\n') ?? stdBase64;
  const privateKeyPem = `-----BEGIN PRIVATE KEY-----\n${wrappedLines}\n-----END PRIVATE KEY-----\n`;

  return {
    publicKey: pair.publicKey,
    privateKey: pair.privateKey,
    publicKeyBase64Url,
    privateKeyBase64Url,
    privateKeyPem,
  };
}

/**
 * Sign a licence payload with an Ed25519 private key and return a compact token string.
 *
 * @param {Omit<LicensePayload, 'v'> & { v?: 1 }} payloadInput
 * @param {string | Uint8Array | CryptoKey} privateKeyInput
 * @returns {Promise<{ token: string, payload: LicensePayload }>}
 */
export async function signLicensePayload(payloadInput, privateKeyInput) {
  const validation = validateLicensePayload({
    ...payloadInput,
    v: payloadInput?.v ?? LICENSE_TOKEN_VERSION,
  });
  if (!validation.valid) {
    throw new Error(`Invalid licence payload: ${validation.error}`);
  }

  const subtle = getSubtleCrypto();
  if (!subtle) {
    throw new Error('WebCrypto SubtleCrypto is unavailable in this environment');
  }

  const privateKey = await importPrivateKey(privateKeyInput);
  const payloadJson = JSON.stringify(validation.payload);
  const payloadB64 = base64UrlEncode(textEncoder.encode(payloadJson));
  const signingInput = `${LICENSE_TOKEN_PREFIX}.${payloadB64}`;
  const sigBuffer = await subtle.sign(
    ED25519_ALGORITHM,
    privateKey,
    textEncoder.encode(signingInput),
  );
  const signatureB64 = base64UrlEncode(new Uint8Array(sigBuffer));

  return {
    token: `${signingInput}.${signatureB64}`,
    payload: validation.payload,
  };
}

/**
 * Normalize a hostname or domain pattern for case-insensitive comparison.
 * @param {string} raw
 * @returns {string}
 */
function normalizeHostname(raw) {
  if (typeof raw !== 'string') return '';
  let host = raw.trim().toLowerCase();
  if (!host) return '';
  if (host.startsWith('[') && host.endsWith(']')) {
    host = host.slice(1, -1);
  }
  if (host.endsWith('.')) {
    host = host.slice(0, -1);
  }
  return host;
}

/**
 * Check whether a normalized hostname is a local development host.
 * @param {string} normalizedHost
 * @returns {boolean}
 */
function isLocalhostHostname(normalizedHost) {
  return (
    normalizedHost === 'localhost' ||
    normalizedHost === '127.0.0.1' ||
    normalizedHost === '::1' ||
    normalizedHost.endsWith('.localhost')
  );
}

/**
 * Check whether `hostname` is permitted by an optional list of allowed domain patterns.
 * Supports exact matches (`documents.copio.dev`) and wildcard subdomain matches (`*.copio.dev`).
 * Localhost hosts (`localhost`, `127.0.0.1`, `::1`, `*.localhost`) are allowed by default
 * so local development and automated tests work with domain-restricted production keys.
 *
 * @param {string | undefined | null} hostname
 * @param {readonly string[] | undefined} allowedDomains
 * @param {{ allowLocalhost?: boolean }} [options]
 * @returns {boolean}
 */
export function isHostnameAllowedForDomains(hostname, allowedDomains, options = {}) {
  if (!Array.isArray(allowedDomains) || allowedDomains.length === 0) {
    return true;
  }
  const host = normalizeHostname(hostname || '');
  if (!host) {
    return true;
  }
  if (options.allowLocalhost !== false && isLocalhostHostname(host)) {
    return true;
  }
  for (const pattern of allowedDomains) {
    const normalizedPattern = normalizeHostname(pattern);
    if (!normalizedPattern) continue;
    if (normalizedPattern === '*' || normalizedPattern === host) {
      return true;
    }
    if (normalizedPattern.startsWith('*.')) {
      const base = normalizedPattern.slice(2);
      if (base.length > 0 && host.endsWith(`.${base}`)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Verify a Copio licence token completely offline using WebCrypto Ed25519.
 * Never throws on malformed, unknown, tampered, expired, or domain-mismatched tokens.
 *
 * @param {string} token
 * @param {{
 *   publicKeys?: Readonly<Record<string, string | Uint8Array | CryptoKey>>,
 *   buildDate?: string,
 *   hostname?: string,
 *   allowLocalhost?: boolean
 * }} [options]
 * @returns {Promise<LicenseVerificationResult>}
 */
export async function verifyLicenseToken(token, options = {}) {
  const buildDate = options.buildDate ?? BUILD_DATE;
  const publicKeys = options.publicKeys ?? LICENSE_PUBLIC_KEYS;
  const effectiveHostname =
    options.hostname !== undefined
      ? options.hostname
      : (typeof globalThis !== 'undefined' &&
          globalThis.location &&
          typeof globalThis.location.hostname === 'string'
          ? globalThis.location.hostname
          : '');

  const parsedResult = parseLicenseToken(token);
  if (!parsedResult.ok) {
    return {
      valid: false,
      code: parsedResult.code,
      reason: parsedResult.reason,
      payload: null,
      expiredForBuild: false,
      buildDate,
    };
  }

  const { parsed } = parsedResult;
  const { payload, signingInput, signatureBytes } = parsed;

  const subtle = getSubtleCrypto();
  if (!subtle) {
    return {
      valid: false,
      code: 'crypto-unavailable',
      reason: 'WebCrypto SubtleCrypto is unavailable in this environment',
      payload,
      expiredForBuild: false,
      buildDate,
    };
  }

  const keyEntry = Object.prototype.hasOwnProperty.call(publicKeys, payload.keyId)
    ? publicKeys[payload.keyId]
    : undefined;

  if (!keyEntry) {
    return {
      valid: false,
      code: 'unknown-key-id',
      reason: `Unknown signing keyId: ${payload.keyId}`,
      payload,
      expiredForBuild: false,
      buildDate,
    };
  }

  let cryptoPublicKey;
  try {
    cryptoPublicKey = await importPublicKey(keyEntry);
  } catch (err) {
    return {
      valid: false,
      code: 'crypto-unavailable',
      reason: err instanceof Error ? err.message : 'Failed to import Ed25519 public key',
      payload,
      expiredForBuild: false,
      buildDate,
    };
  }

  let signatureValid = false;
  try {
    signatureValid = await subtle.verify(
      ED25519_ALGORITHM,
      cryptoPublicKey,
      /** @type {BufferSource} */ (signatureBytes),
      textEncoder.encode(signingInput),
    );
  } catch {
    return {
      valid: false,
      code: 'crypto-unavailable',
      reason: 'Ed25519 signature verification is not supported in this environment',
      payload,
      expiredForBuild: false,
      buildDate,
    };
  }

  if (!signatureValid) {
    return {
      valid: false,
      code: 'invalid-signature',
      reason: 'Licence key signature verification failed',
      payload,
      expiredForBuild: false,
      buildDate,
    };
  }

  if (!isBuildCoveredByUpdatesUntil(buildDate, payload.updatesUntil)) {
    return {
      valid: false,
      code: 'expired',
      reason: `Licence updates ended on ${payload.updatesUntil}, before this SDK build (${buildDate})`,
      payload,
      expiredForBuild: true,
      buildDate,
    };
  }

  if (
    payload.domains &&
    payload.domains.length > 0 &&
    !isHostnameAllowedForDomains(effectiveHostname, payload.domains, {
      allowLocalhost: options.allowLocalhost,
    })
  ) {
    const normalizedHost = normalizeHostname(effectiveHostname);
    return {
      valid: false,
      code: 'domain-mismatch',
      reason: `Licence key is not valid for host "${normalizedHost}" (allowed: ${payload.domains.join(', ')})`,
      payload,
      expiredForBuild: false,
      buildDate,
    };
  }

  return {
    valid: true,
    code: 'valid',
    reason: 'Licence key is valid',
    payload,
    expiredForBuild: false,
    buildDate,
  };
}
