---
title: Security & Trust Summary
description: 1-page Security, Privacy, and Zero-Telemetry overview for InfoSec, SOC2, HIPAA, GDPR, and enterprise procurement reviews of @copio/sdk.
section: Guides
order: 7
slug: security-trust
---

# Security & Trust Summary

This 1-page summary answers standard InfoSec, compliance, and vendor-risk questionnaire items for teams evaluating or purchasing **`@copio/sdk`**.

---

## Executive Summary

**Copio never sees, receives, processes, or stores your users' documents or PII.**

`@copio/sdk` is a 100% client-side browser SDK. Camera capture, edge detection, perspective correction, OCR, and PDF/ZIP export execute entirely inside the end user's browser. Because no customer data ever leaves your application boundary to Copio infrastructure, adopting `@copio/sdk` adds **zero new data sub-processors** to your SOC 2, HIPAA, or GDPR scope.

---

## Standard InfoSec Questionnaire Answers

| Question | Answer |
| --- | --- |
| **Where does document processing occur?** | **100% client-side** in the user's browser (Canvas 2D, Web Workers, optional WebAssembly). No document images, text, or PDFs are uploaded to Copio servers. |
| **Does the SDK send telemetry, analytics, or licence phone-home requests?** | **No.** Zero telemetry, zero analytics beacons, and zero network calls for licence validation. Commercial keys (`copio_lic_v1.*`) are verified **completely offline** via WebCrypto **Ed25519** against an embedded public key ring. |
| **Does Copio act as a GDPR/HIPAA sub-processor?** | **No** for core SDK usage (no PII/PHI is transmitted to Copio). If you opt into the managed Copio Relay for `<copio-handoff>`, payloads are end-to-end encrypted before leaving the phone so the relay sees only opaque ciphertext; enterprises may also self-host `relay/` inside their own VPC. |
| **How is Phone-to-Desktop Handoff encrypted?** | Ephemeral **ECDH P-256** key agreement + **AES-256-GCM** per-chunk authenticated encryption (fresh 96-bit random IV per chunk, 64 KB chunks). Session public keys travel in the URL fragment (`#handoff=...`), which browsers never transmit in HTTP requests, server logs, or `Referer` headers. QR sessions are single-use and expire after 10 minutes. |
| **Can our security team audit the source code?** | **Yes.** The full SDK is open source under `AGPL-3.0` at [github.com/copio-dev/copio](https://github.com/copio-dev/copio), with commercial perpetual licensing available for proprietary apps (`LICENSE-COMMERCIAL.md`). |
| **How is supply-chain integrity guaranteed?** | Releases are built and published from GitHub Actions with **Sigstore npm provenance attestations** (`npm audit signatures`) and **SHA-384 Subresource Integrity (SRI)** hashes in `dist/sri.json`. |
| **What continuous security checks run?** | GitHub **CodeQL** (`security-extended`) on every PR and weekly, **Dependabot** weekly updates (`npm` + `github-actions`), **`npm audit --audit-level=high`** in CI, automated XSS & strict-CSP browser regression tests, and a tracked vendored-library CVE manifest in `THIRD_PARTY_NOTICES.md`. |
| **How are vulnerabilities reported and patched?** | Private reporting via GitHub Security Advisories or `security@copio.dev`. Target SLAs: Critical patched within 7 days, High within 14 days, Medium within 30 days. See [`SECURITY.md`](https://github.com/copio-dev/copio/blob/master/SECURITY.md). |

---

## Architecture: Zero-Dependency Core vs. Optional Modules

Copio separates its tiny, zero-dependency core from heavier optional capabilities so your attack surface stays minimal:

| Layer | Runtime Footprint | External / WASM Dependencies | Loaded When |
| --- | --- | --- | --- |
| **Core Scanner & Engine** (`<copio-scanner>`, `CopioEngine`) | Zero runtime npm dependencies | None (Web Components, Shadow DOM, Canvas 2D, WebCrypto) | Always |
| **Optional Image Filters** | Lazy Web Worker | None (first-party `copio-filter-worker.js`) | User applies Auto / Grayscale / B&W |
| **Optional PDF Export / ZIP** | Lazy JS asset | PDFKit (`0.15.x`), JSZip (`3.10.1`) | Host invokes PDF or ZIP export |
| **Optional PDF Import** | Lazy JS + Worker | PDF.js (`4.10.38`, `isEvalSupported: false`, patched against CVE-2024-4367) | User imports a `.pdf` file |
| **Optional OCR** | Lazy WASM + Worker | Tesseract.js (`7.0.0`, Apache-2.0) | Host invokes OCR |
| **Optional ML Edge Detection** | Lazy WASM + Worker | Scanic (`1.7.1`) / ONNX Runtime Web (`1.27.0`) | Host enables ML edge detection |
| **Optional Phone Handoff** (`<copio-handoff>`) | Lazy JS asset | PeerJS (`1.5.5`), QRCode.js (`1.4.4`) + WebCrypto E2EE | Host mounts `<copio-handoff>` |

All optional assets can be self-hosted via `setAssetBase('/assets/copio/')` so your application makes **zero third-party CDN requests** at runtime.

---

## Related Security Resources

- **[CSP & Hardening Guide](/docs/csp-hardening.html)** — Copy-paste strict CSP directives, `Permissions-Policy`, SRI setup, and self-hosted relay hardening.
- **[`SECURITY.md`](https://github.com/copio-dev/copio/blob/master/SECURITY.md)** — Disclosure policy, supported versions, and triage/patch SLAs.
- **[`THIRD_PARTY_NOTICES.md`](https://github.com/copio-dev/copio/blob/master/THIRD_PARTY_NOTICES.md)** — Full vendored library version inventory, CVE audit dates, and license texts.
