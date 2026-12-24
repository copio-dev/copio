// SPDX-License-Identifier: AGPL-3.0
/**
 * Browser Security Regression Tests — XSS Neutralization & Strict CSP (CPO-35)
 */
import { expect } from '@esm-bundle/chai';
import '../sdk/scanner.js';
import '../sdk/handoff.js';
import { LicenseManager } from '../sdk/license.js';
import { generateLicenseKeyPair, signLicensePayload } from '../sdk/license-token.js';

function createSyntheticImageFile(name = 'test.png') {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 32, 32);
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      resolve(new File([blob], name, { type: 'image/png' }));
    }, 'image/png');
  });
}

describe('Security: XSS neutralization & Strict CSP (CPO-35)', () => {
  afterEach(() => {
    document.querySelectorAll('copio-scanner, copio-handoff, iframe[data-csp-test]').forEach((el) => el.remove());
    LicenseManager.configure({ silent: false });
    delete window.__copioXssTriggered;
  });

  it('escapes untrusted HTML/script payloads in OCR output (#ocr-body)', async () => {
    const pair = await generateLicenseKeyPair();
    const { token } = await signLicensePayload(
      {
        keyId: 'k-xss-test',
        customer: 'XSS Test',
        tier: 'pro',
        issuedAt: '2026-01-01',
        updatesUntil: '2099-12-31',
      },
      pair.privateKey,
    );
    LicenseManager.configure({
      publicKeys: { 'k-xss-test': pair.publicKeyBase64Url },
      silent: true,
    });
    await LicenseManager.setLicenseKey(token);

    const scanner = document.createElement('copio-scanner');
    scanner.setAttribute('auto-start', 'false');
    document.body.appendChild(scanner);
    await new Promise((r) => setTimeout(r, 80));

    const file = await createSyntheticImageFile('xss-doc.png');
    await scanner.addFiles([file]);

    const maliciousText = '<img src=x onerror="window.__copioXssTriggered=1"><script>window.__copioXssTriggered=2</script>';
    scanner.ocr = async () => ({ text: maliciousText, averageConfidence: 0.98 });

    const ocrBtn = scanner.shadowRoot.getElementById('btn-ocr');
    expect(ocrBtn).to.exist;
    ocrBtn.click();
    await new Promise((r) => setTimeout(r, 80));

    const ocrBody = scanner.shadowRoot.getElementById('ocr-body');
    const pre = ocrBody.querySelector('.copio-ocr-text');
    expect(pre).to.exist;
    expect(pre.textContent).to.equal(maliciousText);
    expect(ocrBody.querySelector('img')).to.equal(null);
    expect(ocrBody.querySelector('script')).to.equal(null);
    expect(window.__copioXssTriggered).to.equal(undefined);

    // Also verify OCR error message neutralization
    scanner.ocr = async () => {
      throw new Error('<img src=x onerror="window.__copioXssTriggered=3">');
    };
    ocrBtn.click();
    await new Promise((r) => setTimeout(r, 80));

    const errP = ocrBody.querySelector('.copio-ocr-error');
    expect(errP).to.exist;
    expect(errP.textContent).to.include('<img src=x onerror=');
    expect(ocrBody.querySelector('img')).to.equal(null);
    expect(window.__copioXssTriggered).to.equal(undefined);

    await LicenseManager.setLicenseKey('');
  });

  it('neutralizes malicious upgradeUrl in commercial notice toast', async () => {
    await LicenseManager.setLicenseKey('');
    LicenseManager.configure({ upgradeUrl: 'javascript:window.__copioXssTriggered=4', silent: true });

    const scanner = document.createElement('copio-scanner');
    scanner.setAttribute('auto-start', 'false');
    document.body.appendChild(scanner);
    await new Promise((r) => setTimeout(r, 80));

    const file = await createSyntheticImageFile('gate.png');
    await scanner.addFiles([file]);

    const ocrBtn = scanner.shadowRoot.getElementById('btn-ocr');
    ocrBtn.click();
    await new Promise((r) => setTimeout(r, 50));

    const link = scanner.shadowRoot.querySelector('.copio-btn-toast-upgrade');
    expect(link).to.exist;
    expect(link.getAttribute('href')).to.equal('https://copio.dev/#pricing');
    expect(window.__copioXssTriggered).to.equal(undefined);

    LicenseManager.configure({ upgradeUrl: 'https://copio.dev/#pricing' });
  });

  it('runs <copio-scanner> and <copio-handoff> under strict CSP (no unsafe-eval, no unsafe-inline scripts) with zero violations', async () => {
    const result = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('CSP harness timed out')), 8000);
      const onMessage = (event) => {
        if (event.origin !== window.location.origin) return;
        if (event.data?.type !== 'copio-csp-harness-result') return;
        clearTimeout(timer);
        window.removeEventListener('message', onMessage);
        resolve(event.data);
      };
      window.addEventListener('message', onMessage);

      const iframe = document.createElement('iframe');
      iframe.dataset.cspTest = 'true';
      iframe.src = '/test/fixtures/csp-harness.html';
      iframe.style.width = '400px';
      iframe.style.height = '400px';
      document.body.appendChild(iframe);
    });

    expect(result.error).to.equal(undefined);
    expect(result.scannerMounted).to.equal(true);
    expect(result.handoffMounted).to.equal(true);
    expect(result.importedPages).to.equal(1);
    expect(result.violations).to.deep.equal([]);
  });
});
