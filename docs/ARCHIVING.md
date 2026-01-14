# Source Archiving Architecture

## Why Store HTML?

| Risk | Consequence Without Archive | Solution |
|------|----------------------------|----------|
| **Link rot** | Source URL returns 404 | Stored HTML preserves content |
| **Silent edits** | Original claim text changed | Hash proves original content |
| **Paywalls** | Content becomes inaccessible | Archived copy always available |
| **Legal disputes** | No proof of original claim | Timestamped archive is evidence |
| **Site shutdown** | Source disappears entirely | Permanent local copy |

## What We Store

For each claim and correction source, we store:

```
┌─────────────────────────────────────────────────────────────────────┐
│                      SOURCE ARCHIVE RECORD                          │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  archive_id: UUID                                                   │
│  source_url: "https://cnn.com/article/123"                          │
│  archived_at: "2024-01-16T10:15:30Z" (UTC)                          │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │  raw_html: <full HTML content>                               │   │
│  │  - Complete page source                                      │   │
│  │  - Includes inline styles/scripts                            │   │
│  │  - UTF-8 encoded                                             │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                                                                     │
│  content_hash: SHA-256 of raw_html (integrity verification)         │
│  http_status: 200                                                   │
│  content_type: "text/html; charset=utf-8"                           │
│  content_length: 245832                                             │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │  screenshot: <PNG binary> (optional)                         │   │
│  │  - Visual proof of page appearance                           │   │
│  │  - Rendered at capture time                                  │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                                                                     │
│  extracted_text: Plain text extracted from HTML                     │
│  page_title: "CNN Article Title"                                    │
│                                                                     │
│  archive_status: "success" | "failed" | "pending"                   │
│  failure_reason: null | "timeout" | "blocked" | "not_found"         │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

## Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                    ARCHIVING FLOW                                   │
└─────────────────────────────────────────────────────────────────────┘

  POST /admin/claims
         │
         ▼
  ┌─────────────────┐
  │ Create claim    │
  │ (ClaimCreated   │
  │  event)         │
  └────────┬────────┘
           │
           ▼
  ┌─────────────────┐     ┌─────────────────────────────────────────┐
  │ Archive Service │────>│ Fetch source URL                        │
  │ (async)         │     │ - GET request with timeout              │
  │                 │     │ - Handle redirects                      │
  │                 │     │ - Capture response headers              │
  └────────┬────────┘     └─────────────────────────────────────────┘
           │
           ▼
  ┌─────────────────────────────────────────────────────────────────┐
  │ Store Archive                                                   │
  │ - Raw HTML in database (or object storage for large files)     │
  │ - Compute SHA-256 hash                                          │
  │ - Extract plain text                                            │
  │ - Optionally capture screenshot                                 │
  └─────────────────────────────────────────────────────────────────┘
           │
           ▼
  ┌─────────────────┐
  │ ArchiveCreated  │
  │ event           │
  │ (immutable)     │
  └─────────────────┘
```

## Storage Strategy

### Option 1: Database Storage (MVP)

Store HTML directly in PostgreSQL:

```
Pros:
✓ Simple implementation
✓ Transactional with events
✓ Single backup strategy

Cons:
✗ Database bloat
✗ Large pages may hit limits
✗ Slower queries
```

### Option 2: Object Storage (Production)

Store HTML in S3/MinIO, reference in database:

```
Pros:
✓ Scalable storage
✓ CDN-ready
✓ Cost-effective

Cons:
✗ Additional infrastructure
✗ Eventual consistency
✗ Two systems to backup
```

### Recommendation

**MVP**: Database storage with compression
**Production**: Migrate to object storage (S3-compatible)

## Event Design

### ArchiveCreated Event

```typescript
interface ArchiveCreatedPayload {
  archiveId: string;
  sourceUrl: string;
  associatedClaimId?: string;
  associatedCorrectionId?: string;

  // Archive metadata (not the content itself)
  contentHash: string;      // SHA-256 of raw HTML
  contentLength: number;    // Bytes
  httpStatus: number;
  contentType: string;
  pageTitle: string | null;

  archivedAt: string;       // ISO 8601 UTC
  archiveStatus: 'success' | 'failed';
  failureReason?: string;
}
```

**Note**: The raw HTML is stored in the archive read model, not in the event payload. Events should remain small.

## Immutability Considerations

| Component | Mutable? | Reason |
|-----------|----------|--------|
| Archive metadata event | NO | Part of event store |
| Raw HTML content | NO | Evidence, never changes |
| Screenshot | NO | Visual evidence |
| Content hash | NO | Integrity verification |

Archives are **write-once, read-many**. Once created, they cannot be modified.

## Verification

Users can verify archive integrity:

```
1. Fetch archive by ID
2. Compute SHA-256 of raw_html
3. Compare with stored content_hash
4. If match → content is authentic
```

## Legal Considerations

- Archives are created at time of claim recording
- Timestamp is server-generated (cannot be faked)
- Hash chain could be added for additional verification
- Consider Wayback Machine submission as backup

## API Endpoints

### Get Archive Metadata

```
GET /archives/:id

Response:
{
  "archiveId": "uuid",
  "sourceUrl": "https://example.com/article",
  "archiveType": "claim_source",
  "referenceId": "claim-uuid",
  "archivedAt": "2024-01-16T10:15:30.000Z",
  "httpStatus": 200,
  "contentType": "text/html; charset=utf-8",
  "contentLength": 245832,
  "contentHash": "abc123...",
  "pageTitle": "Article Title",
  "status": "success",
  "failureReason": null
}
```

### Get Archived HTML

```
GET /archives/:id/html

Response: Raw HTML content with headers:
- X-Archive-Id: uuid
- X-Archive-Date: 2024-01-16T10:15:30.000Z
- X-Content-Hash: abc123...
- X-Original-Url: https://example.com/article
```

### Get Extracted Text

```
GET /archives/:id/text

Response: Plain text content extracted from HTML
```

### Verify Archive Integrity

```
GET /archives/:id/verify

Response:
{
  "archiveId": "uuid",
  "integrityValid": true,
  "storedHash": "abc123...",
  "computedHash": "abc123...",
  "message": "Archive integrity verified - content has not been modified"
}
```

### Get Archives for a Claim

```
GET /archives/reference/:claimId

Response:
{
  "referenceId": "claim-uuid",
  "archives": [
    {
      "archiveId": "uuid",
      "sourceUrl": "https://example.com/article",
      "archiveType": "claim_source",
      "archivedAt": "2024-01-16T10:15:30.000Z",
      "httpStatus": 200,
      "contentHash": "abc123...",
      "pageTitle": "Article Title",
      "status": "success",
      "failureReason": null
    }
  ]
}
```

## Database Schema

```prisma
model SourceArchive {
  archiveId         String   @id @default(uuid())
  sourceUrl         String
  archiveType       String   // "claim_source" | "correction_source"
  referenceId       String   // claim or correction ID
  archivedAt        DateTime @default(now())
  httpStatus        Int
  contentType       String?
  contentLength     Int?
  rawHtml           Bytes    // gzip compressed
  contentHash       String   // SHA-256
  pageTitle         String?
  extractedText     String?
  screenshot        Bytes?
  screenshotHash    String?
  status            String   // "success" | "failed" | "pending"
  failureReason     String?
  responseHeaders   Json?
}

model ArchiveJob {
  jobId           String   @id @default(uuid())
  sourceUrl       String
  archiveType     String
  referenceId     String
  status          String   // "pending" | "processing" | "completed" | "failed"
  attempts        Int      @default(0)
  maxAttempts     Int      @default(3)
  lastAttemptAt   DateTime?
  nextAttemptAt   DateTime?
  lastError       String?
  createdAt       DateTime @default(now())
  completedAt     DateTime?
  archiveId       String?  // result archive ID
}
```

## Implementation Files

| File | Purpose |
|------|---------|
| `backend/src/services/archive-service.ts` | Archive fetching and storage |
| `backend/src/routes/archives.ts` | Archive API endpoints |
| `frontend/src/components/public/ArchiveViewer.tsx` | Archive display component |

## Archiving Flow

```
1. Admin creates a claim via POST /admin/claims
2. Claim is recorded in event store
3. Source URL is queued for archiving
4. Background worker processes queue:
   a. Fetches URL with 30s timeout
   b. Compresses HTML with gzip
   c. Computes SHA-256 hash
   d. Extracts page title and text
   e. Stores in source_archives table
5. User views claim detail page
6. ArchiveViewer component fetches archive metadata
7. User can view archived HTML or verify integrity
```

## Integrity Verification

The verification process:

```typescript
async function verifyArchiveIntegrity(archiveId: string) {
  const archive = await getArchive(archiveId);
  const computedHash = createHash('sha256')
    .update(archive.rawHtml)
    .digest('hex');

  return {
    valid: computedHash === archive.contentHash,
    storedHash: archive.contentHash,
    computedHash,
  };
}
```

If hashes match, the content is authentic and has not been modified.

## Compression

HTML is compressed using gzip before storage:

```typescript
// Compress for storage
const compressedHtml = gzipSync(Buffer.from(html, 'utf-8'));

// Decompress for retrieval
const rawHtml = gunzipSync(archive.rawHtml).toString('utf-8');
```

This typically reduces storage by 70-90% for HTML content.

## Error Handling

| Error | Handling |
|-------|----------|
| Timeout (30s) | Job marked failed, retried up to 3 times |
| HTTP 4xx | Archived with failed status, failure reason recorded |
| HTTP 5xx | Retried with exponential backoff |
| Content too large (>10MB) | Rejected, failure reason recorded |
| Network error | Retried with exponential backoff |

## Future Enhancements

- [ ] Screenshot capture (Puppeteer/Playwright)
- [ ] Wayback Machine integration
- [ ] WARC format export
- [ ] S3/object storage migration
- [ ] CDN for serving archived content
- [ ] Blockchain anchoring of content hashes

## Related Documentation

- [Event Sourcing Architecture](./EVENT_SOURCING.md)
- [Claim and Correction Recording](./CLAIM_CORRECTION_RECORDING.md)
- [Public Pages](./PUBLIC_PAGES.md)
