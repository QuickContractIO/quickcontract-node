/**
 * Agent procurement — an agent reads its own mandate, creates a draft
 * NDA from a template, adds a counterparty as a recipient, and signs
 * party B on behalf of its org.
 *
 *   QC_AGENT_KEY=qc_agnt_... tsx examples/agent-procurement.ts <templateId>
 */

import { QuickContract, MandateRejected, PlanGateError } from '../src/index.js';

async function main(): Promise<void> {
  const templateId = process.argv[2];
  if (!templateId) {
    console.error('Usage: tsx examples/agent-procurement.ts <templateId>');
    process.exit(2);
  }

  const qc = new QuickContract();
  try {
    const me = await qc.agents.self();
    console.log('Mandate capabilities:', me?.agent && (me.agent as Record<string, unknown>).mandate);

    const draft = await qc.contracts.create({
      templateId,
      contractName: 'NorthwindBot × Vendor — NDA',
      currency: 'USD',
      idempotencyKey: `nda-${Date.now()}`,
    });
    console.log('Created draft:', draft._id);

    await qc.contracts.send(draft._id, {
      recipientEmail: 'counterparty@example.com',
      recipientName: 'Counterparty Inc.',
      party: 'A',
      idempotencyKey: `nda-send-${draft._id}`,
    });

    const signed = await qc.contracts.signAsAgent(draft._id, 'B', {
      idempotencyKey: `nda-sign-${draft._id}`,
    });
    console.log('Signed by agent. Permalink:', signed.permalink ?? '(pending anchor)');
  } catch (err) {
    if (err instanceof MandateRejected) {
      console.error(`Mandate rejected: ${err.reason} (${err.detail ?? 'no detail'})`);
      process.exit(1);
    }
    if (err instanceof PlanGateError) {
      console.error(`Plan gate: upgrade to ${err.upgradeTo}`);
      process.exit(1);
    }
    throw err;
  }
}

main();
