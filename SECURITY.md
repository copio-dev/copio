# Security Policy

Copio (`@copio/sdk`) is designed to embed into applications that handle sensitive documents — including identity cards, receipts, financial records, and medical forms. We take security seriously and appreciate responsible disclosure.

## Supported Versions

Security patches are issued for the latest minor release line of `@copio/sdk`:

| Version | Supported |
| --- | --- |
| `0.1.x` (latest) | ✅ Yes |
| `< 0.1.0` | ❌ No |

## Reporting a Vulnerability

**Please do not report security vulnerabilities through public GitHub issues or pull requests.**

Report suspected vulnerabilities using either of the following private channels:

1. **GitHub Private Vulnerability Reporting (Preferred):** Use the **Security → Advisories → Report a vulnerability** button on [copio-dev/copio](https://github.com/copio-dev/copio/security/advisories/new).
2. **Email:** Send details to **security@copio.dev**.

Please include:
- A clear description of the vulnerability and its potential impact.
- Step-by-step reproduction instructions or a minimal proof of concept.
- Affected component (`<copio-scanner>`, `<copio-handoff>`, headless engine, `relay/`, or a vendored dependency) and version.

## Response & Remediation SLAs

| Severity | Initial Acknowledgement | Triage & Severity Confirmation | Target Patch Release |
| --- | --- | --- | --- |
| **Critical** | Within 24 hours | Within 48 hours | Within 7 days |
| **High** | Within 48 hours | Within 3 business days | Within 14 days |
| **Medium** | Within 3 business days | Within 7 days | Within 30 days |
| **Low** | Within 5 business days | Within 14 days | Next scheduled release |

We will coordinate public disclosure with you once a fix is published and credit you in the advisory and `CHANGELOG.md` (unless you prefer to remain anonymous).

## Security Architecture Highlights

- **100% Client-Side Execution:** Image capture, edge detection, perspective warping, OCR, and PDF/ZIP generation execute locally in the user's browser. Copio never receives, processes, or stores customer documents or PII.
- **Zero Telemetry & Zero Phone-Home:** Commercial licence keys (`copio_lic_v1.*`) are verified completely offline using WebCrypto Ed25519 against an embedded public key ring.
- **End-to-End Encrypted Handoff:** `<copio-handoff>` negotiates an ephemeral **ECDH P-256** shared secret with key material carried in the URL fragment (`#handoff=...`, never in HTTP query strings or `Referer` headers) and encrypts every 64 KB chunk with **AES-256-GCM** and a fresh 96-bit random IV. The signaling/TURN relay sees only ciphertext.
- **Strict CSP Compatible:** `<copio-scanner>` and `<copio-handoff>` contain zero `eval()`, zero `new Function()`, and zero inline script execution, and are continuously tested under a strict `script-src 'self'` Content-Security-Policy.

## Verifying Releases & Supply-Chain Integrity

### npm Provenance Attestations
Official `@copio/sdk` releases are published from GitHub Actions with Sigstore **npm provenance attestations** (`npm publish --provenance`). Verify package provenance locally with:

```bash
npm audit signatures
```

### Subresource Integrity (SRI) for CDN Builds
Every release publishes SHA-384 SRI hashes in `dist/sri.json` (included in the npm package and attached to each GitHub Release):

```html
<script
  type="module"
  src="https://unpkg.com/@copio/sdk@<VERSION>/dist/cdn.js"
  integrity="sha384-<HASH_FROM_SRI_JSON>"
  crossorigin="anonymous"
></script>
```

### Continuous Security Automation
- **Static Analysis:** GitHub CodeQL (`javascript-typescript`, `security-extended`) runs on every pull request and weekly.
- **Dependency Audits:** `npm audit --audit-level=high` runs on every CI build and release; Dependabot monitors `npm` (`/`, `/relay`) and `github-actions` weekly.
- **Vendored Asset Manifest:** All vendored browser libraries in `js/lib/` are inventoried with exact versions and audit dates in [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

## Additional Documentation

- [1-Page Security & Trust Summary](https://copio.dev/docs/security-trust.html) (InfoSec & vendor review answers)
- [CSP & Hardening Guide](https://copio.dev/docs/csp-hardening.html) (host-app CSP, `Permissions-Policy`, SRI, and self-hosted relay hardening)
