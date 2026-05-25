/**
 * Shared HTTP client used by every resource accessor. Reads the env
 * fallbacks `QC_API_KEY` + `QC_BASE_URL` when running on Node so users
 * don't have to thread credentials through every call.
 */

import type { ZodSchema } from 'zod';
import {
  QuickContractError,
  PlanGateError,
  MandateRejected,
  RateLimitExceeded,
  type JsonObject,
} from './errors.js';

export const SDK_VERSION = '0.1.0';

export interface HttpClientOptions {
  apiKey?: string;
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  userAgent?: string;
  timeoutMs?: number;
}

export interface RequestOptions<T = unknown> {
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
  idempotencyKey?: string;
  parser?: ZodSchema<T>;
  authenticated?: boolean;
}

function envOrNull(name: string): string | null {
  if (typeof process !== 'undefined' && process.env && typeof process.env[name] === 'string') {
    return process.env[name] || null;
  }
  return null;
}

export class HttpClient {
  readonly apiKey: string | null;
  readonly baseUrl: string;
  readonly userAgent: string;
  readonly timeoutMs: number;
  private readonly fetchImpl: typeof globalThis.fetch;

  constructor(options: HttpClientOptions = {}) {
    this.apiKey = options.apiKey ?? envOrNull('QC_API_KEY');
    const url = options.baseUrl ?? envOrNull('QC_BASE_URL') ?? 'https://quickcontract.io';
    this.baseUrl = url.replace(/\/+$/, '');
    this.userAgent = options.userAgent ?? `@quickcontract/sdk/${SDK_VERSION}`;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.fetchImpl = options.fetch ?? globalThis.fetch?.bind(globalThis);
    if (!this.fetchImpl) {
      throw new Error('fetch is not available in this runtime. Pass options.fetch.');
    }
  }

  async request<T = unknown>(
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE' | 'PUT',
    path: string,
    opts: RequestOptions<T> = {},
  ): Promise<T> {
    const url = new URL(path, this.baseUrl + '/');
    if (opts.query) {
      for (const [k, v] of Object.entries(opts.query)) {
        if (v === undefined || v === null) continue;
        url.searchParams.set(k, String(v));
      }
    }

    const authenticated = opts.authenticated !== false;
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'User-Agent': this.userAgent,
      ...(opts.headers ?? {}),
    };
    if (authenticated) {
      if (!this.apiKey) {
        throw new Error('No API key. Pass options.apiKey or set QC_API_KEY env.');
      }
      headers['x-api-key'] = this.apiKey;
    }
    if (opts.idempotencyKey) {
      headers['Idempotency-Key'] = opts.idempotencyKey;
    }
    let body: string | undefined;
    if (opts.body !== undefined) {
      body = JSON.stringify(opts.body);
      headers['Content-Type'] = 'application/json';
    }

    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), this.timeoutMs);

    let response: Response;
    try {
      response = await this.fetchImpl(url.toString(), {
        method,
        headers,
        body,
        signal: abort.signal,
      });
    } finally {
      clearTimeout(timer);
    }

    const text = await response.text();
    let parsed: unknown = null;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = text;
      }
    }

    if (!response.ok) {
      this.throwTyped(response.status, parsed, response.headers);
    }

    if (opts.parser) {
      return opts.parser.parse(parsed);
    }
    return parsed as T;
  }

  private throwTyped(status: number, body: unknown, headers: Headers): never {
    const asObj = (typeof body === 'object' && body !== null) ? (body as JsonObject) : null;

    if (status === 402 && asObj) {
      throw new PlanGateError(asObj);
    }
    if (status === 403 && asObj && asObj.error === 'mandate_rejected') {
      throw new MandateRejected(asObj);
    }
    if (status === 429) {
      const retryAfterRaw = headers.get('retry-after');
      const retryAfter = retryAfterRaw ? parseInt(retryAfterRaw, 10) : null;
      throw new RateLimitExceeded(asObj ?? (typeof body === 'string' ? body : null), Number.isFinite(retryAfter as number) ? retryAfter : null);
    }
    const message =
      asObj && typeof asObj.error === 'string'
        ? `QuickContract API error: ${asObj.error}`
        : `QuickContract API error: HTTP ${status}`;
    throw new QuickContractError(message, status, (asObj ?? (typeof body === 'string' ? body : null)) as JsonObject | string | null);
  }
}
