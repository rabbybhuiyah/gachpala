import type { HealthStatus, SavedPlant } from '@/types/plant';

import { toBanglaNumber } from './banglaNumbers';
import { normalizePlant, toCareEntry, type CareEntry } from './careState';
import { localDateToDate, todayLocal } from './localDate';

/** একটি গাছের যত্নের হিসাব — utils/careState.ts-এর একই নিয়মে। */
export function careEntry(plant: SavedPlant, now: number = Date.now()): CareEntry {
  return toCareEntry(normalizePlant(plant), todayLocal(now));
}

/** পরবর্তী পানি দেওয়ার দিন (স্থানীয় মধ্যরাত)। */
export function nextWateringDate(plant: SavedPlant, now: number = Date.now()): Date {
  return localDateToDate(careEntry(plant, now).nextWateringDate);
}

/** আজ থেকে পরবর্তী পানি দেওয়া পর্যন্ত দিন (ঋণাত্মক = দেরি)। */
export function daysUntilWatering(plant: SavedPlant, now: number = Date.now()): number {
  return careEntry(plant, now).diffDays;
}

export function wateringCountdownText(days: number): string {
  if (days < 0) return `${toBanglaNumber(Math.abs(days))} দিন দেরি — এখনই পানি দিন`;
  if (days === 0) return 'আজ পানি দিতে হবে';
  if (days === 1) return 'আগামীকাল পানি দিন';
  return `${toBanglaNumber(days)} দিন পর পানি দিন`;
}

export function healthFromDiff(diffDays: number): HealthStatus {
  if (diffDays <= -3) return 'needsCare';
  if (diffDays <= 0) return 'thirsty';
  return 'healthy';
}

export function healthStatus(plant: SavedPlant, now: number = Date.now()): HealthStatus {
  return healthFromDiff(daysUntilWatering(plant, now));
}

export const HEALTH_LABELS: Record<HealthStatus, string> = {
  healthy: 'সুস্থ',
  thirsty: 'পানি দরকার',
  needsCare: 'যত্ন প্রয়োজন',
};

export function wateredToday(plant: SavedPlant, now: number = Date.now()): boolean {
  return careEntry(plant, now).wateredToday;
}

/** "প্রতি ৩ দিন পর পর" */
export function intervalText(days: number): string {
  if (days === 1) return 'প্রতিদিন';
  return `প্রতি ${toBanglaNumber(days)} দিন পর পর`;
}
