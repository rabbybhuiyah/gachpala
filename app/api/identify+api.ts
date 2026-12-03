/**
 * POST /api/identify — DeepSeek প্রক্সি।
 *
 * DeepSeek API কী শুধু সার্ভারে (EAS Hosting-এর এনভায়রনমেন্ট ভেরিয়েবল) থাকে,
 * তাই অ্যাপ বান্ডেল থেকে কী বের করা যায় না।
 *
 * অনুরোধ:  { "imageBase64": "<JPEG base64>" }
 *           ঐচ্ছিক হেডার: X-Gachpala-Token (সার্ভারে GACHPALA_ACCESS_TOKEN থাকলে আবশ্যক)
 * উত্তর:   200 { "identification": PlantIdentification }
 *           4xx/5xx { "error": PlantIdErrorCode, "title": string, "message": string }
 *
 * সার্ভারের এনভায়রনমেন্ট ভেরিয়েবল:
 *   DEEPSEEK_API_KEY        (আবশ্যক)
 *   DEEPSEEK_MODEL          (ঐচ্ছিক, ডিফল্ট deepseek-flash)
 *   GACHPALA_ACCESS_TOKEN   (ঐচ্ছিক, সহজ অপব্যবহার ঠেকাতে)
 */
import {
  classifyError,
  DEFAULT_MODEL,
  ERROR_MESSAGES,
  identifyWithDeepSeek,
  type PlantIdErrorCode,
} from '@/services/deepseek';

// অ্যাপ ছবিকে ১০২৪px-এ ছোট করে পাঠায় (~২০০KB); অনেক বড় অনুরোধ আটকানো হয়।
const MAX_BASE64_LENGTH = 6 * 1024 * 1024;
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Gachpala-Token',
};

const STATUS_FOR: Partial<Record<PlantIdErrorCode, number>> = {
  MISSING_API_KEY: 503,
  INVALID_API_KEY: 502,
  INSUFFICIENT_BALANCE: 502,
  ACCESS_DENIED: 401,
  NETWORK: 502,
  TIMEOUT: 504,
  QUOTA: 429,
  SERVER: 502,
  NOT_A_PLANT: 422,
  BLOCKED: 422,
  IMAGE: 400,
  BAD_RESPONSE: 502,
};

function errorResponse(code: PlantIdErrorCode, status?: number): Response {
  return Response.json(
    { error: code, ...ERROR_MESSAGES[code] },
    { status: status ?? STATUS_FOR[code] ?? 500, headers: CORS_HEADERS },
  );
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: Request) {
  const requiredToken = process.env.GACHPALA_ACCESS_TOKEN;
  if (requiredToken && request.headers.get('X-Gachpala-Token') !== requiredToken) {
    return errorResponse('ACCESS_DENIED');
  }

  const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
  if (!apiKey) {
    console.error('[identify] DEEPSEEK_API_KEY সেট করা নেই');
    return errorResponse('MISSING_API_KEY');
  }

  let imageBase64: unknown;
  try {
    ({ imageBase64 } = (await request.json()) as { imageBase64?: unknown });
  } catch {
    return errorResponse('IMAGE');
  }
  if (
    typeof imageBase64 !== 'string' ||
    imageBase64.length === 0 ||
    imageBase64.length > MAX_BASE64_LENGTH ||
    !BASE64_PATTERN.test(imageBase64)
  ) {
    return errorResponse('IMAGE', imageBase64 && typeof imageBase64 === 'string' && imageBase64.length > MAX_BASE64_LENGTH ? 413 : 400);
  }

  try {
    const model = process.env.DEEPSEEK_MODEL?.trim() || DEFAULT_MODEL;
    const identification = await identifyWithDeepSeek(apiKey, imageBase64, model);
    return Response.json({ identification }, { headers: CORS_HEADERS });
  } catch (err) {
    const e = classifyError(err);
    if (e.code !== 'NOT_A_PLANT') console.error('[identify]', e.code, (e as { cause?: unknown }).cause);
    return errorResponse(e.code);
  }
}
