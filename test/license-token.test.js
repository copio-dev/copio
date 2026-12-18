// SPDX-License-Identifier: AGPL-3.0
import { expect } from '@esm-bundle/chai';
import {
  LICENSE_TOKEN_PREFIX,
  generateLicenseKeyPair,
  signLicensePayload,
  verifyLicenseToken,
} from '../sdk/license-token.js';

describe('CPO-052: Offline Ed25519 Licence Key Verification (Browser WebCrypto)', () => {
  it('verifies a signed licence token offline in the browser', async () => {
    const pair = await generateLicenseKeyPair();
    const { token, payload } = await signLicensePayload({
      keyId: 'k2026-browser',
      customer: 'Browser Corp',
      tier: 'pro',
      issuedAt: '2026-12-01',
      updatesUntil: '2027-12-01',
      domains: ['app.browser.example'],
    }, pair.privateKey);

    expect(token.startsWith(`${LICENSE_TOKEN_PREFIX}.`)).to.be.true;

    const result = await verifyLicenseToken(token, {
      publicKeys: { 'k2026-browser': pair.publicKeyBase64Url },
      buildDate: '2027-03-15T12:00:00.000Z',
    });

    expect(result.valid).to.be.true;
    expect(result.code).to.equal('valid');
    expect(result.expiredForBuild).to.be.false;
    expect(result.payload).to.deep.equal(payload);
  });

  it('detects expired-for-build and tampered tokens cleanly without throwing', async () => {
    const pair = await generateLicenseKeyPair();
    const { token } = await signLicensePayload({
      keyId: 'k2026-browser',
      customer: 'Browser Corp',
      tier: 'indie',
      issuedAt: '2026-01-01',
      updatesUntil: '2026-12-31',
    }, pair.privateKey);

    const expired = await verifyLicenseToken(token, {
      publicKeys: { 'k2026-browser': pair.publicKeyBase64Url },
      buildDate: '2027-01-01T00:00:00.000Z',
    });
    expect(expired.valid).to.be.false;
    expect(expired.code).to.equal('expired');
    expect(expired.expiredForBuild).to.be.true;

    const tampered = `${token.slice(0, -2)}${token.endsWith('AA') ? 'BB' : 'AA'}`;
    const tamperedResult = await verifyLicenseToken(tampered, {
      publicKeys: { 'k2026-browser': pair.publicKeyBase64Url },
      buildDate: '2026-06-01T00:00:00.000Z',
    });
    expect(tamperedResult.valid).to.be.false;
    expect(['invalid-signature', 'malformed']).to.include(tamperedResult.code);
  });
});
