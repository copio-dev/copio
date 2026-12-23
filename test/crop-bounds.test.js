import { expect } from '@esm-bundle/chai';
import '../sdk/index.js';

function createTestImageFile(name, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 0, width, height);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png')).then(
    (b) => new File([b], name, { type: 'image/png' }),
  );
}

async function waitForLayout(img) {
  if (!img.complete || !img.naturalWidth) {
    await new Promise((resolve) => {
      img.addEventListener('load', resolve, { once: true });
      setTimeout(resolve, 200);
    });
  }
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

describe('CPO-18: Cropper Overlay Bounds & Scanner Visual Snags', function () {
  this.timeout(20000);
  let fixture;

  beforeEach(() => {
    fixture = document.createElement('div');
    document.body.appendChild(fixture);
  });

  afterEach(() => {
    fixture.remove();
  });

  const VIEWPORT_CASES = [
    { name: 'mobile 360×640 portrait', w: 360, h: 640, iw: 900, ih: 1600 },
    { name: 'mobile 360×640 landscape', w: 360, h: 640, iw: 1600, ih: 900 },
    { name: 'compact 320×420 portrait', w: 320, h: 420, iw: 900, ih: 1600 },
    { name: 'sidebar 480×800 portrait', w: 480, h: 800, iw: 900, ih: 1600 },
    { name: 'wide 800×500 portrait', w: 800, h: 500, iw: 900, ih: 1600 },
    { name: 'wide 800×500 landscape', w: 800, h: 500, iw: 1600, ih: 900 },
    { name: 'desktop 1024×768 portrait', w: 1024, h: 768, iw: 1500, ih: 2000 },
    { name: 'desktop 1024×768 landscape', w: 1024, h: 768, iw: 2000, ih: 1500 },
  ];

  for (const cfg of VIEWPORT_CASES) {
    it(`constrains overlay, edge-dragged handles, and magnifier inside viewport for ${cfg.name}`, async () => {
      const host = document.createElement('div');
      host.style.width = `${cfg.w}px`;
      host.style.height = `${cfg.h}px`;
      host.style.position = 'relative';
      host.style.overflow = 'hidden';
      fixture.appendChild(host);

      const scanner = document.createElement('copio-scanner');
      host.appendChild(scanner);

      const file = await createTestImageFile('doc.png', cfg.iw, cfg.ih);
      await scanner.addFiles([file]);
      scanner.stage = 'workbench';
      await scanner.toggleCropMode();

      const shadow = scanner.shadowRoot;
      const stageImg = shadow.getElementById('stage-img');
      await waitForLayout(stageImg);

      const hostRect = host.getBoundingClientRect();
      const wbMainRect = shadow.querySelector('.copio-workbench-main').getBoundingClientRect();
      const vpRect = shadow.getElementById('canvas-viewport').getBoundingClientRect();
      const wrapRect = shadow.getElementById('canvas-wrapper').getBoundingClientRect();
      const imgRect = stageImg.getBoundingClientRect();
      const cropRect = shadow.getElementById('crop-layer').getBoundingClientRect();
      const toolbarRect = shadow.getElementById('workbench-toolbar').getBoundingClientRect();

      // Viewport stays strictly inside workbench-main and toolbar inside host
      expect(vpRect.bottom).to.be.at.most(wbMainRect.bottom + 1);
      expect(vpRect.top).to.be.at.least(wbMainRect.top - 1);
      expect(toolbarRect.bottom).to.be.at.most(hostRect.bottom + 1);

      // Crop layer matches rendered image bounds exactly
      expect(Math.abs(cropRect.width - imgRect.width)).to.be.at.most(2);
      expect(Math.abs(cropRect.height - imgRect.height)).to.be.at.most(2);
      expect(wrapRect.width).to.be.at.most(vpRect.width + 1);
      expect(wrapRect.height).to.be.at.most(vpRect.height + 1);

      // Drag topLeft far outside top-left and bottomRight far outside bottom-right
      const tlHandle = shadow.querySelector('.copio-quad-handle[data-corner="topLeft"]');
      const brHandle = shadow.querySelector('.copio-quad-handle[data-corner="bottomRight"]');
      const mag = shadow.getElementById('crop-magnifier');

      tlHandle.dispatchEvent(new PointerEvent('pointerdown', {
        bubbles: true,
        composed: true,
        clientX: wrapRect.left + wrapRect.width * 0.05,
        clientY: wrapRect.top + wrapRect.height * 0.05,
      }));
      window.dispatchEvent(new PointerEvent('pointermove', {
        clientX: wrapRect.left - 150,
        clientY: wrapRect.top - 150,
      }));

      const tlRect = tlHandle.getBoundingClientRect();
      expect(tlRect.left).to.be.at.least(vpRect.left - 1);
      expect(tlRect.top).to.be.at.least(vpRect.top - 1);

      const magRectTL = mag.getBoundingClientRect();
      expect(magRectTL.left).to.be.at.least(vpRect.left - 1);
      expect(magRectTL.right).to.be.at.most(vpRect.right + 1);
      expect(magRectTL.top).to.be.at.least(vpRect.top - 1);
      expect(magRectTL.bottom).to.be.at.most(vpRect.bottom + 1);

      window.dispatchEvent(new PointerEvent('pointerup', {}));

      brHandle.dispatchEvent(new PointerEvent('pointerdown', {
        bubbles: true,
        composed: true,
        clientX: wrapRect.left + wrapRect.width * 0.95,
        clientY: wrapRect.top + wrapRect.height * 0.95,
      }));
      window.dispatchEvent(new PointerEvent('pointermove', {
        clientX: wrapRect.right + 150,
        clientY: wrapRect.bottom + 150,
      }));

      const brRect = brHandle.getBoundingClientRect();
      expect(brRect.right).to.be.at.most(vpRect.right + 1);
      expect(brRect.bottom).to.be.at.most(vpRect.bottom + 1);

      const magRectBR = mag.getBoundingClientRect();
      expect(magRectBR.left).to.be.at.least(vpRect.left - 1);
      expect(magRectBR.right).to.be.at.most(vpRect.right + 1);
      expect(magRectBR.top).to.be.at.least(vpRect.top - 1);
      expect(magRectBR.bottom).to.be.at.most(vpRect.bottom + 1);

      window.dispatchEvent(new PointerEvent('pointerup', {}));
    });
  }

  it('prevents self-intersecting quads when dragging a corner across the opposite edge', async () => {
    const host = document.createElement('div');
    host.style.width = '400px';
    host.style.height = '640px';
    fixture.appendChild(host);

    const scanner = document.createElement('copio-scanner');
    host.appendChild(scanner);

    const file = await createTestImageFile('convex.png', 400, 400);
    await scanner.addFiles([file]);
    scanner.stage = 'workbench';
    await scanner.toggleCropMode();

    const shadow = scanner.shadowRoot;
    await waitForLayout(shadow.getElementById('stage-img'));

    const wrapRect = shadow.getElementById('canvas-wrapper').getBoundingClientRect();
    const tlHandle = shadow.querySelector('.copio-quad-handle[data-corner="topLeft"]');

    // Attempt to drag topLeft past bottomRight
    tlHandle.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true,
      composed: true,
      clientX: wrapRect.left + wrapRect.width * 0.05,
      clientY: wrapRect.top + wrapRect.height * 0.05,
    }));
    window.dispatchEvent(new PointerEvent('pointermove', {
      clientX: wrapRect.right + 50,
      clientY: wrapRect.bottom + 50,
    }));
    window.dispatchEvent(new PointerEvent('pointerup', {}));

    // Apply crop and confirm saved quad remains strictly convex (TL stays left/above BR)
    await scanner.toggleCropMode();
    const [page] = await scanner.getPages();
    const q = page.edits.quad;
    expect(q.topLeft.x).to.be.below(q.topRight.x);
    expect(q.topLeft.y).to.be.below(q.bottomLeft.y);
    expect(q.topLeft.x).to.be.at.least(0);
    expect(q.topLeft.y).to.be.at.least(0);
  });

  it('keeps card-side switcher clear of the image and top crop handles in 2-sided card mode', async () => {
    const host = document.createElement('div');
    host.style.width = '360px';
    host.style.height = '640px';
    fixture.appendChild(host);

    const scanner = document.createElement('copio-scanner');
    scanner.setAttribute('aspect', 'card');
    scanner.setAttribute('max-pages', '2');
    host.appendChild(scanner);

    const file = await createTestImageFile('id-portrait.png', 900, 1600);
    await scanner.addFiles([file]);
    scanner.stage = 'workbench';
    await scanner.toggleCropMode();

    const shadow = scanner.shadowRoot;
    const stageImg = shadow.getElementById('stage-img');
    await waitForLayout(stageImg);

    const vp = shadow.getElementById('canvas-viewport');
    expect(vp.classList.contains('has-card-switcher')).to.be.true;

    const switcherRect = shadow.getElementById('card-side-switcher').getBoundingClientRect();
    const tlHandle = shadow.querySelector('.copio-quad-handle[data-corner="topLeft"]');
    const tlRect = tlHandle.getBoundingClientRect();
    const imgRect = stageImg.getBoundingClientRect();

    expect(imgRect.top).to.be.at.least(switcherRect.bottom - 1);
    expect(tlRect.top).to.be.at.least(switcherRect.bottom - 4);
  });

  it('keeps desktop toolbar compact (single row) and reflects crop button aria-pressed state', async () => {
    const host = document.createElement('div');
    host.style.width = '800px';
    host.style.height = '500px';
    fixture.appendChild(host);

    const scanner = document.createElement('copio-scanner');
    host.appendChild(scanner);

    const file = await createTestImageFile('desktop.png', 1000, 1400);
    await scanner.addFiles([file]);
    scanner.stage = 'workbench';

    const shadow = scanner.shadowRoot;
    await waitForLayout(shadow.getElementById('stage-img'));

    const toolbarRect = shadow.getElementById('workbench-toolbar').getBoundingClientRect();
    // Previously collapsed to 265px tall when filter bar stayed width: 100%
    expect(toolbarRect.height).to.be.below(130);

    const cropBtn = shadow.getElementById('btn-crop');
    expect(cropBtn.getAttribute('aria-pressed')).to.equal('false');

    await scanner.toggleCropMode();
    expect(cropBtn.getAttribute('aria-pressed')).to.equal('true');
  });

  it('hides magnifier cleanly on pointercancel', async () => {
    const host = document.createElement('div');
    host.style.width = '360px';
    host.style.height = '640px';
    fixture.appendChild(host);

    const scanner = document.createElement('copio-scanner');
    host.appendChild(scanner);

    const file = await createTestImageFile('cancel.png', 400, 600);
    await scanner.addFiles([file]);
    scanner.stage = 'workbench';
    await scanner.toggleCropMode();

    const shadow = scanner.shadowRoot;
    await waitForLayout(shadow.getElementById('stage-img'));

    const wrapRect = shadow.getElementById('canvas-wrapper').getBoundingClientRect();
    const tlHandle = shadow.querySelector('.copio-quad-handle[data-corner="topLeft"]');
    const mag = shadow.getElementById('crop-magnifier');

    tlHandle.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true,
      composed: true,
      clientX: wrapRect.left + wrapRect.width * 0.05,
      clientY: wrapRect.top + wrapRect.height * 0.05,
    }));
    expect(mag.style.display).to.equal('block');

    window.dispatchEvent(new PointerEvent('pointercancel', {}));
    expect(mag.style.display).to.equal('none');
  });

  it('keeps viewfinder camera feed and live quad overlay strictly above shutter dock and fades framing guide while tracking', async () => {
    const host = document.createElement('div');
    host.style.width = '360px';
    host.style.height = '640px';
    fixture.appendChild(host);

    const scanner = document.createElement('copio-scanner');
    host.appendChild(scanner);

    const shadow = scanner.shadowRoot;
    const feed = shadow.getElementById('camera-feed');
    const overlay = shadow.getElementById('live-quad-overlay');
    const dock = shadow.querySelector('.copio-shutter-dock');
    const hud = shadow.querySelector('.copio-viewfinder-hud-top');
    const guide = shadow.getElementById('framing-guide');

    const feedRect = feed.getBoundingClientRect();
    const dockRect = dock.getBoundingClientRect();

    // Camera feed sits strictly above the shutter dock (never behind/overlapping controls)
    expect(feedRect.bottom).to.be.at.most(dockRect.top + 1);

    const feedStyle = getComputedStyle(feed);
    const overlayStyle = getComputedStyle(overlay);
    const dockStyle = getComputedStyle(dock);
    const hudStyle = getComputedStyle(hud);

    expect(feedStyle.overflow).to.equal('hidden');
    expect(overlayStyle.overflow).to.equal('hidden');
    expect(Number(overlayStyle.zIndex)).to.be.below(Number(dockStyle.zIndex));
    expect(Number(overlayStyle.zIndex)).to.be.below(Number(hudStyle.zIndex));

    // Static framing guide fades out while live edge tracking is active
    feed.classList.add('is-tracking');
    expect(getComputedStyle(guide).pointerEvents).to.equal('none');
    await new Promise((r) => setTimeout(r, 220));
    expect(parseFloat(getComputedStyle(guide).opacity)).to.equal(0);
  });

  it('provides a >=44px fullscreen toggle button that toggles fullscreen and exits on Escape', async () => {
    const host = document.createElement('div');
    host.style.width = '360px';
    host.style.height = '640px';
    fixture.appendChild(host);

    const scanner = document.createElement('copio-scanner');
    host.appendChild(scanner);

    const btn = scanner.shadowRoot.getElementById('btn-fullscreen');
    expect(btn).to.exist;
    const rect = btn.getBoundingClientRect();
    expect(rect.width).to.be.at.least(44);
    expect(rect.height).to.be.at.least(44);
    expect(btn.getAttribute('aria-pressed')).to.equal('false');
    expect(scanner.isFullscreen).to.be.false;

    // In headless tests without user gesture, requestFullscreen falls back to data-fullscreen="true"
    await scanner.toggleFullscreen();
    expect(scanner.isFullscreen).to.be.true;
    expect(btn.getAttribute('aria-pressed')).to.equal('true');
    expect(btn.getAttribute('aria-label')).to.equal('Exit fullscreen');

    // Escape key exits fallback fullscreen cleanly
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(scanner.isFullscreen).to.be.false;
    expect(btn.getAttribute('aria-pressed')).to.equal('false');
  });

  it('supports auto-fullscreen on crop/camera tap and respects manual user exit', async () => {
    const host = document.createElement('div');
    host.style.width = '360px';
    host.style.height = '640px';
    fixture.appendChild(host);

    const scanner = document.createElement('copio-scanner');
    scanner.setAttribute('auto-fullscreen', 'true');
    host.appendChild(scanner);

    const file = await createTestImageFile('auto-fs.png', 1000, 1400);
    await scanner.addFiles([file]);
    scanner.stage = 'workbench';
    await waitForLayout(scanner.shadowRoot.getElementById('stage-img'));

    const cropBtn = scanner.shadowRoot.getElementById('btn-crop');
    cropBtn.click();
    await new Promise((r) => setTimeout(r, 40));
    expect(scanner.isFullscreen).to.be.true;

    // User manually exits fullscreen via Escape
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(scanner.isFullscreen).to.be.false;

    // Closing & re-opening crop should respect the manual exit and not force fullscreen again
    cropBtn.click(); // apply/close crop
    await new Promise((r) => setTimeout(r, 40));
    cropBtn.click(); // re-open crop
    await new Promise((r) => setTimeout(r, 40));
    expect(scanner.isFullscreen).to.be.false;

    // Also verify shutter click triggers auto-fullscreen when enabled on a fresh scanner
    const scanner2 = document.createElement('copio-scanner');
    scanner2.setAttribute('auto-fullscreen', 'true');
    scanner2.onShutter = () => true;
    host.appendChild(scanner2);
    scanner2.shadowRoot.getElementById('btn-shutter').click();
    await new Promise((r) => setTimeout(r, 40));
    expect(scanner2.isFullscreen).to.be.true;
    await scanner2.toggleFullscreen();
  });
});
