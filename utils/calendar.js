import { MOCK_CALENDAR_EVENTS } from './mockData';

/**
 * Parse an iCal feed URL and return normalized event objects.
 * Currently returns mock data — will integrate real iCal parsing later.
 */
export function parseICalFeed(url) {
  // TODO: fetch and parse real iCal feed using ical.js or similar
  return MOCK_CALENDAR_EVENTS.filter((e) => e.type === 'ical');
}

/**
 * Format Google Calendar API events into normalized event objects.
 * Currently returns mock data — will integrate Gmail Calendar API later.
 */
export function formatGoogleCalendar(calendarEmail) {
  // TODO: integrate with Gmail Calendar API
  return MOCK_CALENDAR_EVENTS.filter((e) => e.type === 'gmail' && e.calendar === calendarEmail);
}

/**
 * Check for scheduling conflicts between a proposed time range and existing events.
 * Returns array of conflicting events.
 */
export function checkConflicts(startTime, endTime, events) {
  const start = new Date(startTime);
  const end = new Date(endTime);

  return events.filter((event) => {
    const evStart = new Date(event.start);
    const evEnd = new Date(event.end);
    return start < evEnd && end > evStart;
  });
}

/**
 * Get all events for a given date across all calendars.
 */
export function getEventsForDate(date, events) {
  const targetDate = new Date(date).toISOString().split('T')[0];
  return events.filter((event) => {
    const eventDate = new Date(event.start).toISOString().split('T')[0];
    return eventDate === targetDate;
  });
}

/**
 * Get all events for the current week.
 */
export function getWeekEvents(events) {
  const now = new Date();
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - now.getDay());
  startOfWeek.setHours(0, 0, 0, 0);

  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 7);

  return events.filter((event) => {
    const evStart = new Date(event.start);
    return evStart >= startOfWeek && evStart < endOfWeek;
  });
}
