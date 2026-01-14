-- CreateTable
CREATE TABLE "events" (
    "event_id" UUID NOT NULL,
    "aggregate_type" VARCHAR(50) NOT NULL,
    "aggregate_id" UUID NOT NULL,
    "event_type" VARCHAR(100) NOT NULL,
    "payload" JSONB NOT NULL,
    "sequence_number" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actor_type" VARCHAR(20) NOT NULL,
    "actor_id" UUID,
    "content_hash" VARCHAR(64),

    CONSTRAINT "events_pkey" PRIMARY KEY ("event_id")
);

-- CreateTable
CREATE TABLE "claim_reads" (
    "claim_id" UUID NOT NULL,
    "exact_text" TEXT NOT NULL,
    "speaker" VARCHAR(255) NOT NULL,
    "source_name" VARCHAR(255) NOT NULL,
    "source_url" TEXT NOT NULL,
    "published_at" TIMESTAMPTZ(6) NOT NULL,
    "claim_type" VARCHAR(20) NOT NULL,
    "topic_tags" TEXT[],
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "projected_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_sequence" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "claim_reads_pkey" PRIMARY KEY ("claim_id")
);

-- CreateTable
CREATE TABLE "correction_reads" (
    "correction_id" UUID NOT NULL,
    "claim_id" UUID NOT NULL,
    "correction_text" TEXT NOT NULL,
    "correction_url" TEXT NOT NULL,
    "correction_type" VARCHAR(20) NOT NULL,
    "published_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "correction_reads_pkey" PRIMARY KEY ("correction_id")
);

-- CreateTable
CREATE TABLE "claim_metrics" (
    "claim_id" UUID NOT NULL,
    "was_corrected" BOOLEAN NOT NULL DEFAULT false,
    "time_to_correction_hours" INTEGER,
    "correction_visibility" VARCHAR(20),
    "computed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "claim_metrics_pkey" PRIMARY KEY ("claim_id")
);

-- CreateTable
CREATE TABLE "admins" (
    "admin_id" UUID NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "display_name" VARCHAR(255) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_login_at" TIMESTAMPTZ(6),

    CONSTRAINT "admins_pkey" PRIMARY KEY ("admin_id")
);

-- CreateTable
CREATE TABLE "projection_checkpoints" (
    "projection_name" VARCHAR(100) NOT NULL,
    "last_event_id" UUID,
    "last_run_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" VARCHAR(20) NOT NULL DEFAULT 'healthy',

    CONSTRAINT "projection_checkpoints_pkey" PRIMARY KEY ("projection_name")
);

-- CreateIndex
CREATE INDEX "events_aggregate_type_aggregate_id_idx" ON "events"("aggregate_type", "aggregate_id");

-- CreateIndex
CREATE INDEX "events_aggregate_id_sequence_number_idx" ON "events"("aggregate_id", "sequence_number");

-- CreateIndex
CREATE INDEX "events_event_type_idx" ON "events"("event_type");

-- CreateIndex
CREATE INDEX "events_created_at_idx" ON "events"("created_at");

-- CreateIndex
CREATE INDEX "events_actor_id_idx" ON "events"("actor_id");

-- CreateIndex
CREATE UNIQUE INDEX "events_aggregate_id_sequence_number_key" ON "events"("aggregate_id", "sequence_number");

-- CreateIndex
CREATE INDEX "claim_reads_speaker_idx" ON "claim_reads"("speaker");

-- CreateIndex
CREATE INDEX "claim_reads_source_name_idx" ON "claim_reads"("source_name");

-- CreateIndex
CREATE INDEX "claim_reads_published_at_idx" ON "claim_reads"("published_at");

-- CreateIndex
CREATE INDEX "claim_reads_claim_type_idx" ON "claim_reads"("claim_type");

-- CreateIndex
CREATE INDEX "correction_reads_claim_id_idx" ON "correction_reads"("claim_id");

-- CreateIndex
CREATE INDEX "correction_reads_correction_type_idx" ON "correction_reads"("correction_type");

-- CreateIndex
CREATE INDEX "correction_reads_published_at_idx" ON "correction_reads"("published_at");

-- CreateIndex
CREATE UNIQUE INDEX "admins_email_key" ON "admins"("email");

-- AddForeignKey
ALTER TABLE "correction_reads" ADD CONSTRAINT "correction_reads_claim_id_fkey" FOREIGN KEY ("claim_id") REFERENCES "claim_reads"("claim_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claim_metrics" ADD CONSTRAINT "claim_metrics_claim_id_fkey" FOREIGN KEY ("claim_id") REFERENCES "claim_reads"("claim_id") ON DELETE RESTRICT ON UPDATE CASCADE;
