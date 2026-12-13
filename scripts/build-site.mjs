#!/usr/bin/env node

/**
 * Copio Static Site Assembler for Cloudflare Pages (CPO-089)
 *
 * Produces a clean static publish directory in dist/site/ containing only
 * site assets, built SDK bundles (dist/), docs (/docs/), and Cloudflare Pages
 * _headers / _redirects — excluding node_modules/, .git/, tests, and repo docs.
 */

import { cp, mkdir, readdir, rm, stat } from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const defaultOutputDir = path.join(rootDir, 'dist', 'site');

const ROOT_FILES = [
  'index.html',
  'manifest.webmanifest',
  'favicon.ico',
  'apple-touch-icon.png',
  'icon-192.png',
  'icon-512.png',
  'copio.svg',
  'book.svg',
  'sw.js',
  'files-to-cache.json',
  '_headers',
  '_redirects',
];

const STATIC_DIRS = [
  '.well-known',
  'assets',
  'css',
  'fonts',
  'js',
  'sdk',
  'demo',
  'sandbox',
];

async function exists(p) {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}

export async function buildSite({ outputDir = defaultOutputDir } = {}) {
  const distDir = path.join(rootDir, 'dist');
  const distDocsDir = path.join(distDir, 'docs');

  if (!(await exists(path.join(distDir, 'index.js')))) {
    throw new Error('dist/index.js not found — run "npm run build:sdk" before "npm run build:site".');
  }
  if (!(await exists(path.join(distDocsDir, 'index.html')))) {
    throw new Error('dist/docs/index.html not found — run "npm run build:docs" before "npm run build:site".');
  }

  await rm(outputDir, { recursive: true, force: true });
  await mkdir(outputDir, { recursive: true });

  // 1. Copy root static files & Cloudflare Pages config (_headers, _redirects)
  for (const file of ROOT_FILES) {
    const src = path.join(rootDir, file);
    if (await exists(src)) {
      await cp(src, path.join(outputDir, file));
    }
  }

  // 2. Copy static asset/source directories
  for (const dir of STATIC_DIRS) {
    const src = path.join(rootDir, dir);
    if (await exists(src)) {
      await cp(src, path.join(outputDir, dir), { recursive: true });
    }
  }

  // 3. Copy built SDK bundles & assets into dist/site/dist/ (excluding dist/site itself)
  const siteDistDir = path.join(outputDir, 'dist');
  await mkdir(siteDistDir, { recursive: true });
  const distEntries = await readdir(distDir);
  for (const entry of distEntries) {
    if (entry === 'site') continue;
    await cp(path.join(distDir, entry), path.join(siteDistDir, entry), { recursive: true });
  }

  // 4. Serve built docs directly at /docs/
  await cp(distDocsDir, path.join(outputDir, 'docs'), { recursive: true });

  return { outputDir };
}

const isCli =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isCli) {
  buildSite()
    .then((res) => {
      console.log(`🌐 Assembled Copio static site -> ${path.relative(rootDir, res.outputDir)}`);
    })
    .catch((err) => {
      console.error('❌ Site build failed:', err.message || err);
      process.exit(1);
    });
}
