BEGIN;
ALTER TABLE "User"
  ADD COLUMN "signupMethod" TEXT,
  ADD COLUMN "lastLoginAt" TIMESTAMP(3),
  ADD COLUMN "blockedAt" TIMESTAMP(3),
  ADD COLUMN "blockedUntil" TIMESTAMP(3),
  ADD COLUMN "blockReason" TEXT,
  ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0,
  ADD CONSTRAINT "admin_cannot_be_blocked" CHECK (NOT "is_admin" OR "blockedAt" IS NULL);

ALTER TABLE "Comment" ADD COLUMN "rejectedAt" TIMESTAMP(3);

CREATE TABLE "LoginSession" (
  "id" TEXT PRIMARY KEY,
  "userId" INTEGER NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "device" TEXT NOT NULL,
  "method" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "LoginSession_userId_expiresAt_idx" ON "LoginSession"("userId", "expiresAt");

CREATE TABLE "CustomerEvent" (
  "id" SERIAL PRIMARY KEY,
  "customerId" INTEGER NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "operatorId" INTEGER REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "action" TEXT NOT NULL,
  "note" TEXT,
  "until" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "CustomerEvent_customerId_createdAt_idx" ON "CustomerEvent"("customerId", "createdAt");
CREATE INDEX "CustomerEvent_action_createdAt_idx" ON "CustomerEvent"("action", "createdAt");
COMMIT;
