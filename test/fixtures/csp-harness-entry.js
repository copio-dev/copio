// SPDX-License-Identifier: AGPL-3.0
/**
 * Strict CSP verification entry script (loaded via external module script — zero inline scripts, zero eval).
 */
import { setAssetBase } from '../../js/utils/module-loader.js';
setAssetBase('/');
import '../../sdk/scanner.js';
import '../../sdk/handoff.js';

const violations = [];
document.addEventListener('securitypolicyviolation', (e) => {
  violations.push({
    effectiveDirective: e.effectiveDirective,
    violatedDirective: e.violatedDirective,
    blockedURI: e.blockedURI,
    sourceFile: e.sourceFile,
    lineNumber: e.lineNumber,
  });
});

async function runHarness() {
  const scanner = /** @type {any} */ (document.getElementById('csp-scanner'));
  const handoff = /** @type {any} */ (document.getElementById('csp-handoff'));

  await customElements.whenDefined('copio-scanner');
  await customElements.whenDefined('copio-handoff');

  // Give Shadow DOM a frame to settle
  await new Promise((r) => setTimeout(r, 100));

  // Verify synthetic page capture / import works under strict CSP (img-src blob: data:)
  const canvas = document.createElement('canvas');
  canvas.width = 40;
  canvas.height = 40;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(0, 0, 40, 40);
  }
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  let importedPages = 0;
  if (scanner && typeof scanner.addFiles === 'function' && blob) {
    const file = new File([blob], 'csp-test.png', { type: 'image/png' });
    await scanner.addFiles([file]);
    const pages = await scanner.getPages();
    importedPages = pages.length;
  }

  // Allow any async CSP violation events to flush
  await new Promise((r) => setTimeout(r, 150));

  const result = {
    type: 'copio-csp-harness-result',
    scannerMounted: Boolean(scanner?.shadowRoot?.querySelector('.copio-scanner-container')),
    handoffMounted: Boolean(handoff?.shadowRoot?.querySelector('.copio-handoff-shell')),
    importedPages,
    violations,
  };

  window.parent.postMessage(result, window.location.origin);
}

runHarness().catch((err) => {
  window.parent.postMessage(
    {
      type: 'copio-csp-harness-result',
      error: err?.message || String(err),
      violations,
    },
    window.location.origin,
  );
});
