# ClaimChain - Immutable Media Claim Archive

A public, immutable, timestamped archive of media claims and their corrections.

## Core Principles

**This system does NOT judge truth. It ONLY records:**
- What was said
- When it was said
- Where it was said
- What later changed

## Quick Start

### Prerequisites

- Node.js 18+
- PostgreSQL 14+
- pnpm/npm/yarn

### Backend Setup

```bash
cd backend

# Install dependencies
npm install

# Copy environment file and configure
cp .env.example .env
# Edit .env with your database credentials

# Generate Prisma client
npm run db:generate

# Run database migrations
npm run db:migrate

# Apply immutability triggers (CRITICAL)
npm run db:apply-triggers

# Seed admin user
npm run db:seed

# Start development server
npm run dev
```

### Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

### Default Admin Credentials

- Email: `admin@claimchain.local`
- Password: `changeme123`

**CHANGE THESE IN PRODUCTION!**

## Architecture Overview

```
┌─────────────────┐     ┌─────────────────┐
│  Public Users   │     │  Admin Users    │
│  (Read-Only)    │     │  (Authenticated)│
└────────┬────────┘     └────────┬────────┘
         │                       │
         ▼                       ▼
┌─────────────────────────────────────────┐
│         Express.js API Gateway          │
└─────────────────────────────────────────┘
                    │
    ┌───────────────┼───────────────┐
    ▼               ▼               ▼
┌─────────┐  ┌─────────────┐  ┌───────────┐
│ Query   │  │   Command   │  │ Projection│
│ Service │  │   Service   │  │  Service  │
└────┬────┘  └──────┬──────┘  └─────┬─────┘
     │              │               │
     │              ▼               │
     │   ┌──────────────────┐       │
     │   │   EVENT STORE    │       │
     │   │   (PostgreSQL)   │◄──────┘
     │   │                  │
     │   │  🔒 IMMUTABLE    │
     │   │  🚫 No UPDATE    │
     │   │  🚫 No DELETE    │
     │   └──────────────────┘
     │
     ▼
┌─────────────────────────────────────────┐
│           READ MODELS                   │
│  (Derived projections, rebuildable)    │
└─────────────────────────────────────────┘
```

## API Endpoints

### Public (Read-Only)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/claims` | List all claims with pagination |
| GET | `/claims/:id` | Get claim by ID |
| GET | `/claims/:id/timeline` | Get claim event timeline |
| GET | `/sources` | List all sources |
| GET | `/sources/:name/stats` | Get source statistics |

### Admin (Authenticated)

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/admin/claims` | Create new claim |
| POST | `/admin/corrections` | Add correction |
| POST | `/admin/claims/:id/link-correction` | Link correction to claim |
| GET | `/admin/events` | View event log |

### Auth

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/auth/login` | Admin login |
| GET | `/auth/verify` | Verify JWT token |

## Event Types

| Event Type | Description |
|------------|-------------|
| `ClaimCreated` | New claim recorded |
| `ClaimClarified` | Archival note added |
| `CorrectionAdded` | New correction recorded |
| `CorrectionLinked` | Correction linked to claim |
| `SourceUpdated` | Source metadata updated |

## Data Model

### Event Store (Source of Truth)

```
events
├── event_id (UUID, PK)
├── aggregate_type (claim, correction, source)
├── aggregate_id (UUID)
├── event_type
├── payload (JSONB)
├── sequence_number
├── created_at (UTC, set by trigger)
├── actor_type (admin, system)
├── actor_id
└── content_hash (SHA-256)
```

### Read Models (Projections)

- `claim_reads` - Materialized claim data
- `correction_reads` - Materialized correction data
- `claim_metrics` - Computed statistics

## Immutability Enforcement

Immutability is enforced at the **database level** with PostgreSQL triggers:

```sql
-- Prevents all UPDATE operations
CREATE TRIGGER events_prevent_update
    BEFORE UPDATE ON events
    FOR EACH ROW
    EXECUTE FUNCTION prevent_event_update();

-- Prevents all DELETE operations
CREATE TRIGGER events_prevent_delete
    BEFORE DELETE ON events
    FOR EACH ROW
    EXECUTE FUNCTION prevent_event_delete();

-- Forces created_at to server time
CREATE TRIGGER events_enforce_timestamp
    BEFORE INSERT ON events
    FOR EACH ROW
    EXECUTE FUNCTION enforce_event_timestamp();
```

## Projection Rebuilding

Read models can be rebuilt from the event store at any time:

```bash
npm run projection:rebuild
```

This is useful for:
- Fixing data inconsistencies
- Applying projection logic changes
- Disaster recovery

## Legal Safety Labels

This system uses **neutral, non-editorial language** only:

| Use | Don't Use |
|-----|-----------|
| "Original claim" | "False claim" |
| "Later correction" | "Lie exposed" |
| "Editor's note added" | "Debunked" |
| "Correction recorded" | "Error caught" |

## Production Deployment Checklist

- [ ] Change default admin password
- [ ] Set strong JWT_SECRET (32+ characters)
- [ ] Configure CORS_ORIGIN for your domain
- [ ] Enable HTTPS
- [ ] Set up database backups
- [ ] Apply immutability triggers
- [ ] Review rate limiting settings
- [ ] Set up monitoring/alerting
- [ ] Configure log aggregation

## Documentation

Detailed documentation is available in the `/docs` directory:

| Document | Description |
|----------|-------------|
| [Event Sourcing Architecture](./docs/EVENT_SOURCING.md) | Core architecture, event store design, projections |
| [Claim & Correction Recording](./docs/CLAIM_CORRECTION_RECORDING.md) | How claims and corrections are recorded |
| [Public Pages](./docs/PUBLIC_PAGES.md) | Read-only public claim pages |
| [Timeline & Diff Views](./docs/TIMELINE_DIFF_VIEWS.md) | Event timeline and text comparison features |
| [Source Statistics](./docs/SOURCE_STATISTICS.md) | Aggregate statistics by media source |
| [Authentication Flow](./docs/AUTH_FLOW.md) | Admin authentication and JWT flow |
| [MVP Limitations](./docs/MVP_LIMITATIONS.md) | Known limitations and future roadmap |

## License

MIT
