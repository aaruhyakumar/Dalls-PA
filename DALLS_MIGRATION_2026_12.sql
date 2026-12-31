-- ============================================
-- DALLS INCREMENTAL MIGRATION (2026-12)
-- ============================================
-- Run this once in the Supabase SQL Editor against your existing database.

BEGIN;

-- 1. Expenses table (backs 46_ExpensesScreen.jsx)
CREATE TABLE IF NOT EXISTS "expenses" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
    "title" TEXT NOT NULL,
    "amount" NUMERIC(12, 2) NOT NULL CHECK ("amount" > 0),
    "category" TEXT NOT NULL DEFAULT 'other'
      CHECK ("category" IN ('food','transport','shopping','health','education','entertainment','bills','other')),
    "date" DATE NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "expenses_userId_date_idx" ON "expenses"("userId", "date" DESC);

-- 2. Settings columns on user_profiles (backs 25_SettingsScreen.jsx)
ALTER TABLE "user_profiles"
  ADD COLUMN IF NOT EXISTS "areaStrictness" TEXT NOT NULL DEFAULT 'balanced'
    CHECK ("areaStrictness" IN ('relaxed','balanced','strict')),
  ADD COLUMN IF NOT EXISTS "replyLanguage" TEXT NOT NULL DEFAULT 'en'
    CHECK ("replyLanguage" IN ('en','te','hi','auto'));

-- 3. Habit lastCompletedDate + habit_logs logDate + partial unique index
ALTER TABLE "habits"
  ADD COLUMN IF NOT EXISTS "lastCompletedDate" DATE;

ALTER TABLE "habit_logs"
  ADD COLUMN IF NOT EXISTS "logDate" DATE;

-- Safely convert habit_logs.completedAt to TIMESTAMPTZ(3) if a legacy DB used naive TIMESTAMP
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'habit_logs'
      AND column_name = 'completedAt' AND data_type = 'timestamp without time zone'
  ) THEN
    ALTER TABLE "habit_logs"
      ALTER COLUMN "completedAt" TYPE TIMESTAMPTZ(3)
      USING ("completedAt" AT TIME ZONE 'UTC');
  END IF;
END $$;

UPDATE "habit_logs"
  SET "logDate" = ("completedAt" AT TIME ZONE 'UTC')::date
  WHERE "logDate" IS NULL;

-- Pre-deduplicate any legacy non-skipped duplicate logs on the same (habitId, logDate)
DELETE FROM "habit_logs" a
USING "habit_logs" b
WHERE a."skipped" = false AND b."skipped" = false
  AND a."habitId" = b."habitId" AND a."logDate" = b."logDate"
  AND (a."completedAt" < b."completedAt" OR (a."completedAt" = b."completedAt" AND a."id" < b."id"));

ALTER TABLE "habit_logs"
  ALTER COLUMN "logDate" SET NOT NULL,
  ALTER COLUMN "logDate" SET DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date;

DROP INDEX IF EXISTS "habit_logs_habitId_day_uidx";
CREATE UNIQUE INDEX IF NOT EXISTS "habit_logs_habitId_logDate_completed_uidx"
  ON "habit_logs"("habitId", "logDate") WHERE "skipped" = false;

-- 4. Allow both morning and evening daily_logs on the same day
ALTER TABLE "daily_logs"
  DROP CONSTRAINT IF EXISTS "daily_logs_userId_logDate_key";
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'daily_logs_userId_logDate_logType_key'
      AND conrelid = 'public.daily_logs'::regclass
  ) THEN
    ALTER TABLE "daily_logs"
      ADD CONSTRAINT "daily_logs_userId_logDate_logType_key"
      UNIQUE ("userId", "logDate", "logType");
  END IF;
END $$;

-- 5. Missing updatedAt defaults and trigger
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW."updatedAt" = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOR tbl IN
    SELECT unnest(ARRAY[
      'users', 'user_profiles', 'areas', 'projects', 'tasks',
      'goals', 'habits', 'daily_logs', 'decisions', 'ideas',
      'expenses', 'user_stats'
    ])
  LOOP
    EXECUTE format('ALTER TABLE %I ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;', tbl);
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON %I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END $$;

-- 6. Missing performance indexes
CREATE INDEX IF NOT EXISTS "chat_messages_userId_createdAt_idx" ON "chat_messages"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "tasks_areaId_idx" ON "tasks"("areaId");
CREATE INDEX IF NOT EXISTS "tasks_parentTaskId_idx" ON "tasks"("parentTaskId");
CREATE INDEX IF NOT EXISTS "habit_logs_userId_idx" ON "habit_logs"("userId");
CREATE INDEX IF NOT EXISTS "ideas_userId_category_idx" ON "ideas"("userId", "category");
CREATE INDEX IF NOT EXISTS "ideas_projectId_idx" ON "ideas"("projectId");
CREATE INDEX IF NOT EXISTS "focus_sessions_taskId_idx" ON "focus_sessions"("taskId");

-- 7. Enable Row Level Security (backend uses SUPABASE_SERVICE_ROLE_KEY)
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOR tbl IN
    SELECT unnest(ARRAY[
      'users', 'user_profiles', 'areas', 'projects', 'tasks',
      'task_dependencies', 'goals', 'habits', 'habit_logs',
      'focus_sessions', 'daily_logs', 'decisions', 'ideas',
      'expenses', 'chat_messages', 'notifications',
      'achievements', 'user_stats'
    ])
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);
  END LOOP;
END $$;

COMMIT;
