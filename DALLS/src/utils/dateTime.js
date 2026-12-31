import { useEffect, useState } from 'react';

/**
 * Returns local calendar key (YYYY-MM-DD) for a Date instance.
 */
export function getLocalDateKey(date = new Date()) {
  const safe = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(safe.getTime())) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
  const y = safe.getFullYear();
  const m = String(safe.getMonth() + 1).padStart(2, '0');
  const d = String(safe.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns a Date at local midnight shifted by `offset` calendar days.
 */
export function addDays(date, offset) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset);
}

/**
 * Returns time-of-day greeting for the given local Date.
 */
export function getGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/**
 * Builds a 7-day strip centered on `date` (-3 to +3 days).
 */
export function getWeekDaysCenteredOn(date = new Date()) {
  return Array.from({ length: 7 }, (_, idx) => {
    const offset = idx - 3;
    const dayDate = addDays(date, offset);
    return {
      offset,
      date: dayDate,
      key: getLocalDateKey(dayDate),
      weekday: dayDate.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase(),
      dayNumber: dayDate.getDate(),
      isToday: offset === 0,
    };
  });
}

/**
 * Formats a Date as e.g. "Sunday, Dec 6".
 */
export function formatFullDate(date = new Date()) {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Formats a Date as e.g. "Sun, Dec 6 · 11:42 PM".
 */
export function formatCurrentDateTime(date = new Date()) {
  const datePart = date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  const timePart = date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
  return `${datePart} · ${timePart}`;
}

/**
 * React hook returning a live `Date` that ticks on every minute boundary
 * and refreshes immediately when the window regains focus or visibility.
 */
export function useCurrentDateTime() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timerId;

    const syncAndSchedule = () => {
      const current = new Date();
      setNow(current);
      const msUntilNextMinute =
        60000 - (current.getSeconds() * 1000 + current.getMilliseconds()) + 50;
      timerId = setTimeout(syncAndSchedule, msUntilNextMinute);
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState !== 'hidden') {
        clearTimeout(timerId);
        syncAndSchedule();
      }
    };

    syncAndSchedule();
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      clearTimeout(timerId);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, []);

  return now;
}
