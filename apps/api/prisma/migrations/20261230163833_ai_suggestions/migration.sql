-- CreateEnum
CREATE TYPE "Verdict" AS ENUM ('NONE', 'RIGHT', 'WRONG');

-- CreateTable
CREATE TABLE "releases" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "monitor_id" UUID NOT NULL,
    "version" TEXT NOT NULL,
    "released_at" TIMESTAMPTZ(3) NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "releases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "log_uploads" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "incident_id" UUID NOT NULL,
    "redacted_text" TEXT NOT NULL,
    "line_count" INTEGER NOT NULL,

    CONSTRAINT "log_uploads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_suggestions" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "incident_id" UUID NOT NULL,
    "cause" TEXT,
    "check_first" TEXT NOT NULL,
    "evidence" JSONB NOT NULL,
    "verdict" "Verdict" NOT NULL DEFAULT 'NONE',

    CONSTRAINT "ai_suggestions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "releases_monitor_id_released_at_idx" ON "releases"("monitor_id", "released_at" DESC);

-- CreateIndex
CREATE INDEX "log_uploads_incident_id_created_at_idx" ON "log_uploads"("incident_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "ai_suggestions_incident_id_created_at_idx" ON "ai_suggestions"("incident_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "releases" ADD CONSTRAINT "releases_monitor_id_fkey" FOREIGN KEY ("monitor_id") REFERENCES "monitors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "log_uploads" ADD CONSTRAINT "log_uploads_incident_id_fkey" FOREIGN KEY ("incident_id") REFERENCES "incidents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_suggestions" ADD CONSTRAINT "ai_suggestions_incident_id_fkey" FOREIGN KEY ("incident_id") REFERENCES "incidents"("id") ON DELETE CASCADE ON UPDATE CASCADE;
