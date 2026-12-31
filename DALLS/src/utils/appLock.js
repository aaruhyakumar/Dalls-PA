const PIN_HASH_KEY = 'dalls_app_lock_hash_v1';

const bufferToHex = (buf) =>
  Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

export async function hashPin(pin) {
  const input = new TextEncoder().encode(`dalls-pin-v1:${String(pin || '')}`);
  if (typeof crypto !== 'undefined' && crypto.subtle?.digest) {
    const digest = await crypto.subtle.digest('SHA-256', input);
    return bufferToHex(digest);
  }
  // Simple fallback only for non-secure dev origins
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input[i];
    h = Math.imul(h, 16777619);
  }
  return `fnv:${(h >>> 0).toString(16)}`;
}

export function isAppLockEnabled() {
  try {
    return Boolean(localStorage.getItem(PIN_HASH_KEY));
  } catch {
    return false;
  }
}

export async function setAppLockPin(pin) {
  const clean = String(pin || '').replace(/\D/g, '');
  if (clean.length !== 4) {
    throw new Error('PIN must be exactly 4 digits');
  }
  const hashed = await hashPin(clean);
  localStorage.setItem(PIN_HASH_KEY, hashed);
  return true;
}

export async function verifyAppLockPin(pin) {
  try {
    const stored = localStorage.getItem(PIN_HASH_KEY);
    if (!stored) return true;
    const hashed = await hashPin(String(pin || '').replace(/\D/g, ''));
    return hashed === stored;
  } catch {
    return false;
  }
}

export function clearAppLockPin() {
  try {
    localStorage.removeItem(PIN_HASH_KEY);
  } catch {
    // ignore storage errors
  }
}
