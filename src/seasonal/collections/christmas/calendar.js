import { calendarEndDate, isDateWithin } from '../../calendar.js';

/**
 * The first seasonal collection's annual calendar. Kept free of artwork so the
 * core bundle can make activation decisions without downloading the companion.
 */
export const CHRISTMAS_CALENDAR = Object.freeze({ month: 11, days: Object.freeze([24, 25, 26]) });

export function isChristmasActive(date = new Date()) {
  return isDateWithin(date, CHRISTMAS_CALENDAR);
}

export function christmasEndDate(date = new Date()) {
  return calendarEndDate(date, CHRISTMAS_CALENDAR);
}
