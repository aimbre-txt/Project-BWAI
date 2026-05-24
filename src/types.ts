/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ScheduleType = 'task' | 'break' | 'sleep' | 'prayer';

export interface ScheduleItem {
  id: string;
  title: string;
  type: ScheduleType;
  startTime: string; // ISO string format (YYYY-MM-DDTHH:mm)
  endTime: string;   // ISO string format (YYYY-MM-DDTHH:mm)
  description: string;
  googleEventId?: string; // ID from Google Calendar
  isSynced: boolean;
  prayerName?: 'Subuh' | 'Dzuhur' | 'Ashar' | 'Maghrib' | 'Isya';
}

export interface NoteItem {
  id: string;
  content: string;
  createdAt: string;
  color?: string; // Hex or tailwind class for quick visual differentiation
}

export interface PrayerTimings {
  Fajr: string;
  Dhuhr: string;
  Asr: string;
  Maghrib: string;
  Isha: string;
  readableDate: string;
  timezone: string;
  city: string;
}
