# Source Statistics

## Overview

ClaimChain aggregates statistics about media sources (outlets, platforms) based on archived claims and corrections. These statistics are **descriptive only** and do not imply reliability judgments.

## Design Principles

### What We Show

| Statistic | Description |
|-----------|-------------|
| Total claims | Number of claims archived from this source |
| Claims with corrections | Count of claims that have corrections |
| Correction rate | Percentage of claims with corrections |
| Average time to correction | Mean hours between claim and first correction |
| Corrections by type | Breakdown of retraction, clarification, update, silent_edit |

### What We Don't Show

| Avoided Metric | Reason |
|----------------|--------|
| "Accuracy score" | Implies truth judgment |
| "Reliability rating" | Implies trust judgment |
| "Error rate" | Implies wrongness judgment |
| "Trustworthiness" | Editorial opinion |

### Neutral Language

**Use:**
- "Claims with corrections: 8"
- "Correction rate: 33%"
- "Average time to correction: 48 hours"

**Avoid:**
- "Error rate: 33%"
- "Mistakes: 8"
- "How often they're wrong"

## Data Model

### Source Statistics Response

```typescript
interface SourceStats {
  sourceName: string;
  totalClaims: number;
  correctedClaims: number;
  averageTimeToCorrectionHours: number | null;
  correctionsByType: {
    retraction: number;
    clarification: number;
    update: number;
    silent_edit: number;
  };
}
```

### Source List Response

```typescript
interface SourceSummary {
  sourceName: string;
  totalClaims: number;
  correctedClaims: number;
}
```

## API Endpoints

### List All Sources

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
    },
    {
      "sourceName": "Fox News",
      "totalClaims": 15,
      "correctedClaims": 5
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

## Implementation

### Backend Service

```typescript
// backend/src/services/source-service.ts

export async function getSourceStats(sourceName: string): Promise<SourceStats | null> {
  // Get all claims from this source
  const claims = await prisma.claimRead.findMany({
    where: { sourceName },
    include: {
      corrections: true,
      metrics: true,
    },
  });

  if (claims.length === 0) {
    return null;
  }

  const totalClaims = claims.length;
  const correctedClaims = claims.filter((c) => c.metrics?.wasCorrected).length;

  // Calculate average time to correction
  const correctionTimes = claims
    .filter((c) => c.metrics?.timeToCorrectionHours !== null)
    .map((c) => c.metrics!.timeToCorrectionHours!);

  const averageTimeToCorrectionHours =
    correctionTimes.length > 0
      ? Math.round(
          correctionTimes.reduce((a, b) => a + b, 0) / correctionTimes.length
        )
      : null;

  // Count corrections by type
  const correctionsByType: Record<CorrectionType, number> = {
    retraction: 0,
    clarification: 0,
    update: 0,
    silent_edit: 0,
  };

  for (const claim of claims) {
    for (const correction of claim.corrections) {
      const type = correction.correctionType as CorrectionType;
      if (type in correctionsByType) {
        correctionsByType[type]++;
      }
    }
  }

  return {
    sourceName,
    totalClaims,
    correctedClaims,
    averageTimeToCorrectionHours,
    correctionsByType,
  };
}
```

### List Sources with Stats

```typescript
// backend/src/services/source-service.ts

export async function listSources(): Promise<SourceSummary[]> {
  const sources = await prisma.claimRead.groupBy({
    by: ['sourceName'],
    _count: { claimId: true },
  });

  const results = await Promise.all(
    sources.map(async (source) => {
      const correctedCount = await prisma.claimMetrics.count({
        where: {
          wasCorrected: true,
          claim: { sourceName: source.sourceName },
        },
      });

      return {
        sourceName: source.sourceName,
        totalClaims: source._count.claimId,
        correctedClaims: correctedCount,
      };
    })
  );

  return results.sort((a, b) => b.totalClaims - a.totalClaims);
}
```

### API Routes

```typescript
// backend/src/routes/public.ts

router.get('/sources', async (req: Request, res: Response) => {
  try {
    const sources = await listSources();
    res.json({ sources });
  } catch (error) {
    console.error('Error listing sources:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

router.get('/sources/:sourceName/stats', async (req: Request, res: Response) => {
  try {
    const params = sourceNameParamSchema.safeParse(req.params);

    if (!params.success) {
      res.status(400).json({
        error: 'Validation Error',
        details: params.error.format(),
      });
      return;
    }

    const stats = await getSourceStats(params.data.sourceName);

    if (!stats) {
      res.status(404).json({ error: 'Source not found' });
      return;
    }

    res.json(stats);
  } catch (error) {
    console.error('Error getting source stats:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});
```

## Frontend Display

### Sources Page

```
┌─────────────────────────────────────────────────────────────────────┐
│  Sources                                                            │
│  Media outlets and platforms with archived claims.                  │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │  CNN                                    Claims with corrections│
│  │  24 claims archived                     8 (33%)               │
│  └─────────────────────────────────────────────────────────────┘   │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │  New York Times                         Claims with corrections│
│  │  18 claims archived                     3 (17%)               │
│  └─────────────────────────────────────────────────────────────┘   │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │  Fox News                               Claims with corrections│
│  │  15 claims archived                     5 (33%)               │
│  └─────────────────────────────────────────────────────────────┘   │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

### Sources Page Component

```tsx
// frontend/src/pages/public/SourcesPage.tsx

export default function SourcesPage() {
  const [sources, setSources] = useState<SourceSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchSources = async () => {
      try {
        const response = await api.getSources();
        setSources(response.sources);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch sources');
      } finally {
        setIsLoading(false);
      }
    };

    fetchSources();
  }, []);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-neutral-900 mb-2">
        Sources
      </h1>
      <p className="text-neutral-600 mb-8">
        Media outlets and platforms with archived claims.
      </p>

      {sources.map((source) => {
        const correctionRate =
          source.totalClaims > 0
            ? Math.round((source.correctedClaims / source.totalClaims) * 100)
            : 0;

        return (
          <div key={source.sourceName} className="card mb-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-neutral-900">
                  {source.sourceName}
                </h2>
                <p className="text-sm text-neutral-500">
                  {source.totalClaims} claim{source.totalClaims !== 1 ? 's' : ''} archived
                </p>
              </div>

              <div className="text-right">
                <div className="text-sm text-neutral-500">
                  Claims with corrections
                </div>
                <div className="text-lg font-semibold text-neutral-900">
                  {source.correctedClaims} ({correctionRate}%)
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
```

## Statistics Visualization

### Current MVP

Basic text-based statistics display.

### Future Enhancements

```
┌─────────────────────────────────────────────────────────────────────┐
│  CNN - Detailed Statistics                                          │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  Overview                                                           │
│  ─────────                                                          │
│  Total Claims: 24                                                   │
│  Claims with Corrections: 8 (33%)                                   │
│  Average Time to Correction: 72 hours                               │
│                                                                     │
│  Corrections by Type                                                │
│  ──────────────────                                                 │
│  Retraction     ██████░░░░░░░░░░░░░░  2 (25%)                       │
│  Clarification  ████████████████░░░░  4 (50%)                       │
│  Update         ███░░░░░░░░░░░░░░░░░  1 (12.5%)                     │
│  Silent Edit    ███░░░░░░░░░░░░░░░░░  1 (12.5%)                     │
│                                                                     │
│  Time to Correction Distribution                                    │
│  ──────────────────────────────                                     │
│  < 24h   ████░░░░░░░░░░░░░░░░  2                                    │
│  24-48h  ██████░░░░░░░░░░░░░░  3                                    │
│  48-72h  ████░░░░░░░░░░░░░░░░  2                                    │
│  > 72h   ██░░░░░░░░░░░░░░░░░░  1                                    │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

## Statistical Considerations

### Sample Size Warning

Small sample sizes can lead to misleading statistics:

```typescript
// Consider adding warnings for small samples
if (totalClaims < 10) {
  // Display: "Limited data available (fewer than 10 claims)"
}
```

### Time Window

Statistics currently cover all time. Future enhancement could include:

- Last 30 days
- Last 90 days
- Year-over-year comparison

### Normalization

Raw counts may not be comparable across sources with different coverage. Future enhancements:

- Claims per month
- Corrections relative to publication volume

## Data Integrity

### Source of Data

Statistics are computed from **read models**, which are derived from **events**:

```
Events (Source of Truth)
         │
         ▼
    claim_reads
    correction_reads
    claim_metrics
         │
         ▼
   Statistics Queries
```

### Refresh Strategy

Read models are updated:
- Synchronously after each command (MVP)
- Future: Asynchronously with eventual consistency

Statistics reflect the current state of read models, which may lag behind events by milliseconds to seconds.

## API Usage Examples

### Get All Sources (Sorted by Claim Count)

```bash
curl https://claimchain.example.com/sources
```

### Get Statistics for Specific Source

```bash
curl https://claimchain.example.com/sources/CNN/stats
```

### Filter Claims by Source (Future Enhancement)

```bash
# Not implemented in MVP
curl https://claimchain.example.com/claims?source=CNN
```

## Code References

| File | Purpose |
|------|---------|
| `backend/src/services/source-service.ts` | Statistics calculation |
| `backend/src/routes/public.ts` | API routes |
| `frontend/src/pages/public/SourcesPage.tsx` | Sources list page |
| `frontend/src/utils/api.ts` | API client |

## Future Enhancements

### MVP+1

- [ ] Detailed source page with full statistics
- [ ] Time-based filtering (last 30/90 days)
- [ ] Correction type breakdown visualization
- [ ] Claims per source browsing

### MVP+2

- [ ] Comparison between sources
- [ ] Historical trends
- [ ] Export statistics as JSON/CSV
- [ ] Embed widgets for publishers

### MVP+3

- [ ] Speaker statistics
- [ ] Topic statistics
- [ ] Geographic breakdown
- [ ] Correction visibility analysis

## Legal Considerations

### Disclaimer Language

Sources page should include:

> "Statistics reflect archived claims and recorded corrections.
> A higher correction rate does not necessarily indicate lower accuracy;
> it may indicate more transparent correction practices."

### No Rankings

Avoid:
- "Most corrected sources"
- "Least reliable outlets"
- Sorted by correction rate (sort by claim count instead)

### Data Provenance

All statistics should link back to underlying claims for verification.

## Related Documentation

- [Public Pages](./PUBLIC_PAGES.md)
- [Claim and Correction Recording](./CLAIM_CORRECTION_RECORDING.md)
- [Event Sourcing Architecture](./EVENT_SOURCING.md)
