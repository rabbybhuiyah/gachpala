/**
 * পানি দেওয়ার রিমাইন্ডার নির্ধারণ — ওয়েব ও অন্যান্য প্ল্যাটফর্ম (expo-notifications)।
 * Android ও iOS-এ Metro `reminderScheduler.native.ts` ব্যবহার করে, যেখানে
 * react-native-notify-kit দিয়ে Android-এ পূর্ণ পর্দার নোটিফিকেশন দেখানো হয়।
 */
import * as Notifications from 'expo-notifications';

export interface WateringReminder {
  plantId: number;
  title: string;
  body: string;
  date: Date;
}

export type FullScreenAccess = 'enabled' | 'disabled' | 'unsupported';

export const FULL_SCREEN_SUPPORTED = false;

export async function scheduleWateringReminder(reminder: WateringReminder): Promise<string> {
  return Notifications.scheduleNotificationAsync({
    content: { title: reminder.title, body: reminder.body, data: { plantId: reminder.plantId }, sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: reminder.date },
  });
}

export async function cancelWateringReminder(notificationId: string): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {
    // ইতিমধ্যে বাতিল হয়ে থাকলে উপেক্ষা করুন
  }
}

export async function getScheduledReminderIds(): Promise<Set<string>> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  return new Set(scheduled.map((n) => n.identifier));
}

export async function getFullScreenAccess(): Promise<FullScreenAccess> {
  return 'unsupported';
}

export async function openFullScreenSettings(): Promise<void> {}

/** রিমাইন্ডারে ট্যাপ করলে গাছের আইডি দিয়ে কলব্যাক; সাবস্ক্রিপশন বন্ধের ফাংশন ফেরত দেয়। */
export function subscribeReminderOpens(onOpen: (plantId: number) => void): () => void {
  const open = (response: Notifications.NotificationResponse | null) => {
    const plantId = response?.notification.request.content.data?.plantId;
    if (typeof plantId === 'number') onOpen(plantId);
  };
  open(Notifications.getLastNotificationResponse());
  const sub = Notifications.addNotificationResponseReceivedListener(open);
  return () => sub.remove();
}
