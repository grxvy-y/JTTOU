// Calendar constants moved from Calendar.tsx
export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const YEAR_RANGE_BEHIND = 5;
export const YEAR_RANGE_AHEAD = 10;

export const EVENT_TYPES = [
  { value: 'work' as const, label: 'Work shift', icon: '💼', color: '#5a7aaa' },
  { value: 'day_off' as const, label: 'Day off', icon: '💕', color: '#b05a7a' },
  { value: 'personal' as const, label: 'Personal activity', icon: '🎉', color: '#7a9a5a' },
];

export const USER_COLORS = ['#7a9a5a', '#d97736', '#6366f1', '#0891b2', '#8b5cf6', '#059669'];
