-- CreateEnum
CREATE TYPE "IncidentType" AS ENUM ('DOWN', 'SLOW');

-- CreateEnum
CREATE TYPE "EventKind" AS ENUM ('STARTED', 'CONFIRMED', 'WENT_DOWN', 'RECOVERED', 'PAUSED', 'EMAIL_SENT', 'NOTE');

-- AlterTable
ALTER TABLE "monitors" ADD COLUMN     "normal_ms" INTEGER;

-- CreateTable
CREATE TABLE "hourly_stats" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "monitor_id" UUID NOT NULL,
    "hour" TIMESTAMPTZ(3) NOT NULL,
    "total_checks" INTEGER NOT NULL,
    "ok_checks" INTEGER NOT NULL,
    "median_ms" INTEGER,
    "p95_ms" INTEGER,

    CONSTRAINT "hourly_stats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "incidents" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "monitor_id" UUID NOT NULL,
    "type" "IncidentType" NOT NULL,
    "started_at" TIMESTAMPTZ(3) NOT NULL,
    "resolved_at" TIMESTAMPTZ(3),
    "normal_ms" INTEGER,
    "peak_ms" INTEGER,

    CONSTRAINT "incidents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "incident_events" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "incident_id" UUID NOT NULL,
    "kind" "EventKind" NOT NULL,
    "message" TEXT NOT NULL,
    "happened_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "incident_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "hourly_stats_monitor_id_hour_key" ON "hourly_stats"("monitor_id", "hour");

-- CreateIndex
CREATE INDEX "incidents_monitor_id_started_at_idx" ON "incidents"("monitor_id", "started_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "one_open_incident_per_type" ON "incidents"("monitor_id", "type") WHERE (resolved_at IS NULL);

-- CreateIndex
CREATE INDEX "incident_events_incident_id_happened_at_idx" ON "incident_events"("incident_id", "happened_at");

-- AddForeignKey
ALTER TABLE "hourly_stats" ADD CONSTRAINT "hourly_stats_monitor_id_fkey" FOREIGN KEY ("monitor_id") REFERENCES "monitors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_monitor_id_fkey" FOREIGN KEY ("monitor_id") REFERENCES "monitors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incident_events" ADD CONSTRAINT "incident_events_incident_id_fkey" FOREIGN KEY ("incident_id") REFERENCES "incidents"("id") ON DELETE CASCADE ON UPDATE CASCADE;
