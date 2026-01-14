# Public Read-Only Claim Pages

## Overview

ClaimChain provides public, read-only pages for viewing archived claims and corrections. These pages are accessible without authentication and contain **no write operations**.

## Design Principles

### Read-Only Access

| Allowed | Not Allowed |
|---------|-------------|
| View claims | Create claims |
| View corrections | Add corrections |
| View timelines | Modify any data |
| View source stats | Delete anything |
| Copy permalinks | Edit anything |

### Neutral Presentation

All public pages use **neutral, non-editorial language**:

| We Show | We Never Show |
|---------|---------------|
| "Original claim" | "False claim" |
| "Later correction" | "Lie exposed" |
| "X corrections recorded" | "Debunked X times" |
| "Time to correction: 48h" | "Took 48h to admit error" |

## Page Structure

### 1. Claim List Page (`/`)

Displays all archived claims with pagination.

```
┌─────────────────────────────────────────────────────────────────────┐
│  ClaimChain                                  Claims | Sources       │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  Media Claim Archive                                                │
│  A public, immutable record of media claims and their corrections.  │
│  We record what was said, when, and what later changed.             │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │ Note: This archive records claims and corrections without   │   │
│  │ judging truth. All timestamps are UTC.                       │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │ Jane Smith via CNN                          2 corrections   │   │
│  │                                              48h to first   │   │
│  │ "The economy grew by 4% last quarter."                       │   │
│  │                                                             │   │
│  │ Jan 15, 2024 14:30 UTC  │ factual │ #economy #gdp           │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │ John Doe via New York Times                                  │   │
│  │                                                             │   │
│  │ "Inflation will decrease by end of year."                   │   │
│  │                                                             │   │
│  │ Jan 10, 2024 09:00 UTC  │ prediction │ #inflation           │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                                                                     │
│                    [Previous]  Page 1 of 5  [Next]                  │
│                                                                     │
├─────────────────────────────────────────────────────────────────────┤
│  ClaimChain is a public, read-only archive. We record claims and    │
│  corrections. We do not judge truth.              All timestamps UTC│
└─────────────────────────────────────────────────────────────────────┘
```

### 2. Claim Detail Page (`/claims/:id`)

Shows complete claim information with corrections and timeline.

```
┌─────────────────────────────────────────────────────────────────────┐
│  ClaimChain                                  Claims | Sources       │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  Claims / Claim Detail                                              │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │                                                             │   │
│  │  ┌──────────────────────┐                                   │   │
│  │  │ 2 corrections recorded│                                   │   │
│  │  └──────────────────────┘                                   │   │
│  │                                                             │   │
│  │  "The economy grew by 4% last quarter."                     │   │
│  │                                                             │   │
│  │  ────────────────────────────────────────────────────────   │   │
│  │  Speaker          Source           Published     Type       │   │
│  │  Jane Smith       CNN              Jan 15, 2024  Factual    │   │
│  │                   (link)           14:30 UTC                │   │
│  │                                                             │   │
│  │  #economy  #gdp                                             │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                                                                     │
│  Recorded Corrections                                               │
│  ─────────────────────                                              │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │  CLARIFICATION  •  Jan 20, 2024 09:00 UTC      [View Diff]  │   │
│  │                                                             │   │
│  │  We incorrectly stated that GDP grew by 4%.                 │   │
│  │  The actual figure was 2.4%.                                │   │
│  │                                                             │   │
│  │  View original correction source (link)                      │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                                                                     │
│  Correction Metrics                                                 │
│  ─────────────────                                                  │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │  Time to First Correction      Correction Visibility        │   │
│  │  48 hours                      Medium                       │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                                                                     │
│  Permanent Link                                                     │
│  ─────────────                                                      │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │  https://claimchain.example.com/claims/550e8400-e29b-...    │   │
│  │  This page will remain available. All data shown is         │   │
│  │  immutable.                                                  │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

### 3. Sources Page (`/sources`)

Lists all media sources with aggregate statistics.

```
┌─────────────────────────────────────────────────────────────────────┐
│  ClaimChain                                  Claims | Sources       │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  Sources                                                            │
│  Media outlets and platforms with archived claims.                  │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │  CNN                                    Claims with corrections│   │
│  │  24 claims archived                     8 (33%)               │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │  New York Times                         Claims with corrections│   │
│  │  18 claims archived                     3 (17%)               │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │  Fox News                               Claims with corrections│   │
│  │  15 claims archived                     5 (33%)               │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

## API Endpoints

All public endpoints are **GET only** and require **no authentication**.

### List Claims

```
GET /claims?page=1&pageSize=20

Response:
{
  "claims": [
    {
      "claimId": "uuid",
      "exactText": "The economy grew by 4% last quarter.",
      "speaker": "Jane Smith",
      "sourceName": "CNN",
      "sourceUrl": "https://cnn.com/...",
      "publishedAt": "2024-01-15T14:30:00.000Z",
      "claimType": "factual",
      "topicTags": ["economy", "gdp"],
      "createdAt": "2024-01-16T10:15:30.000Z",
      "corrections": [...],
      "metrics": {
        "wasCorrected": true,
        "timeToCorrectionHours": 48,
        "correctionVisibility": "medium"
      }
    }
  ],
  "pagination": {
    "page": 1,
    "pageSize": 20,
    "total": 100,
    "totalPages": 5
  }
}
```

### Get Single Claim

```
GET /claims/:id

Response:
{
  "claimId": "uuid",
  "exactText": "The economy grew by 4% last quarter.",
  "speaker": "Jane Smith",
  "sourceName": "CNN",
  "sourceUrl": "https://cnn.com/...",
  "publishedAt": "2024-01-15T14:30:00.000Z",
  "claimType": "factual",
  "topicTags": ["economy", "gdp"],
  "createdAt": "2024-01-16T10:15:30.000Z",
  "corrections": [
    {
      "correctionId": "uuid",
      "correctionText": "We incorrectly stated...",
      "correctionUrl": "https://cnn.com/corrections/...",
      "correctionType": "clarification",
      "publishedAt": "2024-01-20T09:00:00.000Z"
    }
  ],
  "metrics": {
    "wasCorrected": true,
    "timeToCorrectionHours": 48,
    "correctionVisibility": "medium"
  }
}
```

### Get Claim Timeline

```
GET /claims/:id/timeline

Response:
{
  "claimId": "uuid",
  "events": [
    {
      "eventId": "uuid",
      "eventType": "ClaimCreated",
      "timestamp": "2024-01-16T10:15:30.000Z",
      "actorType": "admin",
      "actorName": "System Admin",
      "summary": "Original claim recorded",
      "payload": {...}
    },
    {
      "eventId": "uuid",
      "eventType": "CorrectionLinked",
      "timestamp": "2024-01-20T11:30:00.000Z",
      "actorType": "admin",
      "actorName": "System Admin",
      "summary": "Correction linked to claim",
      "payload": {...}
    }
  ]
}
```

### List Sources

```
GET /sources

Response:
{
  "sources": [
    {
      "sourceName": "CNN",
      "totalClaims": 24,
      "correctedClaims": 8
    },
    {
      "sourceName": "New York Times",
      "totalClaims": 18,
      "correctedClaims": 3
    }
  ]
}
```

### Get Source Statistics

```
GET /sources/:sourceName/stats

Response:
{
  "sourceName": "CNN",
  "totalClaims": 24,
  "correctedClaims": 8,
  "averageTimeToCorrectionHours": 72,
  "correctionsByType": {
    "retraction": 2,
    "clarification": 4,
    "update": 1,
    "silent_edit": 1
  }
}
```

## Frontend Components

### ClaimCard Component

Displays a claim summary in list views:

```tsx
// frontend/src/components/public/ClaimCard.tsx

export default function ClaimCard({ claim }: ClaimCardProps) {
  const hasCorrections = claim.corrections.length > 0;

  return (
    <article className="card hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          {/* Speaker and Source */}
          <div className="flex items-center gap-2 text-sm text-neutral-500 mb-2">
            <span className="font-medium">{claim.speaker}</span>
            <span>via</span>
            <a href={claim.sourceUrl} target="_blank" rel="noopener noreferrer">
              {claim.sourceName}
            </a>
          </div>

          {/* Claim Text */}
          <Link to={`/claims/${claim.claimId}`}>
            <blockquote className="text-neutral-900 mb-3 line-clamp-3">
              "{claim.exactText}"
            </blockquote>
          </Link>

          {/* Metadata */}
          <div className="flex items-center gap-4 text-sm text-neutral-500">
            <time dateTime={claim.publishedAt}>
              {format(new Date(claim.publishedAt), 'MMM d, yyyy HH:mm')} UTC
            </time>
            <span className="px-2 py-0.5 bg-neutral-100 rounded text-xs">
              {claim.claimType}
            </span>
          </div>
        </div>

        {/* Correction Badge */}
        {hasCorrections && (
          <div className="flex flex-col items-end gap-1">
            <span className="correction-badge">
              {claim.corrections.length} correction{claim.corrections.length > 1 ? 's' : ''}
            </span>
          </div>
        )}
      </div>
    </article>
  );
}
```

### Correction Badge

A neutral, non-judgmental indicator:

```css
.correction-badge {
  @apply inline-flex items-center px-2 py-1 rounded-full text-xs font-medium
         bg-purple-100 text-purple-800;
  /* Purple is neutral - not red (error) or green (correct) */
}
```

## Permalinks

Every claim has a permanent, immutable URL:

```
https://claimchain.example.com/claims/550e8400-e29b-41d4-a716-446655440000
```

**Guarantees:**
- URL will not change
- Content at URL will not be modified
- Historical state is preserved

## SEO Considerations

### Current MVP

- Client-side rendering only
- Basic HTML semantics
- Meta descriptions

### Future Improvements

- Server-side rendering (SSR)
- Static generation for claim pages
- Structured data (JSON-LD)
- Open Graph tags
- Sitemap generation

## Accessibility

### Current Implementation

- Semantic HTML (`<article>`, `<time>`, `<blockquote>`)
- Link labels for sources
- Color contrast compliance

### Future Improvements

- Full keyboard navigation testing
- ARIA labels for dynamic content
- Screen reader testing

## Caching Strategy

### Read Model Queries

- Claims are served from read models (fast)
- No event store queries for public pages
- Suitable for CDN caching

### Suggested Headers

```
Cache-Control: public, max-age=60, stale-while-revalidate=300
```

- 60-second fresh cache
- 5-minute stale-while-revalidate for fast updates

## Code References

| File | Purpose |
|------|---------|
| `backend/src/routes/public.ts` | Public API routes |
| `backend/src/services/claim-service.ts` | Claim query logic |
| `frontend/src/pages/public/ClaimListPage.tsx` | Claim list page |
| `frontend/src/pages/public/ClaimDetailPage.tsx` | Claim detail page |
| `frontend/src/pages/public/SourcesPage.tsx` | Sources page |
| `frontend/src/components/public/ClaimCard.tsx` | Claim card component |
| `frontend/src/components/shared/PublicLayout.tsx` | Public page layout |

## Related Documentation

- [Timeline and Diff Views](./TIMELINE_DIFF_VIEWS.md)
- [Source Statistics](./SOURCE_STATISTICS.md)
- [Event Sourcing Architecture](./EVENT_SOURCING.md)
