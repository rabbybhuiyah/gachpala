/**
 * যত্ন ও রিমাইন্ডারের একমাত্র হিসাবের উৎস।
 *
 * প্রতিটি স্ক্রিন (বাগান, যত্ন, গাছের বিস্তারিত, নোটিফিকেশন) এই মডিউল থেকেই
 * পরবর্তী পানি দেওয়ার তারিখ ও গণনা নেয়, যাতে সংখ্যাগুলো কখনো একে অপরের
 * বিরোধী না হয়। এখানে React Native-এর কিছু ইমপোর্ট করা হয় না, তাই আলাদাভাবে
 * পরীক্ষা করা যায়।
 */
import type { SavedPlant } from '../types/plant';

import { formatBanglaWeekday } from './banglaDate';
import { toBanglaNumber } from './banglaNumbers';
import { addDays, dayDifference, localDateToDate, toLocalDate, type LocalDate } from './localDate';
import { displayNames } from './plantNames';

/** কাটা ফুলের ভাসের পানি এর বেশি দিন রাখা ঠিক নয়। */
export const CUT_FLOWER_MAX_INTERVAL_DAYS = 2;

/** স্ক্রিনে ব্যবহারের জন্য স্বাভাবিক করা গাছের রেকর্ড। */
export interface CarePlant {
  id: number;
  titleBn: string;
  subtitleBn: string | null;
  photoUri: string;
  isCutFlower: boolean;
  /** কার্যকর বিরতি (কাটা ফুলে সর্বোচ্চ ২ দিন)। */
  wateringIntervalDays: number;
  /** স্থানীয় `YYYY-MM-DD`, কখনো পানি না দিলে null। */
  lastWateredAt: LocalDate | null;
  reminderEnabled: boolean;
}

export interface CareEntry extends CarePlant {
  nextWateringDate: LocalDate;
  /** ০ = আজ, +N = N দিন বাকি, −N = N দিন দেরি। */
  diffDays: number;
  wateredToday: boolean;
}

export interface CareSummary {
  totalPlants: number;
  wateredToday: number;
  upcomingReminders: number;
}

export interface CareState {
  today: LocalDate;
  entries: CareEntry[];
  summary: CareSummary;
  /** `diffDays <= 0` এবং আজ পানি পায়নি; সবচেয়ে বেশি দেরি আগে। */
  todayTasks: CareEntry[];
  /** `diffDays > 0`, কাছের দিন আগে। */
  upcoming: CareEntry[];
}

export type CarePlantSource = Pick<
  SavedPlant,
  | 'id'
  | 'nickname'
  | 'commonNameBn'
  | 'scientificName'
  | 'imageUri'
  | 'wateringIntervalDays'
  | 'lastWateredAt'
  | 'reminderEnabled'
> & { isCutFlower?: boolean };

export function effectiveInterval(intervalDays: number, isCutFlower: boolean): number {
  const base = Number.isFinite(intervalDays) && intervalDays > 0 ? Math.round(intervalDays) : 3;
  return isCutFlower ? Math.min(base, CUT_FLOWER_MAX_INTERVAL_DAYS) : base;
}

export function normalizePlant(plant: CarePlantSource): CarePlant {
  const names = displayNames(plant);
  const isCutFlower = plant.isCutFlower === true;
  return {
    id: plant.id,
    titleBn: names.titleBn,
    subtitleBn: names.subtitleBn,
    photoUri: plant.imageUri,
    isCutFlower,
    wateringIntervalDays: effectiveInterval(plant.wateringIntervalDays, isCutFlower),
    lastWateredAt: plant.lastWateredAt === null ? null : toLocalDate(plant.lastWateredAt),
    reminderEnabled: plant.reminderEnabled,
  };
}

/** শেষবার পানি দেওয়ার দিন + বিরতি; কখনো পানি না দিলে আজ (প্রথমবার লিখে রাখার জন্য)। */
export function nextWateringDate(plant: CarePlant, today: LocalDate): LocalDate {
  return plant.lastWateredAt ? addDays(plant.lastWateredAt, plant.wateringIntervalDays) : today;
}

export function toCareEntry(plant: CarePlant, today: LocalDate): CareEntry {
  const next = nextWateringDate(plant, today);
  return {
    ...plant,
    nextWateringDate: next,
    diffDays: dayDifference(next, today),
    wateredToday: plant.lastWateredAt === today,
  };
}

export function buildCareState(plants: CarePlantSource[], today: LocalDate): CareState {
  const entries = plants.map((p) => toCareEntry(normalizePlant(p), today));

  const todayTasks = entries
    .filter((e) => e.diffDays <= 0 && e.lastWateredAt !== today)
    .sort((a, b) => a.diffDays - b.diffDays || a.titleBn.localeCompare(b.titleBn, 'bn'));

  const upcoming = entries
    .filter((e) => e.diffDays > 0)
    .sort((a, b) => a.diffDays - b.diffDays || a.titleBn.localeCompare(b.titleBn, 'bn'));

  return {
    today,
    entries,
    summary: {
      totalPlants: entries.length,
      wateredToday: entries.filter((e) => e.lastWateredAt === today).length,
      upcomingReminders: entries.filter((e) => e.reminderEnabled && e.diffDays > 0).length,
    },
    todayTasks,
    upcoming,
  };
}

/** "৫ দিন পর পানি দিন • শুক্রবার" */
export function upcomingLabel(entry: Pick<CareEntry, 'diffDays' | 'nextWateringDate'>): string {
  return `${toBanglaNumber(entry.diffDays)} দিন পর পানি দিন • ${banglaWeekday(entry.nextWateringDate)}`;
}

/** আজকের কাজের তালিকার লেখা। */
export function todayTaskLabel(entry: Pick<CareEntry, 'diffDays' | 'lastWateredAt'>): string {
  if (entry.lastWateredAt === null) return 'প্রথমবার পানি দিয়ে লিখে রাখুন';
  if (entry.diffDays < 0) return `${toBanglaNumber(-entry.diffDays)} দিন দেরি — এখনই পানি দিন`;
  return 'আজ পানি দিতে হবে';
}

export function banglaWeekday(date: LocalDate): string {
  return formatBanglaWeekday(localDateToDate(date));
}

/**
 * "পানি দিয়েছি" চাপার সাথে সাথে স্ক্রিন হালনাগাদ করতে: ওই গাছের শেষ পানি দেওয়ার
 * সময় এখন করে দেয়। ডাটাবেসে লেখা `logWatering` আলাদাভাবে হয়।
 */
export function withWateredNow<T extends { id: number; lastWateredAt: number | null }>(
  plants: T[],
  plantId: number,
  now: number = Date.now(),
): T[] {
  return plants.map((p) => (p.id === plantId ? { ...p, lastWateredAt: now } : p));
}
