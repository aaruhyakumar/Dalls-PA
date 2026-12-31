# 📱 DALLS — Personal AI Assistant Mobile Application

A clean, native-feeling mobile web application built with HTML5, Tailwind CSS, and Google Stitch design components.

---

## 🚀 How to Run the App

With the server running on port 8088:
👉 Open **[http://localhost:8088/](http://localhost:8088/)** (or double-click **[index.html](file:///e:/DALLS/index.html)**).

---

## 📁 Clean Project Architecture

All previous 50+ random scattered folders have been removed. The project is structured as a real mobile application:

```text
E:\DALLS\
├── index.html            <-- The complete Mobile Application (All 25 screens unified into a responsive mobile SPA)
├── app.js                <-- Client-side mobile router, state manager, bottom nav & modal controller
├── app.css               <-- Mobile touch styling, animations & safe-area insets
├── manifest.json         <-- PWA Manifest (allows "Add to Home Screen" on iOS & Android)
├── README.md             <-- Documentation
└── archive_raw_stitch/   <-- Original raw Stitch downloads stored safely in one backup folder
```

---

## 📱 In-App Mobile Flow & Features

- **App Launch & Onboarding Flow**:
  - `Splash Screen` (animated mascot & loading dots) -> auto-advances to:
  - `Landing Slides` (3 interactive value prop slides with dot indicators) ->
  - `Landing Final CTA` ->
  - `Sign Up` & `Log In` forms ->
  - `Verify Code (OTP)` & `Forgot Password` ->
  - `Welcome & Quick Setup` (life area chips & firmness tone slider) ->
  - Enters `Today Dashboard`!

- **Main Navigation (Floating Bottom Pill Nav)**:
  - 🏠 **Today**: Priorities, timetable overview, daily progress ring, task completion toast with Undo.
  - 📅 **Plan**: Hour-by-hour day timetable (8:00 AM to 9:00 PM), energy selector (Low/Med/High), add urgent work button.
  - 🤖 **Dalls AI Assistant**: Voice audio bubble with waveform player, confirmation cards, decision dilemma pre-mortem.
  - 📜 **Log Review**: Daily/weekly retro, habit streak, accomplishments and mood reflection.
  - ⚙️ **Settings**: Profile, notifications, quiet hours, and global **Dark/Light Theme Toggle**.

- **Modals & Overlays**:
  - 🎙️ **Voice Capture**: Slide-up sheet with live audio waveform and Telugu/English listening indicator (tap floating `+` FAB or mic from any screen).
  - 📋 **Task Detail**: Subtasks, snooze meter, and blocking reason chips (tap any task on Today).
  - ⏱️ **Focus Session**: Pomodoro deep work timer with ambient soundscapes (tap "Start now").
  - 🔲 **More in Dalls**: 4-dot menu bottom sheet leading to Areas & Projects, Decisions & Ideas, and Study Tracker.
