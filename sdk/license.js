// SPDX-License-Identifier: AGPL-3.0
/**
 * Copio SDK — Client-Side License Manager (CPO-053)
 *
 * Offline Ed25519 licence verification with zero network calls (zero phone-home).
 * Supports both global configuration (`LicenseManager.setLicenseKey(key)`) and
 * per-instance configuration (`<copio-scanner license-key="...">` / `new LicenseManager(key)`).
 *
 * Never throws or breaks the scanner on malformed, unknown, tampered, or expired keys;
 * always degrades safely to `'community'` mode with friendly console guidance.
 */

import { verifyLicenseToken, LICENSE_PUBLIC_KEYS } from './license-token.js';
import { BUILD_DATE } from './version.js';

export const LICENSE_UPGRADE_URL = 'https://copio.dev/#pricing';

/**
 * Numeric rank of each licence tier for >= comparison.
 * @type {Readonly<Record<EffectiveLicenseTier, number>>}
 */
const TIER_RANK = Object.freeze({
  community: 0,
  indie: 1,
  pro: 2,
  enterprise: 3,
});

/**
 * Alias normalization table for feature names passed to `isEnabled()` / `isFeatureLicensed()`.
 * @type {Readonly<Record<string, string>>}
 */
const FEATURE_ALIASES = Object.freeze({
  bw: 'filter',
  'b&w': 'filter',
  sauvola: 'filter',
  'auto-enhance': 'filter',
  'searchable-pdf': 'pdf-searchable',
  'pdf_searchable': 'pdf-searchable',
  'multipage-pdf': 'pdf-multipage',
  'multi-page-pdf': 'pdf-multipage',
  'pdf_multipage': 'pdf-multipage',
  'pdf_import': 'pdf-import',
  pdfimport: 'pdf-import',
  theme: 'theming',
});

/**
 * Minimum licence tier required for each SDK feature per the Community vs. Commercial split
 * (`docs/strategy/05-technical-roadmap.md#feature-split-community-vs-commercial`).
 *
 * Community features (`'community'`) are always available under AGPL-3.0.
 * Commercial features (`'indie'`) require any valid commercial licence (`indie`, `pro`, or `enterprise`).
 *
 * @type {Readonly<Record<string, EffectiveLicenseTier>>}
 */
export const FEATURE_TIERS = Object.freeze({
  crop: 'community',
  rotate: 'community',
  export: 'community',
  pdf: 'community',
  theming: 'community',
  handoff: 'community',
  'edge-detection': 'community',
  ocr: 'indie',
  filter: 'indie',
  'pdf-searchable': 'indie',
  'pdf-multipage': 'indie',
  'pdf-import': 'indie',
  zip: 'indie',
  sync: 'indie',
});

/**
 * Human-friendly display labels for commercial-gated features (used in UI notices and errors).
 * @type {Readonly<Record<string, string>>}
 */
const FEATURE_LABELS = Object.freeze({
  ocr: 'Text Recognition (OCR)',
  filter: 'Colour & Enhancement Filters',
  'pdf-searchable': 'Searchable PDF Export',
  'pdf-multipage': 'Multi-page PDF Export',
  'pdf-import': 'Multi-page PDF Import',
  zip: 'ZIP Export',
  sync: 'P2P Device Sync',
});

/**
 * Normalize a feature identifier to its canonical lowercase key.
 * @param {string} feature
 * @returns {string}
 */
export function normalizeFeatureName(feature) {
  const key = String(feature || '').trim().toLowerCase();
  return FEATURE_ALIASES[key] || key;
}

/**
 * Return the minimum licence tier required to use a given feature.
 * Unknown features default to `'community'` so custom host features are never blocked.
 * @param {string} feature
 * @returns {EffectiveLicenseTier}
 */
export function getRequiredTierForFeature(feature) {
  const canonical = normalizeFeatureName(feature);
  return FEATURE_TIERS[canonical] || 'community';
}

/**
 * Compare whether `tier` satisfies `requiredTier`.
 * @param {EffectiveLicenseTier} tier
 * @param {EffectiveLicenseTier} requiredTier
 * @returns {boolean}
 */
export function isTierAtLeast(tier, requiredTier) {
  const actualRank = TIER_RANK[tier] ?? 0;
  const requiredRank = TIER_RANK[requiredTier] ?? 0;
  return actualRank >= requiredRank;
}

/**
 * Check whether a feature is licensed under the given effective tier.
 * @param {string} feature
 * @param {EffectiveLicenseTier} tier
 * @returns {boolean}
 */
export function isFeatureLicensedForTier(feature, tier) {
  return isTierAtLeast(tier, getRequiredTierForFeature(feature));
}

/**
 * Human-readable display label for a feature name.
 * @param {string} feature
 * @returns {string}
 */
export function getFeatureLabel(feature) {
  const canonical = normalizeFeatureName(feature);
  return FEATURE_LABELS[canonical] || canonical;
}

/**
 * Create a structured Error for a feature blocked by Community mode licensing.
 * @param {string} feature
 * @param {string} [upgradeUrl]
 * @returns {Error & { code: string, feature: string, requiredTier: EffectiveLicenseTier, upgradeUrl: string }}
 */
export function createCommercialLicenseError(feature, upgradeUrl = LICENSE_UPGRADE_URL) {
  const canonical = normalizeFeatureName(feature);
  const label = getFeatureLabel(canonical);
  const requiredTier = getRequiredTierForFeature(canonical);
  const err = new Error(
    `Feature "${canonical}" (${label}) requires a Copio Commercial licence. See ${upgradeUrl}`,
  );
  return Object.assign(err, {
    code: 'COMMERCIAL_LICENSE_REQUIRED',
    feature: canonical,
    requiredTier,
    upgradeUrl,
  });
}

/**
 * @typedef {'unlicensed' | 'verifying' | 'valid' | 'invalid' | 'expired'} LicenseState
 */

/**
 * @typedef {'community' | 'indie' | 'pro' | 'enterprise'} EffectiveLicenseTier
 */

/**
 * @typedef {object} LicenseLogger
 * @property {(...args: any[]) => void} [info]
 * @property {(...args: any[]) => void} [warn]
 */

/**
 * @typedef {object} LicenseManagerOptions
 * @property {Readonly<Record<string, string | Uint8Array | CryptoKey>>} [publicKeys]
 * @property {string} [buildDate]
 * @property {string} [hostname]
 * @property {boolean} [allowLocalhost]
 * @property {LicenseLogger | null} [logger]
 * @property {boolean} [silent]
 * @property {string} [upgradeUrl]
 * @property {boolean} [inheritGlobal]
 */

/**
 * @typedef {object} LicenseStatus
 * @property {LicenseState} state
 * @property {boolean} valid
 * @property {EffectiveLicenseTier} tier
 * @property {import('./license-token.js').LicenseVerificationCode} code
 * @property {string} reason
 * @property {import('./license-token.js').LicensePayload | null} payload
 * @property {boolean} expiredForBuild
 * @property {string} buildDate
 * @property {string | null} customer
 * @property {string | null} updatesUntil
 * @property {string | null} keyId
 */

/**
 * Safely coerce any incoming key value into a trimmed string without throwing.
 * @param {unknown} rawKey
 * @returns {string}
 */
function normalizeKeyInput(rawKey) {
  if (rawKey === null || rawKey === undefined) return '';
  if (typeof rawKey === 'string') return rawKey.trim();
  try {
    return String(rawKey).trim();
  } catch {
    return '<invalid-key>';
  }
}

/**
 * Build an immutable LicenseStatus snapshot for an unlicensed state.
 * @param {string} buildDate
 * @returns {LicenseStatus}
 */
function createUnlicensedStatus(buildDate) {
  return Object.freeze({
    state: 'unlicensed',
    valid: false,
    tier: 'community',
    code: 'missing',
    reason: 'No licence key provided',
    payload: null,
    expiredForBuild: false,
    buildDate,
    customer: null,
    updatesUntil: null,
    keyId: null,
  });
}

/**
 * Build an immutable LicenseStatus snapshot while async WebCrypto verification is in flight.
 * Always reports `valid: false` and `tier: 'community'` until verification succeeds.
 * @param {string} buildDate
 * @returns {LicenseStatus}
 */
function createVerifyingStatus(buildDate) {
  return Object.freeze({
    state: 'verifying',
    valid: false,
    tier: 'community',
    code: 'missing',
    reason: 'Verifying licence key offline',
    payload: null,
    expiredForBuild: false,
    buildDate,
    customer: null,
    updatesUntil: null,
    keyId: null,
  });
}

/**
 * Map a low-level token verification result into a high-level LicenseStatus snapshot.
 * @param {import('./license-token.js').LicenseVerificationResult} result
 * @returns {LicenseStatus}
 */
function statusFromVerificationResult(result) {
  const payload = result.payload || null;
  if (result.valid && payload) {
    return Object.freeze({
      state: 'valid',
      valid: true,
      tier: payload.tier,
      code: 'valid',
      reason: result.reason,
      payload,
      expiredForBuild: false,
      buildDate: result.buildDate,
      customer: payload.customer,
      updatesUntil: payload.updatesUntil,
      keyId: payload.keyId,
    });
  }

  /** @type {LicenseState} */
  let state = 'invalid';
  if (result.code === 'missing') {
    state = 'unlicensed';
  } else if (result.code === 'expired' || result.expiredForBuild) {
    state = 'expired';
  }

  return Object.freeze({
    state,
    valid: false,
    tier: 'community',
    code: result.code,
    reason: result.reason,
    payload,
    expiredForBuild: Boolean(result.expiredForBuild),
    buildDate: result.buildDate,
    customer: payload ? payload.customer : null,
    updatesUntil: payload ? payload.updatesUntil : null,
    keyId: payload ? payload.keyId : null,
  });
}

/**
 * Format a friendly console message for a given license status, or null if none should be logged.
 * @param {LicenseStatus} status
 * @param {string} [upgradeUrl]
 * @returns {{ level: 'info' | 'warn', message: string } | null}
 */
export function formatLicenseMessage(status, upgradeUrl = LICENSE_UPGRADE_URL) {
  if (!status || status.state === 'valid' || status.state === 'verifying') {
    return null;
  }

  if (status.state === 'unlicensed') {
    return {
      level: 'info',
      message:
        `[Copio] Running in Community mode (AGPL-3.0). For commercial use, watermark removal, or managed Relay quotas, see ${upgradeUrl}`,
    };
  }

  if (status.state === 'expired') {
    const who = status.customer ? ` for ${status.customer}` : '';
    const until = status.updatesUntil || 'unknown date';
    return {
      level: 'warn',
      message:
        `[Copio] Your perpetual Copio licence${who} covers SDK builds up to ${until}, ` +
        `which is earlier than this build (${status.buildDate}). Degrading safely to Community mode. ` +
        `Renew or upgrade at ${upgradeUrl}`,
    };
  }

  return {
    level: 'warn',
    message:
      `[Copio] Licence key could not be verified (${status.code}: ${status.reason}). ` +
      `Degrading safely to Community mode. See ${upgradeUrl}`,
  };
}

/**
 * Safely invoke a logger method without ever throwing.
 * @param {LicenseLogger | null | undefined} logger
 * @param {'info' | 'warn'} level
 * @param {string} message
 */
function safeLog(logger, level, message) {
  if (!logger) return;
  try {
    const fn = typeof logger[level] === 'function' ? logger[level] : null;
    if (fn) {
      fn.call(logger, message);
    }
  } catch {
    // Never allow a broken custom logger to affect the scanner
  }
}

/** @type {{ publicKeys: Readonly<Record<string, string | Uint8Array | CryptoKey>>, buildDate: string, hostname: string | undefined, allowLocalhost: boolean | undefined, logger: LicenseLogger | null, silent: boolean, upgradeUrl: string }} */
let globalConfig = {
  publicKeys: LICENSE_PUBLIC_KEYS,
  buildDate: BUILD_DATE,
  hostname: undefined,
  allowLocalhost: undefined,
  logger: typeof console !== 'undefined' ? console : null,
  silent: false,
  upgradeUrl: LICENSE_UPGRADE_URL,
};

let globalUnlicensedNoticeLogged = false;

/**
 * Client-side offline LicenseManager for `@copio/sdk`.
 *
 * Use static methods (`LicenseManager.setLicenseKey(key)`) to configure a global
 * key shared across all `<copio-scanner>` and `CopioEngine` instances, or instantiate
 * `new LicenseManager(key)` / set `<copio-scanner license-key="...">` for per-instance keys.
 */
export class LicenseManager {
  /** @type {string} */
  #key = '';

  /** @type {LicenseManagerOptions} */
  #options = {};

  /** @type {boolean} */
  #inheritGlobal = false;

  /** @type {LicenseStatus} */
  #status;

  /** @type {Promise<LicenseStatus>} */
  #readyPromise;

  /** @type {number} */
  #verifySeq = 0;

  /** @type {Set<(status: LicenseStatus) => void>} */
  #listeners = new Set();

  /** @type {(() => void) | null} */
  #unsubscribeGlobal = null;

  /** @type {string | null} */
  #lastLoggedSignature = null;

  /**
   * @param {string | null | undefined} [licenseKey='']
   * @param {LicenseManagerOptions} [options={}]
   */
  constructor(licenseKey = '', options = {}) {
    this.#options = options && typeof options === 'object' ? { ...options } : {};
    this.#inheritGlobal = Boolean(this.#options.inheritGlobal);
    this.#status = createUnlicensedStatus(this.#getBuildDate());
    this.#readyPromise = Promise.resolve(this.#status);

    if (this.#inheritGlobal) {
      this.#unsubscribeGlobal = globalManager.subscribe((globalStatus) => {
        if (!this.#key) {
          this.#notifyListeners(globalStatus);
        }
      });
    }

    const normalized = normalizeKeyInput(licenseKey);
    if (normalized) {
      this.setLicenseKey(normalized);
    }
  }

  /** @returns {Readonly<Record<string, string | Uint8Array | CryptoKey>>} */
  #getPublicKeys() {
    return this.#options.publicKeys ?? globalConfig.publicKeys;
  }

  /** @returns {string} */
  #getBuildDate() {
    return this.#options.buildDate ?? globalConfig.buildDate;
  }

  /** @returns {string | undefined} */
  #getHostname() {
    return this.#options.hostname !== undefined ? this.#options.hostname : globalConfig.hostname;
  }

  /** @returns {boolean | undefined} */
  #getAllowLocalhost() {
    return this.#options.allowLocalhost !== undefined
      ? this.#options.allowLocalhost
      : globalConfig.allowLocalhost;
  }

  /** @returns {LicenseLogger | null} */
  #getLogger() {
    if (this.#options.silent ?? globalConfig.silent) {
      return null;
    }
    return this.#options.logger !== undefined ? this.#options.logger : globalConfig.logger;
  }

  /** @returns {string} */
  #getUpgradeUrl() {
    return this.#options.upgradeUrl ?? globalConfig.upgradeUrl;
  }

  /**
   * @param {LicenseStatus} status
   */
  #notifyListeners(status) {
    for (const listener of Array.from(this.#listeners)) {
      try {
        listener(status);
      } catch {
        // Isolate subscriber errors so licensing never breaks host apps
      }
    }
  }

  /**
   * @param {LicenseStatus} status
   * @param {string} keyForDedup
   */
  #logStatus(status, keyForDedup) {
    const formatted = formatLicenseMessage(status, this.#getUpgradeUrl());
    if (!formatted) return;

    const sig = `${status.state}:${status.code}:${keyForDedup}`;
    if (this.#lastLoggedSignature === sig) return;
    this.#lastLoggedSignature = sig;

    safeLog(this.#getLogger(), formatted.level, formatted.message);
  }

  /**
   * Update configuration options on this instance.
   * @param {LicenseManagerOptions} [options={}]
   */
  configure(options = {}) {
    if (!options || typeof options !== 'object') return;
    this.#options = { ...this.#options, ...options };
    this.#lastLoggedSignature = null;
    if (this.#key) {
      this.verify();
    } else {
      this.#status = createUnlicensedStatus(this.#getBuildDate());
      this.#readyPromise = Promise.resolve(this.#status);
    }
  }

  /**
   * Set (or clear) the licence key for this manager instance and start offline verification.
   * Never throws; returns a Promise resolving to the verified LicenseStatus.
   *
   * @param {string | null | undefined} key
   * @returns {Promise<LicenseStatus>}
   */
  setLicenseKey(key) {
    const normalized = normalizeKeyInput(key);
    this.#key = normalized;
    this.#verifySeq += 1;
    const seq = this.#verifySeq;

    if (!normalized) {
      this.#lastLoggedSignature = null;
      this.#status = createUnlicensedStatus(this.#getBuildDate());
      const effectiveStatus = this.getStatus();
      this.#readyPromise = this.#inheritGlobal
        ? globalManager.whenReady()
        : Promise.resolve(this.#status);
      this.#notifyListeners(effectiveStatus);
      return this.#readyPromise;
    }

    this.#status = createVerifyingStatus(this.#getBuildDate());
    this.#notifyListeners(this.#status);

    const verifyPromise = Promise.resolve()
      .then(() =>
        verifyLicenseToken(normalized, {
          publicKeys: this.#getPublicKeys(),
          buildDate: this.#getBuildDate(),
          hostname: this.#getHostname(),
          allowLocalhost: this.#getAllowLocalhost(),
        }),
      )
      .then((result) => statusFromVerificationResult(result))
      .catch((err) =>
        Object.freeze({
          state: /** @type {LicenseState} */ ('invalid'),
          valid: false,
          tier: /** @type {EffectiveLicenseTier} */ ('community'),
          code: /** @type {import('./license-token.js').LicenseVerificationCode} */ ('crypto-unavailable'),
          reason: err instanceof Error ? err.message : 'Unexpected verification error',
          payload: null,
          expiredForBuild: false,
          buildDate: this.#getBuildDate(),
          customer: null,
          updatesUntil: null,
          keyId: null,
        }),
      )
      .then((nextStatus) => {
        if (seq !== this.#verifySeq) {
          return this.getStatus();
        }
        this.#status = nextStatus;
        this.#logStatus(nextStatus, normalized);
        this.#notifyListeners(nextStatus);
        return nextStatus;
      });

    this.#readyPromise = verifyPromise;
    return verifyPromise;
  }

  /**
   * Re-run offline verification for the current key (or return unlicensed status).
   * Never throws.
   * @returns {Promise<LicenseStatus>}
   */
  verify() {
    if (!this.#key && this.#inheritGlobal) {
      return globalManager.verify();
    }
    return this.setLicenseKey(this.#key);
  }

  /**
   * Return the effective licence key (own key if set, otherwise global key if inheriting).
   * @returns {string}
   */
  getLicenseKey() {
    if (this.#key) return this.#key;
    if (this.#inheritGlobal) return globalManager.getLicenseKey();
    return '';
  }

  /**
   * Return the current immutable LicenseStatus snapshot.
   * @returns {LicenseStatus}
   */
  getStatus() {
    if (!this.#key && this.#inheritGlobal) {
      return globalManager.getStatus();
    }
    return this.#status;
  }

  /**
   * Whether the effective licence key is currently verified and valid for this SDK build.
   * @returns {boolean}
   */
  isValid() {
    return this.getStatus().valid;
  }

  /**
   * Effective licence tier: `'community'` when unlicensed, verifying, invalid, or expired;
   * otherwise `'indie' | 'pro' | 'enterprise'`.
   * @returns {EffectiveLicenseTier}
   */
  getTier() {
    return this.getStatus().tier;
  }

  /**
   * Check whether the given feature is permitted by this manager's effective licence tier.
   * @param {string} feature
   * @returns {boolean}
   */
  isFeatureLicensed(feature) {
    return isFeatureLicensedForTier(feature, this.getTier());
  }

  /**
   * Return the minimum licence tier required for a feature.
   * @param {string} feature
   * @returns {EffectiveLicenseTier}
   */
  getRequiredTier(feature) {
    return getRequiredTierForFeature(feature);
  }

  /**
   * Return the configured upgrade / pricing URL for commercial affordances.
   * @returns {string}
   */
  getUpgradeUrl() {
    return this.#getUpgradeUrl();
  }

  /**
   * Promise that resolves to the settled LicenseStatus once any in-flight verification completes.
   * Never rejects.
   * @returns {Promise<LicenseStatus>}
   */
  whenReady() {
    if (!this.#key && this.#inheritGlobal) {
      return globalManager.whenReady();
    }
    return this.#readyPromise;
  }

  /**
   * Emit the friendly Community-mode info notice once if this manager is currently unlicensed.
   * Used when `<copio-scanner>` mounts without a licence key so developers see helpful guidance
   * without flooding the console.
   */
  reportIfUnlicensed() {
    const status = this.getStatus();
    if (status.state !== 'unlicensed') return;
    if (this.#inheritGlobal) {
      if (globalUnlicensedNoticeLogged) return;
      globalUnlicensedNoticeLogged = true;
    }
    this.#logStatus(status, '');
  }

  /**
   * Subscribe to licence status changes.
   * @param {(status: LicenseStatus) => void} listener
   * @returns {() => void} Unsubscribe function
   */
  subscribe(listener) {
    if (typeof listener !== 'function') {
      return () => {};
    }
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  /**
   * Clean up subscriptions when an owning component/engine is torn down.
   */
  destroy() {
    if (this.#unsubscribeGlobal) {
      this.#unsubscribeGlobal();
      this.#unsubscribeGlobal = null;
    }
    this.#listeners.clear();
  }

  // ── Static Global API ────────────────────────────────────────────────────────

  /**
   * Set (or clear) the global licence key shared by all Copio SDK instances that do not
   * specify their own `license-key`. Verifies offline via WebCrypto Ed25519. Never throws.
   *
   * @param {string | null | undefined} key
   * @returns {Promise<LicenseStatus>}
   */
  static setLicenseKey(key) {
    return globalManager.setLicenseKey(key);
  }

  /**
   * Return the currently configured global licence key string (or `''` if unset).
   * @returns {string}
   */
  static getLicenseKey() {
    return globalManager.getLicenseKey();
  }

  /**
   * Return the current global LicenseStatus snapshot.
   * @returns {LicenseStatus}
   */
  static getStatus() {
    return globalManager.getStatus();
  }

  /**
   * Whether the global licence key is verified and valid for this SDK build.
   * @returns {boolean}
   */
  static isValid() {
    return globalManager.isValid();
  }

  /**
   * Effective global licence tier (`'community' | 'indie' | 'pro' | 'enterprise'`).
   * @returns {EffectiveLicenseTier}
   */
  static getTier() {
    return globalManager.getTier();
  }

  /**
   * Check whether a feature is permitted by the global licence tier.
   * @param {string} feature
   * @returns {boolean}
   */
  static isFeatureLicensed(feature) {
    return globalManager.isFeatureLicensed(feature);
  }

  /**
   * Return the minimum licence tier required for a feature.
   * @param {string} feature
   * @returns {EffectiveLicenseTier}
   */
  static getRequiredTier(feature) {
    return getRequiredTierForFeature(feature);
  }

  /**
   * Return the configured global upgrade / pricing URL.
   * @returns {string}
   */
  static getUpgradeUrl() {
    return globalManager.getUpgradeUrl();
  }

  /**
   * Resolves when the global licence verification settles. Never rejects.
   * @returns {Promise<LicenseStatus>}
   */
  static whenReady() {
    return globalManager.whenReady();
  }

  /**
   * Re-verify the global licence key offline.
   * @returns {Promise<LicenseStatus>}
   */
  static verify() {
    return globalManager.verify();
  }

  /**
   * Subscribe to global licence status changes.
   * @param {(status: LicenseStatus) => void} listener
   * @returns {() => void}
   */
  static subscribe(listener) {
    return globalManager.subscribe(listener);
  }

  /**
   * Configure global verification options (e.g. custom public key ring, buildDate,
   * logger, or silent mode for tests).
   * @param {Omit<LicenseManagerOptions, 'inheritGlobal'>} [options={}]
   */
  static configure(options = {}) {
    if (!options || typeof options !== 'object') return;
    if (options.publicKeys !== undefined) globalConfig.publicKeys = options.publicKeys;
    if (options.buildDate !== undefined) globalConfig.buildDate = options.buildDate;
    if (options.hostname !== undefined) globalConfig.hostname = options.hostname;
    if (options.allowLocalhost !== undefined) globalConfig.allowLocalhost = options.allowLocalhost;
    if (options.logger !== undefined) globalConfig.logger = options.logger;
    if (options.silent !== undefined) globalConfig.silent = Boolean(options.silent);
    if (options.upgradeUrl !== undefined) globalConfig.upgradeUrl = options.upgradeUrl;
    globalManager.configure({});
  }

  /**
   * Reset global licence state and configuration back to defaults.
   * Intended primarily for test isolation.
   */
  static reset() {
    globalConfig = {
      publicKeys: LICENSE_PUBLIC_KEYS,
      buildDate: BUILD_DATE,
      hostname: undefined,
      allowLocalhost: undefined,
      logger: typeof console !== 'undefined' ? console : null,
      silent: false,
      upgradeUrl: LICENSE_UPGRADE_URL,
    };
    globalUnlicensedNoticeLogged = false;
    globalManager.configure({});
    globalManager.setLicenseKey('');
  }
}

const globalManager =
  /** @type {any} */ (globalThis)[Symbol.for('copio.license.v1')] ||
  (/** @type {any} */ (globalThis)[Symbol.for('copio.license.v1')] = new LicenseManager('', { inheritGlobal: false }));
