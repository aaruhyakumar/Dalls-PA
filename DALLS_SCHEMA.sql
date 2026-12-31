-- ============================================
-- DALLS DATABASE SCHEMA - COMPLETE HARDENED SQL
-- ============================================
-- Full Supabase Postgres schema for DALLS with TIMESTAMPTZ,
-- updatedAt triggers, RLS, CHECK constraints, indexes, and expenses.

-- Shared updatedAt trigger function
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW."updatedAt" = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- USERS & AUTHENTICATION
-- ============================================

CREATE TABLE IF NOT EXISTS "users" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL UNIQUE,
    "username" TEXT NOT NULL UNIQUE,
    "passwordHash" TEXT NOT NULL,
    "fullName" TEXT,
    "avatarUrl" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'UTC',
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastLoginAt" TIMESTAMPTZ(3)
);

CREATE TABLE IF NOT EXISTS "user_profiles" (
    "userId" TEXT NOT NULL PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE,
    "dallsTone" INTEGER NOT NULL DEFAULT 2 CHECK ("dallsTone" IN (1, 2, 3)),
    "theme" TEXT NOT NULL DEFAULT 'dark' CHECK ("theme" IN ('dark', 'light')),
    "focusDuration" INTEGER NOT NULL DEFAULT 1500 CHECK ("focusDuration" BETWEEN 300 AND 3600),
    "dailyGoalTasks" INTEGER NOT NULL DEFAULT 3 CHECK ("dailyGoalTasks" BETWEEN 1 AND 20),
    "workHoursStart" TEXT NOT NULL DEFAULT '09:00:00',
    "workHoursEnd" TEXT NOT NULL DEFAULT '17:00:00',
    "notificationEnabled" BOOLEAN NOT NULL DEFAULT true,
    "soundEnabled" BOOLEAN NOT NULL DEFAULT true,
    "areaStrictness" TEXT NOT NULL DEFAULT 'balanced' CHECK ("areaStrictness" IN ('relaxed', 'balanced', 'strict')),
    "replyLanguage" TEXT NOT NULL DEFAULT 'en' CHECK ("replyLanguage" IN ('en', 'te', 'hi', 'auto')),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- AREAS & PROJECTS
-- ============================================

CREATE TABLE IF NOT EXISTS "areas" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
    "name" TEXT NOT NULL,
    "color" TEXT,
    "icon" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE("userId", "name")
);

CREATE TABLE IF NOT EXISTS "projects" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
    "areaId" TEXT REFERENCES "areas"("id") ON DELETE SET NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active' CHECK ("status" IN ('active', 'completed', 'paused', 'cancelled')),
    "deadline" TIMESTAMPTZ(3),
    "color" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMPTZ(3)
);

-- ============================================
-- TASKS
-- ============================================

CREATE TABLE IF NOT EXISTS "tasks" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
    "areaId" TEXT REFERENCES "areas"("id") ON DELETE SET NULL,
    "projectId" TEXT REFERENCES "projects"("id") ON DELETE SET NULL,
    "parentTaskId" TEXT REFERENCES "tasks"("id") ON DELETE CASCADE,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "scheduledDate" TIMESTAMPTZ(3),
    "scheduledTime" TEXT,
    "durationMinutes" INTEGER CHECK ("durationMinutes" IS NULL OR "durationMinutes" >= 0),
    "deadline" TIMESTAMPTZ(3),
    "priority" TEXT NOT NULL DEFAULT 'medium' CHECK ("priority" IN ('low', 'medium', 'high', 'urgent')),
    "status" TEXT NOT NULL DEFAULT 'inbox' CHECK ("status" IN ('inbox', 'scheduled', 'in-progress', 'completed', 'cancelled', 'snoozed', 'skipped')),
    "isRecurring" BOOLEAN NOT NULL DEFAULT false,
    "recurrencePattern" JSONB,
    "completedAt" TIMESTAMPTZ(3),
    "snoozedUntil" TIMESTAMPTZ(3),
    "snoozeCount" INTEGER NOT NULL DEFAULT 0 CHECK ("snoozeCount" >= 0),
    "skipCount" INTEGER NOT NULL DEFAULT 0 CHECK ("skipCount" >= 0),
    "aiSuggested" BOOLEAN NOT NULL DEFAULT false,
    "aiEstimatedDuration" INTEGER,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "task_dependencies" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "taskId" TEXT NOT NULL REFERENCES "tasks"("id") ON DELETE CASCADE,
    "dependsOnTaskId" TEXT NOT NULL REFERENCES "tasks"("id") ON DELETE CASCADE,
    "dependencyType" TEXT NOT NULL DEFAULT 'finish_to_start',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE("taskId", "dependsOnTaskId")
);

-- ============================================
-- GOALS
-- ============================================

CREATE TABLE IF NOT EXISTS "goals" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
    "areaId" TEXT REFERENCES "areas"("id") ON DELETE SET NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "goalType" TEXT NOT NULL DEFAULT 'outcome' CHECK ("goalType" IN ('outcome', 'process', 'habit')),
    "targetDate" TIMESTAMPTZ(3),
    "status" TEXT NOT NULL DEFAULT 'active' CHECK ("status" IN ('active', 'completed', 'paused', 'cancelled')),
    "progressCurrent" INTEGER NOT NULL DEFAULT 0 CHECK ("progressCurrent" >= 0),
    "progressTarget" INTEGER CHECK ("progressTarget" IS NULL OR "progressTarget" >= 0),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- HABITS & ROUTINES
-- ============================================

CREATE TABLE IF NOT EXISTS "habits" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "frequency" TEXT NOT NULL CHECK ("frequency" IN ('daily', 'weekly', 'weekdays', 'custom')),
    "frequencyConfig" JSONB,
    "streakCurrent" INTEGER NOT NULL DEFAULT 0 CHECK ("streakCurrent" >= 0),
    "streakBest" INTEGER NOT NULL DEFAULT 0 CHECK ("streakBest" >= 0),
    "lastCompletedDate" DATE,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "habit_logs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "habitId" TEXT NOT NULL REFERENCES "habits"("id") ON DELETE CASCADE,
    "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
    "completedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "logDate" DATE NOT NULL DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date,
    "note" TEXT,
    "skipped" BOOLEAN NOT NULL DEFAULT false
);

-- Only enforce one completed check-in per habit per day (skipping does not block completing later)
CREATE UNIQUE INDEX IF NOT EXISTS "habit_logs_habitId_logDate_completed_uidx"
  ON "habit_logs"("habitId", "logDate") WHERE "skipped" = false;

-- ============================================
-- FOCUS SESSIONS (POMODORO)
-- ============================================

CREATE TABLE IF NOT EXISTS "focus_sessions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
    "taskId" TEXT REFERENCES "tasks"("id") ON DELETE SET NULL,
    "startedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMPTZ(3),
    "durationSeconds" INTEGER NOT NULL CHECK ("durationSeconds" >= 0),
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "interrupted" BOOLEAN NOT NULL DEFAULT false,
    "note" TEXT
);

-- ============================================
-- DAILY LOGS & REVIEWS
-- ============================================

CREATE TABLE IF NOT EXISTS "daily_logs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
    "logDate" TIMESTAMPTZ(3) NOT NULL,
    "logType" TEXT NOT NULL CHECK ("logType" IN ('morning', 'evening', 'review', 'weekly')),
    "mood" INTEGER CHECK ("mood" IS NULL OR "mood" BETWEEN 1 AND 5),
    "energyLevel" INTEGER CHECK ("energyLevel" IS NULL OR "energyLevel" BETWEEN 1 AND 5),
    "productivityRating" INTEGER CHECK ("productivityRating" IS NULL OR "productivityRating" BETWEEN 1 AND 5),
    "notes" TEXT,
    "gratitude" TEXT,
    "wins" JSONB,
    "challenges" JSONB,
    "tomorrowFocus" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE("userId", "logDate", "logType")
);

-- ============================================
-- DECISIONS & IDEAS
-- ============================================

CREATE TABLE IF NOT EXISTS "decisions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "options" JSONB,
    "decisionMade" TEXT,
    "decidedAt" TIMESTAMPTZ(3),
    "deadline" TIMESTAMPTZ(3),
    "status" TEXT NOT NULL DEFAULT 'pending' CHECK ("status" IN ('pending', 'committed', 'confirmed', 'reversed', 'cancelled')),
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "ideas" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
    "projectId" TEXT REFERENCES "projects"("id") ON DELETE SET NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT,
    "status" TEXT NOT NULL DEFAULT 'captured' CHECK ("status" IN ('captured', 'active', 'in-progress', 'converted', 'completed', 'archived', 'promised', 'waiting', 'delegated')),
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- EXPENSES
-- ============================================

CREATE TABLE IF NOT EXISTS "expenses" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
    "title" TEXT NOT NULL,
    "amount" NUMERIC(12, 2) NOT NULL CHECK ("amount" > 0),
    "category" TEXT NOT NULL DEFAULT 'other' CHECK ("category" IN ('food', 'transport', 'shopping', 'health', 'education', 'entertainment', 'bills', 'other')),
    "date" DATE NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- AI & CONVERSATIONS
-- ============================================

CREATE TABLE IF NOT EXISTS "chat_messages" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
    "sessionId" TEXT NOT NULL,
    "role" TEXT NOT NULL CHECK ("role" IN ('user', 'assistant', 'system')),
    "content" TEXT NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- NOTIFICATIONS
-- ============================================

CREATE TABLE IF NOT EXISTS "notifications" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT,
    "actionUrl" TEXT,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "isSent" BOOLEAN NOT NULL DEFAULT false,
    "scheduledFor" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" TIMESTAMPTZ(3)
);

-- ============================================
-- ACHIEVEMENTS & GAMIFICATION
-- ============================================

CREATE TABLE IF NOT EXISTS "achievements" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
    "achievementType" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "icon" TEXT,
    "earnedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- USER STATS (CACHED)
-- ============================================

CREATE TABLE IF NOT EXISTS "user_stats" (
    "userId" TEXT NOT NULL PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE,
    "totalTasksCompleted" INTEGER NOT NULL DEFAULT 0,
    "currentStreakDays" INTEGER NOT NULL DEFAULT 0,
    "bestStreakDays" INTEGER NOT NULL DEFAULT 0,
    "totalFocusMinutes" INTEGER NOT NULL DEFAULT 0,
    "tasksCompletedToday" INTEGER NOT NULL DEFAULT 0,
    "tasksCompletedThisWeek" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- INDEXES FOR PERFORMANCE
-- ============================================

CREATE INDEX IF NOT EXISTS "areas_userId_idx" ON "areas"("userId");
CREATE INDEX IF NOT EXISTS "projects_userId_idx" ON "projects"("userId");
CREATE INDEX IF NOT EXISTS "projects_areaId_idx" ON "projects"("areaId");
CREATE INDEX IF NOT EXISTS "tasks_userId_scheduledDate_status_idx" ON "tasks"("userId", "scheduledDate", "status");
CREATE INDEX IF NOT EXISTS "tasks_userId_status_idx" ON "tasks"("userId", "status");
CREATE INDEX IF NOT EXISTS "tasks_projectId_idx" ON "tasks"("projectId");
CREATE INDEX IF NOT EXISTS "tasks_areaId_idx" ON "tasks"("areaId");
CREATE INDEX IF NOT EXISTS "tasks_parentTaskId_idx" ON "tasks"("parentTaskId");
CREATE INDEX IF NOT EXISTS "goals_userId_idx" ON "goals"("userId");
CREATE INDEX IF NOT EXISTS "goals_areaId_idx" ON "goals"("areaId");
CREATE INDEX IF NOT EXISTS "habits_userId_idx" ON "habits"("userId");
CREATE INDEX IF NOT EXISTS "habit_logs_habitId_completedAt_idx" ON "habit_logs"("habitId", "completedAt");
CREATE INDEX IF NOT EXISTS "habit_logs_userId_idx" ON "habit_logs"("userId");
CREATE INDEX IF NOT EXISTS "focus_sessions_userId_startedAt_idx" ON "focus_sessions"("userId", "startedAt");
CREATE INDEX IF NOT EXISTS "focus_sessions_taskId_idx" ON "focus_sessions"("taskId");
CREATE INDEX IF NOT EXISTS "decisions_userId_idx" ON "decisions"("userId");
CREATE INDEX IF NOT EXISTS "ideas_userId_idx" ON "ideas"("userId");
CREATE INDEX IF NOT EXISTS "ideas_userId_category_idx" ON "ideas"("userId", "category");
CREATE INDEX IF NOT EXISTS "ideas_projectId_idx" ON "ideas"("projectId");
CREATE INDEX IF NOT EXISTS "expenses_userId_date_idx" ON "expenses"("userId", "date" DESC);
CREATE INDEX IF NOT EXISTS "chat_messages_sessionId_createdAt_idx" ON "chat_messages"("sessionId", "createdAt");
CREATE INDEX IF NOT EXISTS "chat_messages_userId_createdAt_idx" ON "chat_messages"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "notifications_userId_isRead_idx" ON "notifications"("userId", "isRead");
CREATE INDEX IF NOT EXISTS "achievements_userId_idx" ON "achievements"("userId");

-- ============================================
-- UPDATED_AT TRIGGERS
-- ============================================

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
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON %I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END $$;

-- ============================================
-- ROW LEVEL SECURITY (DENY ANON/PUBLIC ACCESS)
-- ============================================
-- Backend connects using SUPABASE_SERVICE_ROLE_KEY which bypasses RLS.
-- Enabling RLS with no anon policies prevents unauthorized direct access.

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
