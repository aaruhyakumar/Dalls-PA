# DALLS API Specification v1.0

Base URL: `https://api.dalls.app/api/v1` (production)  
Local Dev: `http://localhost:5050/api/v1`

---

## 📋 Table of Contents

1. [Authentication](#authentication)
2. [Users & Profile](#users--profile)
3. [Tasks](#tasks)
4. [Areas & Projects](#areas--projects)
5. [Goals](#goals)
6. [Habits](#habits)
7. [Focus Sessions](#focus-sessions)
8. [Daily Logs](#daily-logs)
9. [AI Assistant](#ai-assistant)
10. [Notifications](#notifications)
11. [Decisions & Ideas](#decisions--ideas)
12. [Analytics & Insights](#analytics--insights)

---

## 🔐 Authentication

All endpoints except auth routes require a JWT token in the Authorization header:
```
Authorization: Bearer <your-jwt-token>
```

### Register New User

```http
POST /auth/register
```

**Request Body:**
```json
{
  "email": "user@example.com",
  "username": "johndoe",
  "password": "SecurePass123!",
  "fullName": "John Doe",
  "timezone": "America/New_York"
}
```

**Response:** `201 Created`
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com",
      "username": "johndoe",
      "fullName": "John Doe",
      "emailVerified": false,
      "createdAt": "2025-01-15T10:00:00Z"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

### Login

```http
POST /auth/login
```

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123!"
}
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com",
      "username": "johndoe",
      "fullName": "John Doe",
      "avatarUrl": "https://cdn.dalls.app/avatars/uuid.jpg"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "refresh_token_here"
  }
}
```

### Logout

```http
POST /auth/logout
```

**Headers:**
```
Authorization: Bearer <token>
```

**Response:** `200 OK`
```json
{
  "success": true,
  "message": "Logged out successfully"
}
```

### Refresh Token

```http
POST /auth/refresh-token
```

**Request Body:**
```json
{
  "refreshToken": "refresh_token_here"
}
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "token": "new_jwt_token",
    "refreshToken": "new_refresh_token"
  }
}
```

### Verify Email

```http
POST /auth/verify-email
```

**Request Body:**
```json
{
  "code": "123456"
}
```

**Response:** `200 OK`

### Forgot Password

```http
POST /auth/forgot-password
```

**Request Body:**
```json
{
  "email": "user@example.com"
}
```

**Response:** `200 OK`
```json
{
  "success": true,
  "message": "Password reset email sent"
}
```

### Reset Password

```http
POST /auth/reset-password
```

**Request Body:**
```json
{
  "token": "reset_token_from_email",
  "newPassword": "NewSecurePass123!"
}
```

**Response:** `200 OK`

---

## 👤 Users & Profile

### Get Current User

```http
GET /auth/me
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com",
      "username": "johndoe",
      "fullName": "John Doe",
      "avatarUrl": "https://cdn.dalls.app/avatars/uuid.jpg",
      "timezone": "America/New_York",
      "emailVerified": true,
      "createdAt": "2025-01-01T00:00:00Z",
      "lastLoginAt": "2025-01-15T10:00:00Z"
    },
    "profile": {
      "dallsTone": 2,
      "theme": "dark",
      "focusDuration": 1500,
      "dailyGoalTasks": 3,
      "workHoursStart": "09:00:00",
      "workHoursEnd": "17:00:00",
      "notificationEnabled": true,
      "soundEnabled": true
    }
  }
}
```

### Update Profile

```http
PUT /users/profile
```

**Request Body:**
```json
{
  "fullName": "John Updated Doe",
  "timezone": "America/Los_Angeles"
}
```

**Response:** `200 OK`

### Update Settings

```http
PATCH /users/settings
```

**Request Body:**
```json
{
  "dallsTone": 3,
  "theme": "light",
  "focusDuration": 2700,
  "dailyGoalTasks": 5,
  "notificationEnabled": false
}
```

**Response:** `200 OK`

### Upload Avatar

```http
PUT /users/avatar
```

**Content-Type:** `multipart/form-data`

**Request Body:**
```
avatar: <file>
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "avatarUrl": "https://cdn.dalls.app/avatars/uuid.jpg"
  }
}
```

### Get User Stats

```http
GET /users/stats
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "totalTasksCompleted": 245,
    "currentStreakDays": 6,
    "bestStreakDays": 21,
    "totalFocusMinutes": 1250,
    "tasksCompletedToday": 2,
    "tasksCompletedThisWeek": 15
  }
}
```

---

## ✅ Tasks

### List Tasks

```http
GET /tasks
```

**Query Parameters:**
- `status` - Filter by status: `inbox`, `today`, `scheduled`, `in_progress`, `done`, `snoozed`
- `date` - Filter by scheduled date: `YYYY-MM-DD`
- `areaId` - Filter by area
- `projectId` - Filter by project
- `priority` - Filter by priority: `low`, `medium`, `high`, `urgent`
- `limit` - Number of results (default: 50)
- `offset` - Pagination offset (default: 0)
- `sort` - Sort field: `scheduledDate`, `priority`, `createdAt`, `sortOrder`
- `order` - Sort order: `asc`, `desc`

**Example:**
```http
GET /tasks?status=today&sort=priority&order=desc
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "tasks": [
      {
        "id": "uuid",
        "title": "Submit lab record",
        "description": "Complete and submit the physics lab report",
        "scheduledDate": "2025-01-15",
        "scheduledTime": "18:00:00",
        "durationMinutes": 60,
        "deadline": "2025-01-15T18:00:00Z",
        "priority": "high",
        "status": "today",
        "areaId": "uuid",
        "projectId": null,
        "area": {
          "id": "uuid",
          "name": "College",
          "color": "lilac"
        },
        "isRecurring": false,
        "completedAt": null,
        "snoozedUntil": null,
        "snoozeCount": 0,
        "skipCount": 0,
        "sortOrder": 0,
        "createdAt": "2025-01-10T09:00:00Z",
        "updatedAt": "2025-01-15T08:00:00Z"
      }
    ],
    "pagination": {
      "total": 50,
      "limit": 50,
      "offset": 0,
      "hasMore": false
    }
  }
}
```

### Get Today's Tasks

```http
GET /tasks/today
```

**Response:** Same as List Tasks, filtered for today

### Get Single Task

```http
GET /tasks/:id
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "task": {
      "id": "uuid",
      "title": "Submit lab record",
      "description": "Complete and submit the physics lab report",
      "scheduledDate": "2025-01-15",
      "scheduledTime": "18:00:00",
      "durationMinutes": 60,
      "deadline": "2025-01-15T18:00:00Z",
      "priority": "high",
      "status": "today",
      "area": { "id": "uuid", "name": "College", "color": "lilac" },
      "project": null,
      "subtasks": [
        { "id": "uuid", "title": "Gather data", "completed": true },
        { "id": "uuid", "title": "Write report", "completed": false }
      ],
      "dependencies": [],
      "isRecurring": false,
      "recurrencePattern": null,
      "completedAt": null,
      "createdAt": "2025-01-10T09:00:00Z",
      "updatedAt": "2025-01-15T08:00:00Z"
    }
  }
}
```

### Create Task

```http
POST /tasks
```

**Request Body:**
```json
{
  "title": "Call sponsor",
  "description": "Discuss Q1 budget and deliverables",
  "scheduledDate": "2025-01-16",
  "scheduledTime": "16:00",
  "durationMinutes": 30,
  "deadline": "2025-01-16T16:00:00Z",
  "priority": "medium",
  "areaId": "uuid",
  "projectId": "uuid",
  "isRecurring": false,
  "recurrencePattern": null
}
```

**Response:** `201 Created`
```json
{
  "success": true,
  "data": {
    "task": { /* task object */ }
  }
}
```

### Update Task

```http
PUT /tasks/:id
```

**Request Body:** (all fields optional)
```json
{
  "title": "Updated title",
  "description": "Updated description",
  "scheduledDate": "2025-01-17",
  "scheduledTime": "10:00",
  "priority": "high",
  "status": "scheduled"
}
```

**Response:** `200 OK`

### Delete Task

```http
DELETE /tasks/:id
```

**Response:** `200 OK`
```json
{
  "success": true,
  "message": "Task deleted successfully"
}
```

### Complete Task

```http
PATCH /tasks/:id/complete
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "task": {
      "id": "uuid",
      "status": "done",
      "completedAt": "2025-01-15T14:30:00Z"
    }
  }
}
```

### Snooze Task

```http
PATCH /tasks/:id/snooze
```

**Request Body:**
```json
{
  "snoozedUntil": "2025-01-16T09:00:00Z"
}
```

**Response:** `200 OK`

### Skip Task

```http
PATCH /tasks/:id/skip
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "task": {
      "id": "uuid",
      "status": "skipped",
      "skipCount": 1
    }
  }
}
```

### Add Subtask

```http
POST /tasks/:id/subtasks
```

**Request Body:**
```json
{
  "title": "Subtask title"
}
```

**Response:** `201 Created`

### Reorder Tasks

```http
POST /tasks/reorder
```

**Request Body:**
```json
{
  "taskIds": ["uuid1", "uuid2", "uuid3"]
}
```

**Response:** `200 OK`

### Batch Operations

```http
POST /tasks/batch
```

**Request Body:**
```json
{
  "action": "complete",
  "taskIds": ["uuid1", "uuid2", "uuid3"]
}
```

**Actions:** `complete`, `delete`, `snooze`, `skip`, `move_to_inbox`, `move_to_today`

**Response:** `200 OK`

---

## 📂 Areas & Projects

### List Areas

```http
GET /areas
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "areas": [
      {
        "id": "uuid",
        "name": "College",
        "color": "lilac",
        "icon": "school",
        "isActive": true,
        "sortOrder": 0,
        "taskCount": 12,
        "createdAt": "2025-01-01T00:00:00Z"
      },
      {
        "id": "uuid",
        "name": "Startups",
        "color": "yellow",
        "icon": "rocket_launch",
        "isActive": true,
        "sortOrder": 1,
        "taskCount": 8,
        "createdAt": "2025-01-01T00:00:00Z"
      }
    ]
  }
}
```

### Create Area

```http
POST /areas
```

**Request Body:**
```json
{
  "name": "Health & Fitness",
  "color": "green",
  "icon": "fitness_center"
}
```

**Response:** `201 Created`

### Update Area

```http
PUT /areas/:id
```

**Request Body:**
```json
{
  "name": "Personal Health",
  "color": "sky",
  "isActive": true
}
```

**Response:** `200 OK`

### Delete Area

```http
DELETE /areas/:id
```

**Response:** `200 OK`

### List Projects

```http
GET /projects
```

**Query Parameters:**
- `areaId` - Filter by area
- `status` - Filter by status: `active`, `on_hold`, `completed`, `archived`

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "projects": [
      {
        "id": "uuid",
        "name": "Mobile App Development",
        "description": "Build the DALLS mobile app",
        "status": "active",
        "areaId": "uuid",
        "area": {
          "id": "uuid",
          "name": "Startups",
          "color": "yellow"
        },
        "deadline": "2025-06-30",
        "taskCount": 24,
        "completedTaskCount": 8,
        "progress": 33,
        "createdAt": "2025-01-01T00:00:00Z"
      }
    ]
  }
}
```

### Create Project

```http
POST /projects
```

**Request Body:**
```json
{
  "name": "Project Name",
  "description": "Project description",
  "areaId": "uuid",
  "deadline": "2025-12-31",
  "color": "violet"
}
```

**Response:** `201 Created`

### Get Project Tasks

```http
GET /projects/:id/tasks
```

**Response:** Same structure as List Tasks

---

## 🎯 Goals

### List Goals

```http
GET /goals
```

**Query Parameters:**
- `status` - `active`, `completed`, `abandoned`
- `areaId` - Filter by area

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "goals": [
      {
        "id": "uuid",
        "title": "Complete 100 LeetCode problems",
        "description": "Prepare for tech interviews",
        "goalType": "outcome",
        "targetDate": "2025-06-30",
        "status": "active",
        "progressCurrent": 35,
        "progressTarget": 100,
        "progressPercentage": 35,
        "areaId": "uuid",
        "area": {
          "name": "College",
          "color": "lilac"
        },
        "createdAt": "2025-01-01T00:00:00Z",
        "updatedAt": "2025-01-15T10:00:00Z"
      }
    ]
  }
}
```

### Create Goal

```http
POST /goals
```

**Request Body:**
```json
{
  "title": "Goal title",
  "description": "Goal description",
  "goalType": "outcome",
  "targetDate": "2025-12-31",
  "progressTarget": 100,
  "areaId": "uuid"
}
```

**Goal Types:** `outcome`, `habit`, `milestone`

**Response:** `201 Created`

### Update Goal Progress

```http
PATCH /goals/:id/progress
```

**Request Body:**
```json
{
  "progressCurrent": 40
}
```

**Response:** `200 OK`

---

## 🔥 Habits

### List Habits

```http
GET /habits
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "habits": [
      {
        "id": "uuid",
        "name": "Morning meditation",
        "description": "10 minutes of mindfulness",
        "frequency": "daily",
        "frequencyConfig": {
          "days": [1, 2, 3, 4, 5, 6, 7],
          "times": ["morning"]
        },
        "streakCurrent": 12,
        "streakBest": 21,
        "isActive": true,
        "completionRate": 85.7,
        "createdAt": "2024-12-01T00:00:00Z"
      }
    ]
  }
}
```

### Create Habit

```http
POST /habits
```

**Request Body:**
```json
{
  "name": "Evening walk",
  "description": "30-minute walk after dinner",
  "frequency": "daily",
  "frequencyConfig": {
    "days": [1, 2, 3, 4, 5],
    "times": ["evening"]
  }
}
```

**Response:** `201 Created`

### Log Habit Completion

```http
POST /habits/:id/log
```

**Request Body:**
```json
{
  "completedAt": "2025-01-15T18:30:00Z",
  "note": "Felt great today!"
}
```

**Response:** `201 Created`
```json
{
  "success": true,
  "data": {
    "log": {
      "id": "uuid",
      "habitId": "uuid",
      "completedAt": "2025-01-15T18:30:00Z",
      "note": "Felt great today!"
    },
    "updatedStreak": 13
  }
}
```

### Get Habit Stats

```http
GET /habits/:id/stats
```

**Query Parameters:**
- `period` - `week`, `month`, `year`, `all`

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "habitId": "uuid",
    "streakCurrent": 12,
    "streakBest": 21,
    "totalCompletions": 85,
    "completionRate": 85.7,
    "recentLogs": [
      {
        "date": "2025-01-15",
        "completed": true,
        "note": "Felt great today!"
      }
    ]
  }
}
```

---

## ⏱️ Focus Sessions

### Start Focus Session

```http
POST /focus/start
```

**Request Body:**
```json
{
  "taskId": "uuid",
  "durationSeconds": 1500
}
```

**Response:** `201 Created`
```json
{
  "success": true,
  "data": {
    "session": {
      "id": "uuid",
      "taskId": "uuid",
      "startedAt": "2025-01-15T14:00:00Z",
      "durationSeconds": 1500,
      "completed": false
    }
  }
}
```

### Complete Focus Session

```http
PATCH /focus/:id/complete
```

**Request Body:**
```json
{
  "note": "Great session, got a lot done!"
}
```

**Response:** `200 OK`

### Interrupt Focus Session

```http
PATCH /focus/:id/interrupt
```

**Request Body:**
```json
{
  "reason": "Emergency phone call"
}
```

**Response:** `200 OK`

### Get Focus History

```http
GET /focus/history
```

**Query Parameters:**
- `startDate` - `YYYY-MM-DD`
- `endDate` - `YYYY-MM-DD`
- `limit` - Number of results

**Response:** `200 OK`

### Get Focus Stats

```http
GET /focus/stats
```

**Query Parameters:**
- `period` - `today`, `week`, `month`, `year`

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "totalSessions": 45,
    "totalMinutes": 1125,
    "completedSessions": 42,
    "interruptedSessions": 3,
    "averageSessionLength": 25,
    "longestStreak": 8,
    "currentStreak": 3,
    "mostProductiveTime": "14:00-16:00",
    "dailyBreakdown": [
      { "date": "2025-01-15", "sessions": 3, "minutes": 75 }
    ]
  }
}
```

---

## 📝 Daily Logs

### Get Daily Log

```http
GET /logs/daily/:date
```

**Example:**
```http
GET /logs/daily/2025-01-15
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "log": {
      "id": "uuid",
      "logDate": "2025-01-15",
      "logType": "evening",
      "mood": 4,
      "energyLevel": 3,
      "productivityRating": 5,
      "notes": "Very productive day!",
      "gratitude": "Grateful for my supportive team",
      "wins": [
        { "text": "Completed 5 high-priority tasks" },
        { "text": "Had a great workout" }
      ],
      "challenges": [
        { "text": "Meeting ran over time" }
      ],
      "tomorrowFocus": "Start the new project, review design docs",
      "createdAt": "2025-01-15T20:00:00Z"
    }
  }
}
```

### Create Morning Log

```http
POST /logs/morning
```

**Request Body:**
```json
{
  "logDate": "2025-01-16",
  "mood": 4,
  "energyLevel": 5,
  "notes": "Feeling energized and ready!",
  "todayFocus": "Complete project milestone, review PRs"
}
```

**Response:** `201 Created`

### Create Evening Log

```http
POST /logs/evening
```

**Request Body:**
```json
{
  "logDate": "2025-01-15",
  "mood": 4,
  "energyLevel": 3,
  "productivityRating": 5,
  "notes": "Great day overall",
  "gratitude": "Grateful for coffee",
  "wins": [
    { "text": "Shipped new feature" }
  ],
  "challenges": [
    { "text": "Tough debugging session" }
  ],
  "tomorrowFocus": "Continue with backend integration"
}
```

**Response:** `201 Created`

### Get Log History

```http
GET /logs/history
```

**Query Parameters:**
- `startDate` - `YYYY-MM-DD`
- `endDate` - `YYYY-MM-DD`
- `type` - `morning`, `evening`, `review`

**Response:** `200 OK`

---

## 🤖 AI Assistant

### Chat with Dalls

```http
POST /ai/chat
```

**Request Body:**
```json
{
  "message": "Add a task to call mom tomorrow at 5pm",
  "sessionId": "uuid",
  "history": [
    { "role": "user", "content": "Hi Dalls" },
    { "role": "assistant", "content": "Hello! How can I help you today?" }
  ]
}
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "reply": "I've added 'Call mom' to your tasks for tomorrow at 5:00 PM. Would you like me to set a reminder?",
    "intent": "task_creation",
    "metadata": {
      "suggestedTasks": [
        {
          "title": "Call mom",
          "scheduledDate": "2025-01-16",
          "scheduledTime": "17:00",
          "priority": "medium"
        }
      ]
    }
  }
}
```

### Voice to Text

```http
POST /ai/voice-to-text
```

**Content-Type:** `multipart/form-data`

**Request Body:**
```
audio: <audio file (mp3, wav, m4a)>
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "text": "Add a task to submit my assignment by Friday",
    "confidence": 0.95
  }
}
```

### Extract Task from Text

```http
POST /ai/extract-task
```

**Request Body:**
```json
{
  "text": "Remind me to review the quarterly report next Monday at 10am, it's urgent"
}
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "task": {
      "title": "Review quarterly report",
      "scheduledDate": "2025-01-20",
      "scheduledTime": "10:00",
      "priority": "urgent",
      "description": null
    }
  }
}
```

### Get AI Suggestions

```http
POST /ai/suggest-tasks
```

**Request Body:**
```json
{
  "context": "I have an exam next week and need to prepare",
  "areaId": "uuid"
}
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "suggestions": [
      {
        "title": "Review lecture notes from weeks 1-5",
        "durationMinutes": 120,
        "priority": "high"
      },
      {
        "title": "Practice past exam papers",
        "durationMinutes": 90,
        "priority": "high"
      },
      {
        "title": "Create summary notes",
        "durationMinutes": 60,
        "priority": "medium"
      }
    ]
  }
}
```

### Replan Day

```http
POST /ai/replan-day
```

**Request Body:**
```json
{
  "date": "2025-01-16",
  "reason": "Emergency meeting added at 2pm",
  "constraints": {
    "unavailableSlots": [
      { "start": "14:00", "end": "15:30" }
    ],
    "mustComplete": ["uuid1", "uuid2"]
  }
}
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "proposal": {
      "originalSchedule": [ /* tasks */ ],
      "newSchedule": [
        {
          "taskId": "uuid1",
          "title": "Submit lab record",
          "originalTime": "14:00",
          "newTime": "16:00",
          "reason": "Moved to accommodate meeting"
        }
      ],
      "conflicts": [],
      "explanation": "I've rescheduled your tasks to work around your 2pm meeting. All high-priority tasks are still scheduled for today."
    }
  }
}
```

### Estimate Task Duration

```http
POST /ai/estimate-duration
```

**Request Body:**
```json
{
  "title": "Write blog post about React hooks",
  "description": "Cover useState, useEffect, and custom hooks with examples"
}
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "estimatedMinutes": 120,
    "confidence": 0.85,
    "breakdown": [
      { "activity": "Research and outline", "minutes": 30 },
      { "activity": "Writing content", "minutes": 60 },
      { "activity": "Code examples", "minutes": 20 },
      { "activity": "Editing and review", "minutes": 10 }
    ]
  }
}
```

### Decision Help

```http
POST /ai/decision-help
```

**Request Body:**
```json
{
  "decision": "Should I take the internship at Company A or Company B?",
  "options": [
    {
      "name": "Company A",
      "pros": ["Better salary", "Closer to home"],
      "cons": ["Less exciting work", "Smaller team"]
    },
    {
      "name": "Company B",
      "pros": ["Cutting-edge tech", "Great mentorship"],
      "cons": ["Lower salary", "Longer commute"]
    }
  ],
  "priorities": ["Learning opportunities", "Work-life balance", "Compensation"]
}
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "analysis": "Based on your priorities...",
    "recommendation": "Company B seems like a better fit because...",
    "questionsToConsider": [
      "What are your long-term career goals?",
      "How important is the commute time to your daily well-being?"
    ]
  }
}
```

### Morning Briefing

```http
GET /ai/morning-briefing
```

**Query Parameters:**
- `date` - `YYYY-MM-DD` (defaults to today)

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "briefing": {
      "greeting": "Good morning! You have 5 tasks scheduled for today.",
      "weather": "Sunny, 72°F - Perfect day!",
      "topPriorities": [
        "Submit lab record (due 6:00 PM)",
        "Call sponsor (4:00 PM)"
      ],
      "schedule": "Your day looks busy with 7 tasks scheduled...",
      "suggestions": [
        "Consider moving your 9pm task to tomorrow, you'll be tired",
        "Take a 10-minute break between your 2pm and 4pm tasks"
      ],
      "motivationalQuote": "The secret of getting ahead is getting started. - Mark Twain"
    }
  }
}
```

### Chat History

```http
GET /ai/chat-history
```

**Query Parameters:**
- `sessionId` - Get specific session
- `limit` - Number of sessions to return

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "sessions": [
      {
        "sessionId": "uuid",
        "startedAt": "2025-01-15T10:00:00Z",
        "lastMessageAt": "2025-01-15T10:15:00Z",
        "messageCount": 8,
        "preview": "Add a task to call mom tomorrow..."
      }
    ]
  }
}
```

---

## 🔔 Notifications

### List Notifications

```http
GET /notifications
```

**Query Parameters:**
- `isRead` - `true`, `false`
- `type` - Notification type
- `limit` - Number of results

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "notifications": [
      {
        "id": "uuid",
        "type": "task_reminder",
        "title": "Task due soon",
        "message": "Submit lab record is due in 1 hour",
        "actionUrl": "/tasks/uuid",
        "isRead": false,
        "scheduledFor": "2025-01-15T17:00:00Z",
        "createdAt": "2025-01-15T16:00:00Z"
      }
    ],
    "unreadCount": 3
  }
}
```

### Mark Notification as Read

```http
PATCH /notifications/:id/read
```

**Response:** `200 OK`

### Delete Notification

```http
DELETE /notifications/:id
```

**Response:** `200 OK`

### Register Device for Push Notifications

```http
POST /notifications/register-device
```

**Request Body:**
```json
{
  "deviceToken": "firebase_device_token_here",
  "platform": "android",
  "deviceInfo": {
    "model": "Pixel 6",
    "osVersion": "Android 13"
  }
}
```

**Response:** `200 OK`

---

## 💡 Decisions & Ideas

### List Decisions

```http
GET /decisions
```

**Query Parameters:**
- `status` - `pending`, `decided`, `deferred`

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "decisions": [
      {
        "id": "uuid",
        "title": "Which internship should I accept?",
        "description": "Comparing two internship offers",
        "options": [
          {
            "id": 1,
            "text": "Company A",
            "pros": ["Better salary"],
            "cons": ["Boring work"]
          }
        ],
        "decisionMade": "Company B",
        "decidedAt": "2025-01-10T15:00:00Z",
        "deadline": "2025-01-20T00:00:00Z",
        "status": "decided",
        "tags": ["career", "internship"],
        "createdAt": "2025-01-05T10:00:00Z"
      }
    ]
  }
}
```

### Create Decision

```http
POST /decisions
```

**Request Body:**
```json
{
  "title": "Decision title",
  "description": "Description",
  "options": [
    {
      "text": "Option 1",
      "pros": ["Pro 1"],
      "cons": ["Con 1"]
    }
  ],
  "deadline": "2025-02-01T00:00:00Z",
  "tags": ["career", "important"]
}
```

**Response:** `201 Created`

### Make Decision

```http
POST /decisions/:id/decide
```

**Request Body:**
```json
{
  "decisionMade": "Company B",
  "reasoning": "Better learning opportunities and growth potential"
}
```

**Response:** `200 OK`

### List Ideas

```http
GET /ideas
```

**Query Parameters:**
- `status` - `captured`, `exploring`, `implemented`, `discarded`
- `category` - Filter by category

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "ideas": [
      {
        "id": "uuid",
        "title": "Mobile app feature: Voice commands",
        "description": "Allow users to interact with Dalls using voice commands",
        "category": "product",
        "status": "exploring",
        "tags": ["voice", "ai", "mobile"],
        "relatedProjectId": "uuid",
        "createdAt": "2025-01-10T12:00:00Z"
      }
    ]
  }
}
```

### Create Idea

```http
POST /ideas
```

**Request Body:**
```json
{
  "title": "Idea title",
  "description": "Idea description",
  "category": "business",
  "tags": ["startup", "innovation"],
  "relatedProjectId": "uuid"
}
```

**Response:** `201 Created`

---

## 📊 Analytics & Insights

### Get Dashboard Insights

```http
GET /insights/dashboard
```

**Query Parameters:**
- `period` - `today`, `week`, `month`, `year`

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "period": "week",
    "summary": {
      "tasksCompleted": 32,
      "tasksCreated": 40,
      "completionRate": 80,
      "focusMinutes": 525,
      "habitsCompleted": 42,
      "currentStreak": 6
    },
    "trends": {
      "productivityTrend": "up",
      "completionRateChange": +5.2,
      "focusTimeChange": +15.3
    },
    "charts": {
      "dailyCompletions": [
        { "date": "2025-01-09", "completed": 4, "created": 5 },
        { "date": "2025-01-10", "completed": 6, "created": 7 }
      ]
    }
  }
}
```

### Get Productivity Insights

```http
GET /insights/productivity
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "mostProductiveTime": "14:00-16:00",
    "mostProductiveDay": "Tuesday",
    "averageTasksPerDay": 4.5,
    "peakProductivityHours": ["14:00", "15:00", "16:00"],
    "recommendations": [
      "Schedule your most important tasks between 2-4pm when you're most productive",
      "Your completion rate drops on Fridays - consider lighter workloads"
    ]
  }
}
```

### Get Habit Insights

```http
GET /insights/habits
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "overallCompletionRate": 78.5,
    "bestPerformingHabit": {
      "name": "Morning meditation",
      "completionRate": 95.2
    },
    "needsAttentionHabit": {
      "name": "Evening exercise",
      "completionRate": 42.3
    },
    "streakSummary": {
      "activeStreaks": 3,
      "longestStreak": 21,
      "totalDaysTracked": 90
    }
  }
}
```

### Get Focus Insights

```http
GET /insights/focus
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "totalFocusTime": 1250,
    "averageSessionLength": 24.5,
    "completionRate": 93.3,
    "interruptionRate": 6.7,
    "bestFocusTime": "Morning (9am-12pm)",
    "focusTrend": "improving",
    "weeklyComparison": {
      "thisWeek": 525,
      "lastWeek": 475,
      "change": "+10.5%"
    }
  }
}
```

---

## 📈 Response Format

### Success Response

```json
{
  "success": true,
  "data": { /* response data */ }
}
```

### Error Response

```json
{
  "success": false,
  "error": {
    "code": "INVALID_INPUT",
    "message": "Title is required",
    "details": {
      "field": "title",
      "type": "required"
    }
  }
}
```

### Common Error Codes

- `UNAUTHORIZED` - 401 - Invalid or missing token
- `FORBIDDEN` - 403 - Insufficient permissions
- `NOT_FOUND` - 404 - Resource not found
- `INVALID_INPUT` - 400 - Validation error
- `CONFLICT` - 409 - Resource already exists
- `RATE_LIMIT_EXCEEDED` - 429 - Too many requests
- `INTERNAL_ERROR` - 500 - Server error

---

## 🔒 Rate Limits

| Endpoint Category | Limit |
|------------------|-------|
| Authentication | 10 requests / minute |
| Tasks | 100 requests / minute |
| AI Chat | 20 requests / minute |
| General API | 60 requests / minute |

Rate limit headers:
```
X-RateLimit-Limit: 60
X-RateLimit-Remaining: 55
X-RateLimit-Reset: 1642262400
```

---

## 🧪 Testing the API

### Using cURL

```bash
# Register
curl -X POST http://localhost:5050/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","username":"testuser","password":"Test123!","fullName":"Test User"}'

# Login
curl -X POST http://localhost:5050/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test123!"}'

# Get tasks (with token)
curl -X GET http://localhost:5050/api/v1/tasks \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Using Postman

1. Import the Postman collection (coming soon)
2. Set environment variable `baseUrl` to `http://localhost:5050/api/v1`
3. After login, token is automatically saved
4. All subsequent requests use the saved token

---

## 📚 Additional Resources

- **OpenAPI/Swagger Docs**: `/api/v1/docs` (when implemented)
- **WebSocket Events**: See WebSocket documentation
- **Webhooks**: See Webhooks documentation
- **SDK Libraries**: Coming soon (JavaScript, Python)

---

**API Version**: 1.0.0  
**Last Updated**: January 2025  
**Status**: In Development
