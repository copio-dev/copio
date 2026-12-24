---
title: CSP & Hardening Guide
description: Minimal Content-Security-Policy directives, Permissions-Policy, Subresource Integrity (SRI), and self-hosted relay hardening for Copio SDK host applications.
section: Guides
order: 6
slug: csp-hardening
---

# CSP & Hardening Guide

`@copio/sdk` is engineered to run inside host applications with strict security policies. First-party SDK code contains **zero `eval()`**, **zero `new Function()`**, and **zero inline `<script>` execution**.

---

## 1. Minimal Content-Security-Policy (CSP) Directives

Choose the policy tier matching the features you enable:

### Tier A — Core Scanner (`<copio-scanner>` without OCR/ML or Handoff)

```http
Content-Security-Policy:
  default-src 'self';
  script-src 'self';
  style-src 'self' 'unsafe-inline';
  img-src 'self' blob: data:;
  worker-src 'self' blob:;
  connect-src 'self';
  object-src 'none';
  base-uri 'self';
```

Why each directive is needed:
- **`script-src 'self'`**: No `'unsafe-eval'` and no `'unsafe-inline'` scripts are required.
- **`style-src 'self' 'unsafe-inline'`**: Component styles use constructable `adoptedStyleSheets`; `'unsafe-inline'` (or `style-src-attr 'unsafe-inline'`) covers dynamic inline style attributes such as crop-handle coordinates and progress bar widths.
- **`img-src 'self' blob: data:`**: Captured camera frames, perspective-warped previews, and PDF page thumbnails are rendered from in-memory `blob:` and `data:image/*` URLs.
- **`worker-src 'self' blob:`**: Enables background image filter Web Workers (`js/lib/copio-filter-worker.js`).

> Copio's CI test suite verifies `<copio-scanner>` and `<copio-handoff>` under this exact strict policy with zero `securitypolicyviolation` events (`test/security-xss-csp.test.js`).

### Tier B — Optional OCR (Tesseract WASM) or ML Edge Detection (ONNX Runtime Web)

If you enable client-side OCR (`ocr`) or ML edge detection (`edge-detection` ML fallback), add `'wasm-unsafe-eval'` to `script-src` so the browser can compile WebAssembly modules without enabling JavaScript `eval()`:

```http
script-src 'self' 'wasm-unsafe-eval';
```

### Tier C — Phone-to-Desktop Handoff (`<copio-handoff>`) or P2P Sync

Allow WebSocket signaling and ICE/TURN discovery to your managed or self-hosted relay origin:

```http
connect-src 'self' https://relay.your-domain.com wss://relay.your-domain.com;
```

### Tier D — PDF Import (`pdf-import`)

Copio's vendored PDF.js (`4.10.38`, patched against CVE-2024-4367) is invoked with `isEvalSupported: false`, so PDF import **does not require `'unsafe-eval'`**.

---

## 2. Permissions-Policy & Browser Headers

Restrict browser hardware capabilities so only your own origin can access the camera, and deny unused sensors:

```http
Permissions-Policy: camera=(self), microphone=(), geolocation=(), payment=()
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
X-Frame-Options: SAMEORIGIN
```

---

## 3. Subresource Integrity (SRI) for CDN Usage

When loading `@copio/sdk` from a CDN instead of bundling via npm, pin an exact version and include the SHA-384 `integrity` hash published in `dist/sri.json` (also included in every GitHub Release):

```html
<script
  type="module"
  src="https://unpkg.com/@copio/sdk@0.1.10/dist/cdn.js"
  integrity="sha384-<HASH_FROM_DIST_SRI_JSON>"
  crossorigin="anonymous"
></script>
```

You can also verify npm package provenance attestations in CI with:

```bash
npm audit signatures
```

---

## 4. Hardening Self-Hosted Copio Relay (`relay/`)

If you self-host the signaling + Coturn kit (`relay/docker-compose.yml`), configure these production controls:

| Environment Variable / Setting | Recommended Production Value | Purpose |
| --- | --- | --- |
| `ALLOWED_ORIGINS` | `https://app.your-domain.com` | Restricts HTTP CORS and WebSocket upgrades to your host origins (never leave `*` in production). |
| `COTURN_SECRET` | `openssl rand -hex 32` | Strong HMAC secret shared with `relay/turnserver.conf` (`static-auth-secret`). |
| `TURN_TTL_SECONDS` | `3600` (default) | Short-lived RFC 5766 TURN credentials (1 hour). |
| `HTTP_RATE_LIMIT_PER_MIN` | `120` (default) | Per-IP sliding window limit on `/ice`, `/id`, and `/health`. |
| `WS_RATE_LIMIT_PER_MIN` | `300` (default) | Per-socket WebSocket message limit to prevent signaling floods. |
| `MAX_PAYLOAD_BYTES` | `65536` (default, 64 KB) | Caps WebSocket frame size (signaling messages are small SDP/ICE JSON). |
| `MAX_PEERS` | `1000` (default) | Bounds concurrent WebSocket sessions. |

Additional built-in container & Coturn protections:
- **Non-root container:** `relay/Dockerfile` runs as `USER node`.
- **Anti-SSRF TURN rules:** `relay/turnserver.conf` denies relay allocations to loopback, RFC 1918 private subnets, link-local/cloud metadata (`169.254.0.0/16`), and IPv6 private/link-local ranges (`::1`, `fc00::/7`, `fe80::/10`).
- **Peer ID hijack guard:** Active signaling `peerId` registrations cannot be overwritten by a socket presenting a different token.
