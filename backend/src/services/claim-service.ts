// ClaimChain Backend - Claim Service
// ===================================
//
// Business logic for claim operations.
// This service validates inputs and appends events.

import { v4 as uuidv4 } from 'uuid';
import { appendEvent } from '../events/event-store.js';
import { runProjection } from '../projections/claim-projection.js';
import { queueArchive } from './archive-service.js';
import { prisma } from '../config/database.js';
import type {
  CreateClaimInput,
  ClaimCreatedPayload,
  ClaimReadModel,
  TimelineEvent,
  EventPayload,
} from '../types/index.js';

/**
 * Creates a new claim.
 *
 * This function:
 * 1. Validates the input
 * 2. Generates a unique claim ID
 * 3. Appends a ClaimCreated event
 * 4. Triggers projection update
 * 5. Queues source URL for archiving
 *
 * @param input - The claim data
 * @param actorId - The admin ID creating this claim
 * @returns The claim ID
 */
export async function createClaim(
  input: CreateClaimInput,
  actorId: string
): Promise<string> {
  const claimId = uuidv4();

  const payload: ClaimCreatedPayload = {
    claimId,
    exactText: input.exactText,
    speaker: input.speaker,
    sourceName: input.sourceName,
    sourceUrl: input.sourceUrl,
    publishedAt: input.publishedAt,
    claimType: input.claimType,
    topicTags: input.topicTags,
  };

  await appendEvent('claim', claimId, 'ClaimCreated', payload, 'admin', actorId);

  // Run projection to update read models
  await runProjection();

  // Queue source URL for archiving (async, non-blocking)
  // This preserves the source page even if it later changes or disappears
  try {
    await queueArchive(input.sourceUrl, 'claim_source', claimId);
  } catch (error) {
    // Log but don't fail claim creation if archiving queue fails
    console.error('Failed to queue source archive:', error);
  }

  return claimId;
}

/**
 * Gets a claim by ID from the read model.
 */
export async function getClaimById(claimId: string): Promise<ClaimReadModel | null> {
  const claim = await prisma.claimRead.findUnique({
    where: { claimId },
    include: {
      corrections: true,
      metrics: true,
    },
  });

  if (!claim) return null;

  return {
    claimId: claim.claimId,
    exactText: claim.exactText,
    speaker: claim.speaker,
    sourceName: claim.sourceName,
    sourceUrl: claim.sourceUrl,
    publishedAt: claim.publishedAt,
    claimType: claim.claimType as ClaimReadModel['claimType'],
    topicTags: claim.topicTags,
    createdAt: claim.createdAt,
    corrections: claim.corrections.map((c) => ({
      correctionId: c.correctionId,
      correctionText: c.correctionText,
      correctionUrl: c.correctionUrl,
      correctionType: c.correctionType as ClaimReadModel['corrections'][0]['correctionType'],
      publishedAt: c.publishedAt,
    })),
    metrics: claim.metrics
      ? {
          wasCorrected: claim.metrics.wasCorrected,
          timeToCorrectionHours: claim.metrics.timeToCorrectionHours,
          correctionVisibility: claim.metrics.correctionVisibility as ClaimReadModel['metrics'] extends null ? never : NonNullable<ClaimReadModel['metrics']>['correctionVisibility'],
        }
      : null,
  };
}

/**
 * Gets the timeline of events for a claim.
 */
export async function getClaimTimeline(claimId: string): Promise<TimelineEvent[]> {
  const events = await prisma.event.findMany({
    where: { aggregateId: claimId },
    orderBy: { sequenceNumber: 'asc' },
    include: {
      // We can't directly include admin since there's no relation in Prisma
      // We'll handle this separately
    },
  });

  // Fetch admin names for events created by admins
  const adminIds = events
    .filter((e) => e.actorType === 'admin' && e.actorId)
    .map((e) => e.actorId as string);

  const admins = await prisma.admin.findMany({
    where: { adminId: { in: adminIds } },
    select: { adminId: true, displayName: true },
  });

  const adminMap = new Map(admins.map((a) => [a.adminId, a.displayName]));

  return events.map((e) => ({
    eventId: e.eventId,
    eventType: e.eventType as TimelineEvent['eventType'],
    timestamp: e.createdAt,
    actorType: e.actorType as TimelineEvent['actorType'],
    actorName: e.actorId ? adminMap.get(e.actorId) ?? null : null,
    summary: generateEventSummary(e.eventType, e.payload as EventPayload),
    payload: e.payload as EventPayload,
  }));
}

/**
 * Generates a human-readable summary for an event.
 * Uses NEUTRAL language only - no truth judgments.
 */
function generateEventSummary(eventType: string, payload: EventPayload): string {
  switch (eventType) {
    case 'ClaimCreated':
      return 'Original claim recorded';
    case 'ClaimClarified':
      return 'Archival note added';
    case 'CorrectionAdded':
      return 'Correction recorded';
    case 'CorrectionLinked':
      return 'Correction linked to claim';
    case 'SourceUpdated':
      return 'Source metadata updated';
    default:
      return 'Event recorded';
  }
}

/**
 * Lists all claims with pagination.
 */
export async function listClaims(
  page: number = 1,
  pageSize: number = 20
): Promise<{ claims: ClaimReadModel[]; total: number }> {
  const skip = (page - 1) * pageSize;

  const [claims, total] = await Promise.all([
    prisma.claimRead.findMany({
      skip,
      take: pageSize,
      orderBy: { publishedAt: 'desc' },
      include: {
        corrections: true,
        metrics: true,
      },
    }),
    prisma.claimRead.count(),
  ]);

  return {
    claims: claims.map((claim) => ({
      claimId: claim.claimId,
      exactText: claim.exactText,
      speaker: claim.speaker,
      sourceName: claim.sourceName,
      sourceUrl: claim.sourceUrl,
      publishedAt: claim.publishedAt,
      claimType: claim.claimType as ClaimReadModel['claimType'],
      topicTags: claim.topicTags,
      createdAt: claim.createdAt,
      corrections: claim.corrections.map((c) => ({
        correctionId: c.correctionId,
        correctionText: c.correctionText,
        correctionUrl: c.correctionUrl,
        correctionType: c.correctionType as ClaimReadModel['corrections'][0]['correctionType'],
        publishedAt: c.publishedAt,
      })),
      metrics: claim.metrics
        ? {
            wasCorrected: claim.metrics.wasCorrected,
            timeToCorrectionHours: claim.metrics.timeToCorrectionHours,
            correctionVisibility: claim.metrics.correctionVisibility as NonNullable<ClaimReadModel['metrics']>['correctionVisibility'],
          }
        : null,
    })),
    total,
  };
}
