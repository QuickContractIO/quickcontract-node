/**
 * Typed exception classes the SDK throws.
 *
 * Every error carries the parsed response body so forensics + dashboards
 * can show the exact backend envelope without re-parsing the wire.
 */

export type JsonObject = Record<string, unknown>;

export class QuickContractError extends Error {
  readonly statusCode: number;
  readonly body: JsonObject | string | null;

  constructor(message: string, statusCode: number, body: JsonObject | string | null) {
    super(message);
    this.name = 'QuickContractError';
    this.statusCode = statusCode;
    this.body = body;
  }
}

export class PlanGateError extends QuickContractError {
  readonly feature: string | null;
  readonly reason: string | null;
  readonly upgradeTo: string | null;

  constructor(body: JsonObject) {
    const message =
      typeof body.message === 'string'
        ? body.message
        : `Plan gate: ${String(body.feature ?? 'feature')} requires upgrade to ${String(body.upgradeTo ?? 'a paid tier')}`;
    super(message, 402, body);
    this.name = 'PlanGateError';
    this.feature = typeof body.feature === 'string' ? body.feature : null;
    this.reason = typeof body.reason === 'string' ? body.reason : null;
    this.upgradeTo = typeof body.upgradeTo === 'string' ? body.upgradeTo : null;
  }
}

export class MandateRejected extends QuickContractError {
  readonly reason: string | null;
  readonly detail: string | null;
  readonly agentId: string | null;

  constructor(body: JsonObject) {
    const reason = typeof body.reason === 'string' ? body.reason : null;
    const detail = typeof body.detail === 'string' ? body.detail : null;
    super(`Mandate rejected: ${reason ?? 'unspecified'}${detail ? ` — ${detail}` : ''}`, 403, body);
    this.name = 'MandateRejected';
    this.reason = reason;
    this.detail = detail;
    this.agentId = typeof body.agentId === 'string' ? body.agentId : null;
  }
}

export class RateLimitExceeded extends QuickContractError {
  readonly retryAfter: number | null;

  constructor(body: JsonObject | string | null, retryAfter: number | null) {
    super('Rate limit exceeded', 429, body);
    this.name = 'RateLimitExceeded';
    this.retryAfter = retryAfter;
  }
}
