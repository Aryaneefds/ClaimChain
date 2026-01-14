// ClaimChain Frontend - Type Definitions
// =======================================

export type ClaimType = 'factual' | 'prediction' | 'opinion';
export type CorrectionType = 'retraction' | 'clarification' | 'update' | 'silent_edit';
export type CorrectionVisibility = 'high' | 'medium' | 'low';

export interface Correction {
  correctionId: string;
  correctionText: string;
  correctionUrl: string;
  correctionType: CorrectionType;
  publishedAt: string;
}

export interface ClaimMetrics {
  wasCorrected: boolean;
  timeToCorrectionHours: number | null;
  correctionVisibility: CorrectionVisibility | null;
}

export interface Claim {
  claimId: string;
  exactText: string;
  speaker: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt: string;
  claimType: ClaimType;
  topicTags: string[];
  createdAt: string;
  corrections: Correction[];
  metrics: ClaimMetrics | null;
}

export interface TimelineEvent {
  eventId: string;
  eventType: string;
  timestamp: string;
  actorType: 'admin' | 'system';
  actorName: string | null;
  summary: string;
  payload: Record<string, unknown>;
}

export interface ClaimTimeline {
  claimId: string;
  events: TimelineEvent[];
}

export interface SourceStats {
  sourceName: string;
  totalClaims: number;
  correctedClaims: number;
  averageTimeToCorrectionHours: number | null;
  correctionsByType: Record<CorrectionType, number>;
}

export interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ClaimListResponse {
  claims: Claim[];
  pagination: Pagination;
}

export interface Admin {
  adminId: string;
  email: string;
  displayName: string;
}

export interface LoginResponse {
  success: boolean;
  admin: Admin;
  token: string;
}

export interface EventLogEntry {
  eventId: string;
  aggregateType: string;
  aggregateId: string;
  eventType: string;
  payload: Record<string, unknown>;
  sequenceNumber: number;
  createdAt: string;
  actorType: string;
  actorName: string | null;
}
