import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AppContext, useApp } from './appContextObject';
import {
  authApi,
  tasksApi,
  areasApi,
  projectsApi,
  goalsApi,
  habitsApi,
  getToken,
  hydrateToken,
  setToken,
  clearToken,
} from '../services/api';
import { clearDallsStorage } from '../utils/storage';
import { hapticLight, hapticSuccess } from '../utils/haptics';
import { syncTaskReminders, cancelAllTaskReminders, registerNotificationActionHandler } from '../utils/notifications';
import { playFocusChime, playTaskDoneChime } from '../utils/sounds';
import {
  saveWorkspaceSnapshot,
  loadWorkspaceSnapshot,
  getOfflineQueue,
  enqueueOfflineAction,
  flushOfflineQueue,
  clearOfflineCache,
} from '../utils/offlineCache';

export { useApp };

export const AppProvider = ({ children }) => {
  const [currentView, setCurrentView] = useState('splash');
  const [history, setHistory] = useState([]);
  const [theme, setTheme] = useState(() => sessionStorage.getItem('dalls_theme') || 'dark');
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);
  const [isMenuSheetOpen, setIsMenuSheetOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine !== false : true));
  const [pendingSyncCount, setPendingSyncCount] = useState(() => getOfflineQueue().length);
  const [toast, setToast] = useState({ open: false, message: '', undoLabel: '', hasUndo: false });
  const [dallsTone, setDallsTone] = useState('2'); // 1 = Gentle, 2 = Balanced, 3 = Firm

  // Auth & Backend Data State
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [tasks, setTasks] = useState([]);
  const [areas, setAreas] = useState([]);
  const [projects, setProjects] = useState([]);
  const [goals, setGoals] = useState([]);
  const [habits, setHabits] = useState([]);
  const [tasksLoading, setTasksLoading] = useState(false);

  // Cross-screen selection & handoff state
  const [selectedTask, setSelectedTask] = useState(null);
  const [selectedProject, setSelectedProject] = useState(null);
  const [pendingAuthEmail, setPendingAuthEmail] = useState('');
  const [activeChatSessionId, setActiveChatSessionId] = useState(null);
  const [activeDecisionDraft, setActiveDecisionDraft] = useState(null);
  const [focusConfig, setFocusConfig] = useState({ topic: '', durationSeconds: null });
  const [taskDraftDefaults, setTaskDraftDefaults] = useState(null);
  const [workHelperContext, setWorkHelperContext] = useState(null);

  // Focus Pomodoro Timer
  const [focusTime, setFocusTime] = useState(25 * 60);
  const [isFocusRunning, setIsFocusRunning] = useState(false);

  const currentViewRef = useRef(currentView);
  currentViewRef.current = currentView;

  const historyRef = useRef(history);
  historyRef.current = history;

  const toastTimerRef = useRef(null);
  const toastUndoRef = useRef(null);

  const hideToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    toastUndoRef.current = null;
    setToast({ open: false, message: '', undoLabel: '', hasUndo: false });
  }, []);

  const showToast = useCallback((message = '', options = {}) => {
    if (!message) return;
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    const { onUndo, undoLabel = 'Undo', duration = 4000 } = options || {};
    toastUndoRef.current = typeof onUndo === 'function' ? onUndo : null;
    setToast({
      open: true,
      message: typeof message === 'string' ? message : String(message),
      undoLabel,
      hasUndo: typeof onUndo === 'function',
    });
    toastTimerRef.current = setTimeout(() => {
      toastUndoRef.current = null;
      toastTimerRef.current = null;
      setToast({ open: false, message: '', undoLabel: '', hasUndo: false });
    }, duration);
  }, []);

  const triggerToastUndo = useCallback(async () => {
    const handler = toastUndoRef.current;
    hideToast();
    if (handler) {
      try {
        await handler();
      } catch (err) {
        showToast(err?.message || 'Could not undo action');
      }
    }
  }, [hideToast, showToast]);

  const applyProfilePreferences = useCallback((prof) => {
    if (!prof) return;
    setProfile(prof);
    if (prof.dallsTone !== undefined && prof.dallsTone !== null) {
      setDallsTone(String(prof.dallsTone));
    }
    if (prof.theme) setTheme(prof.theme);
    if (prof.focusDuration) setFocusTime(prof.focusDuration);
  }, []);

  const clearDomainState = useCallback(() => {
    setUser(null);
    setProfile(null);
    setTasks([]);
    setAreas([]);
    setProjects([]);
    setGoals([]);
    setHabits([]);
    setSelectedTask(null);
    setSelectedProject(null);
    setActiveChatSessionId(null);
    setActiveDecisionDraft(null);
    setFocusConfig({ topic: '', durationSeconds: null });
    setTaskDraftDefaults(null);
    setWorkHelperContext(null);
    setIsFocusRunning(false);
    clearDallsStorage();
    clearOfflineCache();
    setPendingSyncCount(0);
  }, []);

  const navigate = useCallback((viewId, trackHistory = true) => {
    if (!viewId) return;
    const prevView = currentViewRef.current;
    if (trackHistory && prevView && prevView !== viewId) {
      setHistory((prev) => [...prev, prevView]);
    }
    currentViewRef.current = viewId;
    setCurrentView(viewId);
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (window.location.hash !== `#${viewId}`) {
      window.location.hash = viewId;
    }
  }, []);

  const refreshData = useCallback(async () => {
    if (!getToken()) return false;
    setTasksLoading(true);
    try {
      const [tasksData, areasData, projectsData, goalsData, habitsData] = await Promise.all([
        tasksApi.list(),
        areasApi.list(),
        projectsApi.list(),
        goalsApi.list().catch(() => ({ goals: [] })),
        habitsApi.list().catch(() => ({ habits: [] })),
      ]);
      const snapshot = {
        tasks: tasksData.tasks || [],
        areas: areasData.areas || [],
        projects: projectsData.projects || [],
        goals: goalsData.goals || [],
        habits: habitsData.habits || [],
      };
      setTasks(snapshot.tasks);
      setAreas(snapshot.areas);
      setProjects(snapshot.projects);
      setGoals(snapshot.goals);
      setHabits(snapshot.habits);
      saveWorkspaceSnapshot(snapshot);
      return true;
    } catch (err) {
      if (err.status === 401) {
        clearToken();
        clearDomainState();
      } else {
        const cached = loadWorkspaceSnapshot();
        if (cached) {
          setTasks(cached.tasks || []);
          setAreas(cached.areas || []);
          setProjects(cached.projects || []);
          setGoals(cached.goals || []);
          setHabits(cached.habits || []);
        }
      }
      return false;
    } finally {
      setTasksLoading(false);
    }
  }, [clearDomainState]);

  // Global 401 handler
  useEffect(() => {
    const handleUnauthorized = () => {
      clearToken();
      clearDomainState();
      navigate('login', false);
      showToast('Session expired. Please log in again.');
    };
    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, [clearDomainState, navigate, showToast]);

  // Restore session on mount (hydrating native Preferences storage if available)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const token = await hydrateToken();
      if (!token) {
        if (!cancelled) setAuthChecked(true);
        return;
      }
      try {
        const data = await authApi.me();
        if (!cancelled && data?.user) {
          setUser(data.user);
          try {
            localStorage.setItem('dalls_cached_user_v1', JSON.stringify(data.user));
          } catch { /* ignore */ }
          applyProfilePreferences(data.profile || data.user.profile);
          await refreshData();
        }
      } catch (err) {
        if (!cancelled) {
          if (err?.status === 401) {
            clearToken();
            clearDomainState();
            try { localStorage.removeItem('dalls_cached_user_v1'); } catch { /* ignore */ }
          } else {
            // Offline / transient network error: keep token & restore cached workspace snapshot
            try {
              const rawUser = localStorage.getItem('dalls_cached_user_v1');
              if (rawUser) setUser(JSON.parse(rawUser));
            } catch { /* ignore */ }
            const cached = loadWorkspaceSnapshot();
            if (cached) {
              setTasks(cached.tasks || []);
              setAreas(cached.areas || []);
              setProjects(cached.projects || []);
              setGoals(cached.goals || []);
              setHabits(cached.habits || []);
            }
          }
        }
      } finally {
        if (!cancelled) setAuthChecked(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [applyProfilePreferences, clearDomainState, refreshData]);

  // Keep native Android scheduled task reminders & offline snapshot in sync
  useEffect(() => {
    if (!user) return;
    syncTaskReminders(tasks, Boolean(profile?.notificationEnabled));
    saveWorkspaceSnapshot({ tasks, areas, projects, goals, habits });
  }, [user, tasks, areas, projects, goals, habits, profile?.notificationEnabled]);

  // Monitor network status and auto-replay queued offline actions on reconnect
  useEffect(() => {
    const syncQueue = async () => {
      if (!getToken() || getOfflineQueue().length === 0) return;
      const result = await flushOfflineQueue({
        completeTask: ({ id }) => tasksApi.complete(id),
        snoozeTask: ({ id, snoozedUntil, description }) => tasksApi.snooze(id, snoozedUntil, description),
        skipTask: ({ id, description }) => tasksApi.skip(id, description),
      });
      setPendingSyncCount(result.remaining);
      if (result.synced > 0) {
        showToast(`Synced ${result.synced} offline update${result.synced === 1 ? '' : 's'}`);
        refreshData().catch(() => {});
      }
    };

    const handleOnline = () => {
      setIsOnline(true);
      syncQueue();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    if (navigator.onLine !== false) syncQueue();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [refreshData, showToast]);

  // Apply theme to html / body and sync native Android StatusBar
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    sessionStorage.setItem('dalls_theme', theme);

    if (theme === 'dark') {
      html.classList.add('dark');
      body.classList.remove('theme-light');
      body.classList.add('theme-dark');
      body.style.backgroundColor = '#0E0E0C';
      body.style.color = '#FFFFFF';
    } else {
      html.classList.remove('dark');
      body.classList.remove('theme-dark');
      body.classList.add('theme-light');
      body.style.backgroundColor = '#FAF5EA';
      body.style.color = '#14130F';
    }

    if (Capacitor.isNativePlatform()) {
      StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
      StatusBar.setStyle({ style: theme === 'dark' ? Style.Dark : Style.Light }).catch(() => {});
      StatusBar.setBackgroundColor({ color: theme === 'dark' ? '#0E0E0C' : '#FAF5EA' }).catch(() => {});
    }
  }, [theme]);

  // Focus timer countdown without recreating interval every second
  useEffect(() => {
    if (!isFocusRunning) return undefined;
    const interval = setInterval(() => {
      setFocusTime((prev) => {
        if (prev <= 1) {
          setIsFocusRunning(false);
          playFocusChime(profile?.soundEnabled !== false);
          hapticSuccess();
          showToast('Focus session complete!');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isFocusRunning, showToast, profile?.soundEnabled]);

  const toggleFocusTimer = () => setIsFocusRunning((prev) => !prev);
  const resetFocusTimer = useCallback((seconds) => {
    setIsFocusRunning(false);
    setFocusTime(seconds ?? profile?.focusDuration ?? 25 * 60);
  }, [profile]);

  const startFocusSession = useCallback(({ task = null, topic = '', durationSeconds = null } = {}) => {
    setSelectedTask(task || null);
    const targetDuration = durationSeconds ?? profile?.focusDuration ?? 25 * 60;
    setFocusConfig({ topic, durationSeconds: targetDuration });
    setFocusTime(targetDuration);
    setIsFocusRunning(false);
    navigate('focus-session');
  }, [navigate, profile]);

  const openAddTaskWithDefaults = useCallback((defaults = null) => {
    setSelectedTask(null);
    setTaskDraftDefaults(defaults);
    navigate('add-task');
  }, [navigate]);

  const clearTaskDraftDefaults = useCallback(() => setTaskDraftDefaults(null), []);

  const goBack = useCallback(() => {
    const prev = historyRef.current;
    if (prev.length > 0) {
      const target = prev[prev.length - 1];
      const next = prev.slice(0, -1);
      historyRef.current = next;
      setHistory(next);
      navigate(target, false);
      return;
    }
    navigate(user ? 'today' : 'login', false);
  }, [navigate, user]);

  const toggleTheme = useCallback(async () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    if (getToken()) {
      try {
        const data = await authApi.updateSettings({ theme: nextTheme });
        if (data?.profile) setProfile(data.profile);
        return { theme: nextTheme, synced: true };
      } catch {
        return { theme: nextTheme, synced: false };
      }
    }
    return { theme: nextTheme, synced: true };
  }, [theme]);

  const openVoiceCapture = () => setIsVoiceModalOpen(true);
  const closeVoiceCapture = () => setIsVoiceModalOpen(false);

  const openMenuSheet = () => setIsMenuSheetOpen(true);
  const closeMenuSheet = () => setIsMenuSheetOpen(false);

  const openSearch = () => setIsSearchOpen(true);
  const closeSearch = () => setIsSearchOpen(false);

  // Auth actions
  const login = async (email, password) => {
    setAuthLoading(true);
    try {
      clearDallsStorage();
      const data = await authApi.login({ email, password });
      setToken(data.token);
      setUser(data.user);
      applyProfilePreferences(data.profile || data.user?.profile);
      setAuthChecked(true);
      await refreshData();
      return data.user;
    } finally {
      setAuthLoading(false);
    }
  };

  const register = async ({ email, username, password, fullName }) => {
    setAuthLoading(true);
    try {
      clearDallsStorage();
      const derivedUsername =
        username ||
        email
          .split('@')[0]
          .replace(/[^a-zA-Z0-9_-]/g, '')
          .slice(0, 20) ||
        `user_${Date.now()}`;
      const data = await authApi.register({
        email,
        username: derivedUsername.length >= 3 ? derivedUsername : `${derivedUsername}_1`,
        password,
        fullName,
      });
      setToken(data.token);
      setUser(data.user);
      applyProfilePreferences(data.profile || data.user?.profile);
      setAuthChecked(true);
      await refreshData();
      return data.user;
    } finally {
      setAuthLoading(false);
    }
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch {
      // Ignore network errors on logout
    }
    cancelAllTaskReminders().catch(() => {});
    clearToken();
    clearDomainState();
    setHistory([]);
    navigate('login', false);
  };

  const updateProfile = async (payload) => {
    const data = await authApi.updateProfile(payload);
    if (data?.user) {
      setUser(data.user);
      if (data.user.profile) applyProfilePreferences(data.user.profile);
    }
    return data?.user;
  };

  const updateSettings = async (payload) => {
    const data = await authApi.updateSettings(payload);
    if (data?.profile) {
      applyProfilePreferences(data.profile);
    }
    return data?.profile;
  };

  // Task actions
  const createTask = async (payload) => {
    const data = await tasksApi.create(payload);
    if (data?.task) {
      setTasks((prev) => [data.task, ...prev]);
    }
    return data.task;
  };

  const updateTask = async (id, payload) => {
    const data = await tasksApi.update(id, payload);
    if (data?.task) {
      setTasks((prev) => prev.map((t) => (t.id === id ? data.task : t)));
      if (selectedTask?.id === id) setSelectedTask(data.task);
    }
    return data.task;
  };

  const completeTask = async (id) => {
    try {
      const data = await tasksApi.complete(id);
      if (data?.task) {
        hapticSuccess();
        playTaskDoneChime(profile?.soundEnabled !== false);
        setTasks((prev) => prev.map((t) => (t.id === id ? data.task : t)));
        if (selectedTask?.id === id) setSelectedTask(data.task);
        if (data.task.isRecurring) {
          refreshData().catch(() => {});
        }
      }
      return data.task;
    } catch (err) {
      if (!err?.status || navigator.onLine === false) {
        const count = enqueueOfflineAction({ type: 'completeTask', payload: { id } });
        setPendingSyncCount(count);
        hapticSuccess();
        playTaskDoneChime(profile?.soundEnabled !== false);
        let optimistic = null;
        setTasks((prev) =>
          prev.map((t) => {
            if (t.id !== id) return t;
            optimistic = { ...t, status: 'completed', completedAt: new Date().toISOString() };
            return optimistic;
          })
        );
        if (selectedTask?.id === id && optimistic) setSelectedTask(optimistic);
        return optimistic;
      }
      throw err;
    }
  };

  const snoozeTask = async (id, snoozedUntil, description) => {
    try {
      const data = await tasksApi.snooze(id, snoozedUntil, description);
      if (data?.task) {
        hapticLight();
        setTasks((prev) => prev.map((t) => (t.id === id ? data.task : t)));
        if (selectedTask?.id === id) setSelectedTask(data.task);
      }
      return data.task;
    } catch (err) {
      if (!err?.status || navigator.onLine === false) {
        const count = enqueueOfflineAction({ type: 'snoozeTask', payload: { id, snoozedUntil, description } });
        setPendingSyncCount(count);
        hapticLight();
        let optimistic = null;
        setTasks((prev) =>
          prev.map((t) => {
            if (t.id !== id) return t;
            optimistic = {
              ...t,
              status: 'snoozed',
              snoozedUntil,
              snoozeCount: (Number(t.snoozeCount) || 0) + 1,
              ...(description !== undefined ? { description } : {}),
            };
            return optimistic;
          })
        );
        if (selectedTask?.id === id && optimistic) setSelectedTask(optimistic);
        return optimistic;
      }
      throw err;
    }
  };

  const skipTask = async (id, description) => {
    try {
      const data = await tasksApi.skip(id, description);
      if (data?.task) {
        hapticLight();
        setTasks((prev) => prev.map((t) => (t.id === id ? data.task : t)));
        if (selectedTask?.id === id) setSelectedTask(data.task);
      }
      return data.task;
    } catch (err) {
      if (!err?.status || navigator.onLine === false) {
        const count = enqueueOfflineAction({ type: 'skipTask', payload: { id, description } });
        setPendingSyncCount(count);
        hapticLight();
        let optimistic = null;
        setTasks((prev) =>
          prev.map((t) => {
            if (t.id !== id) return t;
            optimistic = {
              ...t,
              status: 'skipped',
              ...(description !== undefined ? { description } : {}),
            };
            return optimistic;
          })
        );
        if (selectedTask?.id === id && optimistic) setSelectedTask(optimistic);
        return optimistic;
      }
      throw err;
    }
  };

  // Wire native Android notification shade buttons (Done / Snooze 1h)
  const completeTaskRef = useRef(completeTask);
  completeTaskRef.current = completeTask;
  const snoozeTaskRef = useRef(snoozeTask);
  snoozeTaskRef.current = snoozeTask;
  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;

  useEffect(() => {
    let cleanup = () => {};
    registerNotificationActionHandler({
      onDone: async (taskId) => {
        try {
          await completeTaskRef.current(taskId);
          showToast('Task marked done from reminder');
        } catch {
          showToast('Could not complete task from reminder');
        }
      },
      onSnooze: async (taskId) => {
        try {
          const oneHourLater = new Date(Date.now() + 60 * 60 * 1000).toISOString();
          await snoozeTaskRef.current(taskId, oneHourLater);
          showToast('Snoozed 1 hour');
        } catch {
          showToast('Could not snooze task');
        }
      },
      onOpen: (taskId) => {
        const found = (tasksRef.current || []).find((t) => t.id === taskId);
        if (found) {
          setSelectedTask(found);
          navigate('task-detail');
        } else {
          navigate('today');
        }
      },
      onOpenView: (view) => {
        if (view) navigate(view);
      },
    }).then((fn) => {
      cleanup = fn;
    });
    return () => cleanup();
  }, [navigate, showToast]);

  const deleteTask = async (id) => {
    await tasksApi.remove(id);
    setTasks((prev) => prev.filter((t) => t.id !== id));
    if (selectedTask?.id === id) setSelectedTask(null);
  };

  // Area & Project actions
  const createArea = async (payload) => {
    const data = await areasApi.create(payload);
    if (data?.area) setAreas((prev) => [...prev, data.area]);
    return data?.area;
  };

  const deleteArea = async (id) => {
    await areasApi.remove(id);
    setAreas((prev) => prev.filter((a) => a.id !== id));
  };

  const createProject = async (payload) => {
    const data = await projectsApi.create(payload);
    if (data?.project) setProjects((prev) => [data.project, ...prev]);
    return data?.project;
  };

  const deleteProject = async (id) => {
    await projectsApi.remove(id);
    setProjects((prev) => prev.filter((p) => p.id !== id));
    if (selectedProject?.id === id) setSelectedProject(null);
  };

  // Goal actions
  const createGoal = async (payload) => {
    const data = await goalsApi.create(payload);
    if (data?.goal) setGoals((prev) => [data.goal, ...prev]);
    return data?.goal;
  };

  const updateGoal = async (id, payload) => {
    const data = await goalsApi.update(id, payload);
    if (data?.goal) setGoals((prev) => prev.map((g) => (g.id === id ? data.goal : g)));
    return data?.goal;
  };

  const deleteGoal = async (id) => {
    await goalsApi.remove(id);
    setGoals((prev) => prev.filter((g) => g.id !== id));
  };

  // Habit actions
  const createHabit = async (payload) => {
    const data = await habitsApi.create(payload);
    if (data?.habit) setHabits((prev) => [data.habit, ...prev]);
    return data?.habit;
  };

  const updateHabit = async (id, payload) => {
    const data = await habitsApi.update(id, payload);
    if (data?.habit) setHabits((prev) => prev.map((h) => (h.id === id ? data.habit : h)));
    return data?.habit;
  };

  const logHabit = async (id, payload = {}) => {
    const data = await habitsApi.log(id, payload);
    hapticSuccess();
    const listRes = await habitsApi.list().catch(() => null);
    if (listRes?.habits) setHabits(listRes.habits);
    return data?.log;
  };

  const deleteHabit = async (id) => {
    await habitsApi.remove(id);
    setHabits((prev) => prev.filter((h) => h.id !== id));
  };

  return (
    <AppContext.Provider
      value={{
        currentView,
        navigate,
        goBack,
        theme,
        toggleTheme,
        isVoiceModalOpen,
        openVoiceCapture,
        closeVoiceCapture,
        isMenuSheetOpen,
        openMenuSheet,
        closeMenuSheet,
        isSearchOpen,
        openSearch,
        closeSearch,
        isOnline,
        pendingSyncCount,
        toast,
        showToast,
        hideToast,
        triggerToastUndo,
        dallsTone,
        setDallsTone,
        focusTime,
        setFocusTime,
        isFocusRunning,
        setIsFocusRunning,
        toggleFocusTimer,
        resetFocusTimer,
        focusConfig,
        setFocusConfig,
        startFocusSession,
        user,
        profile,
        isAuthenticated: Boolean(user),
        authLoading,
        authChecked,
        pendingAuthEmail,
        setPendingAuthEmail,
        activeChatSessionId,
        setActiveChatSessionId,
        activeDecisionDraft,
        setActiveDecisionDraft,
        taskDraftDefaults,
        openAddTaskWithDefaults,
        clearTaskDraftDefaults,
        workHelperContext,
        setWorkHelperContext,
        login,
        register,
        logout,
        updateProfile,
        updateSettings,
        tasks,
        areas,
        projects,
        goals,
        habits,
        tasksLoading,
        selectedTask,
        setSelectedTask,
        selectedProject,
        setSelectedProject,
        refreshData,
        createTask,
        updateTask,
        completeTask,
        snoozeTask,
        skipTask,
        deleteTask,
        createArea,
        deleteArea,
        createProject,
        deleteProject,
        createGoal,
        updateGoal,
        deleteGoal,
        createHabit,
        updateHabit,
        logHabit,
        deleteHabit,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};
