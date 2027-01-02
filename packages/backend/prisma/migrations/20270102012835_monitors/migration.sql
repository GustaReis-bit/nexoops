-- CreateEnum
CREATE TYPE "monitor_method" AS ENUM ('GET', 'HEAD');

-- CreateEnum
CREATE TYPE "monitor_state" AS ENUM ('UNKNOWN', 'UP', 'DEGRADED', 'DOWN', 'PAUSED');

-- CreateTable
CREATE TABLE "monitors" (
    "id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" VARCHAR(500),
    "url" VARCHAR(2048) NOT NULL,
    "method" "monitor_method" NOT NULL DEFAULT 'GET',
    "interval_seconds" INTEGER NOT NULL,
    "timeout_ms" INTEGER NOT NULL,
    "expected_statuses" INTEGER[],
    "expected_text" VARCHAR(200),
    "headers" JSONB NOT NULL DEFAULT '[]',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "current_state" "monitor_state" NOT NULL DEFAULT 'UNKNOWN',
    "created_by" UUID NOT NULL,
    "archived_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "monitors_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "monitors_archived_at_name_idx" ON "monitors"("archived_at", "name");

-- AddForeignKey
ALTER TABLE "monitors" ADD CONSTRAINT "monitors_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Regras entre campos, garantidas também no banco. O Prisma não representa CHECK no schema.
ALTER TABLE "monitors"
    ADD CONSTRAINT "monitors_paused_state" CHECK ("is_active" = ("current_state" <> 'PAUSED')),
    ADD CONSTRAINT "monitors_archived_inactive" CHECK ("archived_at" IS NULL OR NOT "is_active"),
    ADD CONSTRAINT "monitors_head_without_text" CHECK ("method" <> 'HEAD' OR "expected_text" IS NULL),
    ADD CONSTRAINT "monitors_timeout_within_interval" CHECK ("timeout_ms" > 0 AND "timeout_ms" < "interval_seconds"::bigint * 1000),
    ADD CONSTRAINT "monitors_expected_statuses_present" CHECK ("expected_statuses" IS NOT NULL AND cardinality("expected_statuses") > 0);
