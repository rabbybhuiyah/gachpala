/**
 * মোবাইল নম্বরের OTP — SAVON (savonmeds.com)-এর লগইন API দিয়ে।
 *
 * ওই সার্ভার কোড তৈরি করে, AgentStack (agenstack.space) SMS গেটওয়ে দিয়ে পাঠায়,
 * যাচাই করে এবং একই Firebase প্রজেক্টের (oitoh-96d7d) custom token ফেরত দেয়।
 * Firebase-এর নিজস্ব SMS ব্যবহার হয় না, কোনো বিকল্প পথও নেই। গেটওয়ের কী শুধু
 * SAVON সার্ভারে থাকে, তাই এই অ্যাপে কোনো গোপন তথ্য নেই।
 */
const LOGIN_API = 'https://savonmeds.com/api-backend/api/v1/web/login';

// সার্ভার নিজে গেটওয়ের জন্য ২০ সেকেন্ড পর্যন্ত অপেক্ষা করে
const SEND_TIMEOUT_MS = 30_000;
const VERIFY_TIMEOUT_MS = 15_000;

/** সার্ভার যে uid দেয়: `bdphone_` + ০ ছাড়া স্থানীয় নম্বর (1XXXXXXXXX)। */
const PHONE_UID = /^bdphone_(1[3-9]\d{8})$/;

async function post(path: string, body: object, timeoutMs: number): Promise<Record<string, unknown>> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    let res: Response;
    let data: Record<string, unknown> | null;
    try {
      res = await fetch(`${LOGIN_API}/${path}`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
      data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    } catch {
      throw { code: 'auth/network-request-failed' };
    }
    if (!res.ok || !data) {
      throw { code: typeof data?.error === 'string' ? `otp/${data.error}` : 'otp/server' };
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

export async function sendOtp(phoneE164: string): Promise<void> {
  // গেটওয়ে শুধু বাংলাদেশি নম্বরে SMS পাঠায়
  if (!/^\+8801[3-9]\d{8}$/.test(phoneE164)) throw { code: 'otp/invalid_phone' };
  await post('send-code', { phone: phoneE164 }, SEND_TIMEOUT_MS);
}

/** কোড সঠিক হলে Firebase custom token ফেরত দেয়। */
export async function verifyOtp(phoneE164: string, code: string): Promise<string> {
  const data = await post('verify-code', { phone: phoneE164, code }, VERIFY_TIMEOUT_MS);
  if (typeof data.custom_token !== 'string') throw { code: 'otp/server' };
  return data.custom_token;
}

/** custom token-এর ব্যবহারকারীর `phoneNumber` খালি থাকে, তাই uid থেকে নম্বর বের করা হয়। */
export function phoneFromUid(uid: string): string | null {
  const m = PHONE_UID.exec(uid);
  return m ? `+880${m[1]}` : null;
}
