import { toBanglaNumber } from './banglaNumbers';

const GREGORIAN_MONTHS_BN = [
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
];

const WEEKDAYS_BN = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];

const BANGLA_MONTHS = [
  'বৈশাখ', 'জ্যৈষ্ঠ', 'আষাঢ়', 'শ্রাবণ', 'ভাদ্র', 'আশ্বিন',
  'কার্তিক', 'অগ্রহায়ণ', 'পৌষ', 'মাঘ', 'ফাল্গুন', 'চৈত্র',
];

const DAY_MS = 24 * 60 * 60 * 1000;

function isGregorianLeap(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** দিনের শুরু (স্থানীয় সময়ে মধ্যরাত)। */
export function startOfDay(date: Date | number): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** দুটি তারিখের মধ্যে ক্যালেন্ডার-দিনের পার্থক্য (to - from)। */
export function diffInCalendarDays(to: Date | number, from: Date | number): number {
  return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / DAY_MS);
}

export function addDays(date: Date | number, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function isSameDay(a: Date | number, b: Date | number): boolean {
  return diffInCalendarDays(a, b) === 0;
}

/** যেমন: "৪ ডিসেম্বর ২০২৬" */
export function formatBanglaDate(date: Date | number): string {
  const d = new Date(date);
  return `${toBanglaNumber(d.getDate())} ${GREGORIAN_MONTHS_BN[d.getMonth()]} ${toBanglaNumber(d.getFullYear())}`;
}

/** যেমন: "শুক্রবার" */
export function formatBanglaWeekday(date: Date | number): string {
  return WEEKDAYS_BN[new Date(date).getDay()];
}

/** যেমন: "সকাল ৯:০৫" */
export function formatBanglaTime(date: Date | number): string {
  const d = new Date(date);
  const h = d.getHours();
  const m = d.getMinutes();
  let period: string;
  if (h >= 4 && h < 12) period = 'সকাল';
  else if (h >= 12 && h < 16) period = 'দুপুর';
  else if (h >= 16 && h < 18) period = 'বিকাল';
  else if (h >= 18 && h < 20) period = 'সন্ধ্যা';
  else period = 'রাত';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${period} ${toBanglaNumber(h12)}:${toBanglaNumber(String(m).padStart(2, '0'))}`;
}

/**
 * বঙ্গাব্দ (বাংলাদেশের সংশোধিত বাংলা পঞ্জিকা, ২০১৯ অনুযায়ী) তারিখ।
 * পহেলা বৈশাখ = ১৪ এপ্রিল; বৈশাখ–আশ্বিন ৩১ দিন, কার্তিক–মাঘ ও চৈত্র ৩০ দিন,
 * ফাল্গুন ২৯ দিন (অধিবর্ষে ৩০ দিন)।
 * যেমন: "১৯ অগ্রহায়ণ ১৪৩৩ বঙ্গাব্দ"
 */
export function formatBongabdo(date: Date | number): string {
  const d = startOfDay(date);
  const gYear = d.getFullYear();
  const newYearThisYear = new Date(gYear, 3, 14);
  const startGYear = d >= newYearThisYear ? gYear : gYear - 1;
  const bnYear = startGYear - 593;
  const yearStart = new Date(startGYear, 3, 14);

  let dayIndex = diffInCalendarDays(d, yearStart);
  const falgunDays = isGregorianLeap(startGYear + 1) ? 30 : 29;
  const monthLengths = [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, falgunDays, 30];

  let month = 0;
  while (month < 11 && dayIndex >= monthLengths[month]) {
    dayIndex -= monthLengths[month];
    month += 1;
  }
  return `${toBanglaNumber(dayIndex + 1)} ${BANGLA_MONTHS[month]} ${toBanglaNumber(bnYear)} বঙ্গাব্দ`;
}

/** আজ/গতকাল বা পূর্ণ তারিখ। */
export function formatRelativeBanglaDay(date: Date | number, now: Date | number = Date.now()): string {
  const diff = diffInCalendarDays(now, date);
  if (diff === 0) return 'আজ';
  if (diff === 1) return 'গতকাল';
  if (diff > 1 && diff < 7) return `${toBanglaNumber(diff)} দিন আগে`;
  return formatBanglaDate(date);
}
