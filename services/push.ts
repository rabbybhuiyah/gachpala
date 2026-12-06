/**
 * Firebase Cloud Messaging (FCM) পুশ টোকেন — expo-notifications দিয়ে।
 *
 * google-services.json যুক্ত বিল্ডে `getDevicePushTokenAsync()` অ্যান্ড্রয়েডে
 * সরাসরি FCM টোকেন দেয়। এই টোকেন দিয়ে Firebase কনসোলের "Send test message"
 * বা FCM HTTP v1 API থেকে নোটিফিকেশন পাঠানো যায়।
 */
import * as Device from 'expo-device';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { getSetting, setSetting } from './db';

/** app.json-এ expo-notifications-এর `defaultChannel` — FCM বার্তা এই চ্যানেলে দেখায়। */
export const PUSH_CHANNEL_ID = 'general';
const TOKEN_KEY = 'fcm_token';

/** এই বিল্ডে FCM পুশ সম্ভব কি না (অ্যান্ড্রয়েড ফোন/এমুলেটর, Expo Go নয়)। */
export const PUSH_SUPPORTED =
  Platform.OS === 'android' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

async function ensureChannel(): Promise<void> {
  await Notifications.setNotificationChannelAsync(PUSH_CHANNEL_ID, {
    name: 'সাধারণ বিজ্ঞপ্তি',
    description: 'গাছপালা থেকে পাঠানো খবর ও পরামর্শ',
    importance: Notifications.AndroidImportance.DEFAULT,
    lightColor: '#1DBF73',
  });
}

export async function getSavedPushToken(): Promise<string | null> {
  return getSetting(TOKEN_KEY);
}

/**
 * অনুমতি থাকলে FCM টোকেন নিয়ে সংরক্ষণ করে। এখানে অনুমতি চাওয়া হয় না —
 * সেটি রিমাইন্ডার চালু করার সময় বা সেটিংস থেকে চাওয়া হয়।
 */
export async function registerPushToken(): Promise<string | null> {
  if (!PUSH_SUPPORTED || !Device.isDevice) return null;
  const { granted } = await Notifications.getPermissionsAsync();
  if (!granted) return null;
  await ensureChannel();
  const token = await Notifications.getDevicePushTokenAsync();
  const value = typeof token.data === 'string' ? token.data : JSON.stringify(token.data);
  await setSetting(TOKEN_KEY, value);
  return value;
}

/** FCM টোকেন বদলালে (Firebase মাঝে মাঝে ঘোরায়) নতুনটি সংরক্ষণ করে। */
export function watchPushToken(): () => void {
  if (!PUSH_SUPPORTED) return () => {};
  const sub = Notifications.addPushTokenListener((token) => {
    const value = typeof token.data === 'string' ? token.data : JSON.stringify(token.data);
    setSetting(TOKEN_KEY, value).catch(() => {});
  });
  return () => sub.remove();
}
