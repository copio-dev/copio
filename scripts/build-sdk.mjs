#!/usr/bin/env node

/**
 * Copio SDK Build Script (CPO-060)
 * 
 * Produces:
 * 1. Tree-shakeable ESM bundle with code-split lazy chunks in dist/
 * 2. Standalone CDN bundle in dist/cdn.js
 * 3. Copies worker/WASM/model assets into dist/assets/
 * 4. Injects build date constant for version/licensing checks
 */

import { rm, mkdir, cp, stat, readFile, writeFile } from 'fs/promises';
import fs from 'fs';
import crypto from 'crypto';
import { execSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import * as esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.resolve(rootDir, 'dist');
const buildDate = new Date().toISOString();

async function syncVersionFile(version) {
  const versionPath = path.join(rootDir, 'sdk/version.js');
  const current = await readFile(versionPath, 'utf8');
  const updated = current.replace(
    /(\?\s*__VERSION__\s*\n\s*:\s*')[^']*(')/,
    `$1${version}$2`,
  );
  if (updated !== current) {
    await writeFile(versionPath, updated, 'utf8');
    console.log(`🔄 Synced sdk/version.js to ${version}`);
  }
}

function minifyCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{}:;,>])\s*/g, '$1')
    .replace(/;\}/g, '}')
    .replace(/\b0(px|rem|em|%)\b/g, '0')
    .replace(/:0 0 0 0/g, ':0')
    .replace(/:0 0/g, ':0')
    .replace(/rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/g, 'rgba($1,$2,$3,$4)')
    .trim();
}

const cssMinifyPlugin = {
  name: 'css-minify',
  setup(build) {
    build.onLoad({ filter: /sdk\/(styles|handoff-styles)\.js$/ }, async (args) => {
      let content = await fs.promises.readFile(args.path, 'utf8');
      content = content.replace(/(export const \w+Css = )`([\s\S]*?)`;/g, (match, prefix, css) => {
        return `${prefix}${JSON.stringify(minifyCss(css))};`;
      });
      return { contents: content, loader: 'js' };
    });
    build.onLoad({ filter: /sdk\/scanner\.js$/ }, async (args) => {
      let content = await fs.promises.readFile(args.path, 'utf8');
      content = content.replace(/(\.innerHTML\s*=\s*`)([\s\S]*?)(`;)/g, (match, prefix, html, suffix) => {
        const minified = html
          .replace(/<!--[\s\S]*?-->/g, '')
          .replace(/>\s+</g, '><')
          .replace(/\s+/g, ' ')
          .trim();
        return `${prefix}${minified}${suffix}`;
      });
      return { contents: content, loader: 'js' };
    });
  },
};

// Stub out optional Node.js modules embedded in PDF.js / third-party libs
// so browser bundlers (Vite, Rollup, Webpack) resolve cleanly without externalizing errors.
const browserShimPlugin = {
  name: 'browser-shim',
  setup(build) {
    build.onResolve({ filter: /^(canvas|path2d|fs|http|https|url|zlib|path|stream)$/ }, (args) => {
      return { path: args.path, namespace: 'browser-shim-ns' };
    });
    build.onLoad({ filter: /.*/, namespace: 'browser-shim-ns' }, () => {
      return {
        contents: 'export default {}; export const createCanvas = () => null; export const Path2D = globalThis.Path2D || class {};',
        loader: 'js',
      };
    });
  },
};

async function buildSdk() {
  const pkg = JSON.parse(await readFile(path.join(rootDir, 'package.json'), 'utf8'));
  const sdkVersion = pkg.version;
  await syncVersionFile(sdkVersion);

  console.log(`📦 Building Copio SDK v${sdkVersion}...\n`);
  console.log(`Build Date: ${buildDate}`);

  // 1. Clean dist/
  await rm(distDir, { recursive: true, force: true });
  await mkdir(distDir, { recursive: true });

  // 2. Build ESM bundle with code-splitting
  console.log('\n🔨 Generating ESM chunks...');
  const esmResult = await esbuild.build({
    entryPoints: {
      index: path.join(rootDir, 'sdk/index.js'),
      core: path.join(rootDir, 'sdk/core.js'),
      scanner: path.join(rootDir, 'sdk/scanner.js'),
      sync: path.join(rootDir, 'sdk/sync.js'),
      handoff: path.join(rootDir, 'sdk/handoff.js'),
      ocr: path.join(rootDir, 'js/services/ocr-service.js'),
      export: path.join(rootDir, 'js/services/export-utils.js'),
      'adapters/index': path.join(rootDir, 'js/adapters/index.js'),
      'adapters/memory-adapter': path.join(rootDir, 'js/adapters/storage/memory-adapter.js'),
      'adapters/indexeddb-adapter': path.join(rootDir, 'js/adapters/storage/indexeddb-adapter.js'),
      'adapters/storage/index': path.join(rootDir, 'js/adapters/storage/index.js'),
      'adapters/storage/memory-adapter': path.join(rootDir, 'js/adapters/storage/memory-adapter.js'),
      'adapters/storage/indexeddb-adapter': path.join(rootDir, 'js/adapters/storage/indexeddb-adapter.js'),
      'adapters/ocr/index': path.join(rootDir, 'js/adapters/ocr/index.js'),
      'adapters/ocr/null-ocr-adapter': path.join(rootDir, 'js/adapters/ocr/null-ocr-adapter.js'),
      'adapters/ocr/tesseract-wasm-adapter': path.join(rootDir, 'js/adapters/ocr/tesseract-wasm-adapter.js'),
      'adapters/pdf/index': path.join(rootDir, 'js/adapters/pdf/index.js'),
      'adapters/pdf/null-pdf-adapter': path.join(rootDir, 'js/adapters/pdf/null-pdf-adapter.js'),
      'adapters/pdf/pdfkit-adapter': path.join(rootDir, 'js/adapters/pdf/pdfkit-adapter.js'),
      'adapters/image/index': path.join(rootDir, 'js/adapters/image/index.js'),
      'adapters/image/canvas2d-adapter': path.join(rootDir, 'js/adapters/image/canvas2d-adapter.js'),
      'adapters/image/null-image-processor-adapter': path.join(rootDir, 'js/adapters/image/null-image-processor-adapter.js'),
      'adapters/sync/index': path.join(rootDir, 'js/adapters/sync/index.js'),
      'adapters/sync/null-sync-adapter': path.join(rootDir, 'js/adapters/sync/null-sync-adapter.js'),
      'adapters/sync/peerjs-adapter': path.join(rootDir, 'js/adapters/sync/peerjs-adapter.js'),
      'adapters/edge/index': path.join(rootDir, 'js/adapters/edge/index.js'),
      'adapters/edge/null-edge-detector-adapter': path.join(rootDir, 'js/adapters/edge/null-edge-detector-adapter.js'),
      'adapters/edge/scanic-wasm-adapter': path.join(rootDir, 'js/adapters/edge/scanic-wasm-adapter.js'),
    },
    bundle: true,
    splitting: true,
    format: 'esm',
    outdir: distDir,
    minify: true,
    sourcemap: true,
    target: ['es2022'],
    plugins: [browserShimPlugin, cssMinifyPlugin],
    define: {
      __BUILD_DATE__: JSON.stringify(buildDate),
      __VERSION__: JSON.stringify(sdkVersion),
    },
    metafile: true,
  });

  // 3. Build standalone <copio-scanner> bundle (CPO-049)
  console.log('🏷️ Generating self-contained <copio-scanner> bundle in dist/scanner.js...');
  await esbuild.build({
    entryPoints: {
      scanner: path.join(rootDir, 'sdk/scanner.js'),
    },
    bundle: true,
    format: 'esm',
    outfile: path.join(distDir, 'scanner.js'),
    minify: true,
    sourcemap: true,
    target: ['es2022'],
    banner: {
      js: '/* @copio/sdk <copio-scanner> Web Component bundle */',
    },
    plugins: [browserShimPlugin, cssMinifyPlugin],
    define: {
      __BUILD_DATE__: JSON.stringify(buildDate),
      __VERSION__: JSON.stringify(sdkVersion),
    },
  });

  // 4. Build standalone CDN bundle
  console.log('🌐 Generating standalone CDN bundle...');
  await esbuild.build({
    entryPoints: {
      cdn: path.join(rootDir, 'sdk/cdn.js'),
    },
    bundle: true,
    format: 'esm',
    outfile: path.join(distDir, 'cdn.js'),
    minify: true,
    sourcemap: true,
    target: ['es2022'],
    plugins: [browserShimPlugin, cssMinifyPlugin],
    define: {
      __BUILD_DATE__: JSON.stringify(buildDate),
      __VERSION__: JSON.stringify(sdkVersion),
    },
  });

  // 4. Copy worker/WASM/model assets
  console.log('📁 Copying worker & WASM assets...');
  const distAssets = path.join(distDir, 'assets');
  const distJsLib = path.join(distDir, 'js/lib');
  await mkdir(distAssets, { recursive: true });
  await mkdir(distJsLib, { recursive: true });

  // Static data & icon assets in dist/assets/ (worker/WASM/ML libs live once in dist/js/lib/)
  const assetTargets = [
    { src: path.join(rootDir, 'assets/tessdata'), dest: path.join(distAssets, 'tessdata') },
    { src: path.join(rootDir, 'assets/icons'), dest: path.join(distAssets, 'icons') },
  ];

  for (const target of assetTargets) {
    try {
      await cp(target.src, target.dest, { recursive: true });
    } catch (e) {
      console.warn(`Warning copying ${target.src}:`, e.message);
    }
  }

  // Also populate dist/js/lib for assetBase='<path>/dist' compatibility
  const libFiles = [
    'copio-filter-worker.js',
    'cropper.js',
    'exifr.js',
    'jszip.min.js',
    'pdf.min.mjs',
    'pdf.worker.min.mjs',
    'pdfkit.js',
    'peerjs.min.js',
    'qrcode.js',
    'scanic-detector.js',
    'scanic-mlDetector.js',
    'scanic-ort.wasm.min.js',
    'tesseract-worker.min.js',
    'tesseract.min.js',
  ];

  for (const file of libFiles) {
    try {
      await cp(path.join(rootDir, 'js/lib', file), path.join(distJsLib, file));
    } catch (e) {
      console.warn(`Warning copying ${file}:`, e.message);
    }
  }
  await cp(path.join(rootDir, 'js/lib/tesseract-core'), path.join(distJsLib, 'tesseract-core'), { recursive: true });
  await cp(path.join(rootDir, 'js/lib/scanic-ml'), path.join(distJsLib, 'scanic-ml'), { recursive: true });

  // 5. Build TypeScript declarations & Custom Elements Manifest
  console.log('\n📝 Building TypeScript types and Custom Elements Manifest...');
  execSync('node scripts/build-types.mjs', { cwd: rootDir, stdio: 'inherit' });

  // 6. Report output chunks
  console.log('\n✅ Build complete! Distributable outputs:');
  const outputs = Object.keys(esmResult.metafile.outputs);
  for (const out of outputs) {
    const size = (esmResult.metafile.outputs[out].bytes / 1024).toFixed(2);
    console.log(`   - ${out}: ${size} KB`);
  }

  const scannerStat = await stat(path.join(distDir, 'scanner.js'));
  console.log(`   - dist/scanner.js: ${(scannerStat.size / 1024).toFixed(2)} KB (standalone <copio-scanner> bundle)`);

  const cdnStat = await stat(path.join(distDir, 'cdn.js'));
  console.log(`   - dist/cdn.js: ${(cdnStat.size / 1024).toFixed(2)} KB (standalone CDN)`);

  // 7. Generate Subresource Integrity (SRI) manifest for distributable bundles (CPO-35)
  const sriTargets = ['cdn.js', 'scanner.js', 'handoff.js', 'index.js'];
  /** @type {Record<string, { sha384: string, bytes: number }>} */
  const sriFiles = {};
  for (const rel of sriTargets) {
    const abs = path.join(distDir, rel);
    const buf = await readFile(abs);
    const digest = crypto.createHash('sha384').update(buf).digest('base64');
    sriFiles[`dist/${rel}`] = {
      sha384: `sha384-${digest}`,
      bytes: buf.byteLength,
    };
  }
  const sriManifest = {
    package: pkg.name,
    version: sdkVersion,
    algorithm: 'sha384',
    files: sriFiles,
  };
  await writeFile(path.join(distDir, 'sri.json'), JSON.stringify(sriManifest, null, 2) + '\n', 'utf8');
  console.log(`\n🔐 Generated dist/sri.json (CDN integrity: ${sriFiles['dist/cdn.js'].sha384})`);
}

buildSdk().catch((err) => {
  console.error('❌ Build failed:', err);
  process.exit(1);
});
