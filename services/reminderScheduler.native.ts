/**
 * পানি দেওয়ার রিমাইন্ডার নির্ধারণ — Android ও iOS (react-native-notify-kit)।
 *
 * Android-এ রিমাইন্ডার "পূর্ণ পর্দার" (full-screen intent) নোটিফিকেশন হিসেবে আসে:
 * ফোন লক বা স্ক্রিন বন্ধ থাকলে স্ক্রিন জ্বলে ওঠে ও পুরো পর্দা জুড়ে দেখায়, ফোন
 * ব্যবহারের সময় উপরে বড় করে (heads-up) দেখায়। Android ১৪+ এ এর জন্য ব্যবহারকারীকে
 * সেটিংসে "পূর্ণ পর্দার নোটিফিকেশন" অনুমতি দিতে হতে পারে।
 * iOS-এ পূর্ণ পর্দার নোটিফিকেশন নেই, তাই সাধারণ নোটিফিকেশন দেখায়।
 *
 * অনুমতি চাওয়া ও FCM পুশ আগের মতোই expo-notifications দিয়ে হয়।
 */
import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';
import notifee, {
  AlarmType,
  AndroidCategory,
  AndroidImportance,
  AndroidNotificationSetting,
  AndroidVisibility,
  EventType,
  TriggerType,
  type Event,
} from 'react-native-notify-kit';

export interface WateringReminder {
  plantId: number;
  title: string;
  body: string;
  date: Date;
}

export type FullScreenAccess = 'enabled' | 'disabled' | 'unsupported';

export const FULL_SCREEN_SUPPORTED = Platform.OS === 'android';

const CHANNEL_ID = 'watering-fullscreen';

// অ্যাপ বন্ধ থাকা অবস্থায় নোটিফিকেশনের ইভেন্ট (ট্যাপ ইত্যাদি) — অ্যাপ খুললে
// getInitialNotification দিয়ে সঠিক গাছের পাতায় যাওয়া হয়, তাই এখানে কিছু করার নেই।
notifee.onBackgroundEvent(async () => {});

let channelReady: Promise<void> | null = null;

function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return Promise.resolve();
  if (!channelReady) {
    channelReady = notifee
      .createChannel({
        id: CHANNEL_ID,
        name: 'পানি দেওয়ার রিমাইন্ডার (পূর্ণ পর্দা)',
        description: 'গাছে পানি দেওয়ার সময় হলে পুরো পর্দা জুড়ে মনে করিয়ে দেয়',
        importance: AndroidImportance.HIGH,
        visibility: AndroidVisibility.PUBLIC,
        sound: 'default',
        vibration: true,
        vibrationPattern: [300, 200, 300, 200],
        lights: true,
        lightColor: '#3A7D44',
      })
      .then(() => undefined)
      .catch((err) => {
        channelReady = null;
        throw err;
      });
  }
  return channelReady;
}

function reminderId(plantId: number): string {
  return `water-${plantId}`;
}

export async function scheduleWateringReminder(reminder: WateringReminder): Promise<string> {
  await ensureChannel();
  return notifee.createTriggerNotification(
    {
      id: reminderId(reminder.plantId),
      title: reminder.title,
      body: reminder.body,
      data: { plantId: String(reminder.plantId) },
      android: {
        channelId: CHANNEL_ID,
        category: AndroidCategory.REMINDER,
        importance: AndroidImportance.HIGH,
        visibility: AndroidVisibility.PUBLIC,
        lightUpScreen: true,
        autoCancel: true,
        color: '#1F4D2B',
        pressAction: { id: 'default', launchActivity: 'default' },
        fullScreenAction: { id: 'default', launchActivity: 'default' },
      },
      ios: {
        sound: 'default',
        interruptionLevel: 'active',
        foregroundPresentationOptions: { banner: true, list: true, sound: true, badge: false },
      },
    },
    {
      type: TriggerType.TIMESTAMP,
      timestamp: reminder.date.getTime(),
      // Doze মোডেও সময়মতো আসে; "exact alarm" অনুমতি লাগে না
      alarmManager: { type: AlarmType.SET_AND_ALLOW_WHILE_IDLE },
    },
  );
}

export async function cancelWateringReminder(notificationId: string): Promise<void> {
  try {
    await notifee.cancelNotification(notificationId);
  } catch {
    // ইতিমধ্যে বাতিল হয়ে থাকলে উপেক্ষা করুন
  }
  // আগের সংস্করণে expo-notifications দিয়ে নির্ধারিত রিমাইন্ডারও বাতিল করা হয়
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {
    // উপেক্ষা করুন
  }
}

export async function getScheduledReminderIds(): Promise<Set<string>> {
  return new Set(await notifee.getTriggerNotificationIds());
}

export async function getFullScreenAccess(): Promise<FullScreenAccess> {
  if (Platform.OS !== 'android') return 'unsupported';
  try {
    const settings = await notifee.getNotificationSettings();
    const value = settings.android.fullScreenIntent;
    if (value === undefined || value === AndroidNotificationSetting.NOT_SUPPORTED) return 'unsupported';
    return value === AndroidNotificationSetting.ENABLED ? 'enabled' : 'disabled';
  } catch {
    return 'unsupported';
  }
}

/** Android ১৪+ এ "পূর্ণ পর্দার নোটিফিকেশন" বিশেষ অনুমতির পাতা খোলে। */
export async function openFullScreenSettings(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Linking.sendIntent('android.settings.MANAGE_APP_USE_FULL_SCREEN_INTENT', [
      { key: 'android.provider.extra.APP_PACKAGE', value: 'com.gachpala.app' },
    ]);
  } catch {
    await notifee.openNotificationSettings(CHANNEL_ID).catch(() => Linking.openSettings());
  }
}

function plantIdFrom(event: Pick<Event, 'detail'> | null | undefined): number | null {
  const raw = event?.detail.notification?.data?.plantId;
  const id = typeof raw === 'string' ? Number(raw) : typeof raw === 'number' ? raw : NaN;
  return Number.isFinite(id) ? id : null;
}

/** রিমাইন্ডারে ট্যাপ করলে (বা পূর্ণ পর্দা থেকে অ্যাপ খুললে) গাছের আইডি দিয়ে কলব্যাক। */
export function subscribeReminderOpens(onOpen: (plantId: number) => void): () => void {
  let active = true;

  // অ্যাপ বন্ধ ছিল, রিমাইন্ডার থেকে খোলা হয়েছে
  notifee
    .getInitialNotification()
    .then((initial) => {
      const id = initial ? plantIdFrom({ detail: { notification: initial.notification } }) : null;
      if (active && id !== null) onOpen(id);
    })
    .catch(() => {});

  const unsubscribe = notifee.onForegroundEvent((event) => {
    if (event.type !== EventType.PRESS) return;
    const id = plantIdFrom(event);
    if (id !== null) onOpen(id);
  });

  // পুরোনো (expo-notifications) রিমাইন্ডারে ট্যাপ
  const legacy = Notifications.addNotificationResponseReceivedListener((response) => {
    const plantId = response.notification.request.content.data?.plantId;
    if (typeof plantId === 'number') onOpen(plantId);
  });

  return () => {
    active = false;
    unsubscribe();
    legacy.remove();
  };
}
