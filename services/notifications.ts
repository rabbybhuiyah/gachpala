import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { SavedPlant } from '@/types/plant';
import { nextWateringDate } from '@/utils/plantStatus';

import { getAllPlants, setReminder } from './db';

const CHANNEL_ID = 'watering';
const REMINDER_HOUR = 9;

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

/** পরবর্তী পানি দেওয়ার দিনে সকাল ৯টায় (অতীত হলে পরবর্তী সম্ভাব্য সকাল ৯টায়)। */
function reminderTime(plant: SavedPlant): Date {
  const due = nextWateringDate(plant);
  due.setHours(REMINDER_HOUR, 0, 0, 0);
  const now = new Date();
  if (due.getTime() <= now.getTime() + 60_000) {
    const next = new Date(now);
    next.setHours(REMINDER_HOUR, 0, 0, 0);
    if (next.getTime() <= now.getTime() + 60_000) next.setDate(next.getDate() + 1);
    return next;
  }
  return due;
}

async function cancel(notificationId: string | null): Promise<void> {
  if (!notificationId) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {
    // ইতিমধ্যে বাতিল হয়ে থাকলে উপেক্ষা করুন
  }
}

async function schedule(plant: SavedPlant): Promise<string> {
  await ensureAndroidChannel();
  return Notifications.scheduleNotificationAsync({
    content: {
      title: '💧 পানি দেওয়ার সময় হয়েছে',
      body: `আপনার "${plant.nickname}" (${plant.commonNameBn}) গাছে আজ পানি দিন।`,
      data: { plantId: plant.id },
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: reminderTime(plant),
      channelId: CHANNEL_ID,
    },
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
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const scheduledIds = new Set(scheduled.map((n) => n.identifier));
  const plants = await getAllPlants();
  for (const plant of plants) {
    if (plant.reminderEnabled && (!plant.notificationId || !scheduledIds.has(plant.notificationId))) {
      const id = await schedule(plant);
      await setReminder(plant.id, true, id);
    }
  }
}

export async function countScheduledReminders(): Promise<number> {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    return scheduled.length;
  } catch {
    return 0;
  }
}
