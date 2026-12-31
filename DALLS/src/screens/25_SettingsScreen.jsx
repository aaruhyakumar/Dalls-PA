import React, { useEffect, useState, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { clearDallsStorage, loadStored, saveStored } from '../utils/storage';
import { requestLocalNotificationPermission, syncTaskReminders, sendTestLocalNotification, getNotificationPrefs, saveNotificationPrefs } from '../utils/notifications';
import { isHapticsEnabled, setHapticsEnabled } from '../utils/haptics';
import { isAppLockEnabled, setAppLockPin, clearAppLockPin } from '../utils/appLock';
import { isWakeWordEnabled, setWakeWordEnabled } from '../utils/jarvisAudio';
import { decisionsApi, ideasApi, dailyLogsApi, expensesApi } from '../services/api';

export default function SettingsScreen() {
  const {
    navigate,
    goBack,
    theme,
    toggleTheme,
    showToast,
    areas,
    user,
    profile,
    tasks,
    projects,
    goals,
    habits,
    createArea,
    createProject,
    createTask,
    createGoal,
    createHabit,
    refreshData,
    dallsTone,
    setDallsTone,
    updateSettings,
    logout,
    isAuthenticated,
  } = useApp();
  const isDark = theme === 'dark';

  const LANG_CODE_TO_LABEL = { en: 'English', hi: 'Hindi', te: 'Telugu' };
  const LANG_LABEL_TO_CODE = { English: 'en', Hindi: 'hi', Telugu: 'te' };

  const [areaStrictness, setAreaStrictness] = useState(() => loadStored('dalls_area_strictness', {}));
  const [replyLanguage, setReplyLanguage] = useState(() =>
    LANG_CODE_TO_LABEL[profile?.replyLanguage] || loadStored('dalls_reply_language', 'English')
  );
  const [notificationsEnabled, setNotificationsEnabled] = useState(() => Boolean(profile?.notificationEnabled));
  const [notifPrefs, setNotifPrefs] = useState(() => getNotificationPrefs());
  const [hapticsOn, setHapticsOn] = useState(() => isHapticsEnabled());
  const [wakeWordOn, setWakeWordOn] = useState(() => isWakeWordEnabled());
  const [pinEnabled, setPinEnabled] = useState(() => isAppLockEnabled());
  const [pinDraft, setPinDraft] = useState('');
  const [showPinSetup, setShowPinSetup] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() => profile?.soundEnabled !== false);
  const [focusMinutes, setFocusMinutes] = useState(() => Math.round((profile?.focusDuration || 1500) / 60));
  const [dailyGoalTasks, setDailyGoalTasks] = useState(() => Number(profile?.dailyGoalTasks) || 3);
  const [savingKey, setSavingKey] = useState('');
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [confirmClearCache, setConfirmClearCache] = useState(false);
  const [importing, setImporting] = useState(false);
  const importInputRef = useRef(null);

  useEffect(() => {
    if (!profile) return;
    if (typeof profile.notificationEnabled === 'boolean') setNotificationsEnabled(profile.notificationEnabled);
    if (typeof profile.soundEnabled === 'boolean') setSoundEnabled(profile.soundEnabled);
    if (profile.focusDuration) setFocusMinutes(Math.round(profile.focusDuration / 60));
    if (profile.dailyGoalTasks) setDailyGoalTasks(Number(profile.dailyGoalTasks));
    if (profile.replyLanguage && LANG_CODE_TO_LABEL[profile.replyLanguage]) {
      setReplyLanguage(LANG_CODE_TO_LABEL[profile.replyLanguage]);
    }
  }, [profile]); // eslint-disable-line react-hooks/exhaustive-deps

  const getStrictnessLabel = (val) => {
    if (val < 40) return { label: 'Gentle', desc: 'Friendly nudge with easy snooze.' };
    if (val < 70) return { label: 'Firm', desc: 'Direct reminder with check-in.' };
    return { label: 'Strict', desc: 'High-priority reminder until completed.' };
  };

  const handleStrictnessChange = (areaName, val) => {
    const next = { ...areaStrictness, [areaName]: Number(val) };
    setAreaStrictness(next);
    saveStored('dalls_area_strictness', next);
  };

  const handleThemeToggle = async () => {
    setSavingKey('theme');
    try {
      const result = await toggleTheme();
      if (result && result.synced === false) {
        showToast('Theme switched locally (server sync failed)');
      } else {
        showToast(`Theme switched to ${isDark ? 'light' : 'dark'}`);
      }
    } finally {
      setSavingKey('');
    }
  };

  const handleToneChange = async (val) => {
    const prev = dallsTone;
    setDallsTone(val);
    if (isAuthenticated) {
      setSavingKey('tone');
      try {
        await updateSettings({ dallsTone: Number(val) });
      } catch (err) {
        setDallsTone(prev);
        showToast(err.message || 'Could not sync advisor tone');
      } finally {
        setSavingKey('');
      }
    }
  };

  const handleLanguageChange = async (lang) => {
    const prev = replyLanguage;
    setReplyLanguage(lang);
    saveStored('dalls_reply_language', lang);
    if (isAuthenticated) {
      setSavingKey('language');
      try {
        await updateSettings({ replyLanguage: LANG_LABEL_TO_CODE[lang] || 'en' });
        showToast(`Reply language set to ${lang}`);
      } catch (err) {
        setReplyLanguage(prev);
        showToast(err.message || 'Could not sync language setting');
      } finally {
        setSavingKey('');
      }
    } else {
      showToast(`Reply language set to ${lang}`);
    }
  };

  const handleFocusDurationChange = async (mins) => {
    const clamped = Math.max(5, Math.min(60, Number(mins) || 25));
    setFocusMinutes(clamped);
    if (isAuthenticated) {
      try {
        await updateSettings({ focusDuration: clamped * 60 });
        showToast(`Focus timer set to ${clamped} mins`);
      } catch (err) {
        showToast(err.message || 'Could not save focus duration');
      }
    }
  };

  const handleDailyGoalChange = async (count) => {
    const clamped = Math.max(1, Math.min(20, Number(count) || 3));
    setDailyGoalTasks(clamped);
    if (isAuthenticated) {
      try {
        await updateSettings({ dailyGoalTasks: clamped });
        showToast(`Daily goal set to ${clamped} tasks`);
      } catch (err) {
        showToast(err.message || 'Could not save daily goal');
      }
    }
  };

  const handleSoundToggle = async () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (isAuthenticated) {
      setSavingKey('sound');
      try {
        await updateSettings({ soundEnabled: next });
        showToast(next ? 'Sound effects enabled' : 'Sound effects muted');
      } catch (err) {
        setSoundEnabled(!next);
        showToast(err.message || 'Could not update sound setting');
      } finally {
        setSavingKey('');
      }
    }
  };

  const handleNotificationToggle = async () => {
    const next = !notificationsEnabled;
    if (next) {
      const granted = await requestLocalNotificationPermission();
      if (!granted) {
        showToast('Allow notifications in Android Settings for DALLS');
        return;
      }
    }
    setNotificationsEnabled(next);
    if (isAuthenticated) {
      setSavingKey('notifications');
      try {
        await updateSettings({ notificationEnabled: next });
        syncTaskReminders(tasks, next);
        showToast(next ? 'Notifications enabled (tasks + 8 AM / 9 PM)' : 'Notifications paused');
      } catch (err) {
        setNotificationsEnabled(!next);
        showToast(err.message || 'Could not update notification setting');
      } finally {
        setSavingKey('');
      }
    }
  };

  const handleTestNotification = async () => {
    const ok = await sendTestLocalNotification();
    showToast(
      ok
        ? 'Test alert scheduled — watch your notification shade in 3s'
        : 'Allow notifications in Android Settings first'
    );
  };

  const handleNotifPrefChange = (patch) => {
    const next = saveNotificationPrefs(patch);
    setNotifPrefs(next);
    if (notificationsEnabled) {
      syncTaskReminders(tasks, true);
    }
    showToast('Reminder schedule updated');
  };

  const handleSavePin = async (e) => {
    e?.preventDefault?.();
    try {
      await setAppLockPin(pinDraft);
      setPinEnabled(true);
      setPinDraft('');
      setShowPinSetup(false);
      showToast('4-digit PIN lock enabled');
    } catch (err) {
      showToast(err.message || 'Enter a valid 4-digit PIN');
    }
  };

  const handleDisablePin = () => {
    clearAppLockPin();
    setPinEnabled(false);
    setPinDraft('');
    setShowPinSetup(false);
    showToast('PIN lock removed');
  };

  const handleToggleWakeWord = () => {
    const next = !wakeWordOn;
    setWakeWordEnabled(next);
    setWakeWordOn(next);
    showToast(next ? '“Hey DALLS” wake word ON' : '“Hey DALLS” wake word paused');
  };

  const handleToggleHaptics = () => {
    const next = !hapticsOn;
    setHapticsEnabled(next);
    setHapticsOn(next);
    showToast(next ? 'Haptics enabled' : 'Haptics muted');
  };

  const handleExportData = async () => {
    let extra = { decisions: [], ideas: [], dailyLogs: [], expenses: [] };
    if (isAuthenticated) {
      const [decRes, ideaRes, logRes, expRes] = await Promise.all([
        decisionsApi.list().catch(() => null),
        ideasApi.list().catch(() => null),
        dailyLogsApi.list().catch(() => null),
        expensesApi.list().catch(() => null),
      ]);
      extra = {
        decisions: decRes?.decisions || [],
        ideas: ideaRes?.ideas || [],
        dailyLogs: logRes?.logs || logRes?.dailyLogs || [],
        expenses: expRes?.expenses || [],
      };
    }
    const exportPayload = {
      exportedAt: new Date().toISOString(),
      version: 2,
      user,
      profile,
      areas,
      projects,
      tasks,
      goals,
      habits,
      ...extra,
      preferences: {
        theme,
        dallsTone,
        replyLanguage,
        areaStrictness,
        notificationSchedule: notifPrefs,
        hapticsEnabled: hapticsOn,
      },
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dalls-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Exported full backup JSON');
  };

  const handleClearLocalCache = () => {
    clearDallsStorage();
    setAreaStrictness({});
    setReplyLanguage('English');
    setConfirmClearCache(false);
    showToast('Cleared local cache');
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !isAuthenticated) return;
    setImporting(true);
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!data || typeof data !== 'object') throw new Error('Invalid JSON backup');

      let restored = 0;
      const existingAreaNames = new Set((areas || []).map((a) => String(a.name).toLowerCase()));
      const areaNameToId = new Map((areas || []).map((a) => [String(a.name).toLowerCase(), a.id]));

      for (const a of Array.isArray(data.areas) ? data.areas.slice(0, 50) : []) {
        const name = String(a?.name || '').trim();
        if (!name || existingAreaNames.has(name.toLowerCase())) continue;
        const created = await createArea({ name, description: a.description || undefined });
        if (created?.id) {
          existingAreaNames.add(name.toLowerCase());
          areaNameToId.set(name.toLowerCase(), created.id);
          restored += 1;
        }
      }

      const existingProjectNames = new Set((projects || []).map((p) => String(p.name).toLowerCase()));
      const projectNameToId = new Map((projects || []).map((p) => [String(p.name).toLowerCase(), p.id]));
      for (const p of Array.isArray(data.projects) ? data.projects.slice(0, 50) : []) {
        const name = String(p?.name || '').trim();
        if (!name || existingProjectNames.has(name.toLowerCase())) continue;
        const matchedAreaId = p.areas?.name ? areaNameToId.get(String(p.areas.name).toLowerCase()) || null : null;
        const created = await createProject({
          name,
          description: p.description || null,
          areaId: matchedAreaId,
        });
        if (created?.id) {
          existingProjectNames.add(name.toLowerCase());
          projectNameToId.set(name.toLowerCase(), created.id);
          restored += 1;
        }
      }

      const existingTaskTitles = new Set((tasks || []).map((t) => String(t.title).toLowerCase()));
      for (const t of Array.isArray(data.tasks) ? data.tasks.slice(0, 200) : []) {
        const title = String(t?.title || '').trim();
        if (!title || existingTaskTitles.has(title.toLowerCase())) continue;
        const matchedAreaId = t.areas?.name ? areaNameToId.get(String(t.areas.name).toLowerCase()) || null : null;
        const matchedProjectId = t.projects?.name ? projectNameToId.get(String(t.projects.name).toLowerCase()) || null : null;
        await createTask({
          title,
          description: t.description || null,
          priority: ['low', 'medium', 'high', 'urgent'].includes(t.priority) ? t.priority : 'medium',
          status: ['inbox', 'scheduled', 'completed', 'cancelled', 'skipped', 'snoozed'].includes(t.status) ? t.status : 'scheduled',
          scheduledDate: t.scheduledDate || null,
          scheduledTime: t.scheduledTime || null,
          durationMinutes: Number(t.durationMinutes) || 30,
          areaId: matchedAreaId,
          projectId: matchedProjectId,
        });
        existingTaskTitles.add(title.toLowerCase());
        restored += 1;
      }

      const existingGoalTitles = new Set((goals || []).map((g) => String(g.title).toLowerCase()));
      for (const g of Array.isArray(data.goals) ? data.goals.slice(0, 50) : []) {
        const title = String(g?.title || '').trim();
        if (!title || existingGoalTitles.has(title.toLowerCase())) continue;
        await createGoal({
          title,
          description: g.description || null,
          progressCurrent: Number(g.progressCurrent) || 0,
          progressTarget: Number(g.progressTarget) || 100,
          status: g.status || 'active',
        });
        existingGoalTitles.add(title.toLowerCase());
        restored += 1;
      }

      const existingHabitNames = new Set((habits || []).map((h) => String(h.name).toLowerCase()));
      for (const h of Array.isArray(data.habits) ? data.habits.slice(0, 50) : []) {
        const name = String(h?.name || '').trim();
        if (!name || existingHabitNames.has(name.toLowerCase())) continue;
        await createHabit({
          name,
          description: h.description || null,
          frequency: ['daily', 'weekdays', 'weekly'].includes(h.frequency) ? h.frequency : 'daily',
        });
        existingHabitNames.add(name.toLowerCase());
        restored += 1;
      }

      for (const d of Array.isArray(data.decisions) ? data.decisions.slice(0, 100) : []) {
        if (!d?.title) continue;
        await decisionsApi.create({ title: String(d.title).trim(), description: d.description || null, status: d.status || 'pending' }).then(() => { restored += 1; }).catch(() => {});
      }
      for (const i of Array.isArray(data.ideas) ? data.ideas.slice(0, 150) : []) {
        if (!i?.title) continue;
        await ideasApi.create({ title: String(i.title).trim(), description: i.description || null, category: i.category || 'idea', status: i.status || 'captured' }).then(() => { restored += 1; }).catch(() => {});
      }
      for (const ex of Array.isArray(data.expenses) ? data.expenses.slice(0, 200) : []) {
        if (!ex?.title || !(Number(ex.amount) > 0)) continue;
        await expensesApi.create({ title: String(ex.title).trim(), amount: Number(ex.amount), category: ex.category || 'other', date: String(ex.date || '').slice(0, 10) || undefined, note: ex.note || null }).then(() => { restored += 1; }).catch(() => {});
      }

      await refreshData();
      showToast(restored > 0 ? `Restored ${restored} items from backup` : 'Backup imported (no new items)');
    } catch (err) {
      showToast(err.message || 'Could not import backup JSON');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className={`min-h-screen w-full px-4 pt-6 pb-28 ${
      isDark ? 'bg-[#0E0E0C] text-white' : 'bg-[#FAF5EA] text-[#14130F]'
    }`}>
      <header className="flex items-center justify-between gap-2 pb-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={goBack}
            aria-label="Go back"
            className={`w-11 h-11 rounded-full border flex items-center justify-center shrink-0 ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
            }`}
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_back</span>
          </button>
          <div className="min-w-0">
            <h1 className="font-headline font-extrabold text-2xl tracking-tight truncate">Settings</h1>
            <p className={`text-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
              Preferences, tone &amp; data controls
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('profile')}
          className="min-h-[44px] px-4 rounded-full bg-[#5B45E8] text-white font-label text-xs font-bold flex items-center gap-1.5 active:scale-95 shrink-0"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">person</span>
          <span>Profile</span>
        </button>
      </header>

      <main className="flex flex-col gap-6">
        <section className={`rounded-3xl p-5 border flex items-center justify-between ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <div className="flex flex-col">
            <span className="font-headline font-bold text-sm">Theme Mode</span>
            <span className={`text-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
              Current: {isDark ? 'Dark' : 'Light'}
            </span>
          </div>
          <button
            type="button"
            disabled={savingKey === 'theme'}
            onClick={handleThemeToggle}
            className="min-h-[44px] px-4 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold flex items-center gap-1.5 active:scale-95 disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[18px]">
              {isDark ? 'light_mode' : 'dark_mode'}
            </span>
            <span>Switch to {isDark ? 'Light' : 'Dark'}</span>
          </button>
        </section>

        <section className={`rounded-3xl p-5 border flex flex-col gap-4 ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <div className="flex items-center justify-between">
            <label htmlFor="advisor-tone-range" className={`font-label text-xs uppercase font-extrabold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>
              ADVISOR TONE
            </label>
            <span className="text-xs font-bold">
              {String(dallsTone) === '1' ? 'Gentle' : String(dallsTone) === '3' ? 'Firm' : 'Balanced'}
            </span>
          </div>
          <input
            id="advisor-tone-range"
            type="range"
            min="1"
            max="3"
            value={dallsTone || '2'}
            onChange={(e) => handleToneChange(e.target.value)}
            className="w-full min-h-[44px] accent-[#5B45E8] cursor-pointer"
          />
        </section>

        <section className={`rounded-3xl p-5 border flex flex-col gap-4 ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <div>
            <span className={`font-label text-xs uppercase font-extrabold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>
              STRICTNESS PER AREA
            </span>
            <h2 className="font-headline font-bold text-base mt-0.5">Area Calibration</h2>
          </div>

          {areas.length === 0 ? (
            <p className={`text-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
              Create areas in Areas &amp; Projects to customize per-area strictness.
            </p>
          ) : (
            <div className="flex flex-col gap-5 pt-1">
              {areas.map((area) => {
                const val = areaStrictness[area.name] ?? 50;
                const { label, desc } = getStrictnessLabel(val);
                const inputId = `strictness-${area.id}`;
                return (
                  <div key={area.id} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <label htmlFor={inputId}>{area.name}</label>
                      <span className={isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}>{label} ({val}%)</span>
                    </div>
                    <input
                      id={inputId}
                      type="range"
                      min="10"
                      max="100"
                      value={val}
                      onChange={(e) => handleStrictnessChange(area.name, e.target.value)}
                      className="w-full min-h-[44px] accent-[#5B45E8] cursor-pointer"
                    />
                    <span className={`text-[11px] italic ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
                      Preview: {desc}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className={`rounded-3xl p-5 border flex flex-col gap-4 ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-col">
              <span className="font-headline font-bold text-sm">Reply Language</span>
              <span className={`text-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
                Assistant response preference
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['English', 'Hindi', 'Telugu'].map((lang) => (
                <button
                  key={lang}
                  type="button"
                  disabled={savingKey === 'language'}
                  aria-pressed={replyLanguage === lang}
                  onClick={() => handleLanguageChange(lang)}
                  className={`min-h-[44px] px-3 rounded-full text-xs font-bold font-label ${
                    replyLanguage === lang
                      ? 'bg-[#5B45E8] text-white'
                      : isDark ? 'bg-[#2A2926] text-[#C8C3B8]' : 'bg-[#F3EDE0] text-[#5E5A52]'
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-gray-500/20 gap-3">
            <div className="flex flex-col">
              <span className="font-headline font-bold text-sm">Focus Duration</span>
              <span className={`text-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
                Default Pomodoro length ({focusMinutes}m)
              </span>
            </div>
            <div className="flex gap-1.5">
              {[15, 25, 45, 60].map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={focusMinutes === m}
                  onClick={() => handleFocusDurationChange(m)}
                  className={`min-h-[40px] px-2.5 rounded-full text-xs font-bold ${
                    focusMinutes === m
                      ? 'bg-[#5B45E8] text-white'
                      : isDark ? 'bg-[#2A2926] text-[#C8C3B8]' : 'bg-[#F3EDE0] text-[#5E5A52]'
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-gray-500/20 gap-3">
            <div className="flex flex-col">
              <label htmlFor="daily-goal-tasks" className="font-headline font-bold text-sm">Daily Task Goal</label>
              <span className={`text-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
                Target completions per day
              </span>
            </div>
            <select
              id="daily-goal-tasks"
              value={dailyGoalTasks}
              onChange={(e) => handleDailyGoalChange(e.target.value)}
              className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold ${
                isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
              }`}
            >
              {[1, 2, 3, 4, 5, 7, 10, 15, 20].map((n) => (
                <option key={n} value={n}>{n} tasks</option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-gray-500/20">
            <div className="flex flex-col">
              <span className="font-headline font-bold text-sm">Sound Effects</span>
              <span className={`text-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
                Audio feedback on timers
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={soundEnabled}
              aria-label="Enable sound effects"
              disabled={savingKey === 'sound'}
              onClick={handleSoundToggle}
              className="min-h-[44px] px-1 flex items-center"
            >
              <span
                className={`w-12 h-7 rounded-full p-1 transition-colors flex items-center ${
                  soundEnabled ? 'bg-[#B9E6B8]' : isDark ? 'bg-[#2A2926]' : 'bg-gray-300'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full bg-[#14130F] transition-transform ${
                    soundEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>
          </div>

          <div className="flex flex-col gap-3 pt-2 border-t border-gray-500/20">
            <div className="flex items-center justify-between">
              <div className="flex flex-col">
                <span className="font-headline font-bold text-sm">Notifications</span>
                <span className={`text-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
                  {notifPrefs.leadMinutes > 0 ? `${notifPrefs.leadMinutes}-min heads-up` : 'Exact-time'}, {notifPrefs.morningTime} &amp; {notifPrefs.eveningTime}
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={notificationsEnabled}
                aria-label="Enable reminder notifications"
                disabled={savingKey === 'notifications'}
                onClick={handleNotificationToggle}
                className="min-h-[44px] px-1 flex items-center"
              >
                <span
                  className={`w-12 h-7 rounded-full p-1 transition-colors flex items-center ${
                    notificationsEnabled ? 'bg-[#B9E6B8]' : isDark ? 'bg-[#2A2926]' : 'bg-gray-300'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full bg-[#14130F] transition-transform ${
                      notificationsEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-[11px] font-label font-bold">
                <span className={isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}>Morning brief</span>
                <input
                  type="time"
                  value={notifPrefs.morningTime}
                  onChange={(e) => handleNotifPrefChange({ morningTime: e.target.value })}
                  className={`min-h-[40px] px-3 rounded-xl border text-xs font-mono ${
                    isDark ? 'bg-[#14130F] border-[#3A3935] text-white [color-scheme:dark]' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
                  }`}
                />
              </label>
              <label className="flex flex-col gap-1 text-[11px] font-label font-bold">
                <span className={isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}>Evening wrap-up</span>
                <input
                  type="time"
                  value={notifPrefs.eveningTime}
                  onChange={(e) => handleNotifPrefChange({ eveningTime: e.target.value })}
                  className={`min-h-[40px] px-3 rounded-xl border text-xs font-mono ${
                    isDark ? 'bg-[#14130F] border-[#3A3935] text-white [color-scheme:dark]' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
                  }`}
                />
              </label>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className={`text-[11px] font-label font-bold ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
                Pre-reminder
              </span>
              <div className="flex gap-1">
                {[0, 5, 10, 15, 30].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleNotifPrefChange({ leadMinutes: m })}
                    className={`min-h-[34px] px-2.5 rounded-full text-[11px] font-bold border ${
                      notifPrefs.leadMinutes === m
                        ? 'bg-[#5B45E8] border-[#5B45E8] text-white'
                        : isDark ? 'border-[#3A3935] text-[#C8C3B8]' : 'border-[#E3DAC4] text-[#5E5A52]'
                    }`}
                  >
                    {m === 0 ? 'Off' : `${m}m`}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between pt-1">
              <div className="flex flex-col">
                <span className="font-headline font-bold text-sm">“Hey DALLS” Wake Word</span>
                <span className={`text-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
                  Listen while the app is open
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={wakeWordOn}
                aria-label="Enable Hey DALLS wake word"
                onClick={handleToggleWakeWord}
                className="min-h-[44px] px-1 flex items-center"
              >
                <span
                  className={`w-12 h-7 rounded-full p-1 transition-colors flex items-center ${
                    wakeWordOn ? 'bg-[#B9E6B8]' : isDark ? 'bg-[#2A2926]' : 'bg-gray-300'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full bg-[#14130F] transition-transform ${
                      wakeWordOn ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="font-headline font-bold text-sm">Haptic Feedback</span>
              <button
                type="button"
                role="switch"
                aria-checked={hapticsOn}
                aria-label="Enable haptic feedback"
                onClick={handleToggleHaptics}
                className="min-h-[44px] px-1 flex items-center"
              >
                <span
                  className={`w-12 h-7 rounded-full p-1 transition-colors flex items-center ${
                    hapticsOn ? 'bg-[#B9E6B8]' : isDark ? 'bg-[#2A2926]' : 'bg-gray-300'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full bg-[#14130F] transition-transform ${
                      hapticsOn ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>
            </div>
            <button
              type="button"
              onClick={handleTestNotification}
              className={`w-full min-h-[44px] rounded-full border font-label text-xs font-bold flex items-center justify-center gap-1.5 ${
                isDark ? 'border-[#3A3935] text-[#C8C3B8]' : 'border-[#E3DAC4] text-[#5E5A52]'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">notifications_active</span>
              <span>Send Test Notification</span>
            </button>

            {/* 4-Digit PIN App Lock */}
            <div className="flex flex-col gap-2 pt-2 border-t border-gray-500/20">
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-col">
                  <span className="font-headline font-bold text-sm">App PIN Lock</span>
                  <span className={`text-xs ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
                    {pinEnabled ? 'Protected with 4-digit PIN' : 'Lock DALLS on launch & resume'}
                  </span>
                </div>
                {pinEnabled ? (
                  <button
                    type="button"
                    onClick={handleDisablePin}
                    className="min-h-[38px] px-3.5 rounded-full border border-[#F2784B]/50 text-[#F2784B] text-xs font-bold"
                  >
                    Disable
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowPinSetup((v) => !v)}
                    className="min-h-[38px] px-3.5 rounded-full bg-[#5B45E8] text-white text-xs font-bold"
                  >
                    {showPinSetup ? 'Cancel' : 'Set PIN'}
                  </button>
                )}
              </div>
              {showPinSetup && !pinEnabled && (
                <form onSubmit={handleSavePin} className="flex items-center gap-2">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    pattern="\d{4}"
                    value={pinDraft}
                    onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="4 digits"
                    className={`flex-1 min-h-[40px] px-3 rounded-xl border text-sm font-mono tracking-widest ${
                      isDark ? 'bg-[#14130F] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
                    }`}
                  />
                  <button
                    type="submit"
                    disabled={pinDraft.length !== 4}
                    className="min-h-[40px] px-4 rounded-full bg-[#FFD34D] text-[#14130F] text-xs font-bold disabled:opacity-50"
                  >
                    Save
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>

        <section className={`rounded-3xl p-5 border flex flex-col gap-3 ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <button
            type="button"
            onClick={() => navigate('states-gallery')}
            className={`w-full min-h-[44px] rounded-full border font-label text-xs font-bold flex items-center justify-center gap-1.5 ${
              isDark ? 'border-[#3A3935] text-[#C8C3B8]' : 'border-[#E3DAC4] text-[#5E5A52]'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">tune</span>
            <span>System States &amp; Sync Diagnostics</span>
          </button>

          <button
            type="button"
            onClick={handleExportData}
            className={`w-full min-h-[44px] rounded-full border font-label text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 ${
              isDark ? 'border-[#3A3935] text-white' : 'border-[#E3DAC4] text-[#14130F]'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">download</span>
            <span>Export My Data (JSON)</span>
          </button>

          {isAuthenticated && (
            <>
              <input
                ref={importInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                className="hidden"
                aria-label="Import backup JSON file"
              />
              <button
                type="button"
                disabled={importing}
                onClick={() => importInputRef.current?.click()}
                className={`w-full min-h-[44px] rounded-full border font-label text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-60 ${
                  isDark ? 'border-[#3A3935] text-[#C9BEFF]' : 'border-[#E3DAC4] text-[#5B45E8]'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">upload</span>
                <span>{importing ? 'Importing Backup...' : 'Import / Restore Backup (JSON)'}</span>
              </button>
            </>
          )}

          {confirmClearCache ? (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleClearLocalCache}
                className="flex-1 min-h-[44px] rounded-full bg-[#F2784B] text-[#14130F] font-label text-xs font-bold"
              >
                Confirm Clear Cache
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearCache(false)}
                className={`flex-1 min-h-[44px] rounded-full border font-label text-xs font-bold ${
                  isDark ? 'border-[#3A3935] text-white' : 'border-[#E3DAC4] text-[#14130F]'
                }`}
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClearCache(true)}
              className={`w-full min-h-[44px] rounded-full border font-label text-xs font-bold flex items-center justify-center gap-1.5 ${
                isDark ? 'border-[#3A3935] text-[#C8C3B8]' : 'border-[#E3DAC4] text-[#5E5A52]'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">cleaning_services</span>
              <span>Clear Local Cache</span>
            </button>
          )}

          {isAuthenticated && (
            confirmLogout ? (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={logout}
                  className="flex-1 min-h-[44px] rounded-full bg-[#F2784B] text-[#14130F] font-label text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[16px]">logout</span>
                  <span>Confirm Log Out</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmLogout(false)}
                  className={`flex-1 min-h-[44px] rounded-full border font-label text-xs font-bold ${
                    isDark ? 'border-[#3A3935] text-white' : 'border-[#E3DAC4] text-[#14130F]'
                  }`}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmLogout(true)}
                className="w-full min-h-[44px] rounded-full bg-[#F2784B] text-[#14130F] font-label text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95"
              >
                <span className="material-symbols-outlined text-[16px]">logout</span>
                <span>Log out</span>
              </button>
            )
          )}
        </section>
      </main>
    </div>
  );
}
