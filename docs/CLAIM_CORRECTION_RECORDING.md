# Claim and Correction Recording

## Overview

ClaimChain records media claims and their corrections using a two-step process:
1. **Claim Recording**: Capturing the original claim with exact verbatim text
2. **Correction Recording**: Capturing corrections and linking them to claims

Both operations create immutable events in the event store.

## Recording Principles

### Non-Negotiable Requirements

| Requirement | Description |
|-------------|-------------|
| **Primary-source only** | Links must point to original sources |
| **Exact verbatim quotes** | No paraphrasing, summarizing, or editing |
| **UTC timestamps** | All times stored in Coordinated Universal Time |
| **Neutral language** | No editorial judgment or truth claims |
| **Actor tracking** | Every recording includes who did it |

### What We Record vs. What We Don't

| We Record | We Don't Record |
|-----------|-----------------|
| Exact quote text | Paraphrased versions |
| Speaker name | Our opinion of speaker |
| Source URL | Paywall-bypassed content |
| Publication timestamp | "Approximate" dates |
| Correction text | Verdict (true/false) |
| Time to correction | Reliability score |

## Claim Recording

### Data Model

```typescript
interface ClaimCreatedPayload {
  claimId: string;        // UUID
  exactText: string;      // Verbatim quote
  speaker: string;        // Who made the claim
  sourceName: string;     // Media outlet name
  sourceUrl: string;      // URL to original
  publishedAt: string;    // ISO 8601 UTC
  claimType: 'factual' | 'prediction' | 'opinion';
  topicTags: string[];    // Categorization
}
```

### Claim Types

| Type | Definition | Example |
|------|------------|---------|
| `factual` | Verifiable statement about reality | "Unemployment is at 3.5%" |
| `prediction` | Statement about future events | "Inflation will drop next quarter" |
| `opinion` | Explicitly subjective statement | "I believe this policy is wrong" |

**Important**: These types do NOT imply truth or falsehood. A "factual" claim can be wrong; it just means it's a verifiable assertion.

### Recording Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                     CLAIM RECORDING FLOW                            │
└─────────────────────────────────────────────────────────────────────┘

┌─────────────┐     ┌─────────────────┐     ┌──────────────────────┐
│ Admin fills │     │  Backend        │     │  Event Store         │
│ claim form  │────>│  validates      │────>│  appends event       │
└─────────────┘     └─────────────────┘     └──────────────────────┘
                           │                          │
                           │                          ▼
                           │                 ┌──────────────────────┐
                           │                 │  ClaimCreated event  │
                           │                 │  {                   │
                           │                 │    claimId: "...",   │
                           │                 │    exactText: "...", │
                           │                 │    speaker: "...",   │
                           │                 │    ...               │
                           │                 │  }                   │
                           │                 └──────────────────────┘
                           │                          │
                           ▼                          ▼
                    ┌─────────────────┐     ┌──────────────────────┐
                    │  Projection     │────>│  claim_reads table   │
                    │  updates        │     │  (read model)        │
                    └─────────────────┘     └──────────────────────┘
```

### API Endpoint

```
POST /admin/claims
Authorization: Bearer <jwt-token>
Content-Type: application/json

{
  "exactText": "The economy grew by 4% last quarter.",
  "speaker": "Jane Smith",
  "sourceName": "CNN",
  "sourceUrl": "https://cnn.com/article/...",
  "publishedAt": "2024-01-15T14:30:00Z",
  "claimType": "factual",
  "topicTags": ["economy", "gdp"]
}
```

### Validation Rules

```typescript
// backend/src/middleware/validation.ts

export const createClaimSchema = z.object({
  exactText: z
    .string()
    .min(1, 'Claim text is required')
    .max(10000, 'Claim text too long'),

  speaker: z
    .string()
    .min(1, 'Speaker is required')
    .max(255, 'Speaker name too long'),

  sourceName: z
    .string()
    .min(1, 'Source name is required')
    .max(255, 'Source name too long'),

  sourceUrl: z
    .string()
    .url('Source URL must be a valid URL')
    .max(2000, 'Source URL too long'),

  publishedAt: z
    .string()
    .datetime({ message: 'Published date must be ISO 8601 format' }),

  claimType: z.enum(['factual', 'prediction', 'opinion']),

  topicTags: z
    .array(z.string().max(50))
    .max(10, 'Maximum 10 topic tags allowed')
    .default([]),
});
```

## Correction Recording

Corrections are recorded in two steps:
1. Create the correction entity
2. Link it to one or more claims

### Data Model

```typescript
interface CorrectionAddedPayload {
  correctionId: string;   // UUID
  correctionText: string; // The correction content
  correctionUrl: string;  // URL to original correction
  correctionType: 'retraction' | 'clarification' | 'update' | 'silent_edit';
  publishedAt: string;    // ISO 8601 UTC
}

interface CorrectionLinkedPayload {
  claimId: string;        // Claim being corrected
  correctionId: string;   // The correction
  visibility: 'high' | 'medium' | 'low';
}
```

### Correction Types

| Type | Definition | Example |
|------|------------|---------|
| `retraction` | Full withdrawal of the claim | "We are retracting our earlier report..." |
| `clarification` | Additional context provided | "To clarify, the figure refers to..." |
| `update` | Claim modified with acknowledgment | "UPDATE: The original story stated..." |
| `silent_edit` | Claim modified without acknowledgment | Article changed without editor's note |

### Correction Visibility

| Level | Definition |
|-------|------------|
| `high` | Prominently displayed (e.g., front page correction) |
| `medium` | Visible but not prominent (e.g., editor's note at bottom) |
| `low` | Buried or difficult to find (e.g., silent edit, obscure page) |

### Recording Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                   CORRECTION RECORDING FLOW                         │
└─────────────────────────────────────────────────────────────────────┘

Step 1: Create Correction
─────────────────────────

┌─────────────┐     ┌─────────────────┐     ┌──────────────────────┐
│ Admin fills │     │  Backend        │     │  Event Store         │
│ correction  │────>│  validates      │────>│  appends event       │
│ form        │     └─────────────────┘     └──────────────────────┘
└─────────────┘                                      │
                                                     ▼
                                            ┌──────────────────────┐
                                            │  CorrectionAdded     │
                                            │  event               │
                                            │  (correction entity  │
                                            │   created, but not   │
                                            │   linked to claim)   │
                                            └──────────────────────┘


Step 2: Link to Claim
─────────────────────

┌─────────────┐     ┌─────────────────┐     ┌──────────────────────┐
│ Admin       │     │  Backend        │     │  Event Store         │
│ selects     │────>│  validates      │────>│  appends event       │
│ claim       │     │  claim exists   │     └──────────────────────┘
└─────────────┘     └─────────────────┘              │
                                                     ▼
                                            ┌──────────────────────┐
                                            │  CorrectionLinked    │
                                            │  event               │
                                            │  (on claim aggregate)│
                                            └──────────────────────┘
                                                     │
                                                     ▼
                                            ┌──────────────────────┐
                                            │  Projection:         │
                                            │  - Creates           │
                                            │    correction_reads  │
                                            │  - Updates           │
                                            │    claim_metrics     │
                                            └──────────────────────┘
```

### API Endpoints

**Step 1: Add Correction**

```
POST /admin/corrections
Authorization: Bearer <jwt-token>
Content-Type: application/json

{
  "correctionText": "We incorrectly stated that GDP grew by 4%. The actual figure was 2.4%.",
  "correctionUrl": "https://cnn.com/corrections/...",
  "correctionType": "clarification",
  "publishedAt": "2024-01-20T09:00:00Z"
}

Response:
{
  "success": true,
  "correctionId": "uuid-here"
}
```

**Step 2: Link to Claim**

```
POST /admin/claims/:claimId/link-correction
Authorization: Bearer <jwt-token>
Content-Type: application/json

{
  "correctionId": "uuid-from-step-1",
  "visibility": "medium"
}

Response:
{
  "success": true,
  "message": "Correction linked to claim successfully"
}
```

## Metrics Calculation

When a correction is linked, the system automatically calculates:

### Time to Correction

```typescript
const timeDiffMs = correctionDate.getTime() - claimDate.getTime();
const timeToCorrectionHours = Math.round(timeDiffMs / (1000 * 60 * 60));
```

### Read Model Update

```typescript
await prisma.claimMetrics.update({
  where: { claimId: payload.claimId },
  data: {
    wasCorrected: true,
    timeToCorrectionHours: Math.max(0, timeToCorrectionHours),
    correctionVisibility: payload.visibility,
    computedAt: new Date(),
  },
});
```

## Event Examples

### ClaimCreated Event

```json
{
  "eventId": "550e8400-e29b-41d4-a716-446655440001",
  "aggregateType": "claim",
  "aggregateId": "550e8400-e29b-41d4-a716-446655440000",
  "eventType": "ClaimCreated",
  "sequenceNumber": 1,
  "payload": {
    "claimId": "550e8400-e29b-41d4-a716-446655440000",
    "exactText": "The economy grew by 4% last quarter.",
    "speaker": "Jane Smith",
    "sourceName": "CNN",
    "sourceUrl": "https://cnn.com/article/123",
    "publishedAt": "2024-01-15T14:30:00.000Z",
    "claimType": "factual",
    "topicTags": ["economy", "gdp"]
  },
  "createdAt": "2024-01-16T10:15:30.000Z",
  "actorType": "admin",
  "actorId": "admin-uuid-here",
  "contentHash": "abc123..."
}
```

### CorrectionLinked Event

```json
{
  "eventId": "550e8400-e29b-41d4-a716-446655440003",
  "aggregateType": "claim",
  "aggregateId": "550e8400-e29b-41d4-a716-446655440000",
  "eventType": "CorrectionLinked",
  "sequenceNumber": 2,
  "payload": {
    "claimId": "550e8400-e29b-41d4-a716-446655440000",
    "correctionId": "550e8400-e29b-41d4-a716-446655440002",
    "visibility": "medium"
  },
  "createdAt": "2024-01-20T11:30:00.000Z",
  "actorType": "admin",
  "actorId": "admin-uuid-here",
  "contentHash": "def456..."
}
```

## Admin Dashboard UI

### Claim Form

```
┌─────────────────────────────────────────────────────────────────────┐
│  Add New Claim                                                      │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  Exact Claim Text *                                                 │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │ Enter the exact, verbatim quote. Do not paraphrase.         │   │
│  │                                                             │   │
│  └─────────────────────────────────────────────────────────────┘   │
│  Must be verbatim. No paraphrasing or summarizing.                  │
│                                                                     │
│  Speaker *                        Source Name *                     │
│  ┌─────────────────────┐         ┌─────────────────────┐           │
│  │ Jane Smith          │         │ CNN                 │           │
│  └─────────────────────┘         └─────────────────────┘           │
│                                                                     │
│  Source URL *                                                       │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │ https://cnn.com/article/...                                 │   │
│  └─────────────────────────────────────────────────────────────┘   │
│  Link to the original source. Archive links preferred.             │
│                                                                     │
│  Published Date/Time (UTC) *      Claim Type *                      │
│  ┌─────────────────────┐         ┌─────────────────────┐           │
│  │ 2024-01-15 14:30    │         │ Factual           ▼│           │
│  └─────────────────────┘         └─────────────────────┘           │
│                                                                     │
│  Topic Tags                                                         │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │ economy, gdp                                                │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                                                                     │
│  ┌──────────────┐  ┌────────┐                                      │
│  │ Create Claim │  │ Cancel │                                      │
│  └──────────────┘  └────────┘                                      │
│                                                                     │
│  This action will create an immutable ClaimCreated event.           │
│  Your identity will be recorded as the actor.                       │
└─────────────────────────────────────────────────────────────────────┘
```

## Error Handling

### Validation Errors

```json
{
  "error": "Validation Error",
  "details": {
    "exactText": { "_errors": ["Claim text is required"] },
    "sourceUrl": { "_errors": ["Source URL must be a valid URL"] }
  }
}
```

### Business Rule Errors

```json
{
  "error": "Claim not found: 550e8400-e29b-41d4-a716-446655440000"
}
```

```json
{
  "error": "Correction abc is already linked to claim xyz"
}
```

## Code References

| File | Purpose |
|------|---------|
| `backend/src/services/claim-service.ts` | Claim creation logic |
| `backend/src/services/correction-service.ts` | Correction and linking logic |
| `backend/src/events/event-store.ts` | Event append function |
| `backend/src/projections/claim-projection.ts` | Read model updates |
| `backend/src/middleware/validation.ts` | Zod validation schemas |
| `frontend/src/pages/admin/ClaimFormPage.tsx` | Claim form UI |
| `frontend/src/pages/admin/CorrectionFormPage.tsx` | Correction form UI |

## Related Documentation

- [Event Sourcing Architecture](./EVENT_SOURCING.md)
- [Authentication Flow](./AUTH_FLOW.md)
- [Timeline and Diff Views](./TIMELINE_DIFF_VIEWS.md)
