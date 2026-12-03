-- Customer chat (the "Orki" assistant widget and live seller support):
-- "SupportChat" is one conversation of a signed-in user (userId) or a guest (guestKey),
-- "SupportMessage" holds its messages (customer, assistant, seller and conversation events).
-- Only creates new tables; existing tables and data are untouched.
-- IF NOT EXISTS makes it safe to run on a database where the tables were already created (e.g. by `prisma db push`).

-- CreateTable
CREATE TABLE IF NOT EXISTS "public"."SupportChat" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER,
    "guestKey" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ai',
    "dislikes" INTEGER NOT NULL DEFAULT 0,
    "handoffAt" TIMESTAMP(3),
    "sellerSeenAt" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupportChat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "public"."SupportMessage" (
    "id" SERIAL NOT NULL,
    "chatId" INTEGER NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "products" JSONB,
    "feedback" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupportMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "SupportChat_userId_idx" ON "public"."SupportChat"("userId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "SupportChat_guestKey_idx" ON "public"."SupportChat"("guestKey");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "SupportChat_status_lastMessageAt_idx" ON "public"."SupportChat"("status", "lastMessageAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "SupportMessage_chatId_id_idx" ON "public"."SupportMessage"("chatId", "id");

-- AddForeignKey (skipped when the constraint already exists)
DO $$ BEGIN
  ALTER TABLE "public"."SupportChat" ADD CONSTRAINT "SupportChat_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "public"."SupportMessage" ADD CONSTRAINT "SupportMessage_chatId_fkey" FOREIGN KEY ("chatId") REFERENCES "public"."SupportChat"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
