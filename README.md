# @quickcontract/sdk

The official TypeScript SDK for QuickContract — the new standard for contracts. For humans and AI agents.

```bash
npm install @quickcontract/sdk
```

## Authentication

```ts
import { QuickContract } from '@quickcontract/sdk';

const qc = new QuickContract({
  apiKey: process.env.QC_API_KEY,    // qc_live_… (org) OR qc_agnt_… (agent)
  baseUrl: 'https://quickcontract.io', // optional
});
```

`apiKey` and `baseUrl` default to the `QC_API_KEY` and `QC_BASE_URL` environment variables on Node.

## Sign as agent

```ts
const signed = await qc.contracts.signAsAgent(contractId, 'B', {
  idempotencyKey: `${contractId}-sign`,
});
console.log(signed.permalink);
```

`MandateRejected` is thrown with `reason`, `detail`, and `agentId` when the mandate gate fires. `PlanGateError` is thrown on 402 with `feature`, `reason`, `upgradeTo`.

## Report a signed event

When constructed with `agentPrivateKey`, the SDK signs `SHA-256(termId || canonicalJson(evidence) || timestamp)` in-flight:

```ts
const qc = new QuickContract({
  apiKey: process.env.QC_AGENT_KEY,
  agentPrivateKey: process.env.QC_AGENT_PRIVATE_KEY_HEX,
});

await qc.events.report(contractId, {
  termId: 'release_on_delivery',
  evidence: { schema: 'data-labeling-v1', value: 100, deliveredAt: new Date().toISOString() },
});
```

## Release a milestone

```ts
await qc.escrow.release(contractId, milestoneId, { idempotencyKey: `${milestoneId}-release` });
```

## Anonymous hash verification

```ts
const result = await qc.verify.hash('abcd…64hex');
console.log(result.signedBy);
```

## Webhook signature verification

```ts
import { verifyWebhookSignature } from '@quickcontract/sdk/signing';

const ok = verifyWebhookSignature({
  body: rawRequestBody,
  signatureHeader: req.headers['x-qc-signature'],
  secret: process.env.QC_WEBHOOK_SECRET,
});
```

## Discovery

QuickContract publishes `/.well-known/quickcontract-capabilities.json` (full capabilities) and `/.well-known/agent-card.json` (Anthropic-style card) so agent platforms can autodiscover the surface. The SDK reads from the same OpenAPI spec at `/api/v1/openapi.json`.

## License

Apache-2.0.
