import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

const MAX_TASKS_SCHEDULED = 24;
const REMINDER_BASE_ID = 10000;
const NOTIF_PREFS_KEY = 'dalls_notif_prefs_v1';
const DEFAULT_NOTIF_PREFS = { morningTime: '08:00', eveningTime: '21:00', leadMinutes: 15 };
const TASK_ACTION_TYPE_ID = 'DALLS_TASK_ACTIONS';

export function getNotificationPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(NOTIF_PREFS_KEY) || '{}');
    const validTime = (v, fallback) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v || '')) ? String(v) : fallback);
    const lead = Number(raw?.leadMinutes);
    return {
      morningTime: validTime(raw?.morningTime, DEFAULT_NOTIF_PREFS.morningTime),
      eveningTime: validTime(raw?.eveningTime, DEFAULT_NOTIF_PREFS.eveningTime),
      leadMinutes: [0, 5, 10, 15, 30].includes(lead) ? lead : DEFAULT_NOTIF_PREFS.leadMinutes,
    };
  } catch {
    return { ...DEFAULT_NOTIF_PREFS };
  }
}

export function saveNotificationPrefs(next) {
  const merged = { ...getNotificationPrefs(), ...(next || {}) };
  try {
    localStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(merged));
  } catch {
    // ignore storage errors
  }
  return merged;
}

const parseHourMinute = (hhmm) => {
  const [h, m] = String(hhmm || '08:00').split(':').map(Number);
  return { hour: Number.isFinite(h) ? h : 8, minute: Number.isFinite(m) ? m : 0 };
};
const REMINDER_CHANNEL_ID = 'dalls_reminders_v2';
const LEGACY_CHANNEL_ID = 'dalls_reminders';
const MORNING_NOTIFICATION_ID = 9901;
const EVENING_NOTIFICATION_ID = 9902;
const TEST_NOTIFICATION_ID = 9999;

let actionTypesRegistered = false;
let channelCreated = false;

const hashNotificationId = (key) => {
  let hash = 0;
  const str = String(key || '');
  for (let i = 0; i < str.length; i += 1) {
    hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
  }
  return REMINDER_BASE_ID + (Math.abs(hash) % 900000);
};

const toDateKey = (value) => {
  if (!value) return '';
  return String(value).slice(0, 10);
};

const getLocalTodayKey = () => {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

const formatReminderTime = (dt) => {
  try {
    return dt.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    const h = dt.getHours();
    const m = String(dt.getMinutes()).padStart(2, '0');
    return `${h % 12 || 12}:${m} ${h >= 12 ? 'PM' : 'AM'}`;
  }
};

const buildReminderDate = (task) => {
  if (task.status === 'snoozed' && task.snoozedUntil) {
    const dt = new Date(task.snoozedUntil);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  if (!task.scheduledDate || !task.scheduledTime) return null;
  const datePart = String(task.scheduledDate).slice(0, 10);
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(String(task.scheduledTime).trim());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart) || !timeMatch) return null;
  const [y, m, d] = datePart.split('-').map(Number);
  const dt = new Date(y, m - 1, d, Number(timeMatch[1]), Number(timeMatch[2]), 0, 0);
  return Number.isNaN(dt.getTime()) ? null : dt;
};

const truncateText = (text, max = 140) => {
  const clean = String(text || '').trim().replace(/\s+/g, ' ');
  if (!clean) return '';
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
};

export async function ensureNotificationChannel() {
  if (!Capacitor.isNativePlatform() || channelCreated) return;
  try {
    // Clean up older v1 channel if present so user sees only one clean DALLS Reminders channel
    await LocalNotifications.deleteChannel({ id: LEGACY_CHANNEL_ID }).catch(() => {});
    await LocalNotifications.createChannel({
      id: REMINDER_CHANNEL_ID,
      name: 'DALLS Reminders',
      description: 'Heads-up task reminders, 15-min alerts, and daily briefings',
      importance: 4, // HIGH: sound + heads-up pop-up banner
      visibility: 1, // PUBLIC: visible on lock screen
      vibration: true,
    });
    channelCreated = true;
  } catch {
    // ignore if unsupported
  }
}

export async function ensureNotificationActionTypes() {
  if (!Capacitor.isNativePlatform() || actionTypesRegistered) return;
  try {
    await LocalNotifications.registerActionTypes({
      types: [
        {
          id: TASK_ACTION_TYPE_ID,
          actions: [
            { id: 'done', title: 'Done' },
            { id: 'snooze', title: 'Snooze 1h' },
          ],
        },
      ],
    });
    actionTypesRegistered = true;
  } catch {
    // ignore if unsupported
  }
}

export async function registerNotificationActionHandler({ onDone, onSnooze, onOpen, onOpenView } = {}) {
  if (!Capacitor.isNativePlatform()) return () => {};
  await ensureNotificationChannel();
  await ensureNotificationActionTypes();
  try {
    const handle = await LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
      const extra = event?.notification?.extra || {};
      if (extra.openView) {
        onOpenView?.(extra.openView);
        return;
      }
      const taskId = extra.taskId;
      if (!taskId) return;
      if (event.actionId === 'done') onDone?.(taskId);
      else if (event.actionId === 'snooze') onSnooze?.(taskId);
      else onOpen?.(taskId);
    });
    return () => handle.remove().catch(() => {});
  } catch {
    return () => {};
  }
}

export async function requestLocalNotificationPermission() {
  if (!Capacitor.isNativePlatform()) {
    if (typeof Notification !== 'undefined') {
      try {
        return (await Notification.requestPermission()) === 'granted';
      } catch {
        return false;
      }
    }
    return false;
  }
  try {
    const current = await LocalNotifications.checkPermissions();
    if (current.display === 'granted') return true;
    const requested = await LocalNotifications.requestPermissions();
    return requested.display === 'granted';
  } catch {
    return false;
  }
}

export async function cancelAllTaskReminders({ includeTest = true } = {}) {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const pending = await LocalNotifications.getPending();
    const toCancel = (pending?.notifications || []).filter(
      (n) => includeTest || n.id !== TEST_NOTIFICATION_ID
    );
    if (toCancel.length) {
      await LocalNotifications.cancel({
        notifications: toCancel.map((n) => ({ id: n.id })),
      });
    }
  } catch {
    // ignore errors when plugin is unavailable
  }
}

export async function sendTestLocalNotification() {
  if (!Capacitor.isNativePlatform()) {
    if (typeof Notification !== 'undefined') {
      try {
        const perm = Notification.permission === 'granted'
          ? 'granted'
          : await Notification.requestPermission();
        if (perm !== 'granted') return false;
        new Notification('Heads up from DALLS!', {
          body: 'You’ll get a 15-min heads-up + exact-time reminder just like this.',
        });
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }
  try {
    const granted = await requestLocalNotificationPermission();
    if (!granted) return false;
    await ensureNotificationChannel();
    const sampleTime = formatReminderTime(new Date(Date.now() + 15 * 60 * 1000));
    await LocalNotifications.schedule({
      notifications: [
        {
          id: TEST_NOTIFICATION_ID,
          channelId: REMINDER_CHANNEL_ID,
          smallIcon: 'ic_stat_dalls',
          iconColor: '#5B45E8',
          title: 'Hey! DALLS reminders are live',
          body: `Like this: "In 15 mins: Your task at ${sampleTime}" — right on your lock screen.`,
          largeBody: `Heads-up reminders are ready! For every timed task, DALLS will nudge you 15 mins early and again right on time with Done & Snooze 1h buttons. Plus 8:00 AM morning and 9:00 PM wrap-up alerts.`,
          summaryText: sampleTime,
          schedule: { at: new Date(Date.now() + 3000), allowWhileIdle: true },
          extra: { openView: 'today' },
        },
      ],
    });
    return true;
  } catch {
    return false;
  }
}

export async function syncTaskReminders(tasks = [], enabled = false) {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await ensureNotificationChannel();
    await ensureNotificationActionTypes();
    await cancelAllTaskReminders({ includeTest: !enabled });
    if (!enabled) return;

    const perms = await LocalNotifications.checkPermissions();
    if (perms.display !== 'granted') return;

    const nowMs = Date.now();
    const safeTasks = Array.isArray(tasks) ? tasks : [];
    const activeTasks = safeTasks.filter(
      (t) => t && !['completed', 'cancelled', 'skipped'].includes(t.status)
    );

    // Build Swiggy-style 15-min heads-up + exact-time reminders for upcoming scheduled tasks
    const upcomingTasks = activeTasks
      .map((task) => ({ task, at: buildReminderDate(task) }))
      .filter(({ at }) => at && at.getTime() > nowMs + 15000)
      .sort((a, b) => a.at.getTime() - b.at.getTime())
      .slice(0, MAX_TASKS_SCHEDULED);

    const notifPrefs = getNotificationPrefs();
    const leadMs = notifPrefs.leadMinutes * 60 * 1000;
    const morningHM = parseHourMinute(notifPrefs.morningTime);
    const eveningHM = parseHourMinute(notifPrefs.eveningTime);

    const notifications = [];
    for (const { task, at } of upcomingTasks) {
      const timeLabel = formatReminderTime(at);
      const areaLabel = task.areas?.name ? ` · ${task.areas.name}` : '';
      const notesPreview = truncateText(task.description || task.notes);
      const isUrgent = task.priority === 'urgent';

      // 1) Customizable heads-up pre-reminder (just before task time)
      const preAt = leadMs > 0 ? new Date(at.getTime() - leadMs) : null;
      if (preAt && preAt.getTime() > nowMs + 15000 && task.status !== 'snoozed') {
        const mins = notifPrefs.leadMinutes;
        notifications.push({
          id: hashNotificationId(`${task.id}:pre`),
          channelId: REMINDER_CHANNEL_ID,
          smallIcon: 'ic_stat_dalls',
          iconColor: '#5B45E8',
          title: isUrgent
            ? `Urgent in ${mins} mins: ${task.title}`
            : `Heads up! ${mins} mins to go`,
          body: isUrgent
            ? `Starts at ${timeLabel}${areaLabel}. Ready up!`
            : `"${task.title}" starts at ${timeLabel}${areaLabel}.`,
          largeBody: notesPreview
            ? `"${task.title}" starts at ${timeLabel}${areaLabel}.\n${notesPreview}`
            : `"${task.title}" is coming up at ${timeLabel}${areaLabel}. Time to wrap up and switch gears!`,
          summaryText: `At ${timeLabel}`,
          schedule: { at: preAt, allowWhileIdle: true },
          extra: { taskId: task.id },
        });
      }

      // 2) Exact-time main reminder with Done & Snooze 1h shade buttons
      notifications.push({
        id: hashNotificationId(task.id),
        channelId: REMINDER_CHANNEL_ID,
        smallIcon: 'ic_stat_dalls',
        iconColor: '#5B45E8',
        title: isUrgent
          ? `Right now! ${task.title}`
          : `It's time: ${task.title}`,
        body: `Scheduled for ${timeLabel}${areaLabel} · Tap Done or Snooze 1h`,
        largeBody: notesPreview
          ? `You have "${task.title}" at ${timeLabel}${areaLabel}.\n${notesPreview}`
          : `You have "${task.title}" right now (${timeLabel}${areaLabel}). Mark it Done when finished or Snooze 1h.`,
        summaryText: timeLabel,
        actionTypeId: TASK_ACTION_TYPE_ID,
        schedule: { at, allowWhileIdle: true },
        extra: { taskId: task.id },
      });
    }

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }

    // Dynamic Swiggy-style daily briefings (scheduled even with 0 tasks)
    const todayKey = getLocalTodayKey();
    const todayTasks = activeTasks.filter((t) => toDateKey(t.scheduledDate) === todayKey);
    const sortedToday = [...todayTasks].sort((a, b) => {
      const rank = { urgent: 0, high: 1, medium: 2, low: 3 };
      return (rank[a.priority] ?? 2) - (rank[b.priority] ?? 2);
    });
    const topTask = sortedToday[0];

    const morningTitle = todayTasks.length > 0
      ? `Good morning! ${todayTasks.length} thing${todayTasks.length === 1 ? '' : 's'} on today's plate`
      : 'Good morning! Fresh slate today';
    const morningBody = topTask
      ? `Start strong with "${topTask.title}". Tap to view your day.`
      : 'Nothing scheduled yet — tap to add your #1 priority.';

    const eveningTitle = 'Evening wrap-up — how did today go?';
    const eveningBody = todayTasks.length > 0
      ? `${todayTasks.length} task${todayTasks.length === 1 ? '' : 's'} still open today. Triage them for tomorrow in 1 tap.`
      : 'You cleared your plate today! Log your win before bed.';

    await LocalNotifications.schedule({
      notifications: [
        {
          id: MORNING_NOTIFICATION_ID,
          channelId: REMINDER_CHANNEL_ID,
          smallIcon: 'ic_stat_dalls',
          iconColor: '#5B45E8',
          title: morningTitle,
          body: morningBody,
          largeBody: morningBody,
          summaryText: 'Morning Briefing',
          schedule: { on: morningHM, allowWhileIdle: true },
          extra: { openView: 'today' },
        },
        {
          id: EVENING_NOTIFICATION_ID,
          channelId: REMINDER_CHANNEL_ID,
          smallIcon: 'ic_stat_dalls',
          iconColor: '#5B45E8',
          title: eveningTitle,
          body: eveningBody,
          largeBody: eveningBody,
          summaryText: 'Evening Check-in',
          schedule: { on: eveningHM, allowWhileIdle: true },
          extra: { openView: 'log-review' },
        },
      ],
    });
  } catch {
    // never crash UI on notification scheduling failure
  }
}
