import { getSetting, setSetting } from './db';

const SETTINGS_KEY = 'deepseek_api_key';

export type ApiKeySource = 'app' | 'env' | 'none';

/** .env থেকে বিল্ড-টাইমে যুক্ত হওয়া কী। */
export const ENV_API_KEY = (process.env.EXPO_PUBLIC_DEEPSEEK_API_KEY ?? '').trim();

/** অ্যাপে সংরক্ষিত কী অগ্রাধিকার পায়, না থাকলে .env-এর কী ব্যবহার হয়। */
export async function resolveApiKey(): Promise<{ key: string; source: ApiKeySource }> {
  const saved = (await getSetting(SETTINGS_KEY))?.trim();
  if (saved) return { key: saved, source: 'app' };
  if (ENV_API_KEY) return { key: ENV_API_KEY, source: 'env' };
  return { key: '', source: 'none' };
}

export async function saveApiKey(key: string): Promise<void> {
  const trimmed = key.trim();
  await setSetting(SETTINGS_KEY, trimmed.length > 0 ? trimmed : null);
}

export async function clearApiKey(): Promise<void> {
  await setSetting(SETTINGS_KEY, null);
}

/** স্ক্রিনে দেখানোর জন্য কী-এর মাস্ক করা রূপ। */
export function maskKey(key: string): string {
  if (key.length <= 8) return '••••••••';
  return `${key.slice(0, 4)}••••••••${key.slice(-4)}`;
}
