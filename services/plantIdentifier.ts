import type { PlantIdentification } from '@/types/plant';

import { resolveApiKey } from './apiKey';
import {
  classifyError,
  DEFAULT_MODEL,
  identifyWithDeepSeek,
  isPlantIdErrorCode,
  PlantIdError,
} from './deepseek';
import { prepareImageForUpload } from './imageStorage';

export { ERROR_MESSAGES, PlantIdError, type PlantIdErrorCode } from './deepseek';

/** সরাসরি কলের মডেল (অ্যাপে নিজের কী থাকলে)। */
const CLIENT_MODEL = (process.env.EXPO_PUBLIC_DEEPSEEK_MODEL ?? '').trim() || DEFAULT_MODEL;

/**
 * গাছপালা সার্ভারের ঠিকানা (EAS Hosting), যেমন https://gachpala.expo.app
 * ডেভেলপমেন্টে খালি রাখলে Expo ডেভ সার্ভারের /api/identify ব্যবহৃত হয়।
 */
const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '');
const ACCESS_TOKEN = (process.env.EXPO_PUBLIC_GACHPALA_ACCESS_TOKEN ?? '').trim();
const PROXY_TIMEOUT_MS = 90_000;

/** নিজের কী ছাড়াও সার্ভার প্রক্সি দিয়ে শনাক্ত করা যাবে কি না (ডেভে ডেভ সার্ভার, প্রোডাকশনে EXPO_PUBLIC_API_URL)। */
export const SERVER_AVAILABLE = API_BASE_URL.length > 0 || __DEV__;

export interface IdentifyResult {
  identification: PlantIdentification;
  /** API-তে পাঠানো কম্প্রেস করা ছবির URI */
  processedUri: string;
}

/** সার্ভার প্রক্সির মাধ্যমে শনাক্তকরণ (DeepSeek কী সার্ভারে থাকে)। */
async function identifyViaServer(base64Jpeg: string): Promise<PlantIdentification> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROXY_TIMEOUT_MS);
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (ACCESS_TOKEN) headers['X-Gachpala-Token'] = ACCESS_TOKEN;

    const res = await fetch(`${API_BASE_URL}/api/identify`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ imageBase64: base64Jpeg }),
      signal: controller.signal,
    });

    type ProxyBody = { identification?: PlantIdentification; error?: unknown };
    let body: ProxyBody | null;
    try {
      body = (await res.json()) as ProxyBody;
    } catch {
      body = null;
    }

    if (res.ok && body?.identification) return body.identification;
    if (body && isPlantIdErrorCode(body.error)) throw new PlantIdError(body.error);
    // সার্ভার নেই / ভুল ঠিকানা (যেমন HTML ৪০৪ পাতা)
    throw new PlantIdError(res.status >= 500 ? 'SERVER' : 'NETWORK', `HTTP ${res.status}`);
  } catch (err) {
    throw classifyError(err);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * ছবি থেকে গাছ শনাক্ত করে। সব ত্রুটি PlantIdError হিসেবে (বাংলা বার্তাসহ) ছোড়া হয়।
 * - অ্যাপে (সেটিংস বা .env) নিজের DeepSeek কী থাকলে সরাসরি DeepSeek-এ যায়।
 * - না থাকলে গাছপালা সার্ভারের /api/identify প্রক্সি ব্যবহার হয়।
 */
export async function identifyPlant(
  imageUri: string,
  dims?: { width?: number; height?: number },
): Promise<IdentifyResult> {
  const { key } = await resolveApiKey();

  let prepared;
  try {
    prepared = await prepareImageForUpload(imageUri, dims?.width, dims?.height);
  } catch (err) {
    throw new PlantIdError('IMAGE', err);
  }

  const identification = key
    ? await identifyWithDeepSeek(key, prepared.base64, CLIENT_MODEL)
    : await identifyViaServer(prepared.base64);

  return { identification, processedUri: prepared.uri };
}
