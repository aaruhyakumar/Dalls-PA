import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5050/api/v1';
const TOKEN_KEY = 'dalls_token';
const MAX_RETRIES = 3;
const RETRY_DELAY = 1000; // 1 second

// In-memory cache synced with Capacitor Preferences (native persistent login) or sessionStorage (web)
let cachedToken = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(TOKEN_KEY) : null;

export const hydrateToken = async () => {
  if (Capacitor.isNativePlatform()) {
    try {
      const { value } = await Preferences.get({ key: TOKEN_KEY });
      if (value) {
        cachedToken = value;
        sessionStorage.setItem(TOKEN_KEY, value);
        return value;
      }
    } catch {
      // fall through to sessionStorage
    }
  }
  cachedToken = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(TOKEN_KEY) : null;
  return cachedToken;
};

export const getToken = () => cachedToken || (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(TOKEN_KEY) : null);

export const setToken = (token) => {
  if (token) {
    cachedToken = token;
    sessionStorage.setItem(TOKEN_KEY, token);
    if (Capacitor.isNativePlatform()) {
      Preferences.set({ key: TOKEN_KEY, value: token }).catch(() => {});
    }
  }
};

export const clearToken = () => {
  cachedToken = null;
  sessionStorage.removeItem(TOKEN_KEY);
  if (Capacitor.isNativePlatform()) {
    Preferences.remove({ key: TOKEN_KEY }).catch(() => {});
  }
};

/**
 * Sleep utility for retry delay
 */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Determine if error is retryable
 */
const isRetryableError = (error) => {
  if (!error.status) return true; // Network errors
  return error.status >= 500 || error.status === 429; // Server errors or rate limiting
};

/**
 * Main request function with retry logic and error handling
 */
async function request(path, options = {}) {
  const { retries = 0, maxRetries = MAX_RETRIES, skipAuthClear = false, timeoutMs = 25000, ...fetchOptions } = options;

  const token = getToken();
  const method = (fetchOptions.method || 'GET').toUpperCase();
  const canRetry = method === 'GET';
  const hasJsonBody = fetchOptions.body !== undefined && !(fetchOptions.body instanceof FormData);

  const headers = {
    ...(hasJsonBody ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(fetchOptions.headers || {}),
  };

  const controller = !fetchOptions.signal && timeoutMs > 0 ? new AbortController() : null;
  const timeoutTimer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...fetchOptions,
      headers,
      signal: fetchOptions.signal || controller?.signal,
    });
    if (timeoutTimer) clearTimeout(timeoutTimer);

    if (response.status === 204) {
      return null;
    }

    let payload = {};
    try {
      payload = await response.json();
    } catch {
      payload = {};
    }

    if (!response.ok || payload.success === false) {
      const message = payload?.error?.message || payload?.message || `Request failed (${response.status})`;
      const error = new Error(message);
      error.status = response.status;
      error.code = payload?.error?.code;
      error.details = payload?.error?.details;

      const isAuthCredentialAttempt =
        path.startsWith('/auth/login') || path.startsWith('/auth/register');

      if (response.status === 401 && !isAuthCredentialAttempt && !skipAuthClear) {
        clearToken();
        window.dispatchEvent(new CustomEvent('auth:unauthorized'));
      }

      if (canRetry && isRetryableError(error) && retries < maxRetries) {
        await sleep(RETRY_DELAY * (retries + 1));
        return request(path, { ...options, retries: retries + 1, maxRetries });
      }

      throw error;
    }

    if (timeoutTimer) clearTimeout(timeoutTimer);
    return payload.data !== undefined ? payload.data : payload;
  } catch (error) {
    if (timeoutTimer) clearTimeout(timeoutTimer);
    if (error.name === 'AbortError') {
      throw error;
    }
    if (canRetry && !error.status && retries < maxRetries) {
      await sleep(RETRY_DELAY * (retries + 1));
      return request(path, { ...options, retries: retries + 1, maxRetries });
    }
    throw error;
  }
}

export const authApi = {
  register: (data) => request('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  login: (data) => request('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  me: () => request('/auth/me'),
  updateProfile: (data) => request('/auth/profile', { method: 'PUT', body: JSON.stringify(data) }),
  updateSettings: (data) => request('/auth/settings', { method: 'PATCH', body: JSON.stringify(data) }),
  changePassword: (data) => request('/auth/change-password', { method: 'POST', body: JSON.stringify(data) }),
};

export const tasksApi = {
  list: (params = {}) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return request(`/tasks${query ? `?${query}` : ''}`);
  },
  get: (id) => request(`/tasks/${id}`),
  create: (data) => request('/tasks', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, data) => request(`/tasks/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  complete: (id) => request(`/tasks/${id}/complete`, { method: 'POST' }),
  snooze: (id, snoozedUntil, description) =>
    request(`/tasks/${id}/snooze`, {
      method: 'POST',
      body: JSON.stringify({
        snoozedUntil,
        ...(description !== undefined ? { description } : {}),
      }),
    }),
  skip: (id, description) =>
    request(`/tasks/${id}/skip`, {
      method: 'POST',
      body: JSON.stringify(description !== undefined ? { description } : {}),
    }),
  remove: (id) => request(`/tasks/${id}`, { method: 'DELETE' }),
};

export const areasApi = {
  list: () => request('/areas'),
  create: (data) => request('/areas', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, data) => request(`/areas/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  remove: (id) => request(`/areas/${id}`, { method: 'DELETE' }),
};

export const projectsApi = {
  list: (params = {}) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return request(`/projects${query ? `?${query}` : ''}`);
  },
  create: (data) => request('/projects', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, data) => request(`/projects/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  remove: (id) => request(`/projects/${id}`, { method: 'DELETE' }),
};

export const goalsApi = {
  list: (params = {}) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return request(`/goals${query ? `?${query}` : ''}`);
  },
  get: (id) => request(`/goals/${id}`),
  create: (data) => request('/goals', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, data) => request(`/goals/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  remove: (id) => request(`/goals/${id}`, { method: 'DELETE' }),
  progress: (id) => request(`/goals/${id}/progress`),
};

export const habitsApi = {
  list: (params = {}) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return request(`/habits${query ? `?${query}` : ''}`);
  },
  get: (id) => request(`/habits/${id}`),
  create: (data) => request('/habits', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, data) => request(`/habits/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  remove: (id) => request(`/habits/${id}`, { method: 'DELETE' }),
  log: (id, data = {}) => request(`/habits/${id}/log`, { method: 'POST', body: JSON.stringify(data) }),
  streak: (id) => request(`/habits/${id}/streak`),
};

export const aiApi = {
  chat: (message, sessionId, options = {}) =>
    request('/ai/chat', { method: 'POST', body: JSON.stringify({ message, sessionId, ...options }) }),
  draft: (prompt) =>
    request('/ai/draft', { method: 'POST', body: JSON.stringify({ prompt }) }),
  transcribe: (audio, mimeType = 'audio/webm', language = 'auto') =>
    request('/ai/transcribe', {
      method: 'POST',
      timeoutMs: 30000,
      body: JSON.stringify({ audio, mimeType, language }),
    }),
  parseVoice: (transcript, autoCreate = true) =>
    request('/ai/parse-voice', { method: 'POST', body: JSON.stringify({ transcript, autoCreate }) }),
  planDay: (dateKey, routineBlocks = []) =>
    request('/ai/plan-day', { method: 'POST', body: JSON.stringify({ dateKey, routineBlocks }) }),
  splitTask: (taskId) =>
    request('/ai/split-task', { method: 'POST', body: JSON.stringify({ taskId }) }),
  weeklyReview: () =>
    request('/ai/weekly-review', { method: 'POST' }),
  history: (sessionId) =>
    request(`/ai/history${sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : ''}`),
  deleteSession: (sessionId) => request(`/ai/history/${encodeURIComponent(sessionId)}`, { method: 'DELETE' }),
};

export const focusSessionsApi = {
  list: () => request('/focus-sessions'),
  create: (data) => request('/focus-sessions', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, data) => request(`/focus-sessions/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
};

export const dailyLogsApi = {
  list: () => request('/daily-logs'),
  save: (data) => request('/daily-logs', { method: 'POST', body: JSON.stringify(data) }),
  remove: (id) => request(`/daily-logs/${id}`, { method: 'DELETE' }),
};

export const decisionsApi = {
  list: () => request('/decisions'),
  create: (data) => request('/decisions', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, data) => request(`/decisions/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  remove: (id) => request(`/decisions/${id}`, { method: 'DELETE' }),
};

export const ideasApi = {
  list: (params = {}) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return request(`/ideas${query ? `?${query}` : ''}`);
  },
  create: (data) => request('/ideas', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, data) => request(`/ideas/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  remove: (id) => request(`/ideas/${id}`, { method: 'DELETE' }),
};

export const notificationsApi = {
  list: () => request('/notifications'),
  create: (data) => request('/notifications', { method: 'POST', body: JSON.stringify(data) }),
  markRead: (id) => request(`/notifications/${id}/read`, { method: 'PATCH' }),
  markAllRead: () => request('/notifications/read-all', { method: 'POST' }),
  remove: (id) => request(`/notifications/${id}`, { method: 'DELETE' }),
};

export const statsApi = {
  get: () => request('/stats'),
};

export const expensesApi = {
  list: (params = {}) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return request(`/expenses${query ? `?${query}` : ''}`);
  },
  create: (data) => request('/expenses', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, data) => request(`/expenses/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  remove: (id) => request(`/expenses/${id}`, { method: 'DELETE' }),
};

// Generic API fallback for legacy code
export const api = {
  get: (path) => request(path),
  post: (path, data) => request(path, { method: 'POST', body: JSON.stringify(data) }),
  put: (path, data) => request(path, { method: 'PUT', body: JSON.stringify(data) }),
  patch: (path, data) => request(path, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (path) => request(path, { method: 'DELETE' }),
};
