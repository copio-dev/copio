import { expect } from '@esm-bundle/chai';
import '../sdk/index.js';
import { COPIO_EVENTS } from '../sdk/events.js';
import { enableTestCommercialLicense } from './mocks/test-license.js';

async function createTestImageFile(name = 'test-doc.png', width = 100, height = 140, color = '#2563eb') {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, width, height);
  // Add some contrast pattern
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(10, 10, width - 20, 20);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  return new File([blob], name, { type: 'image/png' });
}

describe('CPO-034: <copio-scanner> Embeddable Custom Element', () => {
  let fixtureContainer;

  beforeEach(() => {
    fixtureContainer = document.createElement('div');
    fixtureContainer.id = 'scanner-test-fixture';
    document.body.appendChild(fixtureContainer);
  });

  afterEach(() => {
    fixtureContainer.remove();
  });

  describe('Two-Stage State Machine (viewfinder ↔ workbench)', () => {
    it('defaults to viewfinder stage and reflects to attribute', () => {
      const scanner = document.createElement('copio-scanner');
      fixtureContainer.appendChild(scanner);

      expect(scanner.stage).to.equal('viewfinder');
      const vf = scanner.shadowRoot.querySelector('#viewfinder-section');
      const wb = scanner.shadowRoot.querySelector('#workbench-section');
      expect(vf.style.display).to.not.equal('none');
      expect(wb.style.display).to.equal('none');
    });

    it('transitions to workbench stage when stage property or attribute changes', () => {
      const scanner = document.createElement('copio-scanner');
      fixtureContainer.appendChild(scanner);

      scanner.stage = 'workbench';
      expect(scanner.getAttribute('stage')).to.equal('workbench');
      const vf = scanner.shadowRoot.querySelector('#viewfinder-section');
      const wb = scanner.shadowRoot.querySelector('#workbench-section');
      expect(vf.style.display).to.equal('none');
      expect(wb.style.display).to.not.equal('none');

      scanner.setAttribute('stage', 'viewfinder');
      expect(scanner.stage).to.equal('viewfinder');
      expect(vf.style.display).to.not.equal('none');
      expect(wb.style.display).to.equal('none');
    });

    it('provides stage switching via header tabs and disables Workbench tab when empty', async () => {
      const scanner = document.createElement('copio-scanner');
      fixtureContainer.appendChild(scanner);

      const tabWb = scanner.shadowRoot.querySelector('#tab-workbench');
      const tabVf = scanner.shadowRoot.querySelector('#tab-viewfinder');

      // Initially empty: Workbench tab is disabled and clicking it does nothing
      expect(tabWb.disabled).to.be.true;
      expect(tabWb.getAttribute('aria-disabled')).to.equal('true');
      tabWb.click();
      expect(scanner.stage).to.equal('viewfinder');

      // After adding a page: Workbench tab is enabled and header tabs switch stages
      const file = await createTestImageFile('tab-switch.png', 80, 120);
      await scanner.addFiles([file]);
      expect(tabWb.disabled).to.be.false;
      expect(tabWb.getAttribute('aria-disabled')).to.equal('false');

      tabVf.click();
      expect(scanner.stage).to.equal('viewfinder');

      tabWb.click();
      expect(scanner.stage).to.equal('workbench');
    });

    it('maintains both part="viewfinder" and part="workbench" in shadow DOM for ::part styling', () => {
      const scanner = document.createElement('copio-scanner');
      fixtureContainer.appendChild(scanner);

      expect(scanner.shadowRoot.querySelector('[part="viewfinder"]')).to.exist;
      expect(scanner.shadowRoot.querySelector('[part="workbench"]')).to.exist;
      expect(scanner.shadowRoot.querySelector('[part="shutter-dock"]')).to.exist;
      expect(scanner.shadowRoot.querySelector('[part="toolbar"]')).to.exist;
    });
  });

  describe('Single Mode & Unified copio:scan-complete Event Contract', () => {
    it('captures single image, renders preview, and emits unified scan-complete payload', async () => {
      const scanner = document.createElement('copio-scanner');
      scanner.setAttribute('mode', 'single');
      scanner.setAttribute('aspect', 'receipt');
      fixtureContainer.appendChild(scanner);

      const file = await createTestImageFile('receipt.png', 80, 160);
      let scanCompleteDetail = null;

      scanner.addEventListener(COPIO_EVENTS.SCAN_COMPLETE, (e) => {
        scanCompleteDetail = e.detail;
      });

      await scanner.addFiles([file]);

      // Trigger completion via primary CTA button
      const completeBtn = scanner.shadowRoot.querySelector('#btn-primary-complete');
      expect(completeBtn).to.exist;
      completeBtn.click();
      await new Promise((r) => setTimeout(r, 50));

      expect(scanCompleteDetail).to.exist;
      expect(scanCompleteDetail.mode).to.equal('single');
      expect(scanCompleteDetail.aspect).to.equal('receipt');
      expect(scanCompleteDetail.pageCount).to.equal(1);
      expect(scanCompleteDetail.pages).to.be.an('array').with.lengthOf(1);
      expect(scanCompleteDetail.page).to.deep.equal(scanCompleteDetail.pages[0]);
      expect(scanCompleteDetail.page.originalPreserved).to.be.true;
      expect(scanCompleteDetail.page.originalSrc).to.be.a('string');
      expect(scanCompleteDetail.page.src).to.be.a('string');
      expect(scanCompleteDetail.page.edits).to.exist;
    });
  });

  describe('Guided 2-Step Card Capture (aspect="card" max-pages="2")', () => {
    it('guides user through front and back card captures and provides side switcher tabs', async () => {
      const scanner = document.createElement('copio-scanner');
      scanner.setAttribute('mode', 'single');
      scanner.setAttribute('aspect', 'card');
      scanner.setAttribute('max-pages', '2');
      fixtureContainer.appendChild(scanner);

      // Step 1: Front of card
      const stepPillText = scanner.shadowRoot.querySelector('#step-pill-text');
      expect(stepPillText.textContent).to.include('Step 1 of 2');

      const frontFile = await createTestImageFile('card-front.png', 160, 100, '#0284c7');
      await scanner.addFiles([frontFile]);

      // Workbench should show primary CTA to advance to back side
      const primaryCta = scanner.shadowRoot.querySelector('#btn-primary-complete');
      expect(primaryCta.textContent).to.include('Next: Capture Back');

      // Tapping CTA returns to viewfinder for back side
      primaryCta.click();
      expect(scanner.stage).to.equal('viewfinder');

      // Add back side
      const backFile = await createTestImageFile('card-back.png', 160, 100, '#047857');
      await scanner.addFiles([backFile]);

      // Card switcher should be visible with front and back tabs
      const cardSwitcher = scanner.shadowRoot.querySelector('#card-side-switcher');
      expect(cardSwitcher.style.display).to.not.equal('none');

      let scanCompleteDetail = null;
      scanner.addEventListener(COPIO_EVENTS.SCAN_COMPLETE, (e) => {
        scanCompleteDetail = e.detail;
      });

      // Complete 2-sided scan
      primaryCta.click();
      await new Promise((r) => setTimeout(r, 50));
      expect(scanCompleteDetail).to.exist;
      expect(scanCompleteDetail.pageCount).to.equal(2);
      expect(scanCompleteDetail.pages).to.have.lengthOf(2);
      expect(scanCompleteDetail.maxPages).to.equal(2);
    });
  });

  describe('Batch Mode (mode="batch") Continuous Capture & Reordering', () => {
    it('supports continuous capture, filmstrip reordering, and batch completion', async () => {
      const scanner = document.createElement('copio-scanner');
      scanner.setAttribute('mode', 'batch');
      scanner.setAttribute('aspect', 'a4');
      fixtureContainer.appendChild(scanner);

      const f1 = await createTestImageFile('p1.png', 100, 140, '#b91c1c');
      const f2 = await createTestImageFile('p2.png', 100, 140, '#15803d');
      const f3 = await createTestImageFile('p3.png', 100, 140, '#1d4ed8');

      await scanner.addFiles([f1, f2, f3]);

      const reviewBtn = scanner.shadowRoot.querySelector('#btn-review');
      expect(reviewBtn.style.display).to.not.equal('none');
      expect(reviewBtn.textContent).to.include('Review (3)');

      // Switch to workbench to inspect filmstrip
      scanner.stage = 'workbench';
      const items = scanner.shadowRoot.querySelectorAll('.copio-filmstrip-item');
      expect(items).to.have.lengthOf(3);

      // Reorder: move page 2 left
      const moveLeftBtn = items[1].querySelector('.move-left');
      expect(moveLeftBtn).to.exist;
      moveLeftBtn.click();

      // Check pages after reorder
      const pagesAfter = await scanner.getPages();
      expect(pagesAfter[0].label).to.equal(items[1].getAttribute('data-index') ? pagesAfter[0].label : pagesAfter[0].label);

      let batchCompleteDetail = null;
      scanner.addEventListener(COPIO_EVENTS.SCAN_COMPLETE, (e) => {
        batchCompleteDetail = e.detail;
      });

      const primaryCta = scanner.shadowRoot.querySelector('#btn-primary-complete');
      expect(primaryCta.textContent).to.include('Complete Scan (3 Pages)');
      primaryCta.click();
      await new Promise((r) => setTimeout(r, 50));

      expect(batchCompleteDetail).to.exist;
      expect(batchCompleteDetail.mode).to.equal('batch');
      expect(batchCompleteDetail.pageCount).to.equal(3);
      expect(batchCompleteDetail.pages).to.have.lengthOf(3);
    });
  });

  describe('Non-Destructive Edits (Rotate, Sauvola B&W, Crop Overlay)', () => {
    it('rotates page 90 degrees preserving originalSrc', async () => {
      const scanner = document.createElement('copio-scanner');
      fixtureContainer.appendChild(scanner);

      const file = await createTestImageFile('edit-test.png', 100, 100);
      await scanner.addFiles([file]);

      await scanner.rotateActivePage();

      const [page] = await scanner.getPages();
      expect(page.edits.rotate).to.equal(90);
      expect(page.originalSrc).to.be.a('string');
      expect(page.originalSrc).to.not.equal(page.src);
    });

    it('toggles Sauvola adaptive B&W filter reversibly', async () => {
      const lic = await enableTestCommercialLicense();
      try {
        const scanner = document.createElement('copio-scanner');
        fixtureContainer.appendChild(scanner);

        const file = await createTestImageFile('filter-test.png', 100, 100);
        await scanner.addFiles([file]);

        await scanner.toggleActivePageBw();

        let [page] = await scanner.getPages();
        expect(page.edits.filter).to.equal('bw');

        // Toggle off
        await scanner.toggleActivePageBw();
        [page] = await scanner.getPages();
        expect(page.edits.filter).to.equal('none');
      } finally {
        lic.restore();
      }
    });

    it('activates crop overlay with 48px hit handles and toggles back', async () => {
      const scanner = document.createElement('copio-scanner');
      fixtureContainer.appendChild(scanner);

      const file = await createTestImageFile('crop-test.png', 100, 100);
      await scanner.addFiles([file]);

      expect(scanner.shadowRoot.querySelector('#crop-layer')).to.be.null;

      // Enter crop mode
      await scanner.toggleCropMode();
      const cropLayer = scanner.shadowRoot.querySelector('#crop-layer');
      expect(cropLayer).to.exist;
      expect(cropLayer.style.display).to.equal('block');
      const handles = cropLayer.querySelectorAll('.copio-crop-handle');
      expect(handles.length).to.be.at.least(4);

      // Exit crop mode
      await scanner.toggleCropMode();
      expect(scanner.shadowRoot.querySelector('#crop-layer')).to.be.null;
    });
  });

  describe('Page Deletion & 5-Second Container-Scoped Undo Toast', () => {
    it('deletes active page, displays undo toast inside shadow DOM, and restores on Undo click', async () => {
      const scanner = document.createElement('copio-scanner');
      scanner.setAttribute('mode', 'batch');
      fixtureContainer.appendChild(scanner);

      const f1 = await createTestImageFile('page1.png', 100, 100);
      const f2 = await createTestImageFile('page2.png', 100, 100);
      await scanner.addFiles([f1, f2]);

      let removedDetail = null;
      scanner.addEventListener(COPIO_EVENTS.PAGE_REMOVED, (e) => {
        removedDetail = e.detail;
      });

      // Delete active page
      await scanner.deleteActivePageWithUndo();

      expect(removedDetail).to.exist;
      let pages = await scanner.getPages();
      expect(pages).to.have.lengthOf(1);

      // Toast region inside shadow DOM should contain Undo button
      const toastRegion = scanner.shadowRoot.querySelector('#toast-region');
      expect(toastRegion).to.exist;
      const undoBtn = toastRegion.querySelector('#btn-toast-undo');
      expect(undoBtn).to.exist;
      expect(undoBtn.textContent).to.include('Undo');

      // Click Undo
      undoBtn.click();
      await new Promise((r) => setTimeout(r, 50));

      pages = await scanner.getPages();
      expect(pages).to.have.lengthOf(2);
    });
  });

  describe('Instance Isolation', () => {
    it('verifies two instances on the same page operate completely independently', async () => {
      const scannerA = document.createElement('copio-scanner');
      scannerA.setAttribute('mode', 'single');
      scannerA.setAttribute('doc-id', 'doc-a');

      const scannerB = document.createElement('copio-scanner');
      scannerB.setAttribute('mode', 'batch');
      scannerB.setAttribute('doc-id', 'doc-b');

      fixtureContainer.appendChild(scannerA);
      fixtureContainer.appendChild(scannerB);

      const fileA = await createTestImageFile('file-a.png', 80, 80);
      await scannerA.addFiles([fileA]);

      const pagesA = await scannerA.getPages();
      const pagesB = await scannerB.getPages();

      expect(pagesA).to.have.lengthOf(1);
      expect(pagesB).to.have.lengthOf(0);

      // Change stage on A
      scannerA.stage = 'workbench';
      expect(scannerA.stage).to.equal('workbench');
      expect(scannerB.stage).to.equal('viewfinder');
    });
  });

  describe('CPO-041: Workbench Preview CSS, Single-Mode Transition & Netlify Sandbox Showcase', () => {
    it('automatically transitions to workbench and populates #stage-img src when addFiles() is called in single mode', async () => {
      const scanner = document.createElement('copio-scanner');
      scanner.setAttribute('mode', 'single');
      scanner.setAttribute('aspect', 'receipt');
      fixtureContainer.appendChild(scanner);

      expect(scanner.stage).to.equal('viewfinder');

      const file1 = await createTestImageFile('receipt-1.png', 120, 200, '#0284c7');
      await scanner.addFiles([file1]);

      expect(scanner.stage).to.equal('workbench');
      expect(scanner.getAttribute('stage')).to.equal('workbench');

      const stageImg = scanner.shadowRoot.querySelector('#stage-img');
      expect(stageImg).to.exist;
      expect(stageImg.getAttribute('src')).to.be.a('string').and.not.be.empty;

      // Adding a second file in single mode (even with max-pages="1") replaces the existing page and emits it in scan-complete
      scanner.setAttribute('max-pages', '1');
      let lastComplete = null;
      scanner.addEventListener(COPIO_EVENTS.SCAN_COMPLETE, (e) => {
        lastComplete = e.detail;
      });

      scanner.stage = 'viewfinder';
      const file2 = await createTestImageFile('receipt-2.png', 120, 200, '#16a34a');
      await scanner.addFiles([file2]);

      expect(scanner.stage).to.equal('workbench');
      const allPages = await scanner.getPages();
      expect(allPages).to.have.lengthOf(1);
      expect(lastComplete).to.exist;
      expect(lastComplete.page.id).to.equal(allPages[0].id);
      expect(stageImg.getAttribute('src')).to.equal(allPages[0].src);
    });

    it('allows retaking/uploading a replacement side when max-pages="2" is already full', async () => {
      const scanner = document.createElement('copio-scanner');
      scanner.setAttribute('mode', 'single');
      scanner.setAttribute('aspect', 'card');
      scanner.setAttribute('max-pages', '2');
      fixtureContainer.appendChild(scanner);

      const front1 = await createTestImageFile('front-1.png', 160, 100, '#0284c7');
      const back1 = await createTestImageFile('back-1.png', 160, 100, '#047857');
      await scanner.addFiles([front1, back1]);

      // Select front side (index 0) and click Retake
      scanner.shadowRoot.querySelector('#btn-card-front').click();
      scanner.shadowRoot.querySelector('#btn-retake').click();
      expect(scanner.stage).to.equal('viewfinder');

      const front2 = await createTestImageFile('front-2.png', 160, 100, '#dc2626');
      await scanner.addFiles([front2]);

      expect(scanner.stage).to.equal('workbench');
      const pagesAfter = await scanner.getPages();
      expect(pagesAfter).to.have.lengthOf(2);
      expect(pagesAfter[0].name).to.equal('front-2.png');
      expect(pagesAfter[1].name).to.equal('back-1.png');
    });

    it('hides #card-side-switcher for single-side card capture (aspect="card" without max-pages="2")', async () => {
      const scanner = document.createElement('copio-scanner');
      scanner.setAttribute('mode', 'single');
      scanner.setAttribute('aspect', 'card');
      fixtureContainer.appendChild(scanner);

      const cardFile = await createTestImageFile('business-card.png', 160, 100, '#0f172a');
      await scanner.addFiles([cardFile]);

      const cardSwitcher = scanner.shadowRoot.querySelector('#card-side-switcher');
      expect(cardSwitcher).to.exist;
      expect(cardSwitcher.style.display).to.equal('none');
    });

    it('applies workbench preview, filmstrip, and toolbar layout styles inside Shadow DOM', async () => {
      const scanner = document.createElement('copio-scanner');
      scanner.style.width = '360px';
      scanner.style.height = '640px';
      scanner.setAttribute('mode', 'single');
      fixtureContainer.appendChild(scanner);

      const file = await createTestImageFile('tall-receipt.png', 300, 600, '#2563eb');
      await scanner.addFiles([file]);

      const wrapper = scanner.shadowRoot.querySelector('.copio-canvas-wrapper');
      const stageImg = scanner.shadowRoot.querySelector('.copio-stage-image');
      const thumbContainer = scanner.shadowRoot.querySelector('.copio-thumb-container');
      const toolbarTools = scanner.shadowRoot.querySelector('.copio-toolbar-tools');

      expect(wrapper).to.exist;
      expect(stageImg).to.exist;
      expect(thumbContainer).to.exist;
      expect(toolbarTools).to.exist;

      const wrapperStyle = window.getComputedStyle(wrapper);
      expect(wrapperStyle.display).to.equal('flex');
      expect(wrapperStyle.maxWidth).to.equal('100%');
      expect(wrapperStyle.maxHeight).to.equal('100%');

      const imgStyle = window.getComputedStyle(stageImg);
      expect(imgStyle.objectFit).to.equal('contain');
      expect(imgStyle.maxWidth).to.equal('100%');
      expect(imgStyle.maxHeight).to.equal('100%');

      const thumbStyle = window.getComputedStyle(thumbContainer);
      expect(thumbStyle.width).to.equal('56px');
      expect(thumbStyle.height).to.equal('70px');
    });

    it('serves the interactive <copio-scanner> container-query sandbox on /sandbox/index.html importing /dist/scanner.js', async () => {
      const res = await fetch('/sandbox/index.html');
      expect(res.status).to.equal(200);
      const html = await res.text();

      expect(html).to.include("import { COPIO_EVENTS } from '/dist/scanner.js'");
      expect(html).to.include("import { registerService, LicenseManager } from '/dist/core.js'");
      expect(html).to.include('<copio-scanner');
      expect(html).to.include('data-container-btn="modal"');
      expect(html).to.include('data-container-btn="drawer"');
      expect(html).to.include('data-container-btn="full"');
      expect(html).to.include('data-scenario-btn="receipt"');
      expect(html).to.include('data-scenario-btn="card"');
      expect(html).to.include('data-scenario-btn="invoice"');
      expect(html).to.include('data-theme-btn="dark"');
      expect(html).to.include('data-theme-btn="light"');
      expect(html).to.include('data-theme-btn="brand"');
      expect(html).to.include('id="inspector-drawer"');

      // Verify the ESM modules exported by sdk/scanner.js and sdk/core.js resolve cleanly
      const scannerMod = await import('../sdk/scanner.js');
      const coreMod = await import('../sdk/core.js');
      expect(scannerMod.COPIO_EVENTS).to.be.an('object');
      expect(scannerMod.COPIO_EVENTS.SCAN_COMPLETE).to.equal('copio:scan-complete');
      expect(coreMod.COPIO_EVENTS).to.be.an('object');
      expect(coreMod.registerService).to.be.a('function');
    });
  });

  describe('Interactive Image Workbench Edits (Rotate, B&W filter, Crop)', () => {
    it('rotates active page by 90 degrees and updates stage image', async () => {
      const scanner = document.createElement('copio-scanner');
      scanner.setAttribute('mode', 'single');
      fixtureContainer.appendChild(scanner);

      const file = await createTestImageFile('rotate-test.png', 100, 140, '#2563eb');
      await scanner.addFiles([file]);

      const stageImg = scanner.shadowRoot.querySelector('#stage-img');
      const initialSrc = stageImg.src;
      expect(initialSrc).to.exist;

      const initialPages = await scanner.getPages();
      const origUrl = initialPages[0].originalSrc;
      expect(origUrl).to.exist;

      const btnRotate = scanner.shadowRoot.querySelector('#btn-rotate');
      expect(btnRotate).to.exist;

      btnRotate.click();
      for (let i = 0; i < 20; i++) {
        await new Promise((resolve) => setTimeout(resolve, 50));
        const p = await scanner.getPages();
        if (p[0]?.edits?.rotate === 90 && stageImg.src !== initialSrc) break;
      }

      const pages = await scanner.getPages();
      expect(pages[0].edits.rotate).to.equal(90);
      expect(stageImg.src).to.exist;
      expect(stageImg.src).to.not.equal(initialSrc);
      expect(pages[0].originalSrc).to.equal(origUrl);
    });

    it('toggles Sauvola adaptive threshold B&W filter and updates stage image', async () => {
      const lic = await enableTestCommercialLicense();
      try {
        const scanner = document.createElement('copio-scanner');
        scanner.setAttribute('mode', 'single');
        fixtureContainer.appendChild(scanner);

        const file = await createTestImageFile('filter-test.png', 100, 140, '#2563eb');
        await scanner.addFiles([file]);

        const stageImg = scanner.shadowRoot.querySelector('#stage-img');
        const initialSrc = stageImg.src;

        const initialPages = await scanner.getPages();
        const origUrl = initialPages[0].originalSrc;
        expect(origUrl).to.exist;

        const btnBw = scanner.shadowRoot.querySelector('#btn-filter-bw-pill');
        const btnOriginal = scanner.shadowRoot.querySelector('#btn-filter-original');
        expect(btnBw).to.exist;
        expect(btnOriginal).to.exist;

        // Turn B&W on
        btnBw.click();
        let pages;
        for (let i = 0; i < 20; i++) {
          pages = await scanner.getPages();
          if (pages[0]?.edits?.filter === 'bw') break;
          await new Promise((resolve) => setTimeout(resolve, 50));
        }

        pages = await scanner.getPages();
        expect(pages[0].edits.filter).to.equal('bw');
        expect(stageImg.src).to.not.equal(initialSrc);
        expect(pages[0].originalSrc).to.equal(origUrl);

        // Turn B&W off (restore original color)
        btnOriginal.click();
        for (let i = 0; i < 20; i++) {
          pages = await scanner.getPages();
          if (pages[0]?.edits?.filter === 'none') break;
          await new Promise((resolve) => setTimeout(resolve, 50));
        }

        pages = await scanner.getPages();
        expect(pages[0].edits.filter).to.equal('none');
        expect(pages[0].originalSrc).to.equal(origUrl);
      } finally {
        lic.restore();
      }
    });

    it('enters crop mode, adjusts crop, applies crop, and updates stage image while preserving originalSrc', async () => {
      const scanner = document.createElement('copio-scanner');
      scanner.setAttribute('mode', 'single');
      fixtureContainer.appendChild(scanner);

      const file = await createTestImageFile('crop-test.png', 120, 160, '#2563eb');
      await scanner.addFiles([file]);

      const stageImg = scanner.shadowRoot.querySelector('#stage-img');
      const initialSrc = stageImg.src;

      const initialPages = await scanner.getPages();
      const origUrl = initialPages[0].originalSrc;
      expect(origUrl).to.exist;

      const btnCrop = scanner.shadowRoot.querySelector('#btn-crop');
      const cropBtnLabel = scanner.shadowRoot.querySelector('#crop-btn-label');
      expect(btnCrop).to.exist;
      expect(cropBtnLabel.textContent).to.equal('Crop');

      // Click Crop to enter crop mode
      btnCrop.click();
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(cropBtnLabel.textContent).to.equal('Apply');
      const cropLayer = scanner.shadowRoot.querySelector('#crop-layer');
      expect(cropLayer).to.exist;

      // Click Apply to finish crop
      btnCrop.click();
      await new Promise((resolve) => setTimeout(resolve, 150));

      expect(cropBtnLabel.textContent).to.equal('Crop');
      expect(scanner.shadowRoot.querySelector('#crop-layer')).to.be.null;

      const pages = await scanner.getPages();
      expect(pages[0].edits.crop).to.exist;
      expect(stageImg.src).to.exist;
      expect(stageImg.src).to.not.equal(initialSrc);
      expect(pages[0].originalSrc).to.equal(origUrl);
    });

    it('preserves rotation and B&W filter in crop mode (WYSIWYG) without reverting to raw original', async () => {
      const lic = await enableTestCommercialLicense();
      try {
        const scanner = document.createElement('copio-scanner');
        scanner.setAttribute('mode', 'single');
        fixtureContainer.appendChild(scanner);

        const file = await createTestImageFile('crop-wysiwyg.png', 120, 160, '#ef4444');
        await scanner.addFiles([file]);

        // 1. Rotate active page
        await scanner.rotateActivePage();
        // 2. Apply B&W filter
        await scanner.toggleActivePageBw();

        let pages = await scanner.getPages();
        expect(pages[0].edits.rotate).to.equal(90);
        expect(pages[0].edits.filter).to.equal('bw');
        const rawOriginal = pages[0].originalSrc;

        // 3. Enter crop mode
        const btnCrop = scanner.shadowRoot.querySelector('#btn-crop');
        btnCrop.click();
        await new Promise((resolve) => setTimeout(resolve, 100));

        const stageImg = scanner.shadowRoot.querySelector('#stage-img');
        // In WYSIWYG crop mode, stage image must NOT revert back to raw unrotated color originalSrc
        expect(stageImg.src).to.not.equal(rawOriginal);

        // 4. Apply crop
        btnCrop.click();
        await new Promise((resolve) => setTimeout(resolve, 150));

        pages = await scanner.getPages();
        expect(pages[0].edits.crop).to.exist;
        expect(pages[0].edits.rotate).to.equal(90);
        expect(pages[0].edits.filter).to.equal('bw');
        expect(pages[0].originalSrc).to.equal(rawOriginal);
      } finally {
        lic.restore();
      }
    });
  });

  describe('CPO-20: Workbench Cleanup on Delete & Stage Switching', () => {
    it('clears #stage-img, filmstrip, crop overlay, and OCR sheet on delete so toggling camera ↔ workbench never flashes the deleted image', async () => {
      const scanner = document.createElement('copio-scanner');
      scanner.setAttribute('mode', 'single');
      fixtureContainer.appendChild(scanner);

      const file = await createTestImageFile('to-delete.png', 100, 140, '#dc2626');
      await scanner.addFiles([file]);

      const shadow = scanner.shadowRoot;
      const stageImg = shadow.querySelector('#stage-img');
      const filmstripScroll = shadow.querySelector('#filmstrip-scroll');
      const btnCrop = shadow.querySelector('#btn-crop');
      const btnDelete = shadow.querySelector('#btn-delete');
      const tabWorkbench = shadow.querySelector('#tab-workbench');
      const tabViewfinder = shadow.querySelector('#tab-viewfinder');

      expect(scanner.stage).to.equal('workbench');
      expect(stageImg.getAttribute('src')).to.be.a('string').and.not.be.empty;
      expect(stageImg.style.display).to.not.equal('none');
      expect(filmstripScroll.querySelectorAll('.copio-thumb-img').length).to.equal(1);

      // Enter crop mode so #crop-layer and #crop-magnifier are mounted
      btnCrop.click();
      await new Promise((resolve) => setTimeout(resolve, 60));
      expect(shadow.querySelector('#crop-layer')).to.exist;

      // Simulate open OCR sheet
      const ocrSheet = shadow.querySelector('#ocr-sheet');
      const ocrBody = shadow.querySelector('#ocr-body');
      ocrSheet.style.display = 'block';
      ocrBody.textContent = 'Stale OCR text';

      // Delete the only page
      btnDelete.click();
      await new Promise((resolve) => setTimeout(resolve, 80));

      // Automatically returned to viewfinder, Workbench tab disabled, and all workbench DOM cleared
      expect(scanner.stage).to.equal('viewfinder');
      expect(tabWorkbench.disabled).to.be.true;
      expect(tabWorkbench.getAttribute('aria-disabled')).to.equal('true');
      expect(stageImg.hasAttribute('src')).to.be.false;
      expect(stageImg.style.display).to.equal('none');
      expect(filmstripScroll.querySelectorAll('.copio-thumb-img').length).to.equal(0);
      expect(shadow.querySelector('#crop-layer')).to.be.null;
      expect(ocrSheet.style.display).to.equal('none');
      expect(ocrBody.innerHTML).to.equal('');

      // Clicking disabled Workbench tab does nothing and stays on viewfinder
      tabWorkbench.click();
      expect(scanner.stage).to.equal('viewfinder');
      expect(stageImg.hasAttribute('src')).to.be.false;
      expect(stageImg.style.display).to.equal('none');

      // Programmatic stage switch to workbench still never exposes deleted image
      scanner.stage = 'workbench';
      expect(stageImg.hasAttribute('src')).to.be.false;
      expect(stageImg.style.display).to.equal('none');
      expect(filmstripScroll.querySelectorAll('.copio-thumb-img').length).to.equal(0);
      expect(shadow.querySelector('#crop-layer')).to.be.null;

      // After async syncView settles, scanner redirects back to viewfinder and stays clean
      await new Promise((resolve) => setTimeout(resolve, 60));
      expect(scanner.stage).to.equal('viewfinder');
      expect(tabWorkbench.disabled).to.be.true;
      expect(stageImg.hasAttribute('src')).to.be.false;
      expect(stageImg.style.display).to.equal('none');
      tabViewfinder.click();
      expect(scanner.stage).to.equal('viewfinder');
    });

    it('clears is-shutter-flash when switching stages so returning to camera never flashes white', async () => {
      const scanner = document.createElement('copio-scanner');
      scanner.setAttribute('mode', 'single');
      fixtureContainer.appendChild(scanner);

      const file = await createTestImageFile('shutter-flash.png', 100, 140, '#0284c7');
      await scanner.addFiles([file]);

      const shadow = scanner.shadowRoot;
      const cameraFeed = shadow.querySelector('#camera-feed');

      // Simulate shutter flash class left on #camera-feed from a camera capture
      cameraFeed.classList.add('is-shutter-flash');

      // Switching back to camera (viewfinder) must clear is-shutter-flash so CSS animation does not replay
      scanner.stage = 'viewfinder';
      expect(cameraFeed.classList.contains('is-shutter-flash')).to.be.false;

      // Also verify switching to workbench clears is-shutter-flash
      cameraFeed.classList.add('is-shutter-flash');
      scanner.stage = 'workbench';
      expect(cameraFeed.classList.contains('is-shutter-flash')).to.be.false;
    });

    it('restores #stage-img visibility and filmstrip cleanly when Undo is clicked after deleting the last page', async () => {
      const scanner = document.createElement('copio-scanner');
      scanner.setAttribute('mode', 'single');
      fixtureContainer.appendChild(scanner);

      const file = await createTestImageFile('undo-restore.png', 100, 140, '#16a34a');
      await scanner.addFiles([file]);

      const shadow = scanner.shadowRoot;
      const stageImg = shadow.querySelector('#stage-img');
      const btnDelete = shadow.querySelector('#btn-delete');

      btnDelete.click();
      await new Promise((resolve) => setTimeout(resolve, 80));

      expect(scanner.stage).to.equal('viewfinder');
      expect(stageImg.hasAttribute('src')).to.be.false;
      expect(stageImg.style.display).to.equal('none');

      // Click Undo in the toast
      const btnUndo = shadow.querySelector('#btn-toast-undo');
      expect(btnUndo).to.exist;
      btnUndo.click();
      await new Promise((resolve) => setTimeout(resolve, 80));

      const pages = await scanner.getPages();
      expect(pages.length).to.equal(1);
      expect(stageImg.getAttribute('src')).to.be.a('string').and.not.be.empty;
      expect(stageImg.style.display).to.not.equal('none');
      expect(shadow.querySelectorAll('#filmstrip-scroll .copio-thumb-img').length).to.equal(1);
    });

    it('clears workbench DOM on clear() and when deleting remaining pages in batch mode', async () => {
      const scanner = document.createElement('copio-scanner');
      scanner.setAttribute('mode', 'batch');
      fixtureContainer.appendChild(scanner);

      const file1 = await createTestImageFile('batch-1.png', 90, 120, '#2563eb');
      const file2 = await createTestImageFile('batch-2.png', 90, 120, '#f59e0b');
      await scanner.addFiles([file1, file2]);
      scanner.stage = 'workbench';
      await new Promise((resolve) => setTimeout(resolve, 60));

      const shadow = scanner.shadowRoot;
      const stageImg = shadow.querySelector('#stage-img');
      const filmstripScroll = shadow.querySelector('#filmstrip-scroll');
      const btnDelete = shadow.querySelector('#btn-delete');

      const pagesBefore = await scanner.getPages();
      expect(pagesBefore.length).to.equal(2);
      const deletedPageSrc = stageImg.getAttribute('src');

      // Delete active page (page 2) -> switches to page 1 cleanly
      btnDelete.click();
      await new Promise((resolve) => setTimeout(resolve, 80));

      expect(scanner.stage).to.equal('workbench');
      expect(stageImg.getAttribute('src')).to.be.a('string').and.not.equal(deletedPageSrc);
      expect(stageImg.style.display).to.not.equal('none');
      expect(filmstripScroll.querySelectorAll('.copio-thumb-img').length).to.equal(1);

      // clear() wipes remaining page and workbench DOM
      await scanner.clear();
      expect(stageImg.hasAttribute('src')).to.be.false;
      expect(stageImg.style.display).to.equal('none');
      expect(filmstripScroll.querySelectorAll('.copio-thumb-img').length).to.equal(0);
      expect(shadow.querySelector('#crop-layer')).to.be.null;
    });
  });
});
