/**
 * Anonymous hash verification — no API key needed. Useful for proving
 * a contract was signed + anchored on Polygon without touching the
 * authenticated surface.
 *
 *   tsx examples/verify-hash.ts <64-char-hex-hash>
 */

import { QuickContract } from '../src/index.js';

async function main(): Promise<void> {
  const hash = process.argv[2];
  if (!hash) {
    console.error('Usage: tsx examples/verify-hash.ts <contentHash>');
    process.exit(2);
  }
  const qc = new QuickContract({ apiKey: 'anonymous' });
  const result = await qc.verify.hash(hash);
  console.log(JSON.stringify(result, null, 2));
}

main();
