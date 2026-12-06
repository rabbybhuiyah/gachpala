import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { SavedPlant } from '@/types/plant';
import { formatBanglaTime } from '@/utils/banglaDate';
import { displayNames } from '@/utils/plantNames';
import { nextWateringDate } from '@/utils/plantStatus';

import { getAllPlants, getSetting, setReminder, setSetting } from './db';
import { cancelWateringReminder, getScheduledReminderIds, scheduleWateringReminder } from './reminderScheduler';

const CHANNEL_ID = 'watering';
// ---------- রিমাইন্ডারের সময় ----------

export interface ReminderTime {
  hour: number;
  minute: number;
}

export const DEFAULT_REMINDER_TIME: ReminderTime = { hour: 9, minute: 0 };
const REMINDER_TIME_KEY = 'reminderTime';

let cachedTime: ReminderTime | null = null;

function parseTime(value: string | null): ReminderTime {
  const m = value ? /^(\d{1,2}):(\d{2})$/.exec(value) : null;
  if (!m) return DEFAULT_REMINDER_TIME;
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  if (hour > 23 || minute > 59) return DEFAULT_REMINDER_TIME;
  return { hour, minute };
}

/** ব্যবহারকারীর বেছে নেওয়া সময় (না থাকলে সকাল ৯টা)। */
export async function getReminderTime(): Promise<ReminderTime> {
  if (cachedTime) return cachedTime;
  try {
    cachedTime = parseTime(await getSetting(REMINDER_TIME_KEY));
  } catch {
    return DEFAULT_REMINDER_TIME;
  }
  return cachedTime;
}

/** নতুন সময় সংরক্ষণ করে এবং চালু থাকা সব রিমাইন্ডার নতুন সময়ে সরিয়ে দেয়। */
export async function setReminderTime(time: ReminderTime): Promise<void> {
  const value = `${String(time.hour).padStart(2, '0')}:${String(time.minute).padStart(2, '0')}`;
  await setSetting(REMINDER_TIME_KEY, value);
  cachedTime = { hour: time.hour, minute: time.minute };
  await rescheduleAllReminders();
}

/** যেমন "সকাল ৯:০০" বা "সন্ধ্যা ৬:৩০"। */
export function reminderTimeLabel(time: ReminderTime = cachedTime ?? DEFAULT_REMINDER_TIME): string {
  const d = new Date();
  d.setHours(time.hour, time.minute, 0, 0);
  return formatBanglaTime(d);
}

let handlerConfigured = false;

export function configureNotificationHandler(): void {
  if (handlerConfigured) return;
  handlerConfigured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'পানি দেওয়ার রিমাইন্ডার',
    description: 'গাছে পানি দেওয়ার সময় হলে মনে করিয়ে দেয়',
    importance: Notifications.AndroidImportance.HIGH,
    lightColor: '#3A7D44',
    vibrationPattern: [0, 200, 120, 200],
  });
}

export type PermissionState = 'granted' | 'denied' | 'undetermined';

export async function getPermissionState(): Promise<PermissionState> {
  const { status } = await Notifications.getPermissionsAsync();
  return status as PermissionState;
}

export async function requestPermission(): Promise<boolean> {
  await ensureAndroidChannel();
  const existing = await Notifications.getPermissionsAsync();
  if (existing.granted) return true;
  if (!existing.canAskAgain) return false;
  const res = await Notifications.requestPermissionsAsync();
  return res.granted;
}

/** পরবর্তী পানি দেওয়ার দিনে বেছে নেওয়া সময়ে (অতীত হলে পরবর্তী সম্ভাব্য দিনের ওই সময়ে)। */
function reminderTime(plant: SavedPlant, time: ReminderTime): Date {
  const due = nextWateringDate(plant);
  due.setHours(time.hour, time.minute, 0, 0);
  const now = new Date();
  if (due.getTime() <= now.getTime() + 60_000) {
    const next = new Date(now);
    next.setHours(time.hour, time.minute, 0, 0);
    if (next.getTime() <= now.getTime() + 60_000) next.setDate(next.getDate() + 1);
    return next;
  }
  return due;
}

async function cancel(notificationId: string | null): Promise<void> {
  if (!notificationId) return;
  await cancelWateringReminder(notificationId);
}

function reminderBody(plant: SavedPlant): string {
  const { titleBn, subtitleBn } = displayNames(plant);
  const name = subtitleBn ? `"${titleBn}" (${subtitleBn})` : `"${titleBn}"`;
  return plant.isCutFlower ? `আপনার ${name} ফুলের ভাসের পানি আজ বদলে দিন।` : `আপনার ${name} গাছে আজ পানি দিন।`;
}

/** Android-এ পূর্ণ পর্দার নোটিফিকেশন হিসেবে (services/reminderScheduler.native.ts)। */
async function schedule(plant: SavedPlant): Promise<string> {
  await ensureAndroidChannel();
  const time = await getReminderTime();
  return scheduleWateringReminder({
    plantId: plant.id,
    title: plant.isCutFlower ? '💧 ভাসের পানি বদলানোর সময় হয়েছে' : '💧 পানি দেওয়ার সময় হয়েছে',
    body: reminderBody(plant),
    date: reminderTime(plant, time),
  });
}

/** রিমাইন্ডার চালু করে। অনুমতি না পেলে false ফেরত দেয়। */
export async function enableReminder(plant: SavedPlant): Promise<boolean> {
  const granted = await requestPermission();
  if (!granted) return false;
  await cancel(plant.notificationId);
  const id = await schedule(plant);
  await setReminder(plant.id, true, id);
  return true;
}

export async function disableReminder(plant: SavedPlant): Promise<void> {
  await cancel(plant.notificationId);
  await setReminder(plant.id, false, null);
}

/** পানি দেওয়ার পর রিমাইন্ডার নতুন তারিখে সরিয়ে দেয়। */
export async function rescheduleReminder(plant: SavedPlant): Promise<void> {
  if (!plant.reminderEnabled) return;
  const state = await getPermissionState();
  await cancel(plant.notificationId);
  if (state !== 'granted') {
    await setReminder(plant.id, false, null);
    return;
  }
  const id = await schedule(plant);
  await setReminder(plant.id, true, id);
}

export async function cancelReminderFor(plant: SavedPlant): Promise<void> {
  await cancel(plant.notificationId);
}

/** অ্যাপ চালুর সময় সক্রিয় রিমাইন্ডারগুলো মিলিয়ে নেয় (যেগুলো ইতিমধ্যে বেজে গেছে সেগুলো আবার নির্ধারণ করে)। */
export async function syncReminders(): Promise<void> {
  if ((await getPermissionState()) !== 'granted') return;
  const scheduledIds = await getScheduledReminderIds();
  const plants = await getAllPlants();
  for (const plant of plants) {
    if (plant.reminderEnabled && (!plant.notificationId || !scheduledIds.has(plant.notificationId))) {
      // পুরোনো সংস্করণের রিমাইন্ডার থাকলে বাতিল করে নতুনভাবে নির্ধারণ
      await cancel(plant.notificationId);
      const id = await schedule(plant);
      await setReminder(plant.id, true, id);
    }
  }
}

/** সময় বদলালে চালু থাকা সব রিমাইন্ডার নতুন সময়ে আবার নির্ধারণ করে। */
export async function rescheduleAllReminders(): Promise<void> {
  if ((await getPermissionState()) !== 'granted') return;
  const plants = await getAllPlants();
  for (const plant of plants) {
    if (!plant.reminderEnabled) continue;
    await cancel(plant.notificationId);
    const id = await schedule(plant);
    await setReminder(plant.id, true, id);
  }
}

export async function countScheduledReminders(): Promise<number> {
  try {
    return (await getScheduledReminderIds()).size;
  } catch {
    return 0;
  }
}
