// Calendar helper functions moved from Calendar.tsx
import { YEAR_RANGE_BEHIND, YEAR_RANGE_AHEAD, EVENT_TYPES } from '../constants/calendar';
import type { LocalShift } from '../types/calendar';

export function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

export function getFirstDayOfMonth(year: number, month: number) {
  return new Date(year, month, 1).getDay();
}

export function buildYearList(current: number): number[] {
  const years: number[] = [];
  for (let y = current - YEAR_RANGE_BEHIND; y <= current + YEAR_RANGE_AHEAD; y++) {
    years.push(y);
  }
  return years;
}

export function toDateKey(year: number, monthZeroIndexed: number, day: number): string {
  const m = String(monthZeroIndexed + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export function isSameDay(d1: Date, y: number, m: number, d: number) {
  return d1.getFullYear() === y && d1.getMonth() === m && d1.getDate() === d;
}

export function getWeekBounds(year: number, month: number, day: number) {
  const date = new Date(year, month, day);
  const dow = date.getDay();
  const sun = new Date(date);
  sun.setDate(date.getDate() - dow);
  const keys: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(sun);
    d.setDate(sun.getDate() + i);
    const m0 = String(d.getMonth() + 1).padStart(2, '0');
    const d0 = String(d.getDate()).padStart(2, '0');
    keys.push(`${d.getFullYear()}-${m0}-${d0}`);
  }
  return keys;
}

export function getEventType(shift: LocalShift) {
  if (shift.event_type === 'personal') return EVENT_TYPES[2];
  if (shift.is_day_off || shift.event_type === 'day_off') return EVENT_TYPES[1];
  return EVENT_TYPES[0];
}

export function formatDuration(start: string, end: string): string {
  // Placeholder implementation – original logic can be added if needed
  return `${start}–${end}`;
}

export function getMockShiftsForUser(username: string) {
  const today = new Date();
  const dayOfWeek = today.getDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(today);
  monday.setDate(today.getDate() + mondayOffset);

  const patterns: { [key: string]: { offset: number; start: string | null; end: string | null; off: boolean; label: string }[] } = {
    pookie: [
      { offset: -2, start: '10:00:00', end: '16:00:00', off: false, label: 'Work shift' },
      { offset: -1, start: null, end: null, off: true, label: 'Day Off' },
      { offset: 0, start: '11:00:00', end: '17:00:00', off: false, label: 'Boutique Shift' },
      { offset: 1, start: '09:00:00', end: '15:00:00', off: false, label: 'Morning Shift' },
      { offset: 2, start: null, end: null, off: true, label: 'Day Off 💕' },
      { offset: 3, start: '12:00:00', end: '18:00:00', off: false, label: 'Afternoon Shift' },
      { offset: 4, start: null, end: null, off: true, label: 'Day Off' },
      { offset: 5, start: '10:00:00', end: '16:00:00', off: false, label: 'Weekend Shift' },
      { offset: 6, start: null, end: null, off: true, label: 'Day Off' },
    ],
    // Additional user patterns can be added here
    demo: [
      { offset: -1, start: '09:00:00', end: '17:00:00', off: false, label: 'Office Hours' },
      { offset: 0, start: '09:00:00', end: '17:00:00', off: false, label: 'Team Shift' },
      { offset: 1, start: null, end: null, off: true, label: 'RDO / Off' },
      { offset: 2, start: '09:00:00', end: '17:00:00', off: false, label: 'Office Hours' },
      { offset: 3, start: '10:00:00', end: '18:00:00', off: false, label: 'Office Shift' },
      { offset: 4, start: null, end: null, off: true, label: 'RDO / Off' },
      { offset: 5, start: null, end: null, off: true, label: 'Day Off' },
      { offset: 6, start: '10:00:00', end: '16:00:00', off: false, label: 'Support Duty' },
    ],
  };

  const userPattern = patterns[username.toLowerCase()] || patterns['demo'];
  return userPattern.map((p, idx) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + p.offset);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return {
      id: 990000 + idx,
      shift_date: `${y}-${m}-${day}`,
      start_time: p.start,
      end_time: p.end,
      is_day_off: p.off,
      label: p.label,
      raw_text: p.off ? 'OFF' : `${p.start?.slice(0, 5)} - ${p.end?.slice(0, 5)}`,
      event_type: p.off ? 'day_off' as const : 'work' as const,
      created_at: new Date().toISOString(),
    };
  });
}
