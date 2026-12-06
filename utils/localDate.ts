/**
 * স্থানীয় ক্যালেন্ডার-তারিখ (`YYYY-MM-DD`)।
 *
 * পানি দেওয়ার হিসাব দিন ধরে হয়, সময় ধরে নয়। তাই তারিখগুলো ফোনের স্থানীয়
 * সময় অনুযায়ী `YYYY-MM-DD` লেখা হিসেবে রাখা হয়। `new Date('2026-12-06')`
 * UTC মধ্যরাত ধরে নেয় এবং কিছু সময়-অঞ্চলে আগের দিন হয়ে যায়, তাই এখানে
 * কখনো সেভাবে পার্স করা হয় না।
 */
export type LocalDate = string;

const DAY_MS = 24 * 60 * 60 * 1000;
const PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** টাইমস্ট্যাম্প বা Date থেকে ফোনের স্থানীয় তারিখ। */
export function toLocalDate(value: Date | number): LocalDate {
  const d = new Date(value);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayLocal(now: Date | number = Date.now()): LocalDate {
  return toLocalDate(now);
}

function parts(date: LocalDate): [number, number, number] {
  const m = PATTERN.exec(date);
  if (!m) throw new Error(`INVALID_LOCAL_DATE: ${date}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

/** স্থানীয় মধ্যরাতের Date (দেখানো ও নোটিফিকেশনের সময় ঠিক করার জন্য)। */
export function localDateToDate(date: LocalDate): Date {
  const [y, m, d] = parts(date);
  return new Date(y, m - 1, d);
}

export function addDays(date: LocalDate, days: number): LocalDate {
  const [y, m, d] = parts(date);
  // UTC-তে যোগ করলে ডে-লাইট সেভিংয়ের প্রভাব পড়ে না
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** `to - from`, পূর্ণ দিনে। */
export function dayDifference(to: LocalDate, from: LocalDate): number {
  const [ty, tm, td] = parts(to);
  const [fy, fm, fd] = parts(from);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / DAY_MS);
}
