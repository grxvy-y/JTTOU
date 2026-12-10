// Types related to the Calendar component

import type { Shift } from "../services/api";

export interface LocalShift extends Shift {
  label?: string;
  notes?: string;
  event_type?: "work" | "day_off" | "personal";
}

export interface UserScheduleEntry {
  id: string;
  username: string;
  displayName: string;
  role: "admin" | "pookie" | "user";
  color: string;
  badgeText: string;
  isCurrentUser: boolean;
  shift: LocalShift | null;
}

export interface SyncedUser {
  username: string;
  displayName: string;
  role: "user";
  color: string;
}
