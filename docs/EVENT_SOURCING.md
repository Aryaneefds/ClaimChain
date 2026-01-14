# Event-Sourced Architecture

## Overview

ClaimChain uses **event sourcing** as its core architectural pattern. This is not optional—it's mandated by the system's non-negotiable principles of immutability, auditability, and legal safety.

## What is Event Sourcing?

In traditional CRUD systems, you store the **current state** of entities:

```
┌─────────────────────────────────────┐
│           CRUD Approach             │
├─────────────────────────────────────┤
│  claims table                       │
│  ─────────────                      │
│  id: 1                              │
│  text: "Updated claim text"  ←──────┼── Previous text LOST
│  speaker: "John Doe"                │
│  updated_at: 2024-01-15             │
└─────────────────────────────────────┘
```

In event sourcing, you store the **sequence of events** that led to the current state:

```
┌─────────────────────────────────────────────────────────────┐
│              Event Sourcing Approach                        │
├─────────────────────────────────────────────────────────────┤
│  events table                                               │
│  ────────────                                               │
│  1. ClaimCreated    { text: "Original claim", speaker: ... }│
│  2. CorrectionAdded { text: "Correction issued", ... }      │
│  3. CorrectionLinked { claimId: ..., correctionId: ... }    │
│                                                             │
│  ↑ COMPLETE HISTORY PRESERVED                               │
│  ↑ EVERY CHANGE IS A NEW EVENT                              │
│  ↑ NOTHING IS EVER OVERWRITTEN                              │
└─────────────────────────────────────────────────────────────┘
```

## Why Event Sourcing for ClaimChain?

| Requirement | How Event Sourcing Addresses It |
|-------------|--------------------------------|
| **No overwrites** | Events are append-only; state is derived, never mutated |
| **No deletions** | DELETE operations are prohibited at database level |
| **Every change = new event** | State changes only occur by appending new events |
| **Complete audit trail** | Full history is the source of truth |
| **Provenance tracking** | Actor (who) and timestamp (when) on every event |
| **Legal defensibility** | Can prove exactly what happened and when |

## Core Concepts

### 1. Events

Events are **immutable facts** that describe something that happened. They are always in past tense.

```typescript
// Event types in ClaimChain
type EventType =
  | 'ClaimCreated'      // A new claim was recorded
  | 'ClaimClarified'    // An archival note was added
  | 'CorrectionAdded'   // A new correction was recorded
  | 'CorrectionLinked'  // A correction was linked to a claim
  | 'SourceUpdated';    // Source metadata was updated
```

### 2. Aggregates

Aggregates are entities that group related events. In ClaimChain:

- **Claim Aggregate**: All events related to a specific claim
- **Correction Aggregate**: Events for a correction entity
- **Source Aggregate**: Events for a media source

```typescript
// Each event belongs to an aggregate
interface Event {
  aggregateType: 'claim' | 'correction' | 'source';
  aggregateId: string;  // UUID identifying the aggregate
  sequenceNumber: number;  // Order within the aggregate
  // ...
}
```

### 3. Event Store

The event store is the **single source of truth**. It is an append-only log.

```
┌─────────────────────────────────────────────────────────────────────┐
│                         EVENT STORE                                 │
├─────────────────────────────────────────────────────────────────────┤
│  event_id │ aggregate_id │ seq │ event_type      │ payload │ ...   │
│  ─────────┼──────────────┼─────┼─────────────────┼─────────┼─────  │
│  uuid-1   │ claim-abc    │  1  │ ClaimCreated    │ {...}   │       │
│  uuid-2   │ corr-xyz     │  1  │ CorrectionAdded │ {...}   │       │
│  uuid-3   │ claim-abc    │  2  │ CorrectionLinked│ {...}   │       │
│  uuid-4   │ claim-def    │  1  │ ClaimCreated    │ {...}   │       │
│  ...      │ ...          │ ... │ ...             │ ...     │       │
└─────────────────────────────────────────────────────────────────────┘

🔒 INSERT only
🚫 UPDATE prohibited (database trigger)
🚫 DELETE prohibited (database trigger)
```

### 4. Projections (Read Models)

Projections are **derived views** built by processing events. They are:

- Optimized for querying
- Rebuildable from events at any time
- Eventually consistent
- NOT the source of truth

```
┌─────────────────┐     ┌─────────────────────────────────────────┐
│   Event Store   │────>│              Projections                │
│  (Source of     │     ├─────────────────────────────────────────┤
│   Truth)        │     │  claim_reads    │ Materialized claims   │
│                 │     │  correction_reads│ Materialized corrections│
│                 │     │  claim_metrics  │ Computed statistics   │
└─────────────────┘     └─────────────────────────────────────────┘
```

## Implementation Details

### Event Schema (Prisma)

```prisma
model Event {
  eventId        String   @id @default(uuid()) @map("event_id") @db.Uuid
  aggregateType  String   @map("aggregate_type") @db.VarChar(50)
  aggregateId    String   @map("aggregate_id") @db.Uuid
  eventType      String   @map("event_type") @db.VarChar(100)
  payload        Json     @db.JsonB
  sequenceNumber Int      @map("sequence_number")
  createdAt      DateTime @default(now()) @map("created_at") @db.Timestamptz(6)
  actorType      String   @map("actor_type") @db.VarChar(20)
  actorId        String?  @map("actor_id") @db.Uuid
  contentHash    String?  @map("content_hash") @db.VarChar(64)

  @@unique([aggregateId, sequenceNumber])
  @@map("events")
}
```

### Appending Events

All state changes go through a single function:

```typescript
// backend/src/events/event-store.ts

export async function appendEvent(
  aggregateType: AggregateType,
  aggregateId: string,
  eventType: EventType,
  payload: EventPayload,
  actorType: ActorType,
  actorId: string | null
): Promise<EventRecord> {

  return prisma.$transaction(async (tx) => {
    // Get next sequence number
    const sequenceNumber = await getNextSequenceNumber(aggregateId, tx);

    // Compute content hash for integrity
    const contentHash = computeContentHash(payload);

    // Append event (INSERT only)
    const event = await tx.event.create({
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
      },
    });

    return event;
  });
}
```

### Database-Level Immutability

PostgreSQL triggers enforce immutability:

```sql
-- Prevent UPDATE operations
CREATE OR REPLACE FUNCTION prevent_event_update()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'UPDATE operations are prohibited on the events table.';
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER events_prevent_update
    BEFORE UPDATE ON events
    FOR EACH ROW
    EXECUTE FUNCTION prevent_event_update();

-- Prevent DELETE operations
CREATE OR REPLACE FUNCTION prevent_event_delete()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'DELETE operations are prohibited on the events table.';
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER events_prevent_delete
    BEFORE DELETE ON events
    FOR EACH ROW
    EXECUTE FUNCTION prevent_event_delete();

-- Force server timestamp (prevent backdating)
CREATE OR REPLACE FUNCTION enforce_event_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.created_at := NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER events_enforce_timestamp
    BEFORE INSERT ON events
    FOR EACH ROW
    EXECUTE FUNCTION enforce_event_timestamp();
```

## Event Flow Diagram

```
┌─────────────────┐
│   Admin Action  │
│  (Create Claim) │
└────────┬────────┘
         │
         ▼
┌─────────────────────────────────────────────────────────────┐
│                    COMMAND HANDLER                          │
│  1. Validate input (Zod schema)                             │
│  2. Check business rules                                    │
│  3. Generate event payload                                  │
│  4. Call appendEvent()                                      │
└─────────────────────────────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────────────────────────┐
│                    EVENT STORE                              │
│  INSERT INTO events (event_type, payload, actor_id, ...)    │
│                                                             │
│  🔒 Triggers enforce:                                       │
│     - No UPDATE                                             │
│     - No DELETE                                             │
│     - Server timestamp                                      │
└─────────────────────────────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────────────────────────┐
│                  PROJECTION SERVICE                         │
│  1. Read new events                                         │
│  2. Update read models (claim_reads, correction_reads, etc.)│
│  3. Update checkpoint                                       │
└─────────────────────────────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────────────────────────┐
│                    READ MODELS                              │
│  Optimized for queries (can be rebuilt from events)         │
└─────────────────────────────────────────────────────────────┘
```

## Rebuilding Projections

A key benefit of event sourcing is the ability to rebuild read models:

```bash
npm run projection:rebuild
```

This is useful when:
- Projection logic changes (new fields, calculations)
- Data inconsistencies need fixing
- Disaster recovery
- Adding new read models

```typescript
// backend/src/projections/claim-projection.ts

export async function rebuildProjection(): Promise<number> {
  // 1. Delete all existing read model data
  await prisma.$transaction([
    prisma.claimMetrics.deleteMany(),
    prisma.correctionRead.deleteMany(),
    prisma.claimRead.deleteMany(),
    prisma.projectionCheckpoint.deleteMany({
      where: { projectionName: PROJECTION_NAME },
    }),
  ]);

  // 2. Replay all events from the beginning
  return runProjection();
}
```

## Content Hashing

Each event includes a SHA-256 hash of its payload for integrity verification:

```typescript
function computeContentHash(payload: EventPayload): string {
  const canonical = JSON.stringify(payload, Object.keys(payload).sort());
  return createHash('sha256').update(canonical).digest('hex');
}
```

This enables:
- Detecting payload tampering
- Future blockchain anchoring
- Third-party verification

## Sequence Numbers

Each aggregate maintains its own sequence:

```
claim-abc events:
  seq 1: ClaimCreated
  seq 2: CorrectionLinked
  seq 3: ClaimClarified

claim-def events:
  seq 1: ClaimCreated
```

The unique constraint `@@unique([aggregateId, sequenceNumber])` prevents:
- Duplicate events
- Race conditions
- Event reordering

## Best Practices

### DO:
- Always use `appendEvent()` for state changes
- Include all relevant data in the event payload
- Use past tense for event names (ClaimCreated, not CreateClaim)
- Record the actor on every event
- Keep events small and focused

### DON'T:
- Never write UPDATE queries against the events table
- Never write DELETE queries against the events table
- Don't store derived data in events (compute in projections)
- Don't couple events to UI concerns
- Don't include PII that may need deletion (GDPR consideration)

## Related Documentation

- [Claim and Correction Recording](./CLAIM_CORRECTION_RECORDING.md)
- [Timeline and Diff Views](./TIMELINE_DIFF_VIEWS.md)
- [MVP Limitations](./MVP_LIMITATIONS.md)
