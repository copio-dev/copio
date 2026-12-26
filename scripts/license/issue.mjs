#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0
/**
 * Copio SDK — Licence Key Issuance & Verification CLI (CPO-052)
 *
 * Usage:
 *   # 1. Generate a new Ed25519 keypair (keep private key offline!)
 *   node scripts/license/issue.mjs --keygen --key-id k2026-01 [--out ./k2026-01.pem]
 *
 *   # 2. Issue a signed licence token
 *   node scripts/license/issue.mjs \
 *     --customer "Acme Corp" \
 *     --tier pro \
 *     --key-id k2026-01 \
 *     --updates-until 2027-12-01 \
 *     --projects "acme-portal" \
 *     --domains "app.acme.com,*.acme.com" \
 *     --private-key ./k2026-01.pem
 *
 *   # 3. Verify a token offline
 *   node scripts/license/issue.mjs \
 *     --verify "copio_lic_v1.<payload>.<sig>" \
 *     --public-key "<base64url-raw-public-key>" \
 *     [--build-date 2026-12-01]
 */

import { readFile, writeFile, chmod } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import {
  LICENSE_TIERS,
  LICENSE_PUBLIC_KEYS,
  generateLicenseKeyPair,
  signLicensePayload,
  verifyLicenseToken,
  parseLicenseToken,
} from '../../sdk/license-token.js';

function printHelp() {
  console.log(`Copio SDK Licence Key CLI (CPO-052)

Commands:
  --keygen                     Generate a new Ed25519 keypair
    --key-id <id>              Key identifier (default: k<YYYY>-01)
    --out <path>               Write private key PEM to file (mode 0600)
    --json                     Output JSON

  (default: issue a key)       Sign a new commercial licence token
    --customer <name>          Customer name, org, or email (required)
    --tier <tier>              Tier: ${LICENSE_TIERS.join(' | ')} (required)
    --key-id <id>              Signing key ID (or env COPIO_LICENSE_KEY_ID)
    --issued-at <YYYY-MM-DD>   Issue date in UTC (default: today)
    --updates-until <date>     Perpetual updates cutoff (default: +1 year)
    --projects <a,b>           Optional comma-separated project identifiers
    --domains <a,b>            Optional comma-separated allowed domains
    --private-key <path>       Path to PKCS#8 PEM/base64url private key file
    --private-key-env <name>   Env var holding private key (default: COPIO_LICENSE_PRIVATE_KEY)
    --json                     Output JSON { token, payload }

  --verify <token>             Verify a licence token offline
    --public-key <base64url>   Raw 32-byte Ed25519 public key (base64url); defaults to embedded key ring
    --build-date <date>        Override SDK build date for perpetual check
    --hostname <host>          Optional runtime hostname to test against payload.domains
    --json                     Output JSON verification result

  --help, -h                   Show this help message`);
}

function todayUtcDateString() {
  return new Date().toISOString().slice(0, 10);
}

function addOneYearIsoDate(isoDate) {
  const datePart = isoDate.slice(0, 10);
  const [y, m, d] = datePart.split('-').map(Number);
  const target = new Date(Date.UTC(y + 1, m - 1, d));
  // Handle Feb 29 -> Feb 28 in non-leap years
  if (target.getUTCMonth() !== m - 1) {
    return new Date(Date.UTC(y + 1, m, 0)).toISOString().slice(0, 10);
  }
  return target.toISOString().slice(0, 10);
}

function parseCsvList(value) {
  if (!value) return undefined;
  const items = value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return items.length > 0 ? items : undefined;
}

async function runKeygen(values) {
  const keyId = values['key-id'] || `k${new Date().getUTCFullYear()}-01`;
  const pair = await generateLicenseKeyPair();

  if (values.out) {
    await writeFile(values.out, pair.privateKeyPem, { encoding: 'utf8', mode: 0o600 });
    await chmod(values.out, 0o600);
  }

  if (values.json) {
    console.log(JSON.stringify({
      keyId,
      publicKey: pair.publicKeyBase64Url,
      privateKeyBase64Url: values.out ? undefined : pair.privateKeyBase64Url,
      privateKeyFile: values.out || undefined,
    }, null, 2));
    return;
  }

  console.log(`Generated Ed25519 keypair for keyId "${keyId}":\n`);
  console.log('Public key (safe to embed in sdk/license-token.js -> LICENSE_PUBLIC_KEYS):');
  console.log(`  '${keyId}': '${pair.publicKeyBase64Url}',\n`);
  if (values.out) {
    console.log(`Private key written to ${values.out} (mode 0600). NEVER commit this file.`);
  } else {
    console.log('Private key (PKCS#8 PEM — store offline / in secret manager, NEVER commit):');
    console.log(pair.privateKeyPem.trimEnd());
    console.log('\nPrivate key (single-line base64url for env var COPIO_LICENSE_PRIVATE_KEY):');
    console.log(pair.privateKeyBase64Url);
  }
}

async function runVerify(values) {
  const token = values.verify;
  let publicKeys = LICENSE_PUBLIC_KEYS;

  if (values['public-key']) {
    const parsed = parseLicenseToken(token);
    if (parsed.ok) {
      publicKeys = {
        ...LICENSE_PUBLIC_KEYS,
        [parsed.parsed.payload.keyId]: values['public-key'],
      };
    }
  }

  const result = await verifyLicenseToken(token, {
    publicKeys,
    buildDate: values['build-date'] || undefined,
    hostname: values.hostname || undefined,
  });

  if (values.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(`Status:  ${result.valid ? 'VALID' : 'INVALID'} (${result.code})`);
    console.log(`Reason:  ${result.reason}`);
    console.log(`Build:   ${result.buildDate}`);
    if (result.payload) {
      console.log('Payload:', JSON.stringify(result.payload, null, 2));
    }
  }

  if (!result.valid) {
    process.exitCode = 1;
  }
}

async function runIssue(values) {
  const customer = values.customer;
  const tier = values.tier;
  const keyId = values['key-id'] || process.env.COPIO_LICENSE_KEY_ID;

  if (!customer) {
    throw new Error('Missing required flag: --customer <name>');
  }
  if (!tier) {
    throw new Error(`Missing required flag: --tier <${LICENSE_TIERS.join('|')}>`);
  }
  if (!keyId) {
    throw new Error('Missing signing key ID: pass --key-id <id> or set COPIO_LICENSE_KEY_ID');
  }

  let privateKeyInput;
  if (values['private-key']) {
    privateKeyInput = await readFile(values['private-key'], 'utf8');
  } else {
    const envVar = values['private-key-env'] || 'COPIO_LICENSE_PRIVATE_KEY';
    privateKeyInput = process.env[envVar];
    if (!privateKeyInput) {
      throw new Error(
        `Missing private key: pass --private-key <path> or set environment variable ${envVar}`,
      );
    }
  }

  const issuedAt = values['issued-at'] || todayUtcDateString();
  const updatesUntil = values['updates-until'] || addOneYearIsoDate(issuedAt);
  const projects = parseCsvList(values.projects);
  const domains = parseCsvList(values.domains);

  /** @type {import('../../sdk/license-token.js').LicensePayload} */
  const payload = {
    v: 1,
    keyId,
    customer,
    tier: /** @type {import('../../sdk/license-token.js').LicenseTier} */ (tier),
    issuedAt,
    updatesUntil,
    ...(projects ? { projects } : {}),
    ...(domains ? { domains } : {}),
  };

  const result = await signLicensePayload(payload, privateKeyInput);

  if (values.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(result.token);
  }
}

async function main() {
  const { values } = parseArgs({
    options: {
      help: { type: 'boolean', short: 'h', default: false },
      keygen: { type: 'boolean', default: false },
      verify: { type: 'string' },
      customer: { type: 'string' },
      tier: { type: 'string' },
      'key-id': { type: 'string' },
      'issued-at': { type: 'string' },
      'updates-until': { type: 'string' },
      projects: { type: 'string' },
      domains: { type: 'string' },
      'private-key': { type: 'string' },
      'private-key-env': { type: 'string' },
      'public-key': { type: 'string' },
      'build-date': { type: 'string' },
      hostname: { type: 'string' },
      out: { type: 'string' },
      json: { type: 'boolean', default: false },
    },
    strict: true,
    allowPositionals: false,
  });

  if (values.help) {
    printHelp();
    return;
  }

  if (values.keygen) {
    await runKeygen(values);
    return;
  }

  if (values.verify !== undefined) {
    await runVerify(values);
    return;
  }

  await runIssue(values);
}

main().catch((err) => {
  console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
