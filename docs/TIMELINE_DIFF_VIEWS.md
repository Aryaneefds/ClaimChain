# Timeline and Diff Views

## Overview

ClaimChain provides two key visualization features for understanding claim history:

1. **Timeline View**: Chronological display of all events for a claim
2. **Diff View**: Side-by-side and inline comparison of original claim vs. correction

Both views are **read-only** and use **neutral language**.

## Timeline View

### Purpose

The timeline shows the complete history of a claim from creation through all corrections. It answers:

- When was this claim first recorded?
- When were corrections added?
- Who recorded each event?
- What is the sequence of events?

### Visual Design

```
┌─────────────────────────────────────────────────────────────────────┐
│  Event Timeline                                                     │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ●───────────────────────────────────────────────────────────────   │
│  │                                                               │   │
│  ◉  Original claim recorded                       ClaimCreated  │   │
│  │  Jan 16, 2024 10:15:30 UTC                                   │   │
│  │  Recorded by: System Admin                                    │   │
│  │                                                               │   │
│  │                                                               │   │
│  ◉  Correction linked to claim                  CorrectionLinked│   │
│  │  Jan 20, 2024 11:30:00 UTC                                   │   │
│  │  Recorded by: System Admin                                    │   │
│  │                                                               │   │
│  │                                                               │   │
│  ◉  Archival note added                         ClaimClarified  │   │
│     Jan 25, 2024 09:00:00 UTC                                    │   │
│     Recorded by: Editor                                          │   │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

### Event Types and Icons

| Event Type | Icon | Color | Description |
|------------|------|-------|-------------|
| `ClaimCreated` | O | Blue | Original claim recorded |
| `CorrectionAdded` | C | Purple | Correction entity created |
| `CorrectionLinked` | C | Purple | Correction linked to claim |
| `ClaimClarified` | N | Blue | Archival note added |
| `SourceUpdated` | E | Gray | Source metadata changed |

### Timeline Component

```tsx
// frontend/src/components/public/Timeline.tsx

interface TimelineProps {
  events: TimelineEvent[];
}

export default function Timeline({ events }: TimelineProps) {
  const getEventIcon = (eventType: string) => {
    switch (eventType) {
      case 'ClaimCreated':
        return 'O'; // Original
      case 'CorrectionAdded':
      case 'CorrectionLinked':
        return 'C'; // Correction
      case 'ClaimClarified':
        return 'N'; // Note
      default:
        return 'E'; // Event
    }
  };

  const isCorrection = (eventType: string) =>
    eventType === 'CorrectionAdded' || eventType === 'CorrectionLinked';

  return (
    <div className="space-y-0">
      {events.map((event) => (
        <div key={event.eventId} className="timeline-item">
          <div
            className={`timeline-dot ${
              isCorrection(event.eventType) ? 'timeline-dot-correction' : ''
            }`}
          >
            <span className="text-xs font-bold">
              {getEventIcon(event.eventType)}
            </span>
          </div>

          <div>
            {/* Event Header */}
            <div className="flex items-center gap-2 mb-1">
              <span className="font-medium text-neutral-900">
                {event.summary}
              </span>
              <span className="text-xs text-neutral-400">
                {event.eventType}
              </span>
            </div>

            {/* Timestamp */}
            <time
              dateTime={event.timestamp}
              className="text-sm text-neutral-500 block mb-2"
            >
              {format(new Date(event.timestamp), 'MMM d, yyyy HH:mm:ss')} UTC
            </time>

            {/* Actor */}
            {event.actorName && (
              <p className="text-sm text-neutral-500">
                Recorded by: {event.actorName}
              </p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
```

### CSS Styles

```css
/* Timeline styles */
.timeline-item {
  @apply relative pl-8 pb-8 last:pb-0;
}

/* Vertical line connecting events */
.timeline-item::before {
  @apply absolute left-3 top-0 h-full w-px bg-neutral-200 content-[''];
}

.timeline-item:last-child::before {
  @apply h-4;
}

/* Event dot */
.timeline-dot {
  @apply absolute left-0 top-0 w-6 h-6 rounded-full bg-primary-100
         border-2 border-primary-500 flex items-center justify-center;
}

/* Correction events use different color */
.timeline-dot-correction {
  @apply bg-purple-100 border-purple-500;
}
```

### Event Summaries

Summaries use **neutral language only**:

```typescript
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
```

**Never use:**
- "Error corrected"
- "Mistake fixed"
- "False claim identified"
- "Truth revealed"

## Diff View

### Purpose

The diff view shows the textual differences between:
- Original claim text
- Correction text

It helps users understand **what changed** without editorial judgment.

### Visual Design

```
┌─────────────────────────────────────────────────────────────────────┐
│  Comparison View                                          [Close]   │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌─────────────────────────────┐ ┌─────────────────────────────┐   │
│  │  Original claim             │ │  Later correction           │   │
│  │                             │ │                             │   │
│  │  The economy grew by 4%     │ │  We incorrectly stated that │   │
│  │  last quarter.              │ │  GDP grew by 4%. The actual │   │
│  │                             │ │  figure was 2.4%.           │   │
│  └─────────────────────────────┘ └─────────────────────────────┘   │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │  Changes highlighted                                         │   │
│  │                                                             │   │
│  │  ̶T̶h̶e̶ ̶e̶c̶o̶n̶o̶m̶y̶ ̶g̶r̶e̶w̶ ̶b̶y̶ ̶4̶%̶ ̶l̶a̶s̶t̶ ̶q̶u̶a̶r̶t̶e̶r̶.̶ We incorrectly     │   │
│  │  stated that GDP grew by 4%. The actual figure was 2.4%.    │   │
│  │                                                             │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                                                                     │
│  Legend:                                                            │
│  ▢ Original text (removed in correction)                           │
│  ▣ Added in correction                                             │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

### Diff Component

```tsx
// frontend/src/components/public/DiffViewer.tsx

import { diffWords } from 'diff';

interface DiffViewerProps {
  originalText: string;
  correctionText: string;
  originalLabel?: string;
  correctionLabel?: string;
}

export default function DiffViewer({
  originalText,
  correctionText,
  originalLabel = 'Original claim',
  correctionLabel = 'Later correction',
}: DiffViewerProps) {
  const diff = diffWords(originalText, correctionText);

  return (
    <div className="space-y-4">
      {/* Side-by-side view */}
      <div className="grid md:grid-cols-2 gap-4">
        {/* Original */}
        <div className="card">
          <h4 className="text-sm font-medium text-neutral-500 mb-2">
            {originalLabel}
          </h4>
          <p className="text-neutral-900">{originalText}</p>
        </div>

        {/* Correction */}
        <div className="card border-purple-200">
          <h4 className="text-sm font-medium text-neutral-500 mb-2">
            {correctionLabel}
          </h4>
          <p className="text-neutral-900">{correctionText}</p>
        </div>
      </div>

      {/* Inline diff view */}
      <div className="card">
        <h4 className="text-sm font-medium text-neutral-500 mb-2">
          Changes highlighted
        </h4>
        <p className="leading-relaxed">
          {diff.map((part, index) => {
            if (part.added) {
              return (
                <span
                  key={index}
                  className="bg-blue-100 text-blue-800 px-0.5 rounded"
                  title="Added in correction"
                >
                  {part.value}
                </span>
              );
            }
            if (part.removed) {
              return (
                <span
                  key={index}
                  className="bg-neutral-200 text-neutral-500 line-through px-0.5 rounded"
                  title="Original text"
                >
                  {part.value}
                </span>
              );
            }
            return <span key={index}>{part.value}</span>;
          })}
        </p>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 text-sm text-neutral-500">
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 bg-neutral-200 rounded"></span>
          Original text (removed in correction)
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 bg-blue-100 rounded"></span>
          Added in correction
        </span>
      </div>
    </div>
  );
}
```

### Diff Algorithm

Uses the `diff` library for word-level diffing:

```bash
npm install diff
npm install -D @types/diff
```

```typescript
import { diffWords } from 'diff';

const result = diffWords(originalText, correctionText);
// Returns array of:
// { value: string, added?: boolean, removed?: boolean }
```

### Color Choices

Colors are chosen to be **neutral** and avoid implying correctness:

| Element | Color | Rationale |
|---------|-------|-----------|
| Removed text | Gray strikethrough | Neutral, indicates removal |
| Added text | Blue highlight | Neutral, indicates addition |
| Original label | Gray | Standard text label |
| Correction label | Gray | Same as original (no preference) |

**Avoided:**
- Red for "wrong" (implies error judgment)
- Green for "right" (implies truth judgment)

### Usage in Claim Detail Page

```tsx
// frontend/src/pages/public/ClaimDetailPage.tsx

{showDiff && hasCorrections && (
  <section className="mb-8">
    <div className="flex items-center justify-between mb-4">
      <h2 className="text-lg font-semibold text-neutral-900">
        Comparison View
      </h2>
      <button
        onClick={() => setShowDiff(false)}
        className="text-neutral-500 hover:text-neutral-700"
      >
        Close
      </button>
    </div>

    <DiffViewer
      originalText={currentClaim.exactText}
      correctionText={currentClaim.corrections[selectedCorrectionIndex].correctionText}
    />
  </section>
)}
```

## API Response for Timeline

```
GET /claims/:id/timeline

Response:
{
  "claimId": "550e8400-e29b-41d4-a716-446655440000",
  "events": [
    {
      "eventId": "evt-001",
      "eventType": "ClaimCreated",
      "timestamp": "2024-01-16T10:15:30.000Z",
      "actorType": "admin",
      "actorName": "System Admin",
      "summary": "Original claim recorded",
      "payload": {
        "claimId": "...",
        "exactText": "The economy grew by 4% last quarter.",
        "speaker": "Jane Smith",
        "sourceName": "CNN",
        ...
      }
    },
    {
      "eventId": "evt-002",
      "eventType": "CorrectionLinked",
      "timestamp": "2024-01-20T11:30:00.000Z",
      "actorType": "admin",
      "actorName": "System Admin",
      "summary": "Correction linked to claim",
      "payload": {
        "claimId": "...",
        "correctionId": "...",
        "visibility": "medium"
      }
    }
  ]
}
```

## Implementation Details

### Backend: Timeline Query

```typescript
// backend/src/services/claim-service.ts

export async function getClaimTimeline(claimId: string): Promise<TimelineEvent[]> {
  const events = await prisma.event.findMany({
    where: { aggregateId: claimId },
    orderBy: { sequenceNumber: 'asc' },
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
```

### Frontend: Fetching Timeline

```typescript
// frontend/src/stores/claimsStore.ts

fetchTimeline: async (claimId: string) => {
  set({ isLoading: true, error: null });

  try {
    const timeline = await api.getClaimTimeline(claimId);
    set({ currentTimeline: timeline, isLoading: false });
  } catch (error) {
    set({
      isLoading: false,
      error: error instanceof Error ? error.message : 'Failed to fetch timeline',
    });
  }
},
```

## Accessibility

### Timeline

- Semantic list structure
- `<time>` elements with `dateTime` attribute
- Clear visual hierarchy
- Sufficient color contrast

### Diff View

- Title attributes on highlighted spans
- Legend explaining colors
- No color-only information
- Screen reader friendly text

## Future Enhancements

### Timeline

- [ ] Expandable event details
- [ ] Filter by event type
- [ ] Date range filtering
- [ ] Event search

### Diff View

- [ ] Character-level diff option
- [ ] Download diff as text
- [ ] Multiple correction comparison
- [ ] Syntax highlighting for quoted text

## Code References

| File | Purpose |
|------|---------|
| `frontend/src/components/public/Timeline.tsx` | Timeline component |
| `frontend/src/components/public/DiffViewer.tsx` | Diff comparison component |
| `frontend/src/pages/public/ClaimDetailPage.tsx` | Uses both components |
| `backend/src/services/claim-service.ts` | Timeline query logic |
| `frontend/src/index.css` | Timeline CSS styles |

## Related Documentation

- [Public Pages](./PUBLIC_PAGES.md)
- [Event Sourcing Architecture](./EVENT_SOURCING.md)
- [Claim and Correction Recording](./CLAIM_CORRECTION_RECORDING.md)
