import type { PlantIdentification } from '@/types/plant';
import { cleanCommonNameBn, cleanScientificName } from '@/utils/plantNames';
import { toBanglaNumber, toBanglaPercent, toEnglishNumber } from '@/utils/banglaNumbers';

/**
 * DeepSeek ভিশন মডেলের সাথে যোগাযোগের সাধারণ মডিউল।
 * এখানে কোনো React Native নির্ভরতা নেই — অ্যাপ (সরাসরি কল) ও সার্ভার
 * API রুট (app/api/identify+api.ts) দুজনেই এটি ব্যবহার করে।
 *
 * `deepseek-flash` (DeepSeek-V4.1-Flash) নেটিভ মাল্টিমোডাল। পুরোনো
 * `deepseek-v4-flash-vision-exp` আইডি এখনো গ্রহণযোগ্য, তবে একই মডেলে যায়।
 */
const API_URL = 'https://api.deepseek.com/chat/completions';
export const DEFAULT_MODEL = 'deepseek-flash';
const REQUEST_TIMEOUT_MS = 60_000;
const MAX_ATTEMPTS = 2;

export type PlantIdErrorCode =
  | 'MISSING_API_KEY'
  | 'INVALID_API_KEY'
  | 'INSUFFICIENT_BALANCE'
  | 'ACCESS_DENIED'
  | 'NETWORK'
  | 'TIMEOUT'
  | 'QUOTA'
  | 'SERVER'
  | 'NOT_A_PLANT'
  | 'BLOCKED'
  | 'BAD_RESPONSE'
  | 'IMAGE'
  | 'UNKNOWN';

/** সব ত্রুটির বার্তা বাংলায়। */
export const ERROR_MESSAGES: Record<PlantIdErrorCode, { title: string; message: string }> = {
  MISSING_API_KEY: {
    title: 'API কী পাওয়া যায়নি',
    message: 'গাছ শনাক্ত করতে DeepSeek API কী প্রয়োজন। "যত্ন" ট্যাবের সেটিংস থেকে কী যোগ করুন।',
  },
  INVALID_API_KEY: {
    title: 'API কী সঠিক নয়',
    message: 'আপনার DeepSeek API কী গ্রহণযোগ্য হয়নি। সেটিংসে গিয়ে কী-টি আবার পরীক্ষা করুন।',
  },
  INSUFFICIENT_BALANCE: {
    title: 'অ্যাকাউন্টে ব্যালেন্স নেই',
    message: 'আপনার DeepSeek অ্যাকাউন্টের ব্যালেন্স শেষ হয়ে গেছে। platform.deepseek.com থেকে ব্যালেন্স যোগ করে আবার চেষ্টা করুন।',
  },
  ACCESS_DENIED: {
    title: 'সার্ভার অনুরোধ গ্রহণ করেনি',
    message: 'গাছপালা সার্ভার এই অ্যাপের অনুরোধ অনুমোদন করেনি। অ্যাপটি হালনাগাদ করুন অথবা সেটিংসে নিজের DeepSeek API কী যোগ করুন।',
  },
  NETWORK: {
    title: 'ইন্টারনেট সংযোগ নেই',
    message: 'সার্ভারের সাথে যোগাযোগ করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।',
  },
  TIMEOUT: {
    title: 'সময় শেষ হয়ে গেছে',
    message: 'উত্তর পেতে অনেক দেরি হচ্ছে। একটু পরে আবার চেষ্টা করুন।',
  },
  QUOTA: {
    title: 'অনুরোধের সীমা পেরিয়ে গেছে',
    message: 'অল্প সময়ে অনেক বেশি অনুরোধ পাঠানো হয়েছে। কিছুক্ষণ অপেক্ষা করে আবার চেষ্টা করুন।',
  },
  SERVER: {
    title: 'সার্ভার ব্যস্ত',
    message: 'DeepSeek সার্ভার এই মুহূর্তে সাড়া দিচ্ছে না। কিছুক্ষণ পরে আবার চেষ্টা করুন।',
  },
  NOT_A_PLANT: {
    title: 'কোনো গাছ খুঁজে পাওয়া যায়নি',
    message: 'ছবিতে কোনো গাছ বা পাতা শনাক্ত করা যায়নি। গাছের পাতা বা ফুল স্পষ্ট করে আরেকটি ছবি তুলে চেষ্টা করুন।',
  },
  BLOCKED: {
    title: 'ছবিটি বিশ্লেষণ করা যায়নি',
    message: 'নিরাপত্তাজনিত কারণে এই ছবিটি প্রক্রিয়া করা হয়নি। অন্য একটি ছবি দিয়ে চেষ্টা করুন।',
  },
  BAD_RESPONSE: {
    title: 'অপ্রত্যাশিত উত্তর',
    message: 'AI থেকে সঠিক তথ্য পাওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
  },
  IMAGE: {
    title: 'ছবি প্রস্তুত করা যায়নি',
    message: 'ছবিটি পড়া বা ছোট করা সম্ভব হয়নি। অন্য একটি ছবি বেছে নিন।',
  },
  UNKNOWN: {
    title: 'কিছু একটা ভুল হয়েছে',
    message: 'অপ্রত্যাশিত সমস্যা দেখা দিয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।',
  },
};

export class PlantIdError extends Error {
  readonly code: PlantIdErrorCode;
  readonly title: string;

  constructor(code: PlantIdErrorCode, cause?: unknown) {
    super(ERROR_MESSAGES[code].message);
    this.name = 'PlantIdError';
    this.code = code;
    this.title = ERROR_MESSAGES[code].title;
    if (cause !== undefined) (this as { cause?: unknown }).cause = cause;
  }
}

// DeepSeek-এর JSON মোডে প্রম্পটে "json" শব্দ ও একটি উদাহরণ থাকা আবশ্যক।
const SYSTEM_PROMPT = `তুমি একজন অভিজ্ঞ উদ্ভিদবিজ্ঞানী ও বাগান-বিশেষজ্ঞ। ব্যবহারকারীর পাঠানো ছবি বিশ্লেষণ করে গাছটি শনাক্ত করো এবং শুধুমাত্র একটি বৈধ json অবজেক্ট ফেরত দাও — কোনো অতিরিক্ত লেখা, মার্কডাউন বা ব্যাখ্যা নয়।

json কাঠামো ঠিক এরকম হবে (উদাহরণ):
{
  "isPlant": true,
  "commonNameBn": "জবা ফুল",
  "scientificName": "Hibiscus rosa-sinensis",
  "confidence": "৯৫%",
  "descriptionBn": "জবা একটি চিরসবুজ গুল্মজাতীয় ফুলগাছ। এর বড় ও উজ্জ্বল লাল ফুল বাংলাদেশের প্রায় সব বাড়ির উঠানে দেখা যায়। সারা বছরই কমবেশি ফুল ফোটে।",
  "isCutFlower": false,
  "careGuide": {
    "sunlightBn": "দিনে অন্তত ৫–৬ ঘণ্টা সরাসরি রোদ",
    "wateringBn": "মাটির উপরের স্তর শুকিয়ে গেলে, গরমকালে প্রায় প্রতিদিন",
    "wateringIntervalDays": 2,
    "soilBn": "জৈব সারমিশ্রিত দোআঁশ মাটি, পানি নিষ্কাশনের ব্যবস্থা থাকা জরুরি",
    "toxicityBn": "পোষা প্রাণী ও শিশুদের জন্য সাধারণত নিরাপদ"
  }
}

নিয়মাবলি:
- ছবিতে কোনো গাছ, পাতা, ফুল, ফল বা উদ্ভিদ না থাকলে "isPlant": false দাও, বাকি স্ট্রিং ফিল্ড "" রাখো এবং "wateringIntervalDays": 0।
- scientificName ছাড়া প্রতিটি লেখা সাবলীল, সহজবোধ্য প্রমিত বাংলায় লিখবে। ইংরেজি শব্দ এড়িয়ে চলবে।
- commonNameBn: বাংলাদেশে প্রচলিত নাম (যেমন "জবা ফুল", "অ্যালোভেরা", "মানিপ্ল্যান্ট")।
- scientificName: সঠিক ল্যাটিন দ্বিপদ নাম।
- confidence: বাংলা অঙ্কে শতাংশ (যেমন "৯২%")।
- descriptionBn: ২–৩ বাক্যে গাছটির পরিচিতি।
- isCutFlower: ছবিতে শিকড়সহ গাছ নয়, বরং ফুলদানি/ভাস বা তোড়ায় রাখা কাটা ফুল হলে true, নইলে false (json boolean)। কাটা ফুল হলে careGuide-এ ভাসের পানি বদলানো ও ডাঁটা ছাঁটার পরামর্শ দেবে এবং wateringIntervalDays হবে ১ বা ২।
- careGuide: বাংলাদেশের আবহাওয়ায় টবে/বাগানে রাখার উপযোগী ব্যবহারিক পরামর্শ; লেখার ভেতরের সংখ্যা বাংলা অঙ্কে।
- wateringIntervalDays: ১ থেকে ৩০-এর মধ্যে একটি পূর্ণসংখ্যা, json number হিসেবে ইংরেজি অঙ্কে।
- toxicityBn: পোষা প্রাণী (বিড়াল/কুকুর) ও শিশুদের জন্য নিরাপদ নাকি বিষাক্ত তা স্পষ্টভাবে লিখবে।`;

const USER_PROMPT = 'এই ছবির গাছটি শনাক্ত করো এবং নির্ধারিত কাঠামোয় json দাও।';

interface ChatCompletionResponse {
  choices?: {
    finish_reason?: string;
    message?: { content?: string | null; refusal?: string | null };
  }[];
  error?: { message?: string; type?: string; code?: string };
}

function errorForStatus(status: number, body: string): PlantIdError {
  switch (status) {
    case 401:
    case 403:
      return new PlantIdError('INVALID_API_KEY', body);
    case 402:
      return new PlantIdError('INSUFFICIENT_BALANCE', body);
    case 408:
    case 504:
      return new PlantIdError('TIMEOUT', body);
    case 413:
      return new PlantIdError('IMAGE', body);
    case 429:
      return new PlantIdError('QUOTA', body);
    case 400:
    case 422:
      if (/api[_ ]?key|auth/i.test(body)) return new PlantIdError('INVALID_API_KEY', body);
      if (/image|content/i.test(body)) return new PlantIdError('IMAGE', body);
      return new PlantIdError('BAD_RESPONSE', body);
    default:
      if (status >= 500) return new PlantIdError('SERVER', body);
      return new PlantIdError('UNKNOWN', body);
  }
}

export function classifyError(err: unknown): PlantIdError {
  if (err instanceof PlantIdError) return err;
  const name = err instanceof Error ? err.name : '';
  const message = err instanceof Error ? err.message : String(err);
  if (name === 'AbortError' || /abort|timeout|timed out/i.test(message)) return new PlantIdError('TIMEOUT', err);
  if (/Network request failed|Failed to fetch|fetch failed|network|ENOTFOUND|ECONNREFUSED/i.test(message)) {
    return new PlantIdError('NETWORK', err);
  }
  return new PlantIdError('UNKNOWN', err);
}

/** একবার API কল করে মডেলের লেখা (JSON স্ট্রিং) ফেরত দেয়। */
async function requestCompletion(apiKey: string, base64Jpeg: string, model: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: 1500,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            content: [
              { type: 'text', text: USER_PROMPT },
              { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${base64Jpeg}`, detail: 'high' } },
            ],
          },
        ],
      }),
    });

    const raw = await res.text();
    if (!res.ok) throw errorForStatus(res.status, raw);

    let json: ChatCompletionResponse;
    try {
      json = JSON.parse(raw) as ChatCompletionResponse;
    } catch (err) {
      throw new PlantIdError('BAD_RESPONSE', err);
    }

    const choice = json.choices?.[0];
    if (!choice) throw new PlantIdError('BAD_RESPONSE', raw);
    if (choice.finish_reason === 'content_filter' || choice.message?.refusal) {
      throw new PlantIdError('BLOCKED', choice.message?.refusal ?? raw);
    }
    if (choice.finish_reason === 'insufficient_system_resource') throw new PlantIdError('SERVER', raw);
    return choice.message?.content ?? '';
  } finally {
    clearTimeout(timer);
  }
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeConfidence(raw: unknown): string {
  const text = toEnglishNumber(asString(raw) || String(raw ?? ''));
  const match = text.match(/\d+(\.\d+)?/);
  if (!match) return '—';
  let value = Number(match[0]);
  if (value > 0 && value <= 1 && !text.includes('%')) value *= 100;
  return toBanglaPercent(Math.min(100, Math.max(0, value)));
}

function normalizeInterval(raw: unknown): number {
  const n = typeof raw === 'number' ? raw : Number(toEnglishNumber(String(raw ?? '')));
  if (!Number.isFinite(n) || n <= 0) return 3;
  return Math.min(30, Math.max(1, Math.round(n)));
}

const CUT_FLOWER_HINTS = ['ফুলদানি', 'ভাসে', 'তোড়া', 'কাটা ফুল'];

/** মডেল স্পষ্ট true দিলে, অথবা বর্ণনায় ভাস/তোড়ার উল্লেখ থাকলে কাটা ফুল ধরা হয়। */
function detectCutFlower(flag: unknown, ...texts: string[]): boolean {
  if (flag === true || flag === 'true') return true;
  if (flag === false || flag === 'false') return false;
  const joined = texts.join(' ');
  return CUT_FLOWER_HINTS.some((hint) => joined.includes(hint));
}

/** মডেলের JSON যাচাই করে নিরাপদ PlantIdentification বানায়। */
export function parseIdentification(text: string): PlantIdentification {
  let raw: unknown;
  try {
    const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '');
    raw = JSON.parse(cleaned);
  } catch (err) {
    throw new PlantIdError('BAD_RESPONSE', err);
  }
  if (!raw || typeof raw !== 'object') throw new PlantIdError('BAD_RESPONSE');

  const obj = raw as Record<string, unknown>;
  if (obj.isPlant !== true) throw new PlantIdError('NOT_A_PLANT');

  const care = (obj.careGuide ?? {}) as Record<string, unknown>;
  const rawCommon = asString(obj.commonNameBn);
  const rawScientific = asString(obj.scientificName);
  const descriptionBn = asString(obj.descriptionBn);
  const result: PlantIdentification = {
    isPlant: true,
    // ভাঙা ইংরেজি টুকরো বা পুনরাবৃত্তি থাকলে বাদ দেওয়া হয়
    commonNameBn: cleanCommonNameBn(rawCommon),
    scientificName: cleanScientificName(rawScientific) || rawScientific,
    confidence: normalizeConfidence(obj.confidence),
    descriptionBn,
    isCutFlower: detectCutFlower(obj.isCutFlower, rawCommon, descriptionBn),
    careGuide: {
      sunlightBn: asString(care.sunlightBn) || 'তথ্য পাওয়া যায়নি',
      wateringBn: toBanglaNumber(asString(care.wateringBn) || 'মাটি শুকিয়ে এলে পানি দিন'),
      wateringIntervalDays: normalizeInterval(care.wateringIntervalDays),
      soilBn: asString(care.soilBn) || 'তথ্য পাওয়া যায়নি',
      toxicityBn: asString(care.toxicityBn) || 'তথ্য পাওয়া যায়নি',
    },
  };

  if (!result.commonNameBn && !result.scientificName) throw new PlantIdError('BAD_RESPONSE');
  if (!result.commonNameBn) result.commonNameBn = result.scientificName;
  return result;
}

export const PLANT_ID_ERROR_CODES = Object.keys(ERROR_MESSAGES) as PlantIdErrorCode[];

export function isPlantIdErrorCode(value: unknown): value is PlantIdErrorCode {
  return typeof value === 'string' && (PLANT_ID_ERROR_CODES as string[]).includes(value);
}

/**
 * base64 JPEG ছবি DeepSeek-এ পাঠিয়ে যাচাই করা শনাক্তকরণ ফেরত দেয়।
 * সব ত্রুটি PlantIdError হিসেবে (বাংলা বার্তাসহ) ছোড়া হয়।
 * DeepSeek JSON মোডে অবৈধ উত্তর ফাঁকা লেখা হিসেবে আসতে পারে, তাই একবার পুনরায় চেষ্টা করা হয়।
 */
export async function identifyWithDeepSeek(
  apiKey: string,
  base64Jpeg: string,
  model: string = DEFAULT_MODEL,
): Promise<PlantIdentification> {
  let lastError: PlantIdError = new PlantIdError('BAD_RESPONSE');
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const text = await requestCompletion(apiKey, base64Jpeg, model);
      if (!text.trim()) {
        lastError = new PlantIdError('BAD_RESPONSE', 'EMPTY_CONTENT');
        continue;
      }
      return parseIdentification(text);
    } catch (err) {
      lastError = classifyError(err);
      // শুধু অস্থায়ী সমস্যায় পুনরায় চেষ্টা
      if (!['BAD_RESPONSE', 'SERVER'].includes(lastError.code)) throw lastError;
    }
  }
  throw lastError;
}
