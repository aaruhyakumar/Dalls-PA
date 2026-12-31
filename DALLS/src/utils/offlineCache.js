const CACHE_KEY = 'dalls_offline_snapshot_v1';
const QUEUE_KEY = 'dalls_offline_queue_v1';

export function saveWorkspaceSnapshot(snapshot) {
  try {
    const payload = {
      savedAt: new Date().toISOString(),
      tasks: Array.isArray(snapshot.tasks) ? snapshot.tasks : [],
      areas: Array.isArray(snapshot.areas) ? snapshot.areas : [],
      projects: Array.isArray(snapshot.projects) ? snapshot.projects : [],
      goals: Array.isArray(snapshot.goals) ? snapshot.goals : [],
      habits: Array.isArray(snapshot.habits) ? snapshot.habits : [],
    };
    localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export function loadWorkspaceSnapshot() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function getOfflineQueue() {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function enqueueOfflineAction(action) {
  try {
    const queue = getOfflineQueue();
    queue.push({
      id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
      ...action,
    });
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
    return queue.length;
  } catch {
    return 0;
  }
}

export function clearOfflineCache() {
  try {
    localStorage.removeItem(CACHE_KEY);
    localStorage.removeItem(QUEUE_KEY);
  } catch {
    // ignore
  }
}

export function replaceOfflineQueue(queue) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // ignore
  }
}

export async function flushOfflineQueue(executors) {
  const queue = getOfflineQueue();
  if (queue.length === 0) return { synced: 0, remaining: 0 };

  const remaining = [];
  let synced = 0;

  for (const item of queue) {
    try {
      const fn = executors[item.type];
      if (!fn) continue;
      await fn(item.payload);
      synced += 1;
    } catch (err) {
      // Drop permanently invalid client errors (4xx except 408/429); keep network/5xx errors
      if (err?.status && err.status >= 400 && err.status < 500 && err.status !== 408 && err.status !== 429) {
        continue;
      }
      remaining.push(item);
    }
  }

  replaceOfflineQueue(remaining);
  return { synced, remaining: remaining.length };
}
