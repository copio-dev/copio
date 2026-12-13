import { expect } from '@esm-bundle/chai';

function waitForIframeLoad(iframe) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out loading ${iframe.src || 'iframe'}`)), 8000);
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

async function waitForCondition(predicate, timeoutMs = 4000, intervalMs = 25) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (predicate()) return;
    await wait(intervalMs);
  }
  throw new Error(`Timed out after ${timeoutMs}ms waiting for condition`);
}

describe('CPO-085: Live Interactive Demo (Dynamic Snippet & StackBlitz Links)', () => {
  let iframe;

  afterEach(() => {
    if (iframe) {
      iframe.remove();
      iframe = null;
    }
  });

  it('includes 1-click StackBlitz & Codespaces links for all frameworks in /sandbox/index.html', async () => {
    const res = await fetch('/sandbox/index.html');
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
    iframe.src = '/sandbox/index.html';
    document.body.appendChild(iframe);

    await waitForIframeLoad(iframe);

    const doc = iframe.contentDocument;
    const snippetEl = doc.getElementById('dynamic-code-snippet');
    expect(snippetEl).to.exist;

    await waitForCondition(() => snippetEl.textContent.includes('.copio-modal'));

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

describe('CPO-083: Product & Commercial Website at / (copio.dev)', () => {
  let iframe;

  afterEach(() => {
    if (iframe) {
      iframe.remove();
      iframe = null;
    }
  });

  it('serves commercial index.html with valid favicons, OpenGraph/Twitter meta, pricing tiers, and navigation links', async () => {
    const res = await fetch('/index.html');
    expect(res.status).to.equal(200);
    const html = await res.text();

    // Favicons & social meta
    expect(html).to.include('href="/copio.svg"');
    expect(html).to.include('href="/favicon.ico"');
    expect(html).to.include('href="/apple-touch-icon.png"');
    expect(html).to.not.include('assets/icons/favicon');
    expect(html).to.include('property="og:title"');
    expect(html).to.include('property="og:url" content="https://copio.dev/"');
    expect(html).to.include('name="twitter:card"');

    // Core sections & routes
    expect(html).to.include('<copio-scanner');
    expect(html).to.include('id="features"');
    expect(html).to.include('id="handoff"');
    expect(html).to.include('id="integrate"');
    expect(html).to.include('id="compare"');
    expect(html).to.include('id="pricing"');
    expect(html).to.include('id="faq"');
    expect(html).to.include('href="/sandbox"');
    expect(html).to.include('href="/sandbox#handoff"');
    expect(html).to.include('href="/docs/"');
    expect(html).to.include('href="/demo"');
    expect(html).to.include('href="#pricing"');
    expect(html).to.include('Live Reference Apps');
    expect(html).to.not.include('Dogfooded in Production');
    expect(html).to.include('data-fw-tab="svelte"');
    expect(html).to.include('React Native / Expo');

    // Pricing tiers & Relay plans (docs/strategy/03-pricing.md)
    expect(html).to.include('$499');
    expect(html).to.include('$1,999');
    expect(html).to.include('$4,999+');
    expect(html).to.include('Relay Starter');
    expect(html).to.include('Relay Growth');
    expect(html).to.include('mailto:license@copio.dev');
    expect(html).to.include('mailto:support@copio.dev');

    // Competitor comparison & reference apps
    expect(html).to.include('Scanbot Web SDK');
    expect(html).to.include('Dynamsoft');
    expect(html).to.include('Nutrient');
    expect(html).to.include('https://documents.copio.dev');
    expect(html).to.include('https://cards.copio.dev');
  });

  for (const vp of [
    { name: '1280x800 desktop', width: 1280, height: 800 },
    { name: '390x844 mobile', width: 390, height: 844 },
    { name: '375x667 mobile', width: 375, height: 667 },
  ]) {
    it(`renders /index.html cleanly at ${vp.name} with zero horizontal overflow and working interactions`, async () => {
      iframe = document.createElement('iframe');
      iframe.style.width = `${vp.width}px`;
      iframe.style.height = `${vp.height}px`;
      iframe.style.border = '0';
      iframe.src = '/index.html';
      document.body.appendChild(iframe);

      await waitForIframeLoad(iframe);
      await wait(150);

      const doc = iframe.contentDocument;

      // Zero horizontal overflow
      expect(doc.documentElement.scrollWidth).to.be.at.most(vp.width);

      // Pricing anchor exists
      const pricingEl = doc.getElementById('pricing');
      expect(pricingEl).to.exist;

      // Framework snippet tabs switch cleanly
      const reactTab = doc.querySelector('[data-fw-tab="react"]');
      const reactPanel = doc.getElementById('panel-react');
      expect(reactTab).to.exist;
      expect(reactPanel).to.exist;
      reactTab.click();
      await wait(20);
      expect(reactTab.getAttribute('aria-selected')).to.equal('true');
      expect(reactPanel.classList.contains('active')).to.equal(true);

      // Hero aspect switcher updates embedded <copio-scanner>
      const heroScanner = doc.getElementById('hero-scanner');
      const cardBtn = doc.querySelector('[data-hero-aspect="card"]');
      expect(heroScanner).to.exist;
      expect(cardBtn).to.exist;
      await waitForCondition(() => typeof heroScanner.addFiles === 'function');
      cardBtn.click();
      await wait(20);
      expect(heroScanner.getAttribute('aspect')).to.equal('card');

      // Sample page loader injects a page into the hero preview
      if (vp.width === 1280) {
        const sampleBtn = doc.getElementById('hero-load-sample');
        const statusEl = doc.getElementById('hero-demo-status');
        expect(sampleBtn).to.exist;
        sampleBtn.click();
        await waitForCondition(() => statusEl?.textContent.includes('copio:page-added'));
      }

      // Mobile drawer toggles cleanly on narrow viewports
      if (vp.width <= 880) {
        const menuBtn = doc.getElementById('mobile-menu-btn');
        const drawer = doc.getElementById('mobile-drawer');
        expect(menuBtn).to.exist;
        menuBtn.click();
        await wait(20);
        expect(menuBtn.getAttribute('aria-expanded')).to.equal('true');
        expect(drawer.classList.contains('open')).to.equal(true);
        menuBtn.click();
        await wait(20);
        expect(drawer.classList.contains('open')).to.equal(false);
      }

      expect(doc.documentElement.scrollWidth).to.be.at.most(vp.width);
    });
  }

  it('deep-links /sandbox/index.html#handoff directly into the Phone-to-Desktop Handoff scenario', async () => {
    iframe = document.createElement('iframe');
    iframe.style.width = '1280px';
    iframe.style.height = '800px';
    iframe.src = '/sandbox/index.html#handoff';
    document.body.appendChild(iframe);

    await waitForIframeLoad(iframe);

    const doc = iframe.contentDocument;
    await waitForCondition(
      () => doc.querySelector('[data-scenario-btn="handoff"]')?.getAttribute('aria-pressed') === 'true',
    );
    expect(doc.getElementById('handoff-stage-container')?.classList.contains('active')).to.equal(true);
  });
});
