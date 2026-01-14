// ClaimChain Backend - Claim Projection Service
// ==============================================
//
// Builds and maintains the ClaimRead model from events.
// This projection can be rebuilt from scratch at any time.
//
// IMPORTANT: This is a READ MODEL, not the source of truth.
// The source of truth is always the event store.

import { prisma } from '../config/database.js';
import { getEventsAfter } from '../events/event-store.js';
import type {
  EventRecord,
  ClaimCreatedPayload,
  CorrectionAddedPayload,
  CorrectionLinkedPayload,
  ClaimType,
  CorrectionType,
  CorrectionVisibility,
} from '../types/index.js';

const PROJECTION_NAME = 'claim_reads';

/**
 * Gets the last processed event ID for this projection.
 */
async function getCheckpoint(): Promise<string | null> {
  const checkpoint = await prisma.projectionCheckpoint.findUnique({
    where: { projectionName: PROJECTION_NAME },
  });
  return checkpoint?.lastEventId ?? null;
}

/**
 * Updates the checkpoint after processing events.
 */
async function updateCheckpoint(lastEventId: string): Promise<void> {
  await prisma.projectionCheckpoint.upsert({
    where: { projectionName: PROJECTION_NAME },
    create: {
      projectionName: PROJECTION_NAME,
      lastEventId,
      status: 'healthy',
    },
    update: {
      lastEventId,
      lastRunAt: new Date(),
      status: 'healthy',
    },
  });
}

/**
 * Projects a single ClaimCreated event into the read model.
 */
async function projectClaimCreated(event: EventRecord): Promise<void> {
  const payload = event.payload as ClaimCreatedPayload;

  await prisma.claimRead.create({
    data: {
      claimId: payload.claimId,
      exactText: payload.exactText,
      speaker: payload.speaker,
      sourceName: payload.sourceName,
      sourceUrl: payload.sourceUrl,
      publishedAt: new Date(payload.publishedAt),
      claimType: payload.claimType,
      topicTags: payload.topicTags,
      lastSequence: event.sequenceNumber,
      projectedAt: new Date(),
    },
  });

  // Initialize metrics for this claim
  await prisma.claimMetrics.create({
    data: {
      claimId: payload.claimId,
      wasCorrected: false,
      timeToCorrectionHours: null,
      correctionVisibility: null,
    },
  });
}

/**
 * Projects a CorrectionAdded event.
 * Creates the correction in the read model.
 */
async function projectCorrectionAdded(event: EventRecord): Promise<void> {
  const payload = event.payload as CorrectionAddedPayload;

  // Note: CorrectionAdded creates the correction entity
  // CorrectionLinked associates it with a claim
  // At this stage, we just store it without a claim association
  // The claimId will be set when CorrectionLinked is processed

  // For now, we'll handle this in CorrectionLinked since the current schema
  // requires a claimId. In a more complex system, corrections might exist
  // independently before being linked.
}

/**
 * Projects a CorrectionLinked event.
 * Creates the correction read model and updates claim metrics.
 */
async function projectCorrectionLinked(event: EventRecord): Promise<void> {
  const payload = event.payload as CorrectionLinkedPayload;

  // Find the CorrectionAdded event to get correction details
  const correctionEvents = await prisma.event.findMany({
    where: {
      aggregateId: payload.correctionId,
      eventType: 'CorrectionAdded',
    },
    orderBy: { sequenceNumber: 'asc' },
    take: 1,
  });

  if (correctionEvents.length === 0) {
    console.error(`CorrectionAdded event not found for correction ${payload.correctionId}`);
    return;
  }

  const correctionPayload = correctionEvents[0].payload as unknown as CorrectionAddedPayload;

  // Create the correction read model
  await prisma.correctionRead.create({
    data: {
      correctionId: payload.correctionId,
      claimId: payload.claimId,
      correctionText: correctionPayload.correctionText,
      correctionUrl: correctionPayload.correctionUrl,
      correctionType: correctionPayload.correctionType,
      publishedAt: new Date(correctionPayload.publishedAt),
    },
  });

  // Update claim metrics
  const claim = await prisma.claimRead.findUnique({
    where: { claimId: payload.claimId },
    select: { publishedAt: true },
  });

  if (claim) {
    const correctionDate = new Date(correctionPayload.publishedAt);
    const claimDate = claim.publishedAt;
    const timeDiffMs = correctionDate.getTime() - claimDate.getTime();
    const timeToCorrectionHours = Math.round(timeDiffMs / (1000 * 60 * 60));

    await prisma.claimMetrics.update({
      where: { claimId: payload.claimId },
      data: {
        wasCorrected: true,
        timeToCorrectionHours: Math.max(0, timeToCorrectionHours),
        correctionVisibility: payload.visibility,
        computedAt: new Date(),
      },
    });
  }
}

/**
 * Projects a single event based on its type.
 */
async function projectEvent(event: EventRecord): Promise<void> {
  switch (event.eventType) {
    case 'ClaimCreated':
      await projectClaimCreated(event);
      break;
    case 'CorrectionAdded':
      await projectCorrectionAdded(event);
      break;
    case 'CorrectionLinked':
      await projectCorrectionLinked(event);
      break;
    // ClaimClarified and SourceUpdated don't affect current read models
    default:
      // Unknown event type - log but don't fail
      console.warn(`Unknown event type: ${event.eventType}`);
  }
}

/**
 * Runs the projection, processing all new events since the last checkpoint.
 */
export async function runProjection(): Promise<number> {
  const checkpoint = await getCheckpoint();
  const events = await getEventsAfter(checkpoint);

  let processed = 0;
  let lastEventId: string | null = null;

  for (const event of events) {
    try {
      await projectEvent(event);
      lastEventId = event.eventId;
      processed++;
    } catch (error) {
      console.error(`Failed to project event ${event.eventId}:`, error);
      // Update checkpoint to last successful event
      if (lastEventId) {
        await updateCheckpoint(lastEventId);
      }
      throw error;
    }
  }

  if (lastEventId) {
    await updateCheckpoint(lastEventId);
  }

  return processed;
}

/**
 * Rebuilds the entire projection from scratch.
 * WARNING: This deletes all existing read model data.
 */
export async function rebuildProjection(): Promise<number> {
  console.log('Starting full projection rebuild...');

  // Delete all existing read model data
  await prisma.$transaction([
    prisma.claimMetrics.deleteMany(),
    prisma.correctionRead.deleteMany(),
    prisma.claimRead.deleteMany(),
    prisma.projectionCheckpoint.deleteMany({
      where: { projectionName: PROJECTION_NAME },
    }),
  ]);

  console.log('Cleared existing read models. Processing events...');

  // Process all events from the beginning
  return runProjection();
}
