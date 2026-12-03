import type { HealthStatus, SavedPlant } from '@/types/plant';

import { addDays, diffInCalendarDays } from './banglaDate';
import { toBanglaNumber } from './banglaNumbers';

/** শেষ পানি দেওয়ার (বা যোগ করার) দিন থেকে পরবর্তী পানি দেওয়ার তারিখ। */
export function nextWateringDate(plant: SavedPlant): Date {
  const base = plant.lastWateredAt ?? plant.createdAt;
  return addDays(base, plant.lastWateredAt ? plant.wateringIntervalDays : 0);
}

/** আজ থেকে পরবর্তী পানি দেওয়া পর্যন্ত দিন (ঋণাত্মক = দেরি)। */
export function daysUntilWatering(plant: SavedPlant, now: number = Date.now()): number {
  return diffInCalendarDays(nextWateringDate(plant), now);
}

export function wateringCountdownText(days: number): string {
  if (days < 0) return `${toBanglaNumber(Math.abs(days))} দিন দেরি — এখনই পানি দিন`;
  if (days === 0) return 'আজ পানি দিতে হবে';
  if (days === 1) return 'আগামীকাল পানি দিন';
  return `${toBanglaNumber(days)} দিন পর পানি দিন`;
}

export function healthStatus(plant: SavedPlant, now: number = Date.now()): HealthStatus {
  const days = daysUntilWatering(plant, now);
  if (days <= -3) return 'needsCare';
  if (days <= 0) return 'thirsty';
  return 'healthy';
}

export const HEALTH_LABELS: Record<HealthStatus, string> = {
  healthy: 'সুস্থ',
  thirsty: 'পানি দরকার',
  needsCare: 'যত্ন প্রয়োজন',
};

export function wateredToday(plant: SavedPlant, now: number = Date.now()): boolean {
  return plant.lastWateredAt !== null && diffInCalendarDays(now, plant.lastWateredAt) === 0;
}

/** "প্রতি ৩ দিন পর পর" */
export function intervalText(days: number): string {
  if (days === 1) return 'প্রতিদিন';
  return `প্রতি ${toBanglaNumber(days)} দিন পর পর`;
}
