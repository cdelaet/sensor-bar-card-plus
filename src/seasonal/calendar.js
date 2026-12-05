/**
 * Shared seasonal calendar.
 *
 * `subscribeCalendarBoundary` keeps exactly one lightweight timer for the whole
 * page and wakes listeners at the next frontend-local midnight. Cards do not
 * poll, and no timer exists until a card actually needs calendar awareness.
 */
export function localDayStart(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function nextLocalMidnight(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
}

export function isDateWithin(date, { month, days }) {
  return Boolean(date)
    && date.getMonth() === month
    && Array.isArray(days)
    && days.includes(date.getDate());
}

/**
 * Return the last local calendar day for an annual calendar rule. Consumers use
 * this to communicate an end date without restating the month/day rule.
 */
export function calendarEndDate(date, { month, days } = {}) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())
    || !Number.isInteger(month) || !Array.isArray(days)) return null;
  const validDays = days.filter(day => Number.isInteger(day));
  if (!validDays.length) return null;
  return new Date(date.getFullYear(), month, Math.max(...validDays));
}

const boundaryListeners = new Set();
let boundaryTimer = null;

function clearBoundaryTimer() {
  if (boundaryTimer !== null) {
    clearTimeout(boundaryTimer);
    boundaryTimer = null;
  }
}

function scheduleBoundaryWake() {
  clearBoundaryTimer();
  if (!boundaryListeners.size) return;
  const now = new Date();
  const delay = Math.max(1000, nextLocalMidnight(now).getTime() - now.getTime() + 250);
  boundaryTimer = setTimeout(() => {
    boundaryTimer = null;
    for (const listener of [...boundaryListeners]) {
      try {
        listener();
      } catch {
        // A single card must not prevent other cards from waking.
      }
    }
    scheduleBoundaryWake();
  }, delay);
}

/**
 * Subscribe to the next local-midnight boundary. Returns an idempotent
 * unsubscribe function. The shared timer is removed once no listeners remain.
 */
export function subscribeCalendarBoundary(listener) {
  if (typeof listener !== 'function') return () => {};
  boundaryListeners.add(listener);
  scheduleBoundaryWake();
  let active = true;
  return () => {
    if (!active) return;
    active = false;
    boundaryListeners.delete(listener);
    if (!boundaryListeners.size) clearBoundaryTimer();
  };
}

export function getCalendarListenerCount() {
  return boundaryListeners.size;
}

export function __resetCalendarForTests() {
  clearBoundaryTimer();
  boundaryListeners.clear();
}
