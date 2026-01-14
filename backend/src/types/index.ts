// ClaimChain Backend - Type Definitions
// ======================================
//
// These types define the structure of events and payloads.
// They are the contract between commands and projections.

// =============================================================================
// EVENT TYPES
// =============================================================================

/**
 * All possible event types in the system.
 * Adding a new event type requires:
 * 1. Adding it here
 * 2. Defining its payload type
 * 3. Adding projection logic
 */
export type EventType =
  | 'ClaimCreated'
  | 'ClaimClarified'
  | 'CorrectionAdded'
  | 'CorrectionLinked'
  | 'SourceUpdated';

export type AggregateType = 'claim' | 'source' | 'correction';

export type ActorType = 'admin' | 'system';

export type ClaimType = 'factual' | 'prediction' | 'opinion';

export type CorrectionType = 'retraction' | 'clarification' | 'update' | 'silent_edit';

export type CorrectionVisibility = 'high' | 'medium' | 'low';

// =============================================================================
// EVENT PAYLOADS
// =============================================================================

/**
 * Payload for ClaimCreated event.
 * This is the initial state of a claim.
 */
export interface ClaimCreatedPayload {
  claimId: string;
  exactText: string;
  speaker: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt: string; // ISO 8601 UTC timestamp
  claimType: ClaimType;
  topicTags: string[];
}

/**
 * Payload for ClaimClarified event.
 * Records when additional context is added by the archiving team.
 * DOES NOT modify the original claim text.
 */
export interface ClaimClarifiedPayload {
  claimId: string;
  clarificationNote: string;
  clarificationSource?: string;
}

/**
 * Payload for CorrectionAdded event.
 * Creates a new correction entity.
 */
export interface CorrectionAddedPayload {
  correctionId: string;
  correctionText: string;
  correctionUrl: string;
  correctionType: CorrectionType;
  publishedAt: string; // ISO 8601 UTC timestamp
}

/**
 * Payload for CorrectionLinked event.
 * Links an existing correction to a claim.
 */
export interface CorrectionLinkedPayload {
  claimId: string;
  correctionId: string;
  visibility: CorrectionVisibility;
}

/**
 * Payload for SourceUpdated event.
 * Records metadata changes about a source.
 */
export interface SourceUpdatedPayload {
  sourceName: string;
  metadata: Record<string, unknown>;
}

// =============================================================================
// EVENT RECORD
// =============================================================================

/**
 * The full event record as stored in the database.
 */
export interface EventRecord {
  eventId: string;
  aggregateType: AggregateType;
  aggregateId: string;
  eventType: EventType;
  payload: EventPayload;
  sequenceNumber: number;
  createdAt: Date;
  actorType: ActorType;
  actorId: string | null;
  contentHash: string | null;
}

export type EventPayload =
  | ClaimCreatedPayload
  | ClaimClarifiedPayload
  | CorrectionAddedPayload
  | CorrectionLinkedPayload
  | SourceUpdatedPayload;

// =============================================================================
// COMMAND INPUTS
// =============================================================================

/**
 * Input for creating a new claim.
 */
export interface CreateClaimInput {
  exactText: string;
  speaker: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt: string;
  claimType: ClaimType;
  topicTags: string[];
}

/**
 * Input for adding a correction.
 */
export interface AddCorrectionInput {
  correctionText: string;
  correctionUrl: string;
  correctionType: CorrectionType;
  publishedAt: string;
}

/**
 * Input for linking a correction to a claim.
 */
export interface LinkCorrectionInput {
  claimId: string;
  correctionId: string;
  visibility: CorrectionVisibility;
}

// =============================================================================
// READ MODEL TYPES
// =============================================================================

/**
 * Claim as returned by the API.
 */
export interface ClaimReadModel {
  claimId: string;
  exactText: string;
  speaker: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt: Date;
  claimType: ClaimType;
  topicTags: string[];
  createdAt: Date;
  corrections: CorrectionReadModel[];
  metrics: ClaimMetricsModel | null;
}

/**
 * Correction as returned by the API.
 */
export interface CorrectionReadModel {
  correctionId: string;
  correctionText: string;
  correctionUrl: string;
  correctionType: CorrectionType;
  publishedAt: Date;
}

/**
 * Claim metrics as returned by the API.
 */
export interface ClaimMetricsModel {
  wasCorrected: boolean;
  timeToCorrectionHours: number | null;
  correctionVisibility: CorrectionVisibility | null;
}

// =============================================================================
// API RESPONSE TYPES
// =============================================================================

export interface TimelineEvent {
  eventId: string;
  eventType: EventType;
  timestamp: Date;
  actorType: ActorType;
  actorName: string | null;
  summary: string;
  payload: EventPayload;
}

export interface SourceStats {
  sourceName: string;
  totalClaims: number;
  correctedClaims: number;
  averageTimeToCorrectionHours: number | null;
  correctionsByType: Record<CorrectionType, number>;
}

// =============================================================================
// AUTH TYPES
// =============================================================================

export interface AdminTokenPayload {
  adminId: string;
  email: string;
  displayName: string;
  iat: number;
  exp: number;
}

export interface AuthenticatedRequest {
  admin: {
    adminId: string;
    email: string;
    displayName: string;
  };
}
