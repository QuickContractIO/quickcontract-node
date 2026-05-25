/**
 * Zod schemas for partner API response shapes. All use `.passthrough()`
 * so backend additions land in the SDK without breaking existing clients.
 *
 * Inferred TS types are re-exported alongside the schemas so consumers
 * can either parse-with-validation (`Contract.parse(json)`) or pull the
 * type for their own DTOs (`type Contract = z.infer<typeof Contract>`).
 */

import { z } from 'zod';

export const RecipientSchema = z
  .object({
    party: z.string().optional(),
    email: z.string().optional(),
    name: z.string().optional(),
    role: z.string().optional(),
    kind: z.enum(['human', 'agent']).optional(),
    status: z.string().optional(),
    agentId: z.string().optional(),
    agentDid: z.string().optional(),
  })
  .passthrough();
export type Recipient = z.infer<typeof RecipientSchema>;

export const AuditActorSchema = z
  .object({
    kind: z.enum(['owner', 'recipient', 'org_member', 'system', 'agent']),
    userId: z.string().nullish(),
    recipientId: z.string().nullish(),
    email: z.string().nullish(),
    name: z.string().nullish(),
    agentId: z.string().nullish(),
    agentDid: z.string().nullish(),
  })
  .passthrough();
export type AuditActor = z.infer<typeof AuditActorSchema>;

export const AuditEventSchema = z
  .object({
    type: z.string(),
    actor: AuditActorSchema.optional(),
    occurredAt: z.string().optional(),
    metadata: z.record(z.unknown()).optional(),
  })
  .passthrough();
export type AuditEvent = z.infer<typeof AuditEventSchema>;

export const MachineTermSchema = z
  .object({
    id: z.string(),
    label: z.string().nullish(),
    when: z.object({ event: z.string() }).passthrough(),
    condition: z.record(z.unknown()).optional(),
    then: z
      .object({
        action: z.string(),
        args: z.record(z.unknown()).optional(),
      })
      .passthrough(),
    status: z.enum(['pending', 'fired', 'failed', 'expired']).optional(),
    firedAt: z.string().nullish(),
    evidenceHash: z.string().nullish(),
    failureReason: z.string().nullish(),
  })
  .passthrough();
export type MachineTerm = z.infer<typeof MachineTermSchema>;

export const EscrowMilestoneSchema = z
  .object({
    id: z.string(),
    label: z.string().optional(),
    amountCents: z.number().optional(),
    percentage: z.number().optional(),
    status: z.string().optional(),
    trigger: z.string().optional(),
  })
  .passthrough();
export type EscrowMilestone = z.infer<typeof EscrowMilestoneSchema>;

export const EscrowStateSchema = z
  .object({
    enabled: z.boolean().optional(),
    mode: z.enum(['A', 'B']).optional(),
    currency: z.string().optional(),
    totalAmountCents: z.number().optional(),
    schedule: z.string().optional(),
    milestones: z.array(EscrowMilestoneSchema).optional(),
    fundingStatus: z.string().optional(),
    payerSide: z.string().optional(),
  })
  .passthrough();
export type EscrowState = z.infer<typeof EscrowStateSchema>;

export const ContractListItemSchema = z
  .object({
    _id: z.string(),
    contractName: z.string().optional(),
    status: z.string().optional(),
    createdAt: z.string().optional(),
    updatedAt: z.string().optional(),
    organizationId: z.string().optional(),
  })
  .passthrough();
export type ContractListItem = z.infer<typeof ContractListItemSchema>;

export const ContractSchema = ContractListItemSchema.extend({
  sections: z.array(z.unknown()).optional(),
  filledFields: z.record(z.unknown()).optional(),
  recipients: z.array(RecipientSchema).optional(),
  signatures: z.record(z.unknown()).optional(),
  permalink: z.string().nullish(),
  contentHash: z.string().nullish(),
  polygonTxId: z.string().nullish(),
  escrow: EscrowStateSchema.optional(),
  machineTerms: z.array(MachineTermSchema).optional(),
  auditEvents: z.array(AuditEventSchema).optional(),
}).passthrough();
export type Contract = z.infer<typeof ContractSchema>;

export const PaginationMetaSchema = z
  .object({
    page: z.number().optional(),
    limit: z.number().optional(),
    total: z.number().optional(),
    totalPages: z.number().optional(),
  })
  .passthrough();
export type PaginationMeta = z.infer<typeof PaginationMetaSchema>;

export const ContractListResponseSchema = z
  .object({
    contracts: z.array(ContractListItemSchema),
    pagination: PaginationMetaSchema.optional(),
  })
  .passthrough();
export type ContractListResponse = z.infer<typeof ContractListResponseSchema>;

export const TemplateSchema = z
  .object({
    _id: z.string(),
    name: z.string().optional(),
    category: z.string().optional(),
    locale: z.string().optional(),
    stateSpecific: z.string().nullish(),
  })
  .passthrough();
export type Template = z.infer<typeof TemplateSchema>;

export const FolderSchema = z
  .object({
    _id: z.string(),
    name: z.string().optional(),
    color: z.string().optional(),
    visibility: z.string().optional(),
  })
  .passthrough();
export type Folder = z.infer<typeof FolderSchema>;

export const MandateLimitsSchema = z
  .object({
    maxContractValueCents: z.number().nullish(),
    perDayCap: z.number().nullish(),
    perMonthCap: z.number().nullish(),
    allowedTemplateIds: z.array(z.string()).optional(),
    allowedCounterpartyDomains: z.array(z.string()).optional(),
    allowedJurisdictions: z.array(z.string()).optional(),
    expiresAt: z.string().nullish(),
  })
  .passthrough();
export type MandateLimits = z.infer<typeof MandateLimitsSchema>;

export const AgentMandateSchema = z
  .object({
    capabilities: z.array(z.string()).optional(),
    limits: MandateLimitsSchema.optional(),
    grantedAt: z.string().optional(),
    grantedBy: z.string().optional(),
    revokedAt: z.string().nullish(),
  })
  .passthrough();
export type AgentMandate = z.infer<typeof AgentMandateSchema>;

export const VerificationResultSchema = z
  .object({
    verified: z.boolean().optional(),
    contentHash: z.string().optional(),
    polygonTxId: z.string().nullish(),
    permalink: z.string().nullish(),
    signedBy: z.array(z.record(z.unknown())).optional(),
  })
  .passthrough();
export type VerificationResult = z.infer<typeof VerificationResultSchema>;

export const ObligationSchema = z
  .object({
    id: z.string().optional(),
    text: z.string().optional(),
    party: z.string().optional(),
    deadline: z.string().nullish(),
    status: z.string().optional(),
  })
  .passthrough();
export type Obligation = z.infer<typeof ObligationSchema>;

export const AnalysisSchema = z
  .object({
    _id: z.string().optional(),
    status: z.string().optional(),
    summary: z.string().optional(),
    riskScore: z.number().optional(),
    risks: z.array(z.record(z.unknown())).optional(),
  })
  .passthrough();
export type Analysis = z.infer<typeof AnalysisSchema>;
