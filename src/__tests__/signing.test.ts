import { describe, expect, it } from 'vitest';
import * as ed from '@noble/ed25519';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils';
import {
  buildEventMessage,
  canonicalJson,
  signEvent,
  verifyEvent,
  verifyWebhookSignature,
} from '../signing.js';

describe('canonicalJson', () => {
  it('matches JSON.stringify for primitives', () => {
    expect(canonicalJson('hello')).toBe('"hello"');
    expect(canonicalJson(42)).toBe('42');
    expect(canonicalJson(null)).toBe('null');
    expect(canonicalJson(true)).toBe('true');
  });

  it('sorts object keys regardless of insertion order', () => {
    const a = canonicalJson({ b: 2, a: 1, c: { z: 1, y: 2 } });
    const b = canonicalJson({ c: { y: 2, z: 1 }, a: 1, b: 2 });
    expect(a).toBe(b);
    expect(a).toBe('{"a":1,"b":2,"c":{"y":2,"z":1}}');
  });

  it('walks into arrays without reordering them', () => {
    expect(canonicalJson([{ b: 1, a: 2 }, 3])).toBe('[{"a":2,"b":1},3]');
  });
});

describe('buildEventMessage', () => {
  it('is byte-stable across key permutations of evidence', () => {
    const a = buildEventMessage({
      termId: 't1',
      evidence: { b: 2, a: 1 },
      timestamp: '2026-01-01T00:00:00.000Z',
    });
    const b = buildEventMessage({
      termId: 't1',
      evidence: { a: 1, b: 2 },
      timestamp: '2026-01-01T00:00:00.000Z',
    });
    expect(bytesToHex(a)).toBe(bytesToHex(b));
  });

  it('changes when any input changes', () => {
    const base = bytesToHex(
      buildEventMessage({ termId: 't1', evidence: { a: 1 }, timestamp: '2026-01-01T00:00:00.000Z' }),
    );
    const flippedTerm = bytesToHex(
      buildEventMessage({ termId: 't2', evidence: { a: 1 }, timestamp: '2026-01-01T00:00:00.000Z' }),
    );
    const flippedEvidence = bytesToHex(
      buildEventMessage({ termId: 't1', evidence: { a: 2 }, timestamp: '2026-01-01T00:00:00.000Z' }),
    );
    const flippedTs = bytesToHex(
      buildEventMessage({ termId: 't1', evidence: { a: 1 }, timestamp: '2026-01-01T00:00:00.001Z' }),
    );
    expect(flippedTerm).not.toBe(base);
    expect(flippedEvidence).not.toBe(base);
    expect(flippedTs).not.toBe(base);
  });
});

describe('signEvent / verifyEvent', () => {
  it('round-trips a known keypair', async () => {
    const priv = ed.utils.randomPrivateKey();
    const pub = await ed.getPublicKeyAsync(priv);
    const privHex = bytesToHex(priv);
    const pubHex = bytesToHex(pub);

    const inputs = {
      termId: 'release_on_delivery',
      evidence: { schema: 'data-labeling-v1', delivered: true },
      timestamp: '2026-05-18T12:00:00.000Z',
    } as const;

    const sigHex = await signEvent({ ...inputs, privateKeyHex: privHex });
    expect(sigHex).toMatch(/^[0-9a-f]{128}$/);

    const ok = await verifyEvent({ ...inputs, signatureHex: sigHex, publicKeyHex: pubHex });
    expect(ok).toBe(true);

    const tampered = await verifyEvent({
      ...inputs,
      evidence: { schema: 'data-labeling-v1', delivered: false },
      signatureHex: sigHex,
      publicKeyHex: pubHex,
    });
    expect(tampered).toBe(false);
  });
});

describe('verifyWebhookSignature', () => {
  // Pre-computed: hex(HMAC_SHA256("topsecret", '{"hello":"world"}')) =
  //   afd00617ceb8f63e65ea5c310f06bf78c3901e7a713db532e25da26ad63c7236
  const KNOWN_SIG = 'afd00617ceb8f63e65ea5c310f06bf78c3901e7a713db532e25da26ad63c7236';

  it('verifies a known HMAC-SHA256 signature', () => {
    const ok = verifyWebhookSignature({
      body: utf8ToBytes('{"hello":"world"}'),
      signatureHeader: KNOWN_SIG,
      secret: 'topsecret',
    });
    expect(ok).toBe(true);
  });

  it('rejects a flipped byte', () => {
    const flipped = `b${KNOWN_SIG.slice(1)}`;
    const ok = verifyWebhookSignature({
      body: '{"hello":"world"}',
      signatureHeader: flipped,
      secret: 'topsecret',
    });
    expect(ok).toBe(false);
  });
});
