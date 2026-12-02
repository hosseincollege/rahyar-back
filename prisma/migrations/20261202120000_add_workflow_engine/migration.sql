CREATE TABLE "workflow_instances" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "province" VARCHAR(80) NOT NULL,
    "processKey" VARCHAR(80) NOT NULL,
    "title" VARCHAR(240) NOT NULL,
    "status" VARCHAR(40) NOT NULL,
    "currentStep" VARCHAR(80) NOT NULL,
    "workflowNumber" VARCHAR(80),
    "payload" JSONB NOT NULL,
    "createdById" TEXT NOT NULL,
    "ownerUserId" TEXT NOT NULL,
    "accountingUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "workflow_instances_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "workflow_events" (
    "id" TEXT NOT NULL,
    "instanceId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "actorName" VARCHAR(200) NOT NULL,
    "action" VARCHAR(80) NOT NULL,
    "fromStep" VARCHAR(80),
    "toStep" VARCHAR(80),
    "note" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "workflow_events_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "workflow_counters" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "province" VARCHAR(80) NOT NULL,
    "processKey" VARCHAR(80) NOT NULL,
    "value" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "workflow_counters_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "workflow_instances_organizationId_workflowNumber_key" ON "workflow_instances"("organizationId", "workflowNumber");
CREATE INDEX "workflow_instances_organizationId_province_processKey_status_idx" ON "workflow_instances"("organizationId", "province", "processKey", "status");
CREATE INDEX "workflow_instances_organizationId_ownerUserId_status_idx" ON "workflow_instances"("organizationId", "ownerUserId", "status");
CREATE INDEX "workflow_instances_organizationId_accountingUserId_status_idx" ON "workflow_instances"("organizationId", "accountingUserId", "status");
CREATE INDEX "workflow_events_instanceId_createdAt_idx" ON "workflow_events"("instanceId", "createdAt");
CREATE UNIQUE INDEX "workflow_counters_organizationId_province_processKey_key" ON "workflow_counters"("organizationId", "province", "processKey");

ALTER TABLE "workflow_instances" ADD CONSTRAINT "workflow_instances_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "workflow_events" ADD CONSTRAINT "workflow_events_instanceId_fkey" FOREIGN KEY ("instanceId") REFERENCES "workflow_instances"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "workflow_counters" ADD CONSTRAINT "workflow_counters_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
