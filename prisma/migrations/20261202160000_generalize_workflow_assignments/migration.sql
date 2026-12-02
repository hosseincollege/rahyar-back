ALTER TABLE "workflow_instances"
ADD COLUMN "assignments" JSONB NOT NULL DEFAULT '{}'::jsonb,
ADD COLUMN "assignedUserIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

UPDATE "workflow_instances"
SET "assignments" = jsonb_build_object('owner', "ownerUserId", 'accounting', "accountingUserId"),
    "assignedUserIds" = ARRAY(SELECT DISTINCT assigned_id FROM unnest(ARRAY["ownerUserId", "accountingUserId"]) AS ids(assigned_id));

DROP INDEX "workflow_instances_organizationId_ownerUserId_status_idx";
DROP INDEX "workflow_instances_organizationId_accountingUserId_status_idx";
ALTER TABLE "workflow_instances" DROP COLUMN "ownerUserId", DROP COLUMN "accountingUserId";
CREATE INDEX "workflow_instances_assignedUserIds_idx" ON "workflow_instances" USING GIN ("assignedUserIds");
