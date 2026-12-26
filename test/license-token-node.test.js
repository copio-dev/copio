// SPDX-License-Identifier: AGPL-3.0
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  LICENSE_TOKEN_PREFIX,
  base64UrlEncode,
  base64UrlDecode,
  parseIsoDateToMs,
  isBuildCoveredByUpdatesUntil,
  isHostnameAllowedForDomains,
  validateLicensePayload,
  parseLicenseToken,
  generateLicenseKeyPair,
  signLicensePayload,
  verifyLicenseToken,
} from '../sdk/license-token.js';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const issueScript = path.join(rootDir, 'scripts/license/issue.mjs');

describe('CPO-052: Licence key format, Ed25519 signing & offline verification (Node)', () => {
  it('round-trips base64url encoding and rejects invalid inputs', () => {
    const sample = new Uint8Array([0, 1, 2, 251, 252, 253, 254, 255]);
    const encoded = base64UrlEncode(sample);
    assert.doesNotMatch(encoded, /[+/=]/);
    assert.deepEqual(base64UrlDecode(encoded), sample);

    assert.throws(() => base64UrlDecode(''));
    assert.throws(() => base64UrlDecode('abc+def'));
    assert.throws(() => base64UrlDecode('a')); // invalid length mod 4 === 1
  });

  it('validates ISO-8601 dates and perpetual updatesUntil semantics', () => {
    assert.equal(parseIsoDateToMs('2026-02-30'), null);
    assert.equal(parseIsoDateToMs('not-a-date'), null);
    assert.notEqual(parseIsoDateToMs('2026-12-01'), null);
    assert.notEqual(parseIsoDateToMs('2026-12-01T12:34:56.789Z'), null);

    // Date-only updatesUntil is inclusive through 23:59:59.999Z of that day
    assert.equal(isBuildCoveredByUpdatesUntil('2027-12-01T00:00:00.000Z', '2027-12-01'), true);
    assert.equal(isBuildCoveredByUpdatesUntil('2027-12-01T23:59:59.999Z', '2027-12-01'), true);
    assert.equal(isBuildCoveredByUpdatesUntil('2027-12-02T00:00:00.000Z', '2027-12-01'), false);

    // Full timestamp comparison
    assert.equal(
      isBuildCoveredByUpdatesUntil('2027-12-01T12:00:00.000Z', '2027-12-01T12:00:00.000Z'),
      true,
    );
    assert.equal(
      isBuildCoveredByUpdatesUntil('2027-12-01T12:00:00.001Z', '2027-12-01T12:00:00.000Z'),
      false,
    );
  });

  it('validates payload schema and rejects invalid fields', () => {
    const valid = validateLicensePayload({
      v: 1,
      keyId: 'k2026-01',
      customer: 'Acme Corp',
      tier: 'pro',
      issuedAt: '2026-12-01',
      updatesUntil: '2027-12-01',
      projects: ['portal'],
      domains: ['app.acme.com', '*.acme.com'],
    });
    assert.equal(valid.valid, true);

    assert.equal(validateLicensePayload(null).valid, false);
    assert.equal(validateLicensePayload({ v: 2, keyId: 'k1', customer: 'A', tier: 'pro', issuedAt: '2026-01-01', updatesUntil: '2027-01-01' }).valid, false);
    assert.equal(validateLicensePayload({ v: 1, keyId: 'k1', customer: 'A', tier: 'gold', issuedAt: '2026-01-01', updatesUntil: '2027-01-01' }).valid, false);
    assert.equal(validateLicensePayload({ v: 1, keyId: 'k1', customer: 'A', tier: 'indie', issuedAt: '2027-01-01', updatesUntil: '2026-01-01' }).valid, false);
    assert.equal(validateLicensePayload({ v: 1, keyId: 'k1', customer: 'A', tier: 'enterprise', issuedAt: '2026-01-01', updatesUntil: '2027-01-01', domains: [''] }).valid, false);
  });

  it('signs and verifies a licence key round-trip for all tiers', async () => {
    const pair = await generateLicenseKeyPair();
    const publicKeys = { 'k2026-01': pair.publicKeyBase64Url };

    for (const tier of /** @type {const} */ (['indie', 'pro', 'enterprise'])) {
      const { token, payload } = await signLicensePayload({
        keyId: 'k2026-01',
        customer: `Customer ${tier}`,
        tier,
        issuedAt: '2026-12-01',
        updatesUntil: '2027-12-01',
        projects: ['scanner-app'],
        domains: ['app.example.com'],
      }, pair.privateKeyPem);

      assert.ok(token.startsWith(`${LICENSE_TOKEN_PREFIX}.`));
      assert.equal(token.split('.').length, 3);

      const result = await verifyLicenseToken(token, {
        publicKeys,
        buildDate: '2027-06-15T10:00:00.000Z',
      });

      assert.equal(result.valid, true);
      assert.equal(result.code, 'valid');
      assert.equal(result.expiredForBuild, false);
      assert.deepEqual(result.payload, payload);
    }
  });

  it('enforces perpetual semantics: valid forever for older builds, expired for newer builds', async () => {
    const pair = await generateLicenseKeyPair();
    const publicKeys = { 'k2026-01': pair.publicKeyBase64Url };

    const { token } = await signLicensePayload({
      keyId: 'k2026-01',
      customer: 'Perpetual Co',
      tier: 'pro',
      issuedAt: '2025-01-01',
      updatesUntil: '2026-01-01',
    }, pair.privateKeyBase64Url);

    // Even though current wall-clock time is after 2026-01-01, an SDK build from 2025 stays valid forever
    const olderBuild = await verifyLicenseToken(token, {
      publicKeys,
      buildDate: '2025-12-31T23:59:59.000Z',
    });
    assert.equal(olderBuild.valid, true);
    assert.equal(olderBuild.code, 'valid');
    assert.equal(olderBuild.expiredForBuild, false);

    // An SDK build released after updatesUntil is flagged as expired
    const newerBuild = await verifyLicenseToken(token, {
      publicKeys,
      buildDate: '2026-01-02T00:00:00.000Z',
    });
    assert.equal(newerBuild.valid, false);
    assert.equal(newerBuild.code, 'expired');
    assert.equal(newerBuild.expiredForBuild, true);
    assert.equal(newerBuild.payload?.customer, 'Perpetual Co');
  });

  it('supports key rotation via keyId in the public key ring', async () => {
    const key1 = await generateLicenseKeyPair();
    const key2 = await generateLicenseKeyPair();

    const keyRing = {
      'k2026-01': key1.publicKeyBase64Url,
      'k2027-01': key2.publicKeyBase64Url,
    };

    const { token: token1 } = await signLicensePayload({
      keyId: 'k2026-01',
      customer: 'Legacy Customer',
      tier: 'indie',
      issuedAt: '2026-01-01',
      updatesUntil: '2027-01-01',
    }, key1.privateKey);

    const { token: token2 } = await signLicensePayload({
      keyId: 'k2027-01',
      customer: 'New Customer',
      tier: 'enterprise',
      issuedAt: '2027-01-01',
      updatesUntil: '2028-01-01',
    }, key2.privateKey);

    const res1 = await verifyLicenseToken(token1, { publicKeys: keyRing, buildDate: '2026-06-01' });
    const res2 = await verifyLicenseToken(token2, { publicKeys: keyRing, buildDate: '2027-06-01' });
    assert.equal(res1.valid, true);
    assert.equal(res2.valid, true);

    // Removing k2026-01 revokes token1 without affecting token2
    const revokedRing = { 'k2027-01': key2.publicKeyBase64Url };
    const revokedRes = await verifyLicenseToken(token1, { publicKeys: revokedRing, buildDate: '2026-06-01' });
    assert.equal(revokedRes.valid, false);
    assert.equal(revokedRes.code, 'unknown-key-id');
  });

  it('rejects tampered payloads, altered signatures, wrong keys, and malformed tokens without throwing', async () => {
    const pair = await generateLicenseKeyPair();
    const otherPair = await generateLicenseKeyPair();
    const publicKeys = { 'k2026-01': pair.publicKeyBase64Url };

    const { token } = await signLicensePayload({
      keyId: 'k2026-01',
      customer: 'Honest Co',
      tier: 'indie',
      issuedAt: '2026-12-01',
      updatesUntil: '2027-12-01',
    }, pair.privateKey);

    const [prefix, payloadB64, sigB64] = token.split('.');

    // 1. Tamper payload (upgrade tier from indie -> enterprise)
    const parsed = parseLicenseToken(token);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    const tamperedPayload = { ...parsed.parsed.payload, tier: 'enterprise' };
    const tamperedPayloadB64 = base64UrlEncode(new TextEncoder().encode(JSON.stringify(tamperedPayload)));
    const tamperedToken = `${prefix}.${tamperedPayloadB64}.${sigB64}`;
    const tamperedRes = await verifyLicenseToken(tamperedToken, { publicKeys, buildDate: '2026-12-15' });
    assert.equal(tamperedRes.valid, false);
    assert.equal(tamperedRes.code, 'invalid-signature');

    // 2. Flip a byte in the signature
    const sigBytes = base64UrlDecode(sigB64);
    sigBytes[0] ^= 0xff;
    const badSigToken = `${prefix}.${payloadB64}.${base64UrlEncode(sigBytes)}`;
    const badSigRes = await verifyLicenseToken(badSigToken, { publicKeys, buildDate: '2026-12-15' });
    assert.equal(badSigRes.valid, false);
    assert.equal(badSigRes.code, 'invalid-signature');

    // 3. Wrong public key
    const wrongKeyRes = await verifyLicenseToken(token, {
      publicKeys: { 'k2026-01': otherPair.publicKeyBase64Url },
      buildDate: '2026-12-15',
    });
    assert.equal(wrongKeyRes.valid, false);
    assert.equal(wrongKeyRes.code, 'invalid-signature');

    // 4. Missing & malformed tokens
    assert.equal((await verifyLicenseToken('')).code, 'missing');
    assert.equal((await verifyLicenseToken('not.a.valid.token')).code, 'malformed');
    assert.equal((await verifyLicenseToken('wrong_prefix.abc.def')).code, 'malformed');
  });

  it('CLI scripts/license/issue.mjs completes keygen -> issue -> verify round-trip', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'copio-lic-test-'));
    try {
      const pemPath = path.join(tmpDir, 'k2026-test.pem');

      // 1. Generate keypair
      const keygenOut = await execFileAsync('node', [
        issueScript,
        '--keygen',
        '--key-id', 'k2026-test',
        '--out', pemPath,
        '--json',
      ]);
      const keygenData = JSON.parse(keygenOut.stdout);
      assert.equal(keygenData.keyId, 'k2026-test');
      assert.equal(typeof keygenData.publicKey, 'string');
      assert.equal(keygenData.publicKey.length, 43);

      // Verify private key file permissions (0600 on POSIX)
      const fileStat = await stat(pemPath);
      assert.equal(fileStat.mode & 0o777, 0o600);

      // 2. Issue token
      const issueOut = await execFileAsync('node', [
        issueScript,
        '--customer', 'CLI Test Corp',
        '--tier', 'pro',
        '--key-id', 'k2026-test',
        '--issued-at', '2026-12-01',
        '--updates-until', '2027-12-01',
        '--projects', 'web-portal,mobile-web',
        '--domains', 'app.clitest.example,*.clitest.example',
        '--private-key', pemPath,
        '--json',
      ]);
      const issued = JSON.parse(issueOut.stdout);
      assert.ok(issued.token.startsWith('copio_lic_v1.'));
      assert.deepEqual(issued.payload.projects, ['web-portal', 'mobile-web']);
      assert.deepEqual(issued.payload.domains, ['app.clitest.example', '*.clitest.example']);

      // 3. Verify token via CLI (valid build date)
      const verifyOk = await execFileAsync('node', [
        issueScript,
        '--verify', issued.token,
        '--public-key', keygenData.publicKey,
        '--build-date', '2027-06-01',
        '--json',
      ]);
      const verifiedOk = JSON.parse(verifyOk.stdout);
      assert.equal(verifiedOk.valid, true);
      assert.equal(verifiedOk.code, 'valid');
      assert.equal(verifiedOk.payload.customer, 'CLI Test Corp');

      // 4. Verify token via CLI (expired build date exits with non-zero status)
      await assert.rejects(
        () => execFileAsync('node', [
          issueScript,
          '--verify', issued.token,
          '--public-key', keygenData.publicKey,
          '--build-date', '2028-01-01',
          '--json',
        ]),
        (err) => {
          const parsed = JSON.parse(err.stdout);
          assert.equal(parsed.valid, false);
          assert.equal(parsed.code, 'expired');
          return true;
        },
      );

      // 5. Verify token via CLI with --hostname (matching vs mismatched host)
      const verifyHostOk = await execFileAsync('node', [
        issueScript,
        '--verify', issued.token,
        '--public-key', keygenData.publicKey,
        '--build-date', '2027-06-01',
        '--hostname', 'sub.clitest.example',
        '--json',
      ]);
      assert.equal(JSON.parse(verifyHostOk.stdout).valid, true);

      await assert.rejects(
        () => execFileAsync('node', [
          issueScript,
          '--verify', issued.token,
          '--public-key', keygenData.publicKey,
          '--build-date', '2027-06-01',
          '--hostname', 'unauthorized.example',
          '--json',
        ]),
        (err) => {
          const parsed = JSON.parse(err.stdout);
          assert.equal(parsed.valid, false);
          assert.equal(parsed.code, 'domain-mismatch');
          return true;
        },
      );
    } finally {
      await rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('enforces payload.domains against runtime hostname with wildcard and localhost support (CPO-38)', async () => {
    // Direct helper checks
    assert.equal(isHostnameAllowedForDomains('any.example.com', undefined), true);
    assert.equal(isHostnameAllowedForDomains('any.example.com', []), true);
    assert.equal(isHostnameAllowedForDomains('DOCUMENTS.COPIO.DEV.', ['documents.copio.dev']), true);
    assert.equal(isHostnameAllowedForDomains('preview.copio-documents.pages.dev', ['*.copio-documents.pages.dev']), true);
    assert.equal(isHostnameAllowedForDomains('copio-documents.pages.dev', ['*.copio-documents.pages.dev']), false);
    assert.equal(isHostnameAllowedForDomains('evilcopio.dev', ['*.copio.dev']), false);
    assert.equal(isHostnameAllowedForDomains('localhost', ['documents.copio.dev']), true);
    assert.equal(isHostnameAllowedForDomains('127.0.0.1', ['documents.copio.dev']), true);
    assert.equal(isHostnameAllowedForDomains('[::1]', ['documents.copio.dev']), true);
    assert.equal(isHostnameAllowedForDomains('app.localhost', ['documents.copio.dev']), true);
    assert.equal(
      isHostnameAllowedForDomains('localhost', ['documents.copio.dev'], { allowLocalhost: false }),
      false,
    );

    const pair = await generateLicenseKeyPair();
    const publicKeys = { 'k2026-dom': pair.publicKeyBase64Url };

    const { token: boundToken } = await signLicensePayload(
      {
        keyId: 'k2026-dom',
        customer: 'Copio Documents',
        tier: 'enterprise',
        issuedAt: '2026-12-01',
        updatesUntil: '2027-12-01',
        domains: ['documents.copio.dev', '*.copio-documents.pages.dev'],
      },
      pair.privateKey,
    );

    const { token: unboundToken } = await signLicensePayload(
      {
        keyId: 'k2026-dom',
        customer: 'Unbound Corp',
        tier: 'pro',
        issuedAt: '2026-12-01',
        updatesUntil: '2027-12-01',
      },
      pair.privateKey,
    );

    const buildDate = '2026-12-26T00:00:00.000Z';

    // Exact match
    const exact = await verifyLicenseToken(boundToken, {
      publicKeys,
      buildDate,
      hostname: 'documents.copio.dev',
    });
    assert.equal(exact.valid, true);
    assert.equal(exact.code, 'valid');

    // Wildcard subdomain match
    const preview = await verifyLicenseToken(boundToken, {
      publicKeys,
      buildDate,
      hostname: 'feature-cpo-38.copio-documents.pages.dev',
    });
    assert.equal(preview.valid, true);
    assert.equal(preview.code, 'valid');

    // Localhost allowed by default
    const local = await verifyLicenseToken(boundToken, {
      publicKeys,
      buildDate,
      hostname: 'localhost',
    });
    assert.equal(local.valid, true);

    // Unauthorized domain rejected
    const bad = await verifyLicenseToken(boundToken, {
      publicKeys,
      buildDate,
      hostname: 'evil.example.com',
    });
    assert.equal(bad.valid, false);
    assert.equal(bad.code, 'domain-mismatch');
    assert.equal(
      bad.reason,
      'Licence key is not valid for host "evil.example.com" (allowed: documents.copio.dev, *.copio-documents.pages.dev)',
    );

    // Unbound key works on any domain
    const unbound = await verifyLicenseToken(unboundToken, {
      publicKeys,
      buildDate,
      hostname: 'anywhere.example.com',
    });
    assert.equal(unbound.valid, true);
    assert.equal(unbound.code, 'valid');
  });
});
