import { expect } from '@esm-bundle/chai';

function waitForIframeLoad(iframe) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out loading /index.html iframe')), 8000);
    iframe.addEventListener(
      'load',
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });
}

function wait(ms = 40) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe('CPO-085: Live Interactive Demo (Dynamic Snippet & StackBlitz Links)', () => {
  let iframe;

  afterEach(() => {
    if (iframe) {
      iframe.remove();
      iframe = null;
    }
  });

  it('includes 1-click StackBlitz & Codespaces links for all frameworks in index.html', async () => {
    const res = await fetch('/index.html');
    expect(res.status).to.equal(200);
    const html = await res.text();

    const expectedLinks = [
      'https://stackblitz.com/github/edwilliams/copio/tree/master/examples/vanilla',
      'https://stackblitz.com/github/edwilliams/copio/tree/master/examples/react',
      'https://stackblitz.com/github/edwilliams/copio/tree/master/examples/vue',
      'https://stackblitz.com/github/edwilliams/copio/tree/master/examples/angular',
      'https://codespaces.new/edwilliams/copio',
    ];

    for (const url of expectedLinks) {
      expect(html).to.include(`href="${url}"`);
    }

    expect(html).to.include('data-container-btn="inline"');
    expect(html).to.include('id="dynamic-code-snippet"');
    expect(html).to.include('id="custom-accent-input"');
  });

  it('dynamically updates the live code snippet to match selected host mode and theme tokens', async () => {
    iframe = document.createElement('iframe');
    iframe.style.width = '1280px';
    iframe.style.height = '800px';
    iframe.src = '/index.html';
    document.body.appendChild(iframe);

    await waitForIframeLoad(iframe);
    await wait(150);

    const doc = iframe.contentDocument;
    const snippetEl = doc.getElementById('dynamic-code-snippet');
    expect(snippetEl).to.exist;

    // Initial state: modal + dark theme
    expect(snippetEl.textContent).to.include('.copio-modal');
    expect(snippetEl.textContent).to.include('width: 360px;');
    expect(snippetEl.textContent).to.include('theme="dark"');
    expect(snippetEl.textContent).to.include('--copio-color-primary: #38bdf8;');

    // Switch host mode to drawer
    doc.querySelector('[data-container-btn="drawer"]').click();
    await wait(30);
    expect(snippetEl.textContent).to.include('.copio-drawer');
    expect(snippetEl.textContent).to.include('width: 480px;');

    // Switch host mode to inline card
    doc.querySelector('[data-container-btn="inline"]').click();
    await wait(30);
    expect(snippetEl.textContent).to.include('.copio-inline-card');
    expect(snippetEl.textContent).to.include('width: 440px;');

    // Switch host mode to full view
    doc.querySelector('[data-container-btn="full"]').click();
    await wait(30);
    expect(snippetEl.textContent).to.include('.copio-full-view');
    expect(snippetEl.textContent).to.include('height: 100dvh;');

    // Switch theme to light
    doc.querySelector('[data-theme-btn="light"]').click();
    await wait(30);
    expect(snippetEl.textContent).to.include('theme="light"');
    expect(snippetEl.textContent).to.include('--copio-color-bg: #f8fafc;');
    expect(snippetEl.textContent).to.include('--copio-color-primary: #0284c7;');

    // Switch theme to brand (emerald)
    doc.querySelector('[data-theme-btn="brand"]').click();
    await wait(30);
    expect(snippetEl.textContent).to.include('theme="brand"');
    expect(snippetEl.textContent).to.include('--copio-color-primary: #10b981;');

    // Customize accent color token
    const accentInput = doc.getElementById('custom-accent-input');
    accentInput.value = '#e11d48';
    accentInput.dispatchEvent(new iframe.contentWindow.Event('input', { bubbles: true }));
    await wait(30);
    expect(snippetEl.textContent).to.include('--copio-color-primary: #e11d48;');
  });
});

describe('CPO-103: /sandbox Route & Mobile Responsive Layout', () => {
  let iframe;

  afterEach(() => {
    if (iframe) {
      iframe.remove();
      iframe = null;
    }
  });

  it('serves /sandbox/index.html with root-relative /dist/ imports, setAssetBase, and valid favicons', async () => {
    const res = await fetch('/sandbox/index.html');
    expect(res.status).to.equal(200);
    const html = await res.text();

    expect(html).to.include("import { COPIO_EVENTS } from '/dist/scanner.js'");
    expect(html).to.include("import { registerService, LicenseManager } from '/dist/core.js'");
    expect(html).to.include("import { setAssetBase } from '/dist/index.js'");
    expect(html).to.include("setAssetBase('/dist/')");
    expect(html).to.include('href="/copio.svg"');
    expect(html).to.include('href="/favicon.ico"');
    expect(html).to.not.include('assets/icons/favicon');
  });

  for (const vp of [
    { name: '375x667', width: 375, height: 667 },
    { name: '390x844', width: 390, height: 844 },
  ]) {
    it(`renders /sandbox/index.html cleanly at ${vp.name} with zero horizontal overflow and responsive controls`, async () => {
      iframe = document.createElement('iframe');
      iframe.style.width = `${vp.width}px`;
      iframe.style.height = `${vp.height}px`;
      iframe.style.border = '0';
      iframe.src = '/sandbox/index.html';
      document.body.appendChild(iframe);

      await waitForIframeLoad(iframe);
      await wait(150);

      const doc = iframe.contentDocument;
      const win = iframe.contentWindow;

      // Default mobile state: no horizontal overflow, controls collapsed, inspector collapsed
      expect(doc.documentElement.scrollWidth).to.be.at.most(vp.width);
      const controlsToggle = doc.getElementById('toggle-controls-btn');
      const controlsPanel = doc.getElementById('sandbox-controls');
      const inspectorDrawer = doc.getElementById('inspector-drawer');
      const mobileInspectorBtn = doc.getElementById('mobile-toggle-inspector-btn');

      expect(controlsToggle).to.exist;
      expect(controlsToggle.getAttribute('aria-expanded')).to.equal('false');
      expect(win.getComputedStyle(controlsPanel).display).to.equal('none');
      expect(win.getComputedStyle(inspectorDrawer).display).to.equal('none');

      // Expand mobile controls and verify zero horizontal overflow
      controlsToggle.click();
      await wait(40);
      expect(controlsToggle.getAttribute('aria-expanded')).to.equal('true');
      expect(win.getComputedStyle(controlsPanel).display).to.equal('flex');
      expect(doc.documentElement.scrollWidth).to.be.at.most(vp.width);

      // Open stacked inspector panel and verify it stacks vertically with zero horizontal overflow
      mobileInspectorBtn.click();
      await wait(40);
      expect(mobileInspectorBtn.getAttribute('aria-pressed')).to.equal('true');
      expect(win.getComputedStyle(inspectorDrawer).display).to.equal('flex');
      const stageRect = doc.querySelector('.sandbox-stage-center').getBoundingClientRect();
      const inspectorRect = inspectorDrawer.getBoundingClientRect();
      expect(inspectorRect.top).to.be.at.least(stageRect.bottom - 2);
      expect(doc.documentElement.scrollWidth).to.be.at.most(vp.width);

      // Switch to handoff scenario and verify zero horizontal overflow
      doc.querySelector('[data-scenario-btn="handoff"]').click();
      await wait(60);
      expect(doc.documentElement.scrollWidth).to.be.at.most(vp.width);
    });
  }
});
