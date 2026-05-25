/**
 * Cryptographic primitives — depth-sorted canonical JSON, event message
 * builder, Ed25519 event signing, HMAC webhook verification.
 *
 * `canonicalJson` mirrors the backend helper byte-for-byte so signatures
 * round-trip across runtimes:
 *
 *   function canonicalJson(value) {
 *     if (value === null || typeof value !== 'object') return JSON.stringify(value);
 *     if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
 *     const keys = Object.keys(value).sort();
 *     return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`).join(',')}}`;
 *   }
 *
 * The event canonical message is
 *   SHA-256( termId || "|" || canonicalJson(evidence) || "|" || ISO timestamp )
 */

import * as ed from '@noble/ed25519';
import { sha256 } from '@noble/hashes/sha2';
import { hmac } from '@noble/hashes/hmac';
import { bytesToHex, hexToBytes, utf8ToBytes } from '@noble/hashes/utils';

// @noble/ed25519 v2 uses async signing by default. No hash shim wiring
// required when calling `signAsync` / `verifyAsync` — we only use those.

export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => canonicalJson(v)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(',')}}`;
}

export interface BuildEventMessageInput {
  termId: string;
  evidence: unknown;
  timestamp: string;
}

export function buildEventMessage(input: BuildEventMessageInput): Uint8Array {
  const payload = `${input.termId}|${canonicalJson(input.evidence)}|${input.timestamp}`;
  return sha256(utf8ToBytes(payload));
}

export interface SignEventInput extends BuildEventMessageInput {
  privateKeyHex: string;
}

export async function signEvent(input: SignEventInput): Promise<string> {
  const msg = buildEventMessage(input);
  const priv = hexToBytes(input.privateKeyHex);
  const sig = await ed.signAsync(msg, priv);
  return bytesToHex(sig);
}

export interface VerifyEventInput extends BuildEventMessageInput {
  signatureHex: string;
  publicKeyHex: string;
}

export async function verifyEvent(input: VerifyEventInput): Promise<boolean> {
  try {
    const msg = buildEventMessage(input);
    return await ed.verifyAsync(hexToBytes(input.signatureHex), msg, hexToBytes(input.publicKeyHex));
  } catch {
    return false;
  }
}

export interface VerifyWebhookSignatureInput {
  body: Uint8Array | string;
  signatureHeader: string;
  secret: string;
}

export function verifyWebhookSignature(input: VerifyWebhookSignatureInput): boolean {
  const bodyBytes = typeof input.body === 'string' ? utf8ToBytes(input.body) : input.body;
  const computed = bytesToHex(hmac(sha256, utf8ToBytes(input.secret), bodyBytes));
  return timingSafeEqual(computed, input.signatureHeader.trim().toLowerCase());
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
