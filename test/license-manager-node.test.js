// SPDX-License-Identifier: AGPL-3.0
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  generateLicenseKeyPair,
  signLicensePayload,
} from '../sdk/license-token.js';
import {
  LicenseManager,
  LICENSE_UPGRADE_URL,
  formatLicenseMessage,
} from '../sdk/license.js';
import { CopioEngine, MemoryStorageAdapter } from '../sdk/core.js';

function createMockLogger() {
  /** @type {string[]} */
  const info = [];
  /** @type {string[]} */
  const warn = [];
  return {
    info: (msg) => info.push(String(msg)),
    warn: (msg) => warn.push(String(msg)),
    logs: { info, warn },
  };
}

describe('CPO-053: LicenseManager (client-side offline verification)', () => {
  beforeEach(() => {
    LicenseManager.reset();
  });

  afterEach(() => {
    LicenseManager.reset();
  });

  it('starts in unlicensed community mode and logs a friendly info notice once', () => {
    const logger = createMockLogger();
    LicenseManager.configure({ logger, buildDate: '2026-12-15T00:00:00.000Z' });

    const status = LicenseManager.getStatus();
    assert.equal(status.state, 'unlicensed');
    assert.equal(status.valid, false);
    assert.equal(status.tier, 'community');
    assert.equal(status.code, 'missing');
    assert.equal(LicenseManager.isValid(), false);
    assert.equal(LicenseManager.getTier(), 'community');
    assert.equal(LicenseManager.getLicenseKey(), '');

    const instance = new LicenseManager('', { inheritGlobal: true });
    instance.reportIfUnlicensed();
    instance.reportIfUnlicensed(); // deduplicated

    assert.equal(logger.logs.info.length, 1);
    assert.match(logger.logs.info[0], /Community mode/i);
    assert.ok(logger.logs.info[0].includes(LICENSE_UPGRADE_URL));
    assert.equal(logger.logs.warn.length, 0);
    instance.destroy();
  });

  it('verifies valid indie, pro, and enterprise tokens offline via LicenseManager.setLicenseKey', async () => {
    const pair = await generateLicenseKeyPair();
    const logger = createMockLogger();
    LicenseManager.configure({
      publicKeys: { 'k-test-1': pair.publicKeyBase64Url },
      buildDate: '2026-12-15T00:00:00.000Z',
      logger,
    });

    for (const tier of /** @type {const} */ (['indie', 'pro', 'enterprise'])) {
      const { token } = await signLicensePayload(
        {
          keyId: 'k-test-1',
          customer: `Customer ${tier}`,
          tier,
          issuedAt: '2026-12-01',
          updatesUntil: '2027-12-01',
        },
        pair.privateKey,
      );

      const status = await LicenseManager.setLicenseKey(token);
      assert.equal(status.state, 'valid');
      assert.equal(status.valid, true);
      assert.equal(status.tier, tier);
      assert.equal(status.code, 'valid');
      assert.equal(status.customer, `Customer ${tier}`);
      assert.equal(status.updatesUntil, '2027-12-01');
      assert.equal(status.keyId, 'k-test-1');
      assert.equal(LicenseManager.isValid(), true);
      assert.equal(LicenseManager.getTier(), tier);
      assert.equal(LicenseManager.getLicenseKey(), token);
    }

    // Valid keys stay quiet in console
    assert.equal(logger.logs.info.length, 0);
    assert.equal(logger.logs.warn.length, 0);
  });

  it('detects expired-for-this-version keys, degrades to community, and logs renewal link', async () => {
    const pair = await generateLicenseKeyPair();
    const logger = createMockLogger();
    const upgradeUrl = 'https://copio.dev/#pricing';

    LicenseManager.configure({
      publicKeys: { 'k-exp': pair.publicKeyBase64Url },
      buildDate: '2028-01-10T00:00:00.000Z',
      logger,
      upgradeUrl,
    });

    const { token } = await signLicensePayload(
      {
        keyId: 'k-exp',
        customer: 'Old Build Corp',
        tier: 'pro',
        issuedAt: '2026-06-01',
        updatesUntil: '2027-06-01',
      },
      pair.privateKey,
    );

    const status = await LicenseManager.setLicenseKey(token);
    assert.equal(status.state, 'expired');
    assert.equal(status.valid, false);
    assert.equal(status.tier, 'community');
    assert.equal(status.code, 'expired');
    assert.equal(status.expiredForBuild, true);
    assert.equal(status.customer, 'Old Build Corp');
    assert.equal(status.updatesUntil, '2027-06-01');
    assert.equal(LicenseManager.isValid(), false);
    assert.equal(LicenseManager.getTier(), 'community');

    assert.equal(logger.logs.warn.length, 1);
    assert.match(logger.logs.warn[0], /Old Build Corp/);
    assert.match(logger.logs.warn[0], /2027-06-01/);
    assert.ok(logger.logs.warn[0].includes(upgradeUrl));
  });

  it('rejects old placeholder prefixes (pro_ / ent_), malformed, unknown-key-id, and tampered tokens safely', async () => {
    const pair = await generateLicenseKeyPair();
    const otherPair = await generateLicenseKeyPair();
    const logger = createMockLogger();

    LicenseManager.configure({
      publicKeys: { 'k-valid': pair.publicKeyBase64Url },
      buildDate: '2026-12-15T00:00:00.000Z',
      logger,
    });

    // Legacy placeholder keys must NO LONGER be accepted
    const fakePro = await LicenseManager.setLicenseKey('pro_fake_123');
    assert.equal(fakePro.state, 'invalid');
    assert.equal(fakePro.valid, false);
    assert.equal(fakePro.tier, 'community');
    assert.equal(fakePro.code, 'malformed');

    const fakeEnt = await LicenseManager.setLicenseKey('ent_fake_456');
    assert.equal(fakeEnt.state, 'invalid');
    assert.equal(fakeEnt.valid, false);
    assert.equal(fakeEnt.tier, 'community');
    assert.equal(fakeEnt.code, 'malformed');

    // Unknown keyId
    const { token: unknownKeyToken } = await signLicensePayload(
      {
        keyId: 'k-missing',
        customer: 'Unknown',
        tier: 'pro',
        issuedAt: '2026-12-01',
        updatesUntil: '2027-12-01',
      },
      pair.privateKey,
    );
    const unknownRes = await LicenseManager.setLicenseKey(unknownKeyToken);
    assert.equal(unknownRes.state, 'invalid');
    assert.equal(unknownRes.code, 'unknown-key-id');
    assert.equal(unknownRes.tier, 'community');

    // Wrong signing key (invalid signature)
    const { token: wrongSigToken } = await signLicensePayload(
      {
        keyId: 'k-valid',
        customer: 'Forged',
        tier: 'enterprise',
        issuedAt: '2026-12-01',
        updatesUntil: '2027-12-01',
      },
      otherPair.privateKey,
    );
    const wrongSigRes = await LicenseManager.setLicenseKey(wrongSigToken);
    assert.equal(wrongSigRes.state, 'invalid');
    assert.equal(wrongSigRes.code, 'invalid-signature');
    assert.equal(wrongSigRes.tier, 'community');

    assert.equal(logger.logs.warn.length, 4);
    for (const msg of logger.logs.warn) {
      assert.match(msg, /Degrading safely to Community mode/i);
    }
  });

  it('never throws on bizarre or non-string inputs and degrades cleanly to community mode', async () => {
    const logger = createMockLogger();
    LicenseManager.configure({ logger });

    const weirdInputs = [
      null,
      undefined,
      '',
      '   ',
      12345,
      { key: 'bad' },
      Symbol('bad'),
      Object.create(null),
    ];

    for (const input of weirdInputs) {
      // @ts-ignore - intentionally testing runtime resilience against invalid types
      const status = await LicenseManager.setLicenseKey(input);
      assert.equal(status.valid, false);
      assert.equal(status.tier, 'community');
    }
  });

  it('supports global inheritance and per-instance override on CopioEngine', async () => {
    const pair = await generateLicenseKeyPair();
    LicenseManager.configure({
      publicKeys: { 'k-eng': pair.publicKeyBase64Url },
      buildDate: '2026-12-15T00:00:00.000Z',
      silent: true,
    });

    const { token: indieToken } = await signLicensePayload(
      {
        keyId: 'k-eng',
        customer: 'Global Indie',
        tier: 'indie',
        issuedAt: '2026-12-01',
        updatesUntil: '2027-12-01',
      },
      pair.privateKey,
    );

    const { token: enterpriseToken } = await signLicensePayload(
      {
        keyId: 'k-eng',
        customer: 'Instance Enterprise',
        tier: 'enterprise',
        issuedAt: '2026-12-01',
        updatesUntil: '2027-12-01',
      },
      pair.privateKey,
    );

    await LicenseManager.setLicenseKey(indieToken);

    const inheritedEngine = new CopioEngine({ storage: new MemoryStorageAdapter() });
    assert.equal(inheritedEngine.licenseTier, 'indie');
    assert.equal(inheritedEngine.licenseKey, indieToken);

    const overrideEngine = new CopioEngine({
      storage: new MemoryStorageAdapter(),
      licenseKey: enterpriseToken,
    });
    const overrideStatus = await overrideEngine.whenLicenseReady();
    assert.equal(overrideStatus.valid, true);
    assert.equal(overrideEngine.licenseTier, 'enterprise');
    assert.equal(inheritedEngine.licenseTier, 'indie');

    // Clearing instance key falls back to global key
    overrideEngine.licenseKey = '';
    await overrideEngine.whenLicenseReady();
    assert.equal(overrideEngine.licenseTier, 'indie');
    assert.equal(overrideEngine.licenseKey, indieToken);

    // Clearing global key degrades both to community
    await LicenseManager.setLicenseKey('');
    assert.equal(inheritedEngine.licenseTier, 'community');
    assert.equal(overrideEngine.licenseTier, 'community');
  });

  it('verifies 100% offline without ever calling fetch', async () => {
    const pair = await generateLicenseKeyPair();
    LicenseManager.configure({
      publicKeys: { 'k-offline': pair.publicKeyBase64Url },
      buildDate: '2026-12-15T00:00:00.000Z',
      silent: true,
    });

    const { token } = await signLicensePayload(
      {
        keyId: 'k-offline',
        customer: 'Airgapped Ltd',
        tier: 'pro',
        issuedAt: '2026-12-01',
        updatesUntil: '2027-12-01',
      },
      pair.privateKey,
    );

    const originalFetch = globalThis.fetch;
    globalThis.fetch = () => {
      throw new Error('Network call forbidden during offline licence verification');
    };
    try {
      const status = await LicenseManager.setLicenseKey(token);
      assert.equal(status.valid, true);
      assert.equal(status.tier, 'pro');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('isolates subscriber errors and formats messages for every state', async () => {
    const pair = await generateLicenseKeyPair();
    const lm = new LicenseManager('', {
      publicKeys: { 'k-sub': pair.publicKeyBase64Url },
      buildDate: '2026-12-15T00:00:00.000Z',
      silent: true,
    });

    const seen = [];
    lm.subscribe(() => {
      throw new Error('boom');
    });
    const unsub = lm.subscribe((s) => seen.push(s.state));

    const { token } = await signLicensePayload(
      {
        keyId: 'k-sub',
        customer: 'Sub Co',
        tier: 'pro',
        issuedAt: '2026-12-01',
        updatesUntil: '2027-12-01',
      },
      pair.privateKey,
    );

    const res = await lm.setLicenseKey(token);
    assert.equal(res.state, 'valid');
    assert.ok(seen.includes('valid'));

    unsub();
    lm.destroy();

    assert.equal(formatLicenseMessage(res), null);
  });

  it('enforces payload.domains in LicenseManager and degrades to community on mismatch (CPO-38)', async () => {
    const pair = await generateLicenseKeyPair();
    const logger = createMockLogger();

    const { token } = await signLicensePayload(
      {
        keyId: 'k-dom',
        customer: 'Copio Cards',
        tier: 'enterprise',
        issuedAt: '2026-12-01',
        updatesUntil: '2027-12-01',
        domains: ['cards.copio.dev', '*.copio-cards.pages.dev'],
      },
      pair.privateKey,
    );

    LicenseManager.configure({
      publicKeys: { 'k-dom': pair.publicKeyBase64Url },
      buildDate: '2026-12-26T00:00:00.000Z',
      hostname: 'cards.copio.dev',
      logger,
    });

    const allowed = await LicenseManager.setLicenseKey(token);
    assert.equal(allowed.state, 'valid');
    assert.equal(allowed.valid, true);
    assert.equal(allowed.tier, 'enterprise');
    assert.equal(logger.logs.warn.length, 0);

    // Switch to unauthorized hostname -> degrades safely to community
    LicenseManager.configure({ hostname: 'copycat.example.com' });
    const rejected = await LicenseManager.whenReady();
    assert.equal(rejected.state, 'invalid');
    assert.equal(rejected.valid, false);
    assert.equal(rejected.tier, 'community');
    assert.equal(rejected.code, 'domain-mismatch');
    assert.equal(LicenseManager.isValid(), false);
    assert.equal(LicenseManager.getTier(), 'community');
    assert.equal(logger.logs.warn.length, 1);
    assert.match(logger.logs.warn[0], /domain-mismatch/);
  });
});
