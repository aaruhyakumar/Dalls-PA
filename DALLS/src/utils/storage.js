/**
 * Reads a JSON array/object from localStorage, returning `fallback` if missing or invalid.
 */
export function loadStored(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

/**
 * Persists a JSON-serializable value in localStorage.
 */
export function saveStored(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Clears all DALLS user-scoped keys from localStorage and sessionStorage
 * (preserving non-sensitive UI theme preference).
 */
export function clearDallsStorage() {
  try {
    const localKeys = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith('dalls_')) {
        localKeys.push(key);
      }
    }
    localKeys.forEach((key) => localStorage.removeItem(key));

    const sessionKeys = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const key = sessionStorage.key(i);
      if (key && key.startsWith('dalls_') && key !== 'dalls_theme' && key !== 'dalls_token') {
        sessionKeys.push(key);
      }
    }
    sessionKeys.forEach((key) => sessionStorage.removeItem(key));
  } catch {
    // Ignore storage errors
  }
}
