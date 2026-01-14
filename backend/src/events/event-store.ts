// ClaimChain Backend - Event Store Service
// =========================================
//
// CRITICAL: This is the CORE of the system.
// All state changes MUST go through this service.
//
// INVARIANTS:
// 1. Events are append-only (no update, no delete)
// 2. Sequence numbers are monotonically increasing per aggregate
// 3. All timestamps are UTC
// 4. Every event records its actor (who did it)

import { v4 as uuidv4 } from 'uuid';
import { createHash } from 'crypto';
import { prisma } from '../config/database.js';
import type {
  EventType,
  AggregateType,
  ActorType,
  EventPayload,
  EventRecord,
} from '../types/index.js';

/**
 * Computes a SHA-256 hash of the payload for integrity verification.
 * This allows future verification that events haven't been tampered with.
 */
function computeContentHash(payload: EventPayload): string {
  // Canonical JSON representation (sorted keys)
  const canonical = JSON.stringify(payload, Object.keys(payload).sort());
  return createHash('sha256').update(canonical).digest('hex');
}

/**
 * Gets the next sequence number for an aggregate.
 * Uses a transaction to prevent race conditions.
 */
async function getNextSequenceNumber(
  aggregateId: string,
  tx: typeof prisma
): Promise<number> {
  const lastEvent = await tx.event.findFirst({
    where: { aggregateId },
    orderBy: { sequenceNumber: 'desc' },
    select: { sequenceNumber: true },
  });

  return (lastEvent?.sequenceNumber ?? 0) + 1;
}

/**
 * Appends a new event to the event store.
 *
 * This is the ONLY way to modify state in the system.
 * All changes MUST go through this function.
 *
 * @param aggregateType - The type of aggregate (claim, correction, source)
 * @param aggregateId - The unique ID of the aggregate
 * @param eventType - The type of event being recorded
 * @param payload - The event data (type depends on eventType)
 * @param actorType - Who is creating this event (admin or system)
 * @param actorId - The ID of the admin (null for system actors)
 *
 * @returns The created event record
 *
 * @throws Error if the event cannot be appended (e.g., sequence conflict)
 */
export async function appendEvent(
  aggregateType: AggregateType,
  aggregateId: string,
  eventType: EventType,
  payload: EventPayload,
  actorType: ActorType,
  actorId: string | null
): Promise<EventRecord> {
  // Validate actor consistency
  if (actorType === 'admin' && !actorId) {
    throw new Error('actorId is required when actorType is "admin"');
  }

  // Use a transaction to ensure sequence number consistency
  const event = await prisma.$transaction(async (tx) => {
    const sequenceNumber = await getNextSequenceNumber(aggregateId, tx);
    const contentHash = computeContentHash(payload);

    const created = await tx.event.create({
      data: {
        eventId: uuidv4(),
        aggregateType,
        aggregateId,
        eventType,
        payload: payload as object,
        sequenceNumber,
        actorType,
        actorId,
        contentHash,
        // Note: createdAt is set by database trigger to prevent tampering
      },
    });

    return created;
  });

  // Convert Prisma result to our EventRecord type
  return {
    eventId: event.eventId,
    aggregateType: event.aggregateType as AggregateType,
    aggregateId: event.aggregateId,
    eventType: event.eventType as EventType,
    payload: event.payload as EventPayload,
    sequenceNumber: event.sequenceNumber,
    createdAt: event.createdAt,
    actorType: event.actorType as ActorType,
    actorId: event.actorId,
    contentHash: event.contentHash,
  };
}

/**
 * Retrieves all events for a specific aggregate.
 * Events are returned in sequence order (oldest first).
 */
export async function getEventsForAggregate(
  aggregateId: string
): Promise<EventRecord[]> {
  const events = await prisma.event.findMany({
    where: { aggregateId },
    orderBy: { sequenceNumber: 'asc' },
  });

  return events.map((e) => ({
    eventId: e.eventId,
    aggregateType: e.aggregateType as AggregateType,
    aggregateId: e.aggregateId,
    eventType: e.eventType as EventType,
    payload: e.payload as EventPayload,
    sequenceNumber: e.sequenceNumber,
    createdAt: e.createdAt,
    actorType: e.actorType as ActorType,
    actorId: e.actorId,
    contentHash: e.contentHash,
  }));
}

/**
 * Retrieves events by type for projection rebuilding.
 */
export async function getEventsByType(
  eventType: EventType,
  afterEventId?: string
): Promise<EventRecord[]> {
  const where: { eventType: string; createdAt?: { gt: Date } } = { eventType };

  if (afterEventId) {
    const afterEvent = await prisma.event.findUnique({
      where: { eventId: afterEventId },
      select: { createdAt: true },
    });
    if (afterEvent) {
      where.createdAt = { gt: afterEvent.createdAt };
    }
  }

  const events = await prisma.event.findMany({
    where,
    orderBy: { createdAt: 'asc' },
  });

  return events.map((e) => ({
    eventId: e.eventId,
    aggregateType: e.aggregateType as AggregateType,
    aggregateId: e.aggregateId,
    eventType: e.eventType as EventType,
    payload: e.payload as EventPayload,
    sequenceNumber: e.sequenceNumber,
    createdAt: e.createdAt,
    actorType: e.actorType as ActorType,
    actorId: e.actorId,
    contentHash: e.contentHash,
  }));
}

/**
 * Gets all events after a specific event ID (for incremental projection).
 */
export async function getEventsAfter(
  afterEventId: string | null,
  limit: number = 1000
): Promise<EventRecord[]> {
  let where = {};

  if (afterEventId) {
    const afterEvent = await prisma.event.findUnique({
      where: { eventId: afterEventId },
      select: { createdAt: true },
    });
    if (afterEvent) {
      where = { createdAt: { gt: afterEvent.createdAt } };
    }
  }

  const events = await prisma.event.findMany({
    where,
    orderBy: { createdAt: 'asc' },
    take: limit,
  });

  return events.map((e) => ({
    eventId: e.eventId,
    aggregateType: e.aggregateType as AggregateType,
    aggregateId: e.aggregateId,
    eventType: e.eventType as EventType,
    payload: e.payload as EventPayload,
    sequenceNumber: e.sequenceNumber,
    createdAt: e.createdAt,
    actorType: e.actorType as ActorType,
    actorId: e.actorId,
    contentHash: e.contentHash,
  }));
}

/**
 * Counts total events in the store (for health checks).
 */
export async function countEvents(): Promise<number> {
  return prisma.event.count();
}
