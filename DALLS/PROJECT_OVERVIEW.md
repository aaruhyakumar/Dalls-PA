# DALLS - Project Overview

**Tagline**: Your Personal Assistant. Your Advisor.

---

## 🎯 What is DALLS?

DALLS is an AI-powered personal productivity and task management mobile application designed for students, professionals, and anyone who wants to organize their life better. It combines intelligent task management, habit tracking, focus sessions, and an AI assistant to help users achieve their goals.

---

## 👥 Target Users

1. **Students** (Primary)
   - Managing coursework, assignments, exams
   - Study tracking and focus sessions
   - Balancing academics with personal life

2. **Young Professionals**
   - Career development and project management
   - Work-life balance
   - Goal setting and achievement tracking

3. **Busy Individuals**
   - Multiple life areas (work, health, relationships)
   - Overwhelm management
   - Decision support

---

## ✨ Key Features

### 🤖 **AI Assistant (Dalls)**
- Natural language task creation ("Remind me to call mom tomorrow at 5pm")
- Voice memos and transcription
- Intelligent scheduling suggestions
- Daily briefings and insights
- Decision-making support

### ✅ **Smart Task Management**
- Inbox, Today, Scheduled views
- Priority and deadline tracking
- Task dependencies
- Recurring tasks
- Snooze and skip tracking
- Subtasks and checklists

### 📅 **Intelligent Planning**
- Daily timetable with time-blocking
- Week view calendar
- AI-powered replan suggestions
- Conflict detection
- Break time optimization
- Work hours enforcement

### 🎯 **Goals & Projects**
- Multiple life areas (College, Career, Health, etc.)
- Project management
- Goal progress tracking
- Milestone tracking
- Visual progress indicators

### 🔥 **Habits & Routines**
- Daily habit tracking
- Streak counting
- Morning and evening routines
- Habit insights and analytics

### ⏱️ **Focus Sessions**
- Pomodoro timer (25-minute sessions)
- Task-linked focus sessions
- Break reminders
- Focus time statistics
- Interruption tracking

### 📊 **Insights & Analytics**
- Productivity trends
- Task completion rates
- Focus time analysis
- Habit streak analytics
- Weekly/monthly reviews

### 🎨 **Beautiful Design**
- Material Design-inspired UI
- Dark and Light themes
- Smooth animations
- Color-coded areas
- Friendly mascot character

### 💡 **Additional Features**
- Decision journal and framework
- Ideas capture
- Waiting/Promises tracking
- Study session tracker
- Overwhelm/Exam mode
- Celebration and achievements
- Customizable notifications

---

## 🏗️ Current Architecture

### **Frontend** (Completed)
```
React 19 + Capacitor 7 Mobile App
├── 45 Complete Screens
├── Global Navigation System
├── Component Library
├── Theme System (Dark/Light)
└── Context-based State Management
```

**Technologies:**
- React 19
- Vite (build tool)
- Tailwind CSS
- Capacitor (mobile framework)
- Material Symbols (icons)

### **Backend** (In Progress)
```
Node.js REST API
├── Express.js Server
├── Supabase Postgres
├── JWT Authentication
├── Groq/Ollama AI integration
└── REST endpoints
```

**Technologies:**
- Node.js 20+
- Express.js
- Supabase JavaScript client
- Supabase Postgres
- Groq or local Ollama (optional)

---

## 📱 Screen Inventory (All 45 Screens)

### **Authentication & Onboarding** (1-9)
1. ✅ Splash Screen
2. ✅ Landing Slides (Intro)
3. ✅ Landing Final
4. ✅ Sign Up
5. ✅ Log In
6. ✅ Verify Code
7. ✅ Forgot Password
8. ✅ New Password
9. ✅ Welcome & Permissions

### **Core Features** (10-25)
10. ✅ **Today Dashboard** - Main screen with daily tasks
11. ✅ **Talk to Dalls** - AI chat interface
12. ✅ Voice Capture - Voice memo recording
13. ✅ Task Detail - View/edit individual task
14. ✅ **Plan/Timetable** - Daily schedule view
15. ✅ Replan Proposal - AI scheduling suggestions
16. ✅ **Areas & Projects** - Organization system
17. ✅ Decision Challenge - Decision framework
18. ✅ Decisions & Ideas - Decision journal
19. ✅ **Log Review** - Activity history
20. ✅ Study Tracker - Study session tracking
21. ✅ **Focus Session** - Pomodoro timer
22. ✅ Morning/Evening Routine - Daily reviews
23. ✅ Overwhelm/Exam Mode - Stress management
24. ✅ Notifications - Notification center
25. ✅ **Settings** - App settings

### **Extended Features** (26-45)
26. ✅ Routine Setup - Configure routines
27. ✅ **Add/Edit Task** - Task creation form
28. ✅ **All Tasks Inbox** - Full task list
29. ✅ Snooze/Skip - Task postponement
30. ✅ Done Log - Completed tasks
31. ✅ States Gallery - Different app states
32. ✅ Promises & Waiting - Waiting tracking
33. ✅ Project/Event Detail - Project details
34. ✅ **Goals** - Goal management
35. ✅ Reviews - Periodic reviews
36. ✅ Morning Briefing - AI-generated briefing
37. ✅ Urgent Reminder - Priority alerts
38. ✅ Chat History - Conversation history
39. ✅ **Habits** - Habit tracker
40. ✅ **Profile** - User profile
41. ✅ **Insights** - Analytics dashboard
42. ✅ Work Helpers - Productivity tools
43. ✅ Decision Review - Past decisions
44. ✅ Widgets - Home screen widgets
45. ✅ Celebration - Achievement screen

---

## 🎨 Design System

### **Color Palette**
```css
/* Primary Colors */
--yellow: #FFD34D       /* Primary accent */
--violet: #5B45E8       /* Secondary accent */
--lilac: #C9BEFF        /* Soft accent */
--orange: #F2784B       /* Warning/Alert */
--green: #B9E6B8        /* Success/Mascot */
--sky: #A0D8F1          /* Info */

/* Dark Theme */
--dark-bg: #0E0E0C
--dark-surface: #1E1D1A
--dark-text: #FFFFFF

/* Light Theme */
--light-bg: #FAF5EA
--light-surface: #FFFFFF
--light-text: #14130F
```

### **Typography**
- **Headlines**: Extrabold, tight tracking
- **Body**: Regular weight, comfortable reading
- **Labels**: Semibold, uppercase for emphasis
- **Display**: Large, prominent titles

### **Components**
- Rounded corners (12-24px)
- Material Symbols icons
- Floating bottom navigation
- Modal sheets
- Toast notifications
- FAB (Floating Action Button)

---

## 🗄️ Database Schema Overview

### **Core Tables**
1. **users** - User accounts
2. **user_profiles** - Settings and preferences
3. **tasks** - All user tasks
4. **areas** - Life areas (College, Work, etc.)
5. **projects** - Projects within areas
6. **goals** - User goals
7. **habits** - Habit definitions
8. **habit_logs** - Habit completions
9. **focus_sessions** - Pomodoro sessions
10. **daily_logs** - Morning/evening reviews
11. **decisions** - Decision journal
12. **ideas** - Ideas capture
13. **chat_messages** - AI conversations
14. **notifications** - Push notifications
15. **achievements** - Gamification
16. **user_stats** - Cached statistics

**Total Tables**: 16 core + supporting tables

---

## 🔄 User Flow Examples

### **New User Onboarding**
```
Splash Screen 
  → Landing Slides 
  → Sign Up 
  → Email Verification 
  → Welcome & Permissions 
  → Today Dashboard
```

### **Daily Usage Flow**
```
Open App 
  → Today Dashboard (view tasks)
  → Select Task
  → Start Focus Session
  → Complete Task
  → View Progress
  → Evening Review
```

### **Task Creation with AI**
```
Today Dashboard 
  → Tap Dalls Button
  → Speak: "Add task to submit lab report tomorrow at 6pm"
  → AI extracts task details
  → Task created automatically
  → Appears in Today view
```

### **Smart Scheduling**
```
Add Multiple Tasks
  → View Plan/Timetable
  → AI suggests optimal schedule
  → View Replan Proposal
  → Accept or Adjust
  → Calendar updated
```

---

## 🚀 Development Phases

### **Phase 1: MVP** (6 weeks) 🎯
**Goal**: Working mobile app with core features

**Includes**:
- Backend API server
- Database with core tables
- Authentication system
- Task CRUD operations
- Today Dashboard (live data)
- Basic AI chat
- Android mobile app

**Excludes**:
- Advanced AI features
- Habits & goals
- Complex scheduling
- Push notifications

### **Phase 2: Enhanced Features** (4 weeks)
- Habits tracking
- Goals management
- Smart scheduling
- Daily reviews
- Focus session tracking
- Basic analytics

### **Phase 3: AI & Intelligence** (3 weeks)
- Advanced natural language processing
- Automatic scheduling
- Decision support
- Morning briefings
- Replan suggestions
- Conflict detection

### **Phase 4: Polish & Scale** (3 weeks)
- Push notifications
- Offline mode
- Performance optimization
- Advanced analytics
- Beta testing
- Play Store release

**Total Timeline**: ~16 weeks (4 months)

---

## 💰 Business Model (Future)

### **Free Tier**
- Up to 50 tasks
- Basic AI chat (10 messages/day)
- 1 life area
- 3 habits
- Basic insights

### **Premium** ($4.99/month or $49.99/year)
- Unlimited tasks
- Unlimited AI chat
- All life areas
- Unlimited habits & goals
- Advanced analytics
- Priority support
- Custom themes
- Cloud backup

### **Student Plan** ($2.99/month)
- All Premium features
- With valid student email

---

## 📊 Success Metrics

### **User Engagement**
- Daily Active Users (DAU) > 60%
- Task completion rate > 50%
- Average session length: 5-10 minutes
- 7-day retention > 40%
- 30-day retention > 25%

### **Feature Adoption**
- AI chat usage > 30%
- Focus sessions > 40%
- Daily reviews > 20%
- Habit tracking > 35%

### **Business Metrics**
- Free-to-paid conversion > 5%
- Monthly churn < 5%
- NPS (Net Promoter Score) > 50

---

## 🎯 Competitive Advantages

### **vs. Todoist/Any.do**
✅ AI-powered scheduling  
✅ Integrated focus sessions  
✅ Holistic life management (not just tasks)  
✅ Student-focused features  

### **vs. Notion**
✅ Mobile-first experience  
✅ Faster, simpler interface  
✅ AI assistant always available  
✅ No learning curve  

### **vs. Forest/Focus Apps**
✅ Complete task management  
✅ AI task extraction  
✅ Automatic scheduling  
✅ All-in-one solution  

---

## 🛣️ Product Roadmap

### **Q1 2025: MVP Launch**
- Core task management
- Basic AI features
- Android app release
- Beta user testing (100 users)

### **Q2 2025: Feature Complete**
- Full AI integration
- Habits & goals
- Advanced analytics
- iOS app release
- Public launch (1,000 users)

### **Q3 2025: Growth**
- Integrations (Google Calendar, Notion)
- Team/Family features
- Widget enhancements
- 10,000 users

### **Q4 2025: Scale**
- Advanced AI (predictive scheduling)
- Voice-first interactions
- Wearable support
- 50,000 users

---

## 🧰 Technology Decisions

### **Why React?**
- Large ecosystem
- Mobile support via Capacitor
- Fast development
- Easy to find developers

### **Why Capacitor over React Native?**
- Web-first development
- Easier debugging
- Better web reuse
- Simpler setup

### **Why PostgreSQL?**
- Robust relational database
- JSON support (JSONB)
- Strong community
- Free tier options

### **Why OpenAI?**
- Best-in-class AI
- Simple API
- Fast integration
- Multiple models

### **Why Node.js Backend?**
- JavaScript everywhere (same language)
- Large ecosystem
- Fast development
- Good for real-time features

---

## 👨‍💻 Team Requirements

### **MVP (Solo or Small Team)**
- 1 Full-stack Developer
- OR 1 Backend + 1 Frontend Developer
- Part-time: 20-30 hrs/week for 4-6 months

### **Growth Phase**
- 2 Backend Developers
- 2 Frontend/Mobile Developers
- 1 AI/ML Engineer
- 1 Designer
- 1 Product Manager
- 1 QA Engineer

---

## 📁 Repository Structure

```
DALLS-Project/
├── backend/              # Node.js API server
├── DALLS/                # React mobile app
├── docs/                 # Documentation
│   ├── API.md
│   ├── DATABASE.md
│   └── DEPLOYMENT.md
├── docker-compose.yml    # Local dev environment
├── .github/
│   └── workflows/        # CI/CD pipelines
├── IMPLEMENTATION_PLAN.md
├── QUICK_START_GUIDE.md
├── PROJECT_OVERVIEW.md   # This file
└── README.md
```

---

## 🔐 Security & Privacy

### **Data Protection**
- End-to-end encryption for sensitive data
- GDPR compliant
- No data selling
- User data export available
- Account deletion available

### **Authentication**
- JWT tokens
- Refresh token rotation
- Session management
- Password hashing (bcrypt)
- Email verification
- Password reset flow

### **API Security**
- Rate limiting
- Input validation
- Supabase Postgres query builder for database operations
- XSS protection
- CORS configuration
- API key management

---

## 📞 Support & Community

### **User Support**
- In-app help center
- Email support: support@dalls.app
- FAQ and tutorials
- Video guides

### **Developer**
- Technical documentation
- API documentation (Swagger)
- Contributing guidelines
- Code of conduct

### **Community**
- Discord server
- Reddit community
- Twitter updates
- Product roadmap transparency

---

## 🎓 Learning Resources

### **For Developers Working on This**
1. [Express.js Guide](https://expressjs.com/en/guide/routing.html)
2. [Supabase Docs](https://supabase.com/docs)
3. [React Docs](https://react.dev)
4. [Capacitor Docs](https://capacitorjs.com/docs)
5. [OpenAI API Docs](https://platform.openai.com/docs)

### **Design References**
1. Material Design 3
2. iOS Human Interface Guidelines
3. Todoist design patterns
4. Notion mobile app
5. Forest focus app

---

## 🌟 Vision

**Short-term** (1 year):  
Become the go-to productivity app for students and young professionals who want an AI-powered assistant that understands their life, not just their tasks.

**Long-term** (3-5 years):  
Build the most intelligent personal AI that learns your patterns, anticipates your needs, and proactively helps you achieve your goals across all life areas.

---

## 📈 Growth Strategy

### **User Acquisition**
1. **Product Hunt launch**
2. **College campus pilots** (target 10 universities)
3. **Content marketing** (productivity blog)
4. **Social media** (TikTok productivity tips)
5. **Influencer partnerships** (productivity YouTubers)
6. **Referral program** (invite friends, get Premium)

### **Retention Strategy**
1. **Onboarding excellence** (high completion rate)
2. **Daily value** (AI briefings, reminders)
3. **Gamification** (streaks, achievements)
4. **Regular updates** (new features bi-weekly)
5. **Community building** (user stories, tips)

---

## 🏆 Success Stories (Envisioned)

### **Student Success**
*"DALLS helped me balance my coursework, part-time job, and personal life. I went from constantly missing deadlines to maintaining a 4.0 GPA."*  
— Sarah, Computer Science Student

### **Professional Growth**
*"The AI scheduling feature is incredible. It automatically figures out when I should work on what, and I've doubled my productivity."*  
— Mike, Startup Founder

### **Life Balance**
*"I was overwhelmed with everything. DALLS helped me break it down, prioritize, and actually make progress on my goals."*  
— Priya, Marketing Manager

---

## 🤝 Contributing

We welcome contributions! Here's how:

1. **Code Contributions**
   - Fork the repository
   - Create a feature branch
   - Submit a pull request

2. **Bug Reports**
   - Use GitHub Issues
   - Provide detailed reproduction steps
   - Include screenshots

3. **Feature Requests**
   - GitHub Discussions
   - Vote on existing requests
   - Provide use cases

4. **Documentation**
   - Improve guides
   - Add examples
   - Fix typos

---

## 📄 License

MIT License - Open source, commercial use allowed

---

## 🎉 Get Started

Ready to build DALLS?

1. Read [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md) for the full technical plan
2. Follow [QUICK_START_GUIDE.md](./QUICK_START_GUIDE.md) to start coding
3. Join our community and start building!

---

**Last Updated**: January 2025  
**Version**: 1.0.0  
**Status**: Ready for Development 🚀
