-- ClaimChain Database Initialization
-- ==================================
--
-- CRITICAL: This migration enforces immutability at the DATABASE level.
-- Application-level restrictions alone are insufficient for legal safety.
--
-- The events table has:
-- 1. A trigger that PREVENTS all UPDATE operations
-- 2. A trigger that PREVENTS all DELETE operations
-- 3. A trigger that auto-sets created_at to prevent tampering

-- =============================================================================
-- IMMUTABILITY ENFORCEMENT TRIGGERS
-- =============================================================================

-- Prevent ANY update to the events table
CREATE OR REPLACE FUNCTION prevent_event_update()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'UPDATE operations are prohibited on the events table. Events are immutable. Event ID: %', OLD.event_id;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Prevent ANY delete from the events table
CREATE OR REPLACE FUNCTION prevent_event_delete()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'DELETE operations are prohibited on the events table. Events are immutable. Event ID: %', OLD.event_id;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Force created_at to NOW() on insert (prevents backdating)
CREATE OR REPLACE FUNCTION enforce_event_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    -- Always set created_at to current timestamp
    -- This prevents applications from lying about when events were recorded
    NEW.created_at := NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply triggers AFTER the events table is created by Prisma
-- These will be applied via a separate migration or post-migrate hook

-- =============================================================================
-- TRIGGER APPLICATION (run after Prisma migrate)
-- =============================================================================

-- Drop existing triggers if they exist (for idempotency)
DROP TRIGGER IF EXISTS events_prevent_update ON events;
DROP TRIGGER IF EXISTS events_prevent_delete ON events;
DROP TRIGGER IF EXISTS events_enforce_timestamp ON events;

-- Create the immutability triggers
CREATE TRIGGER events_prevent_update
    BEFORE UPDATE ON events
    FOR EACH ROW
    EXECUTE FUNCTION prevent_event_update();

CREATE TRIGGER events_prevent_delete
    BEFORE DELETE ON events
    FOR EACH ROW
    EXECUTE FUNCTION prevent_event_delete();

CREATE TRIGGER events_enforce_timestamp
    BEFORE INSERT ON events
    FOR EACH ROW
    EXECUTE FUNCTION enforce_event_timestamp();

-- =============================================================================
-- AUDIT LOGGING
-- =============================================================================

-- Log all attempts to modify the events table (including failed ones)
CREATE TABLE IF NOT EXISTS event_modification_attempts (
    attempt_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    attempted_at TIMESTAMPTZ DEFAULT NOW(),
    operation VARCHAR(10) NOT NULL,
    event_id UUID,
    client_addr INET,
    client_user VARCHAR(255),
    error_message TEXT
);

-- =============================================================================
-- HELPFUL VIEWS
-- =============================================================================

-- View: Full claim timeline (all events for a claim)
CREATE OR REPLACE VIEW claim_timeline AS
SELECT
    e.aggregate_id AS claim_id,
    e.event_id,
    e.event_type,
    e.payload,
    e.sequence_number,
    e.created_at,
    e.actor_type,
    e.actor_id,
    a.display_name AS actor_name
FROM events e
LEFT JOIN admins a ON e.actor_id = a.admin_id
WHERE e.aggregate_type = 'claim'
ORDER BY e.aggregate_id, e.sequence_number;

-- View: Claims with correction status
CREATE OR REPLACE VIEW claims_with_status AS
SELECT
    cr.claim_id,
    cr.exact_text,
    cr.speaker,
    cr.source_name,
    cr.published_at,
    cm.was_corrected,
    cm.time_to_correction_hours,
    (SELECT COUNT(*) FROM correction_reads cor WHERE cor.claim_id = cr.claim_id) AS correction_count
FROM claim_reads cr
LEFT JOIN claim_metrics cm ON cr.claim_id = cm.claim_id;

-- =============================================================================
-- COMMENTS FOR DOCUMENTATION
-- =============================================================================

COMMENT ON TABLE events IS 'Immutable event store - source of truth for all claim data. NO UPDATE OR DELETE ALLOWED.';
COMMENT ON TRIGGER events_prevent_update ON events IS 'Enforces immutability by rejecting all UPDATE operations';
COMMENT ON TRIGGER events_prevent_delete ON events IS 'Enforces immutability by rejecting all DELETE operations';
COMMENT ON TRIGGER events_enforce_timestamp ON events IS 'Prevents timestamp tampering by always using server time';
