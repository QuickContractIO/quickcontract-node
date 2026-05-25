/**
 * Agent event report — agent signs evidence with Ed25519 in-flight and
 * posts it to the configured machine term. The SDK signs on every call
 * when `agentPrivateKey` is set on the client constructor.
 *
 *   QC_AGENT_KEY=qc_agnt_...
 *   QC_AGENT_PRIVATE_KEY_HEX=<64-byte hex>
 *   tsx examples/agent-event-report.ts <contractId> <termId>
 */

import { QuickContract } from '../src/index.js';

async function main(): Promise<void> {
  const [contractId, termId] = process.argv.slice(2);
  if (!contractId || !termId) {
    console.error('Usage: tsx examples/agent-event-report.ts <contractId> <termId>');
    process.exit(2);
  }

  const privKey = process.env.QC_AGENT_PRIVATE_KEY_HEX;
  if (!privKey) {
    console.error('Set QC_AGENT_PRIVATE_KEY_HEX env var.');
    process.exit(2);
  }

  const qc = new QuickContract({ agentPrivateKey: privKey });

  const result = await qc.events.report(contractId, {
    termId,
    evidence: {
      schema: 'data-labeling-v1',
      value: 100,
      deliveredAt: new Date().toISOString(),
    },
    idempotencyKey: `${termId}-${Date.now()}`,
  });
  console.log('Term result:', JSON.stringify(result, null, 2));
}

main();
