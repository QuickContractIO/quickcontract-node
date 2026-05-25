/**
 * Default-exported `QuickContract` client. Composes resource accessors
 * over the shared `HttpClient`. Surface parity with the Python SDK.
 */

import { HttpClient, type HttpClientOptions } from './http.js';
import {
  ContractSchema,
  ContractListResponseSchema,
  type Contract,
  type ContractListResponse,
  AuditEventSchema,
  type AuditEvent,
  MachineTermSchema,
  type MachineTerm,
  ObligationSchema,
  type Obligation,
  AnalysisSchema,
  type Analysis,
  VerificationResultSchema,
  type VerificationResult,
} from './schemas.js';
import { signEvent } from './signing.js';
import { z } from 'zod';

export interface ClientOptions extends HttpClientOptions {
  /** If set, `client.events.report` signs evidence in-flight when caller omits `signature`. */
  agentPrivateKey?: string;
}

export interface ListContractsParams {
  page?: number;
  limit?: number;
  status?: string;
  q?: string;
  recipient?: string;
  from?: string;
  to?: string;
  folderId?: string;
}

export interface CreateContractParams {
  templateId: string;
  contractName: string;
  fields?: Record<string, unknown>;
  currency?: string;
  locale?: string;
  folderId?: string;
  idempotencyKey?: string;
}

export interface SendContractParams {
  recipientEmail: string;
  recipientName?: string;
  party?: 'A' | 'B';
  role?: 'signer' | 'reviewer' | 'viewer';
  idempotencyKey?: string;
}

export interface SignContractParams {
  actor?: 'human' | 'agent';
  party?: 'A' | 'B';
  idempotencyKey?: string;
}

export interface AddTermParams {
  termId: string;
  label?: string;
  whenEvent: string;
  condition?: Record<string, unknown>;
  thenAction: string;
  thenArgs?: Record<string, unknown>;
  idempotencyKey?: string;
}

export interface ReportEventParams {
  termId: string;
  evidence: Record<string, unknown>;
  timestamp?: string;
  signature?: string;
  idempotencyKey?: string;
}

class ContractsResource {
  constructor(private http: HttpClient) {}

  list(params: ListContractsParams = {}): Promise<ContractListResponse> {
    return this.http.request('GET', '/api/v1/contracts', {
      query: params as Record<string, string | number | boolean | undefined>,
      parser: ContractListResponseSchema,
    });
  }

  get(id: string): Promise<Contract> {
    return this.http.request('GET', `/api/v1/contracts/${id}`, { parser: ContractSchema });
  }

  create(params: CreateContractParams): Promise<Contract> {
    const { idempotencyKey, ...body } = params;
    return this.http.request('POST', '/api/v1/contracts', {
      body,
      idempotencyKey,
      parser: ContractSchema,
    });
  }

  update(id: string, patch: Record<string, unknown>): Promise<Contract> {
    return this.http.request('PATCH', `/api/v1/contracts/${id}`, {
      body: patch,
      parser: ContractSchema,
    });
  }

  delete(id: string): Promise<void> {
    return this.http.request('DELETE', `/api/v1/contracts/${id}`, {}).then(() => undefined);
  }

  send(id: string, params: SendContractParams): Promise<Contract> {
    const { idempotencyKey, ...body } = params;
    return this.http.request('POST', `/api/v1/contracts/${id}/send`, {
      body,
      idempotencyKey,
      parser: ContractSchema,
    });
  }

  sign(id: string, params: SignContractParams = {}): Promise<Contract> {
    const { idempotencyKey, ...body } = params;
    return this.http.request('POST', `/api/v1/contracts/${id}/sign`, {
      body: { actor: 'human', party: 'A', ...body },
      idempotencyKey,
      parser: ContractSchema,
    });
  }

  /** Convenience wrapper that hard-codes `actor: 'agent'`. */
  signAsAgent(id: string, party: 'A' | 'B' = 'B', opts: { idempotencyKey?: string } = {}): Promise<Contract> {
    return this.sign(id, { actor: 'agent', party, idempotencyKey: opts.idempotencyKey });
  }

  status(id: string): Promise<Record<string, unknown>> {
    return this.http.request('GET', `/api/v1/contracts/${id}/status`);
  }

  permalink(id: string): Promise<Record<string, unknown>> {
    return this.http.request('GET', `/api/v1/contracts/${id}/permalink`);
  }

  audit(id: string): Promise<AuditEvent[]> {
    return this.http.request('GET', `/api/v1/contracts/${id}/audit`, {
      parser: z.array(AuditEventSchema),
    });
  }

  async addTerm(id: string, params: AddTermParams): Promise<MachineTerm> {
    const { idempotencyKey, whenEvent, thenAction, thenArgs, ...rest } = params;
    const body = await this.http.request<{ term?: unknown }>('POST', `/api/v1/contracts/${id}/terms`, {
      body: {
        ...rest,
        when: { event: whenEvent },
        then: { action: thenAction, args: thenArgs ?? {} },
      },
      idempotencyKey,
    });
    return MachineTermSchema.parse(body?.term ?? body);
  }
}

class EventsResource {
  constructor(private http: HttpClient, private agentPrivateKey: string | null) {}

  async report(contractId: string, params: ReportEventParams): Promise<Record<string, unknown>> {
    const timestamp = params.timestamp ?? new Date().toISOString();
    let signature = params.signature;
    if (!signature && this.agentPrivateKey) {
      signature = await signEvent({
        termId: params.termId,
        evidence: params.evidence,
        timestamp,
        privateKeyHex: this.agentPrivateKey,
      });
    }
    return this.http.request('POST', `/api/v1/contracts/${contractId}/events`, {
      body: { termId: params.termId, evidence: params.evidence, timestamp, signature },
      idempotencyKey: params.idempotencyKey,
    });
  }
}

class EscrowResource {
  constructor(private http: HttpClient) {}

  release(contractId: string, milestoneId: string, opts: { idempotencyKey?: string } = {}): Promise<Record<string, unknown>> {
    return this.http.request('POST', `/api/v1/contracts/${contractId}/escrow/release`, {
      body: { milestoneId },
      idempotencyKey: opts.idempotencyKey,
    });
  }
}

class IntelligenceResource {
  constructor(private http: HttpClient) {}

  analyze(id: string): Promise<Analysis> {
    return this.http.request('POST', `/api/v1/contracts/${id}/analyze`, { parser: AnalysisSchema });
  }

  analysis(id: string): Promise<Analysis> {
    return this.http.request('GET', `/api/v1/contracts/${id}/analysis`, { parser: AnalysisSchema });
  }

  semanticDiff(id: string): Promise<Record<string, unknown>> {
    return this.http.request('POST', `/api/v1/contracts/${id}/semantic-diff`);
  }

  obligations(id: string): Promise<Obligation[]> {
    return this.http.request('GET', `/api/v1/contracts/${id}/obligations`, {
      parser: z.array(ObligationSchema),
    });
  }
}

class AgentsResource {
  constructor(private http: HttpClient) {}

  /** Read the calling agent's own mandate. Requires an agent-bound API key. */
  self(): Promise<Record<string, unknown>> {
    return this.http.request('GET', '/api/agents/self');
  }
}

class VerifyResource {
  constructor(private http: HttpClient) {}

  /** Anonymous hash lookup — bypasses x-api-key. */
  hash(contentHash: string): Promise<VerificationResult> {
    return this.http.request('GET', `/api/v1/verify/${contentHash}`, {
      authenticated: false,
      parser: VerificationResultSchema,
    });
  }
}

export class QuickContract {
  readonly contracts: ContractsResource;
  readonly events: EventsResource;
  readonly escrow: EscrowResource;
  readonly intelligence: IntelligenceResource;
  readonly agents: AgentsResource;
  readonly verify: VerifyResource;

  constructor(options: ClientOptions = {}) {
    const http = new HttpClient(options);
    this.contracts = new ContractsResource(http);
    this.events = new EventsResource(http, options.agentPrivateKey ?? null);
    this.escrow = new EscrowResource(http);
    this.intelligence = new IntelligenceResource(http);
    this.agents = new AgentsResource(http);
    this.verify = new VerifyResource(http);
  }
}

export default QuickContract;
