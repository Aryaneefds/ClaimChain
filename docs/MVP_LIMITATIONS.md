# ClaimChain MVP - Limitations and Next Steps

## MVP Scope

This MVP provides:
- Event-sourced architecture with immutable event store
- Admin authentication with JWT
- Claim and correction recording
- Public read-only claim pages
- Timeline and diff views
- Source statistics

## Known Limitations

### Architecture

1. **Single-Node Deployment**
   - No horizontal scaling
   - No event bus for distributed processing
   - Read models rebuilt in-process
   - *Next Step:* Add message queue (Redis Streams/Kafka) for event distribution

2. **Synchronous Projections**
   - Projections run inline after commands
   - Can cause latency on write operations
   - *Next Step:* Async projection workers with eventual consistency

3. **No Event Replay Rate Limiting**
   - Full rebuild processes all events at once
   - Could cause database load spikes
   - *Next Step:* Add batching and backpressure

### Security

1. **Basic Authentication**
   - Single-factor (email/password) only
   - No password reset flow
   - No admin role hierarchy
   - *Next Step:* Add MFA, password reset, role-based access

2. **Rate Limiting**
   - Basic IP-based rate limiting only
   - No per-user rate limits
   - *Next Step:* Add more sophisticated rate limiting

3. **Input Validation**
   - Basic Zod validation
   - No content moderation
   - *Next Step:* Add content filtering, spam detection

### Data Integrity

1. **Hash Verification Not Enforced**
   - Content hashes are computed but not verified
   - No blockchain/distributed ledger integration
   - *Next Step:* Add hash chain verification, optional blockchain anchoring

2. **No Archive Snapshots**
   - No periodic snapshots for disaster recovery
   - *Next Step:* Add scheduled snapshot exports

3. **No Source URL Archiving**
   - Links to sources may break over time
   - *Next Step:* Integrate with archive.org or self-hosted archiver

### Frontend

1. **No SEO Optimization**
   - Client-side rendering only
   - No server-side rendering or static generation
   - *Next Step:* Add SSR with Next.js or pre-rendering

2. **Basic Search**
   - No full-text search
   - No filtering by date range, speaker, etc.
   - *Next Step:* Add PostgreSQL full-text search or Elasticsearch

3. **No Accessibility Audit**
   - Basic semantic HTML only
   - No ARIA labels, keyboard navigation testing
   - *Next Step:* Comprehensive accessibility audit

## Recommended Next Phases

### Phase 2: Production Hardening

- [ ] Add MFA for admin authentication
- [ ] Implement password reset flow
- [ ] Add audit logging for failed auth attempts
- [ ] Set up automated database backups
- [ ] Add health check monitoring
- [ ] Implement rate limiting per admin user
- [ ] Add CAPTCHA for admin login

### Phase 3: Source Archiving

- [ ] Integrate with archive.org Wayback Machine
- [ ] Self-hosted archiving (single-file or WARC)
- [ ] Screenshot capture of source pages
- [ ] Hash verification of archived content

### Phase 4: Enhanced Search & Discoverability

- [ ] Full-text search across claims
- [ ] Filter by date range, speaker, source
- [ ] Topic tag browsing
- [ ] Related claims suggestions
- [ ] RSS/Atom feeds

### Phase 5: Data Integrity & Verification

- [ ] Hash chain verification (each event references previous hash)
- [ ] Optional blockchain anchoring (Ethereum, Bitcoin timestamping)
- [ ] Third-party audit API
- [ ] Cryptographic proof of existence

### Phase 6: API & Integrations

- [ ] Public API with API keys
- [ ] Webhook notifications for new claims/corrections
- [ ] Embeddable widgets for publishers
- [ ] Browser extension for claim checking

### Phase 7: Analytics & Insights

- [ ] Correction rate trends over time
- [ ] Source reliability metrics
- [ ] Time-to-correction analytics
- [ ] Topic trend analysis

## Technical Debt

1. **Type Safety**
   - Some `as` casts in services
   - Could use stricter type inference
   - Consider using `zod` for runtime validation of event payloads

2. **Error Handling**
   - Basic try/catch in routes
   - No structured error types
   - Consider custom error classes with error codes

3. **Testing**
   - No unit tests in MVP
   - No integration tests
   - No E2E tests
   - *Critical for production deployment*

4. **Logging**
   - Console.log/console.error only
   - No structured logging
   - No log levels
   - Consider Winston or Pino

## Legal Considerations

### Already Addressed

- Neutral, non-editorial language
- No truth judgments
- Source attribution always required
- Immutable audit trail
- UTC timestamps

### Still Needed

- [ ] Terms of Service document
- [ ] Privacy Policy document
- [ ] DMCA takedown process (note: system is immutable, need legal strategy)
- [ ] Data retention policy
- [ ] GDPR compliance review (if EU users)
- [ ] Legal review of correction visibility scoring

### Immutability vs. Legal Removal Requests

**Critical Decision Point:** The system is designed to be immutable. However, legal obligations (court orders, defamation claims) may require content removal.

Recommended approach:
1. Create `ClaimRedacted` event type
2. Store redaction metadata in events
3. Filter redacted claims from public views
4. Preserve event for audit purposes (admin-only)
5. Document legal authority for each redaction

This preserves the audit trail while complying with legal requirements.

## Questions for Stakeholders

1. What is the content moderation policy?
2. Who can create admin accounts?
3. What is the process for disputing claim attribution?
4. Should corrections from the claim source be weighted differently?
5. What is the data retention period (if any)?
6. Should there be a public API?
7. What analytics are needed for internal use?
