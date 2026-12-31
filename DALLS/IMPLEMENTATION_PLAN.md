# DALLS Application - Complete Implementation Plan

**Project**: DALLS - Personal Assistant & Task Management Application  
**Current State**: Frontend UI (45 screens) built with React + Capacitor  
**Goal**: Full-stack production-ready application with backend, database, AI integration, and mobile deployment

> Historical planning document. It describes an earlier proposed Prisma/PostgreSQL/Redis
> design; the current backend uses Supabase Postgres. Follow
> [QUICK_START_GUIDE.md](QUICK_START_GUIDE.md) and [ARCHITECTURE.md](../ARCHITECTURE.md)
> for the current implementation.

---

## 📋 Executive Summary

### Current State Analysis
✅ **Completed**:
- 45 mobile screens (React components)
- Design system (Tailwind CSS with custom tokens)
- Navigation system (bottom nav + routing)
- Theme system (dark/light mode)
- Basic context management (AppContext)
- Capacitor mobile setup (Android config ready)

❌ **Missing**:
- Backend API server
- Database & data models
- Authentication system
- Real task CRUD operations
- AI integration (Dalls assistant)
- Real-time sync
- Push notifications
- Production deployment

---

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                    MOBILE APP (React)                    │
│  ┌────────────┐  ┌────────────┐  ┌──────────────┐     │
│  │ 45 Screens │  │ Components │  │ State Mgmt   │     │
│  │ Navigation │  │ Context    │  │ (Zustand)    │     │
│  └────────────┘  └────────────┘  └──────────────┘     │
└──────────────────────┬──────────────────────────────────┘
                       │ REST API / WebSocket
┌──────────────────────▼──────────────────────────────────┐
│              BACKEND API (Node.js/Express)              │
│  ┌────────────┐  ┌────────────┐  ┌──────────────┐     │
│  │ Auth       │  │ Tasks API  │  │ AI Service   │     │
│  │ Users      │  │ Goals      │  │ (OpenAI)     │     │
│  │ JWT        │  │ Habits     │  │ Scheduling   │     │
│  └────────────┘  └────────────┘  └──────────────┘     │
└──────────────────────┬──────────────────────────────────┘
                       │
┌──────────────────────▼──────────────────────────────────┐
│            DATABASE (PostgreSQL + Redis)                │
│  ┌────────────┐  ┌────────────┐  ┌──────────────┐     │
│  │ Users      │  │ Tasks      │  │ Cache        │     │
│  │ Profiles   │  │ Goals      │  │ Sessions     │     │
│  │ Settings   │  │ Habits     │  │ Real-time    │     │
│  └────────────┘  └────────────┘  └──────────────┘     │
└─────────────────────────────────────────────────────────┘
```

---

## 🎯 Phase-by-Phase Implementation Plan

### **PHASE 1: Backend Foundation & Database** (Week 1-2)

#### 1.1 Project Setup
- [ ] Initialize Node.js backend project structure
- [ ] Setup Express.js server
- [ ] Configure environment variables (.env)
- [ ] Setup ESLint, Prettier
- [ ] Configure logging (Winston/Pino)
- [ ] Setup error handling middleware

**Files to create**:
```
backend/
├── src/
│   ├── config/
│   │   ├── database.js
│   │   └── env.js
│   ├── middleware/
│   │   ├── auth.js
│   │   ├── errorHandler.js
│   │   └── validation.js
│   ├── utils/
│   │   └── logger.js
│   ├── app.js
│   └── server.js
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

#### 1.2 Database Schema Design

**PostgreSQL Tables**:

```sql
-- Users & Authentication
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    username VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255),
    avatar_url TEXT,
    timezone VARCHAR(50) DEFAULT 'UTC',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    last_login_at TIMESTAMP,
    email_verified BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE
);

-- User Profiles & Settings
CREATE TABLE user_profiles (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    dalls_tone INTEGER DEFAULT 2 CHECK (dalls_tone IN (1,2,3)),
    theme VARCHAR(10) DEFAULT 'dark',
    focus_duration INTEGER DEFAULT 1500, -- 25 min in seconds
    daily_goal_tasks INTEGER DEFAULT 3,
    work_hours_start TIME DEFAULT '09:00:00',
    work_hours_end TIME DEFAULT '17:00:00',
    notification_enabled BOOLEAN DEFAULT TRUE,
    sound_enabled BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Areas & Projects
CREATE TABLE areas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    color VARCHAR(50), -- 'lilac', 'yellow', 'green', etc.
    icon VARCHAR(50),
    is_active BOOLEAN DEFAULT TRUE,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    area_id UUID REFERENCES areas(id) ON DELETE SET NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    status VARCHAR(50) DEFAULT 'active', -- active, on_hold, completed, archived
    deadline DATE,
    color VARCHAR(50),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    completed_at TIMESTAMP
);

-- Tasks
CREATE TABLE tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    area_id UUID REFERENCES areas(id) ON DELETE SET NULL,
    project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
    parent_task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
    
    title VARCHAR(500) NOT NULL,
    description TEXT,
    
    -- Scheduling
    scheduled_date DATE,
    scheduled_time TIME,
    duration_minutes INTEGER,
    deadline TIMESTAMP,
    
    -- Priority & Status
    priority VARCHAR(20) DEFAULT 'medium', -- low, medium, high, urgent
    status VARCHAR(50) DEFAULT 'inbox', -- inbox, today, scheduled, in_progress, done, snoozed, skipped
    
    -- Task metadata
    is_recurring BOOLEAN DEFAULT FALSE,
    recurrence_pattern JSONB, -- {type: 'daily', interval: 1, days: [1,2,3]}
    
    -- Progress tracking
    completed_at TIMESTAMP,
    snoozed_until TIMESTAMP,
    snooze_count INTEGER DEFAULT 0,
    skip_count INTEGER DEFAULT 0,
    
    -- AI suggestions
    ai_suggested BOOLEAN DEFAULT FALSE,
    ai_estimated_duration INTEGER,
    
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Task Dependencies
CREATE TABLE task_dependencies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
    depends_on_task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
    dependency_type VARCHAR(50) DEFAULT 'finish_to_start',
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(task_id, depends_on_task_id)
);

-- Goals
CREATE TABLE goals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    area_id UUID REFERENCES areas(id) ON DELETE SET NULL,
    title VARCHAR(500) NOT NULL,
    description TEXT,
    goal_type VARCHAR(50) DEFAULT 'outcome', -- outcome, habit, milestone
    target_date DATE,
    status VARCHAR(50) DEFAULT 'active',
    progress_current INTEGER DEFAULT 0,
    progress_target INTEGER,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Habits & Routines
CREATE TABLE habits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    frequency VARCHAR(50) NOT NULL, -- daily, weekly, custom
    frequency_config JSONB, -- {days: [1,2,3,4,5], times: ['morning', 'evening']}
    streak_current INTEGER DEFAULT 0,
    streak_best INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE habit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    habit_id UUID REFERENCES habits(id) ON DELETE CASCADE,
    completed_at TIMESTAMP DEFAULT NOW(),
    note TEXT,
    skipped BOOLEAN DEFAULT FALSE
);

-- Focus Sessions (Pomodoro)
CREATE TABLE focus_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    task_id UUID REFERENCES tasks(id) ON DELETE SET NULL,
    started_at TIMESTAMP DEFAULT NOW(),
    ended_at TIMESTAMP,
    duration_seconds INTEGER,
    completed BOOLEAN DEFAULT FALSE,
    interrupted BOOLEAN DEFAULT FALSE,
    note TEXT
);

-- Daily Reviews & Logs
CREATE TABLE daily_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    log_date DATE NOT NULL,
    log_type VARCHAR(50) NOT NULL, -- morning, evening, review
    mood INTEGER CHECK (mood BETWEEN 1 AND 5),
    energy_level INTEGER CHECK (energy_level BETWEEN 1 AND 5),
    productivity_rating INTEGER CHECK (productivity_rating BETWEEN 1 AND 5),
    notes TEXT,
    gratitude TEXT,
    wins JSONB, -- [{text: "Completed project X"}]
    challenges JSONB,
    tomorrow_focus TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(user_id, log_date, log_type)
);

-- Decisions & Ideas
CREATE TABLE decisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(500) NOT NULL,
    description TEXT,
    options JSONB, -- [{id: 1, text: "Option A", pros: [], cons: []}]
    decision_made VARCHAR(500),
    decided_at TIMESTAMP,
    deadline TIMESTAMP,
    status VARCHAR(50) DEFAULT 'pending', -- pending, decided, deferred
    tags TEXT[],
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE ideas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(500) NOT NULL,
    description TEXT,
    category VARCHAR(100),
    status VARCHAR(50) DEFAULT 'captured', -- captured, exploring, implemented, discarded
    tags TEXT[],
    related_project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- AI Chat History
CREATE TABLE chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    session_id UUID NOT NULL,
    role VARCHAR(20) NOT NULL, -- user, assistant, system
    content TEXT NOT NULL,
    metadata JSONB, -- {suggested_tasks: [], intent: 'task_creation'}
    created_at TIMESTAMP DEFAULT NOW()
);

-- Notifications
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    type VARCHAR(100) NOT NULL, -- task_reminder, deadline, streak, achievement
    title VARCHAR(255) NOT NULL,
    message TEXT,
    action_url TEXT,
    is_read BOOLEAN DEFAULT FALSE,
    is_sent BOOLEAN DEFAULT FALSE,
    scheduled_for TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    read_at TIMESTAMP
);

-- Achievements & Gamification
CREATE TABLE achievements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    achievement_type VARCHAR(100) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    icon VARCHAR(100),
    earned_at TIMESTAMP DEFAULT NOW()
);

-- User Stats (cached aggregated data)
CREATE TABLE user_stats (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    total_tasks_completed INTEGER DEFAULT 0,
    current_streak_days INTEGER DEFAULT 0,
    best_streak_days INTEGER DEFAULT 0,
    total_focus_minutes INTEGER DEFAULT 0,
    tasks_completed_today INTEGER DEFAULT 0,
    tasks_completed_this_week INTEGER DEFAULT 0,
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_tasks_user_scheduled ON tasks(user_id, scheduled_date, status);
CREATE INDEX idx_tasks_user_status ON tasks(user_id, status);
CREATE INDEX idx_tasks_project ON tasks(project_id);
CREATE INDEX idx_chat_messages_session ON chat_messages(session_id, created_at);
CREATE INDEX idx_notifications_user_unread ON notifications(user_id, is_read);
CREATE INDEX idx_habits_user_active ON habits(user_id, is_active);
```

#### 1.3 Database Migration System
- [ ] Setup Prisma ORM or Sequelize
- [ ] Create migration files
- [ ] Seed initial data (default areas, sample tasks)

**Files to create**:
```
backend/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.js
```

---

### **PHASE 2: Authentication & User Management** (Week 2-3)

#### 2.1 Authentication System
- [ ] JWT token generation & validation
- [ ] Password hashing (bcrypt)
- [ ] Email verification flow
- [ ] Password reset flow
- [ ] Refresh token mechanism
- [ ] Session management with Redis

#### 2.2 API Endpoints

```javascript
// Auth Routes
POST   /api/v1/auth/register
POST   /api/v1/auth/login
POST   /api/v1/auth/logout
POST   /api/v1/auth/refresh-token
POST   /api/v1/auth/verify-email
POST   /api/v1/auth/forgot-password
POST   /api/v1/auth/reset-password
GET    /api/v1/auth/me

// User Profile
GET    /api/v1/users/profile
PUT    /api/v1/users/profile
PATCH  /api/v1/users/settings
PUT    /api/v1/users/avatar
DELETE /api/v1/users/account
```

**Files to create**:
```
backend/
├── src/
│   ├── controllers/
│   │   ├── authController.js
│   │   └── userController.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   └── userRoutes.js
│   ├── services/
│   │   ├── authService.js
│   │   ├── emailService.js
│   │   └── tokenService.js
│   └── models/
│       └── User.js
```

#### 2.3 Frontend Integration
- [ ] Replace mock context with API calls
- [ ] Implement axios/fetch service layer
- [ ] Add token storage (secure storage for mobile)
- [ ] Create authentication state management (Zustand)
- [ ] Connect login/signup screens to backend
- [ ] Add form validation (React Hook Form + Zod)

**Files to create/update**:
```
DALLS/src/
├── services/
│   ├── api.js (axios instance)
│   ├── authService.js
│   └── storageService.js
├── store/
│   ├── authStore.js
│   └── userStore.js
├── hooks/
│   ├── useAuth.js
│   └── useApi.js
└── utils/
    ├── validators.js
    └── errorHandler.js
```

---

### **PHASE 3: Core Task Management System** (Week 3-5)

#### 3.1 Tasks API

```javascript
// Tasks CRUD
GET    /api/v1/tasks                    // List tasks (with filters)
GET    /api/v1/tasks/:id                // Get single task
POST   /api/v1/tasks                    // Create task
PUT    /api/v1/tasks/:id                // Update task
DELETE /api/v1/tasks/:id                // Delete task
PATCH  /api/v1/tasks/:id/complete       // Mark complete
PATCH  /api/v1/tasks/:id/snooze         // Snooze task
PATCH  /api/v1/tasks/:id/skip           // Skip task
POST   /api/v1/tasks/:id/subtasks       // Add subtask
POST   /api/v1/tasks/batch              // Batch operations

// Task Organization
GET    /api/v1/tasks/today              // Today's tasks
GET    /api/v1/tasks/inbox              // Inbox tasks
GET    /api/v1/tasks/scheduled          // Scheduled tasks
GET    /api/v1/tasks/overdue            // Overdue tasks
POST   /api/v1/tasks/reorder            // Reorder tasks
```

#### 3.2 Areas & Projects API

```javascript
// Areas
GET    /api/v1/areas
POST   /api/v1/areas
PUT    /api/v1/areas/:id
DELETE /api/v1/areas/:id

// Projects
GET    /api/v1/projects
GET    /api/v1/projects/:id
POST   /api/v1/projects
PUT    /api/v1/projects/:id
DELETE /api/v1/projects/:id
GET    /api/v1/projects/:id/tasks       // Get project tasks
```

#### 3.3 Frontend Integration
- [ ] Create task service layer
- [ ] Implement task state management (Zustand)
- [ ] Connect all 45 screens to real data
- [ ] Implement optimistic updates
- [ ] Add loading states & skeletons
- [ ] Implement error handling & retry logic
- [ ] Add pull-to-refresh functionality

**Key screens to integrate**:
- Screen 10: Today Dashboard (real tasks from API)
- Screen 13: Task Detail (CRUD operations)
- Screen 14: Plan/Timetable (scheduling logic)
- Screen 27: Add/Edit Task (form submission)
- Screen 28: All Tasks Inbox (filtering, sorting)

**Files to create**:
```
DALLS/src/
├── services/
│   ├── taskService.js
│   ├── projectService.js
│   └── areaService.js
├── store/
│   ├── taskStore.js
│   ├── projectStore.js
│   └── areaStore.js
├── hooks/
│   ├── useTasks.js
│   ├── useProjects.js
│   └── useAreas.js
└── components/
    ├── TaskCard.jsx
    ├── TaskList.jsx
    └── TaskForm.jsx
```

---

### **PHASE 4: AI Integration - Dalls Assistant** (Week 5-6)

#### 4.1 AI Service Setup
- [ ] OpenAI API integration (GPT-4o)
- [ ] Prompt engineering for Dalls personality
- [ ] Context management for conversations
- [ ] Task extraction from natural language
- [ ] Smart scheduling algorithm
- [ ] Task prioritization AI

#### 4.2 AI Features API

```javascript
// Chat with Dalls
POST   /api/v1/ai/chat                  // Chat conversation
POST   /api/v1/ai/voice-to-text         // Transcribe voice memo
GET    /api/v1/ai/chat-history          // Get chat sessions
DELETE /api/v1/ai/chat-history/:id      // Delete session

// AI Assistance
POST   /api/v1/ai/suggest-tasks         // AI task suggestions
POST   /api/v1/ai/replan-day            // Replan proposal
POST   /api/v1/ai/estimate-duration     // Estimate task duration
POST   /api/v1/ai/decision-help         // Decision assistance
POST   /api/v1/ai/morning-briefing      // Generate briefing
```

#### 4.3 Smart Features
- [ ] Natural language task creation ("Remind me to call mom tomorrow at 5pm")
- [ ] Automatic task scheduling based on calendar
- [ ] Smart task prioritization
- [ ] Conflict detection & resolution
- [ ] Daily briefing generation
- [ ] Weekly review summaries

#### 4.4 Frontend Integration
- [ ] Connect Screen 11 (Talk to Dalls) to AI chat API
- [ ] Implement Screen 12 (Voice Capture) with speech-to-text
- [ ] Add Screen 15 (Replan Proposal) with AI suggestions
- [ ] Integrate AI assistance into task creation
- [ ] Add AI suggestions throughout the app

**Files to create**:
```
backend/src/
├── services/
│   ├── aiService.js
│   ├── openaiClient.js
│   ├── nlpService.js
│   └── schedulingEngine.js
└── prompts/
    ├── dallsPersonality.js
    ├── taskExtraction.js
    └── scheduling.js

DALLS/src/
├── services/
│   └── aiService.js
├── store/
│   └── chatStore.js
└── hooks/
    └── useAI.js
```

---

### **PHASE 5: Planning & Time Management** (Week 6-7)

#### 5.1 Calendar & Scheduling
- [ ] Daily timetable generation
- [ ] Time blocking algorithm
- [ ] Conflict detection
- [ ] Break time calculations
- [ ] Work hours enforcement

#### 5.2 API Endpoints

```javascript
// Planning
GET    /api/v1/plan/today               // Today's timetable
GET    /api/v1/plan/week                // Week view
POST   /api/v1/plan/generate            // Generate plan
POST   /api/v1/plan/optimize            // Optimize schedule
POST   /api/v1/plan/block-time          // Manual time blocking

// Focus Sessions
POST   /api/v1/focus/start              // Start focus session
PATCH  /api/v1/focus/:id/complete       // Complete session
PATCH  /api/v1/focus/:id/interrupt      // Interrupt session
GET    /api/v1/focus/history            // Session history
GET    /api/v1/focus/stats              // Focus statistics
```

#### 5.3 Frontend Integration
- [ ] Screen 14: Plan Timetable (interactive calendar)
- [ ] Screen 21: Focus Session (Pomodoro timer)
- [ ] Screen 15: Replan Proposal (AI scheduling)
- [ ] Add drag-and-drop time blocking
- [ ] Implement calendar views (day/week)

---

### **PHASE 6: Habits, Goals & Tracking** (Week 7-8)

#### 6.1 API Endpoints

```javascript
// Goals
GET    /api/v1/goals
POST   /api/v1/goals
PUT    /api/v1/goals/:id
DELETE /api/v1/goals/:id
PATCH  /api/v1/goals/:id/progress

// Habits
GET    /api/v1/habits
POST   /api/v1/habits
PUT    /api/v1/habits/:id
DELETE /api/v1/habits/:id
POST   /api/v1/habits/:id/log           // Log habit completion
GET    /api/v1/habits/:id/stats         // Streak & stats

// Daily Logs
GET    /api/v1/logs/daily/:date
POST   /api/v1/logs/morning
POST   /api/v1/logs/evening
GET    /api/v1/logs/history

// Insights & Analytics
GET    /api/v1/insights/dashboard
GET    /api/v1/insights/productivity
GET    /api/v1/insights/habits
GET    /api/v1/insights/focus
```

#### 6.2 Frontend Integration
- [ ] Screen 20: Study Tracker
- [ ] Screen 22: Morning/Evening Routine
- [ ] Screen 34: Goals
- [ ] Screen 39: Habits
- [ ] Screen 41: Insights & Analytics
- [ ] Add charts and visualizations (Chart.js / Recharts)

---

### **PHASE 7: Advanced Features** (Week 8-9)

#### 7.1 Real-time Features
- [ ] WebSocket setup (Socket.io)
- [ ] Real-time task updates
- [ ] Live collaboration (future feature)
- [ ] Presence indicators

#### 7.2 Notifications System
- [ ] Push notifications (Firebase Cloud Messaging)
- [ ] In-app notifications
- [ ] Email notifications
- [ ] Smart reminders
- [ ] Notification preferences

#### 7.3 Additional Features
- [ ] Screen 17: Decision Challenge
- [ ] Screen 18: Decisions & Ideas
- [ ] Screen 23: Overwhelm/Exam Mode
- [ ] Screen 32: Promises & Waiting
- [ ] Screen 42: Work Helpers
- [ ] Screen 43: Decision Review
- [ ] Screen 44: Widgets
- [ ] Screen 45: Celebration (achievements)

#### 7.4 API Endpoints

```javascript
// Notifications
GET    /api/v1/notifications
PATCH  /api/v1/notifications/:id/read
DELETE /api/v1/notifications/:id
POST   /api/v1/notifications/register-device

// Decisions & Ideas
GET    /api/v1/decisions
POST   /api/v1/decisions
PUT    /api/v1/decisions/:id
POST   /api/v1/decisions/:id/decide

GET    /api/v1/ideas
POST   /api/v1/ideas
PUT    /api/v1/ideas/:id
```

---

### **PHASE 8: Mobile Build & Optimization** (Week 9-10)

#### 8.1 Capacitor Integration
- [ ] Configure all Capacitor plugins
- [ ] Implement native features:
  - Camera (avatar upload)
  - Local notifications
  - Haptic feedback
  - Status bar styling
  - Splash screen
  - Biometric authentication (optional)
  - Share functionality

#### 8.2 Offline Support
- [ ] Service Worker setup
- [ ] IndexedDB for offline data
- [ ] Background sync
- [ ] Conflict resolution
- [ ] Offline indicator

#### 8.3 Performance Optimization
- [ ] Code splitting
- [ ] Lazy loading screens
- [ ] Image optimization
- [ ] Bundle size optimization
- [ ] React Query for caching
- [ ] Virtual scrolling for long lists

**Additional packages needed**:
```json
{
  "@tanstack/react-query": "^5.0.0",
  "@capacitor/camera": "^6.0.0",
  "@capacitor/haptics": "^6.0.0",
  "@capacitor/local-notifications": "^6.0.0",
  "@capacitor/share": "^6.0.0",
  "dexie": "^4.0.0",
  "workbox-webpack-plugin": "^7.0.0"
}
```

---

### **PHASE 9: Testing** (Week 10-11)

#### 9.1 Backend Testing
- [ ] Unit tests (Jest)
- [ ] Integration tests (Supertest)
- [ ] API endpoint tests
- [ ] Database tests
- [ ] Test coverage > 80%

#### 9.2 Frontend Testing
- [ ] Component tests (React Testing Library)
- [ ] Integration tests
- [ ] E2E tests (Playwright/Cypress)
- [ ] Accessibility tests
- [ ] Visual regression tests

#### 9.3 Mobile Testing
- [ ] Android device testing
- [ ] Different screen sizes
- [ ] Performance testing
- [ ] Battery usage testing
- [ ] Network conditions testing

---

### **PHASE 10: Deployment & DevOps** (Week 11-12)

#### 10.1 Backend Deployment
- [ ] Choose hosting (AWS, Heroku, Railway, DigitalOcean)
- [ ] Setup Docker containers
- [ ] Configure CI/CD pipeline (GitHub Actions)
- [ ] Environment management
- [ ] Database hosting (AWS RDS, Supabase, Railway)
- [ ] Redis hosting
- [ ] File storage (S3, Cloudinary)
- [ ] Domain & SSL setup

#### 10.2 Monitoring & Logging
- [ ] Error tracking (Sentry)
- [ ] Performance monitoring (New Relic)
- [ ] Log aggregation (LogDNA, Papertrail)
- [ ] Uptime monitoring
- [ ] Analytics (Mixpanel, Amplitude)

#### 10.3 Mobile Deployment
- [ ] Google Play Store setup
- [ ] App signing
- [ ] Store listing preparation
- [ ] Beta testing (Google Play Beta)
- [ ] Release build generation
- [ ] OTA updates setup (CodePush)

---

## 📦 Technology Stack (Final)

### **Frontend**
- React 19
- Capacitor 7 (mobile)
- Tailwind CSS
- Zustand (state management)
- React Query (data fetching & caching)
- React Hook Form (forms)
- Zod (validation)
- Axios (HTTP client)
- Chart.js or Recharts (analytics)
- date-fns (date handling)

### **Backend**
- Node.js 20+
- Express.js
- Prisma ORM
- PostgreSQL 15+
- Redis 7+
- JWT for auth
- Socket.io (real-time)
- OpenAI API (AI features)
- Bull (job queue)
- Winston (logging)

### **DevOps & Tools**
- Docker & Docker Compose
- GitHub Actions (CI/CD)
- Sentry (error tracking)
- Cloudinary (image storage)
- Firebase Cloud Messaging (push notifications)
- Vercel/Railway (hosting options)

---

## 🗂️ Final Directory Structure

```
DALLS-Project/
├── backend/                          # Node.js backend
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   │   ├── authService.js
│   │   │   ├── taskService.js
│   │   │   ├── aiService.js
│   │   │   ├── emailService.js
│   │   │   └── schedulingEngine.js
│   │   ├── utils/
│   │   ├── jobs/                     # Background jobs
│   │   ├── websockets/               # Socket.io handlers
│   │   ├── app.js
│   │   └── server.js
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── migrations/
│   │   └── seed.js
│   ├── tests/
│   ├── .env.example
│   ├── Dockerfile
│   ├── package.json
│   └── README.md
│
├── DALLS/                            # Frontend (existing)
│   ├── src/
│   │   ├── screens/                  # 45 screens (existing)
│   │   ├── components/               # UI components (existing)
│   │   ├── context/                  # Context (existing)
│   │   ├── services/                 # NEW: API services
│   │   │   ├── api.js
│   │   │   ├── authService.js
│   │   │   ├── taskService.js
│   │   │   ├── aiService.js
│   │   │   └── storageService.js
│   │   ├── store/                    # NEW: Zustand stores
│   │   │   ├── authStore.js
│   │   │   ├── taskStore.js
│   │   │   ├── userStore.js
│   │   │   └── chatStore.js
│   │   ├── hooks/                    # NEW: Custom hooks
│   │   │   ├── useAuth.js
│   │   │   ├── useTasks.js
│   │   │   ├── useAI.js
│   │   │   └── useApi.js
│   │   ├── utils/                    # NEW: Utilities
│   │   │   ├── validators.js
│   │   │   ├── dateHelpers.js
│   │   │   └── errorHandler.js
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── android/                      # Capacitor Android
│   ├── capacitor.config.json
│   ├── package.json
│   └── vite.config.js
│
├── docker-compose.yml                # Local dev environment
├── .github/
│   └── workflows/
│       ├── backend-ci.yml
│       └── frontend-ci.yml
└── README.md                         # Project overview
```

---

## 📊 Estimated Timeline & Resources

### **Timeline**: 12 weeks (3 months)

| Phase | Duration | Effort |
|-------|----------|--------|
| Phase 1: Backend Foundation | 2 weeks | 60-80 hours |
| Phase 2: Authentication | 1 week | 30-40 hours |
| Phase 3: Task Management | 2 weeks | 60-80 hours |
| Phase 4: AI Integration | 1 week | 40-50 hours |
| Phase 5: Planning System | 1 week | 30-40 hours |
| Phase 6: Habits & Goals | 1 week | 30-40 hours |
| Phase 7: Advanced Features | 1 week | 40-50 hours |
| Phase 8: Mobile Optimization | 1 week | 30-40 hours |
| Phase 9: Testing | 1 week | 40-50 hours |
| Phase 10: Deployment | 1 week | 30-40 hours |

**Total Estimated Effort**: 390-500 hours

### **Team Recommendation**:
- 1 Full-stack Developer (can handle both frontend/backend)
- OR 1 Backend Developer + 1 Frontend Developer (faster)
- 1 AI/ML Engineer (for Phase 4, can be consultant)
- 1 Mobile Developer / QA (for Phase 8-9)

### **Solo Developer Timeline**: 4-6 months part-time (20-30 hrs/week)

---

## 💰 Cost Estimates

### **Development Costs** (if outsourcing):
- Full-stack Developer: $50-150/hr × 400 hrs = $20,000 - $60,000
- OR Team approach (faster): $30,000 - $80,000

### **Infrastructure Costs** (monthly):
- **Starter** (MVP): $20-50/month
  - Railway/Render: $10-20
  - PostgreSQL: $5-10 (Supabase free tier / Railway)
  - Redis: $5 (Upstash free tier)
  - File Storage: $5 (Cloudinary free tier)
  - OpenAI API: $10-20 (depends on usage)

- **Growth** (1000 users): $100-200/month
  - Backend hosting: $30-50
  - Database: $25-50
  - Redis: $10-20
  - Storage: $15-30
  - OpenAI API: $50-100
  - Monitoring: $10-20

- **Scale** (10,000+ users): $500-1000/month
  - AWS/GCP infrastructure
  - CDN costs
  - Higher API usage

### **Third-party Services**:
- OpenAI API: Pay-as-you-go (~$0.002 per 1K tokens)
- Sentry: Free tier / $26/month
- Google Play Store: $25 one-time
- Domain: $10-15/year

---

## 🎯 MVP Feature Priority

### **Must Have** (Launch v1.0):
✅ Authentication & user profiles  
✅ Task CRUD (create, read, update, delete)  
✅ Today view & task scheduling  
✅ Basic AI chat (task extraction)  
✅ Areas & projects  
✅ Focus timer  
✅ Mobile app (Android)  

### **Should Have** (Launch v1.1):
✅ Smart scheduling / replan  
✅ Habits tracking  
✅ Goals management  
✅ Daily reviews  
✅ Notifications  
✅ Insights & analytics  

### **Nice to Have** (Future):
⚪ Decisions & ideas modules  
⚪ Advanced AI features  
⚪ Collaboration/sharing  
⚪ iOS app  
⚪ Web app  
⚪ Integrations (Calendar, Notion, etc.)  

---

## 🚀 Getting Started (Next Steps)

### **Immediate Actions**:

1. **Setup Backend Project** (Day 1)
   ```bash
   mkdir backend
   cd backend
   npm init -y
   npm install express prisma @prisma/client bcrypt jsonwebtoken
   npm install -D nodemon
   ```

2. **Initialize Database** (Day 1-2)
   ```bash
   npx prisma init
   # Edit schema.prisma with tables above
   npx prisma migrate dev --name init
   ```

3. **Setup Frontend Services** (Day 2-3)
   ```bash
   cd ../DALLS
   npm install zustand @tanstack/react-query axios zod react-hook-form
   ```

4. **Create Docker Dev Environment** (Day 3)
   ```yaml
   # docker-compose.yml in root
   version: '3.8'
   services:
     postgres:
       image: postgres:15
       environment:
         POSTGRES_DB: dalls
         POSTGRES_USER: admin
         POSTGRES_PASSWORD: password
       ports:
         - "5432:5432"
     redis:
       image: redis:7
       ports:
         - "6379:6379"
   ```

5. **Start Development**
   - Week 1: Backend auth endpoints
   - Week 2: Tasks API
   - Week 3: Connect frontend to backend
   - Week 4: AI integration

---

## 📚 Documentation Requirements

### **To Create**:
- [ ] API Documentation (Swagger/OpenAPI)
- [ ] Database Schema Documentation
- [ ] Frontend Component Documentation (Storybook)
- [ ] Deployment Guide
- [ ] User Guide
- [ ] Developer Onboarding Guide

---

## ✅ Success Metrics

### **Technical Metrics**:
- [ ] API response time < 200ms (p95)
- [ ] Frontend load time < 2s
- [ ] Test coverage > 80%
- [ ] Zero critical security vulnerabilities
- [ ] Mobile app size < 50MB

### **Business Metrics**:
- [ ] User onboarding completion rate > 70%
- [ ] Daily active usage > 60%
- [ ] Task completion rate > 50%
- [ ] AI chat engagement > 30%
- [ ] 7-day retention > 40%

---

## 🔐 Security Considerations

- [ ] Input validation & sanitization
- [ ] SQL injection prevention (Prisma parameterized queries)
- [ ] XSS protection
- [ ] CSRF protection
- [ ] Rate limiting
- [ ] Secure password storage (bcrypt)
- [ ] JWT token security (httpOnly cookies)
- [ ] API key management
- [ ] Data encryption at rest
- [ ] HTTPS everywhere
- [ ] Regular security audits

---

## 📞 Support & Maintenance Plan

### **Post-launch**:
- Bug fixes & hotfixes
- Performance monitoring
- User feedback collection
- Feature iterations
- Regular updates (bi-weekly)
- Security patches
- Backup strategy
- Disaster recovery plan

---

**Document Version**: 1.0  
**Last Updated**: 2025  
**Author**: DALLS Development Team  
**Status**: Ready for Implementation

