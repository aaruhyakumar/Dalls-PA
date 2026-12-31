# DALLS - Your Personal Assistant. Your Advisor.

> An AI-powered personal productivity and task management mobile application

![Status](https://img.shields.io/badge/status-in%20development-yellow)
![Platform](https://img.shields.io/badge/platform-android-green)
![License](https://img.shields.io/badge/license-MIT-blue)

---

## 📱 What is DALLS?

DALLS is a comprehensive mobile application that combines intelligent task management, AI-powered assistance, habit tracking, and smart scheduling to help students and professionals organize their lives and achieve their goals.

### ✨ Key Features

- 🤖 **AI Assistant** - Natural language task creation and voice memos
- ✅ **Smart Task Management** - Intelligent prioritization and scheduling
- 📅 **Daily Planning** - AI-powered timetable generation
- 🎯 **Goals & Projects** - Organize tasks by life areas
- 🔥 **Habits & Routines** - Track daily habits with streak counting
- ⏱️ **Focus Sessions** - Pomodoro timer with productivity tracking
- 📊 **Insights & Analytics** - Understand your productivity patterns
- 🎨 **Beautiful Design** - Material Design with dark/light themes

---

## 🎯 Current Status

### ✅ Completed (Frontend UI)
- 45 fully-designed mobile screens
- Complete navigation system
- Component library
- Dark/light theme system
- Responsive mobile layout
- Capacitor mobile configuration

### 🚧 In Progress
- Backend API with authentication and task, area, project, goal, and habit routes
- Supabase Postgres integration
- AI-provider integration and mobile deployment hardening

---

## 📚 Documentation

Comprehensive documentation is available in the following files:

| Document | Description |
|----------|-------------|
| **[IMPLEMENTATION_PLAN.md](DALLS/IMPLEMENTATION_PLAN.md)** | Complete technical implementation plan with phases, database schema, and architecture |
| **[QUICK_START_GUIDE.md](DALLS/QUICK_START_GUIDE.md)** | Step-by-step guide to build the MVP in 6 weeks |
| **[PROJECT_OVERVIEW.md](DALLS/PROJECT_OVERVIEW.md)** | Product vision, features, roadmap, and business model |
| **[API_SPECIFICATION.md](DALLS/API_SPECIFICATION.md)** | Complete REST API documentation with examples |

---

## 🏗️ Architecture

```
┌─────────────────────────────────────┐
│   MOBILE APP (React + Capacitor)   │
│   • 45 Screens                      │
│   • React Context state             │
│   • Capacitor mobile bridge         │
└──────────────┬──────────────────────┘
               │ REST API
┌──────────────▼──────────────────────┐
│   BACKEND API (Node.js + Express)  │
│   • JWT Authentication              │
│   • Business Logic                  │
│   • Optional Groq/Ollama integration│
└──────────────┬──────────────────────┘
               │
┌──────────────▼──────────────────────┐
│   DATABASE (Supabase Postgres)      │
│   • PostgreSQL                      │
└─────────────────────────────────────┘
```

---

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ ([Download](https://nodejs.org))
- A Supabase project
- Git ([Download](https://git-scm.com))
- Android Studio (for mobile development)

### Installation (Local Development)

```bash
# Setup backend
cd backend
Copy-Item .env.example .env
# Configure Supabase URL/key and JWT_SECRET in backend/.env
npm ci
npm run dev

# Setup frontend (new terminal)
cd ../DALLS
npm ci
npm run dev
```

The app will be available at:
- Frontend: http://localhost:5173
- Backend API: http://localhost:5050

**Detailed instructions:** See [QUICK_START_GUIDE.md](DALLS/QUICK_START_GUIDE.md)

---

## 📱 Mobile Development

### Build Android App

```bash
cd DALLS

# Build web assets
npm run build

# Sync with Capacitor
npm run sync

# Open in Android Studio
npm run open:android
```

Then click **Run** in Android Studio to deploy to device/emulator.

---

## 🗄️ Database Schema

The application uses Supabase Postgres with the following core tables:

- **users** - User accounts and authentication
- **tasks** - Task management with scheduling
- **areas** - Life areas (College, Work, Health, etc.)
- **projects** - Projects within areas
- **goals** - User goals and milestones
- **habits** - Habit tracking
- **focus_sessions** - Pomodoro focus sessions
- **daily_logs** - Morning/evening reviews
- **chat_messages** - AI conversation history
- **notifications** - Push notification queue

**Initial schema reference:** [DALLS_SCHEMA.sql](DALLS_SCHEMA.sql). Review it
against the existing project before applying it.

---

## 🛣️ Development Roadmap

### Phase 1: MVP (Weeks 1-6) 🎯
- ✅ Backend foundation
- ✅ Authentication system
- ✅ Core task CRUD operations
- ✅ Basic AI chat integration
- ✅ Android mobile app

### Phase 2: Enhanced Features (Weeks 7-10)
- Habits tracking
- Goals management
- Smart scheduling
- Daily reviews
- Advanced analytics

### Phase 3: AI & Intelligence (Weeks 11-13)
- Advanced NLP
- Automatic scheduling
- Decision support
- Morning briefings

### Phase 4: Polish & Launch (Weeks 14-16)
- Push notifications
- Offline mode
- Performance optimization
- Beta testing
- Play Store release

**Total Timeline:** 16 weeks (4 months)

---

## 🧰 Technology Stack

### Frontend
- React 19
- Vite (build tool)
- Tailwind CSS
- Capacitor 7 (mobile framework)
- React Context (state management)
- Fetch API (HTTP client)

### Backend
- Node.js 20+
- Express.js
- Supabase Postgres
- Supabase JavaScript client
- Groq or local Ollama (optional AI provider)

### DevOps
- GitHub Actions (CI/CD)
- Railway / Render (hosting)
- Sentry (error tracking)
- Firebase Cloud Messaging (push notifications)

---

## 📂 Project Structure

```
DALLS (2)/
├── backend/                    # Node.js + Express API
│   ├── src/
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── middleware/
│   │   └── models/
│   ├── .env.example            # Backend configuration template
│   └── package.json
│
├── DALLS/                      # React mobile app (existing)
│   ├── src/
│   │   ├── screens/           # 45 mobile screens
│   │   ├── components/        # UI components
│   │   ├── context/           # React context
│   │   ├── services/          # API services (to be created)
│   │   ├── store/             # Zustand stores (to be created)
│   │   ├── hooks/             # Custom hooks (to be created)
│   │   ├── utils/             # Utilities (to be created)
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── android/               # Capacitor Android
│   ├── capacitor.config.json
│   ├── package.json
│   └── vite.config.js
│
├── docker-compose.yml          # Local dev environment
├── IMPLEMENTATION_PLAN.md      # Detailed implementation guide
├── QUICK_START_GUIDE.md        # Getting started guide
├── PROJECT_OVERVIEW.md         # Product overview
├── API_SPECIFICATION.md        # API documentation
└── README.md                   # This file
```

---

## 🎨 Screenshots

### Core Screens

<table>
  <tr>
    <td><strong>Splash Screen</strong><br/>App launch with mascot</td>
    <td><strong>Today Dashboard</strong><br/>Daily task overview</td>
    <td><strong>Talk to Dalls</strong><br/>AI chat interface</td>
  </tr>
  <tr>
    <td><strong>Plan Timetable</strong><br/>Daily schedule view</td>
    <td><strong>Focus Session</strong><br/>Pomodoro timer</td>
    <td><strong>Insights</strong><br/>Analytics dashboard</td>
  </tr>
</table>

*Screenshots coming soon*

---

## 🧪 Testing

### Backend Tests

```bash
cd backend
npm test
npm run test:coverage
```

### Frontend Tests

```bash
cd DALLS
npm test
npm run test:e2e
```

### Mobile Testing

Test on physical device or emulator via Android Studio.

---

## 🤝 Contributing

We welcome contributions! Here's how you can help:

1. **Fork the repository**
2. **Create a feature branch** (`git checkout -b feature/amazing-feature`)
3. **Commit your changes** (`git commit -m 'Add amazing feature'`)
4. **Push to the branch** (`git push origin feature/amazing-feature`)
5. **Open a Pull Request**

### Development Guidelines

- Follow existing code style
- Write tests for new features
- Update documentation
- Keep PRs focused and small

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## 👥 Team

**Current Status:** Looking for contributors!

Interested in joining the development? Reach out!

---

## 🐛 Bug Reports & Feature Requests

- **Bug Reports:** Open an issue with the `bug` label
- **Feature Requests:** Open an issue with the `enhancement` label
- **Questions:** Use GitHub Discussions

---

## 📞 Support

- **Documentation:** Check the docs folder
- **Email:** support@dalls.app (coming soon)
- **Community:** Join our Discord (coming soon)

---

## 🌟 Acknowledgments

- Material Design for design inspiration
- OpenAI for AI capabilities
- React and Capacitor communities
- All contributors and testers

---

## 📈 Project Status

| Metric | Status |
|--------|--------|
| Frontend UI | ✅ Complete (45 screens) |
| Backend API | 🚧 In Planning |
| Database Schema | ✅ Designed |
| Authentication | 🚧 To Do |
| AI Integration | 🚧 To Do |
| Mobile Build | ✅ Ready |
| Testing | 🚧 To Do |
| Deployment | 🚧 To Do |

---

## 🎯 Next Steps

Ready to start building? Follow these steps:

1. **Read** [QUICK_START_GUIDE.md](DALLS/QUICK_START_GUIDE.md)
2. **Setup** your development environment
3. **Build** the backend (Week 1-2)
4. **Connect** frontend to backend (Week 3-4)
5. **Integrate** AI features (Week 5-6)
6. **Deploy** and test (Week 6)

---

## 📊 Statistics

- **45** Mobile Screens
- **16+** Database Tables
- **50+** API Endpoints
- **100+** React Components
- **4 Months** Estimated Timeline
- **500 Hours** Estimated Effort

---

## 💡 Fun Facts

- The mascot is a friendly green character with blinking eyes
- Color palette includes Yellow (#FFD34D), Violet (#5B45E8), and Lilac (#C9BEFF)
- "Dalls" tone can be adjusted: Gentle, Balanced, or Firm
- Supports both dark (#0E0E0C) and light (#FAF5EA) themes

---

<p align="center">
  <strong>Built with ❤️ for students and professionals who want to achieve more</strong>
</p>

<p align="center">
  <a href="DALLS/IMPLEMENTATION_PLAN.md">Implementation Plan</a> •
  <a href="DALLS/QUICK_START_GUIDE.md">Quick Start</a> •
  <a href="DALLS/PROJECT_OVERVIEW.md">Overview</a> •
  <a href="DALLS/API_SPECIFICATION.md">API Docs</a>
</p>

---

**Last Updated:** January 2025  
**Version:** 0.1.0 (Pre-release)  
**Status:** 🚧 Active Development
