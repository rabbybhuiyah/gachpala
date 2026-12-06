/**
 * গাছের নাম পরিষ্কার করা।
 *
 * এআই কখনো কখনো ভাঙা ইংরেজি টুকরো ("ITul") বা একই নাম দুবার পাঠায়।
 * কার্ডে যেন সবসময় পরিষ্কার বাংলা নাম শিরোনাম হিসেবে আর ঐচ্ছিক দ্বিতীয়
 * লেবেল (ডাকনাম বা বৈজ্ঞানিক নাম) তার নিচে থাকে, সেই নিয়ম এখানে।
 */

const BENGALI = /[ঀ-৿]/;
const LATIN_WORD = /^[A-Za-z][A-Za-z.'-]*$/;

export function hasBengali(text: string): boolean {
  return BENGALI.test(text);
}

/** অতিরিক্ত ফাঁকা জায়গা, উদ্ধৃতিচিহ্ন ও প্রান্তের বিরামচিহ্ন বাদ দেয়। */
export function cleanText(raw: string | null | undefined): string {
  return (raw ?? '')
    // ZWNJ/ZWJ বাংলা যুক্তাক্ষরে দরকারি, তাই শুধু ZWSP ও BOM বাদ
    .replace(/[​﻿]/g, '')
    .replace(/["“”'‘’`*_#]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,.;:।\-–—•|/]+|[\s,.;:।\-–—•|/]+$/g, '')
    .trim();
}

/** একই শব্দ পরপর দুবার থাকলে একবার রাখে ("টিউলিপ টিউলিপ ফুল" → "টিউলিপ ফুল")। */
function dedupeWords(text: string): string {
  const out: string[] = [];
  for (const word of text.split(' ')) {
    if (out.length === 0 || out[out.length - 1].toLowerCase() !== word.toLowerCase()) out.push(word);
  }
  return out.join(' ');
}

/**
 * বাংলা অক্ষরহীন একটি লেখা ভাঙা টুকরো কিনা।
 * যেমন "ITul" (অস্বাভাবিক বড় হাতের অক্ষর), "Tl" (খুব ছোট), "xkcd" (স্বরবর্ণ নেই)।
 */
export function isMalformedFragment(text: string): boolean {
  const t = cleanText(text);
  if (!t) return true;
  if (hasBengali(t)) return false;
  const words = t.split(' ');
  if (!words.every((w) => LATIN_WORD.test(w))) return true;
  const letters = t.replace(/[^A-Za-z]/g, '');
  if (letters.length < 3) return true;
  if (!/[aeiouyAEIOUY]/.test(letters)) return true;
  // শব্দের মাঝে বড় হাতের অক্ষর (ITul, tuLip) — সাধারণ নাম বা ল্যাটিন নাম এমন হয় না
  return words.some((w) => /^[A-Z]{2,}[a-z]/.test(w) || /[a-z][A-Z]/.test(w));
}

function sameName(a: string, b: string): boolean {
  return cleanText(a).toLowerCase() === cleanText(b).toLowerCase();
}

/**
 * এআই-এর দেওয়া বাংলা সাধারণ নাম পরিষ্কার করে।
 * বাংলা নাম থাকলে তার ভেতরের ভাঙা ইংরেজি টুকরো বাদ যায়; বাংলা না থাকলে ফাঁকা ফেরত দেয়।
 */
export function cleanCommonNameBn(raw: string): string {
  const text = cleanText(raw);
  if (!hasBengali(text)) return '';
  const kept = text
    .split(' ')
    .filter((w) => hasBengali(w) || !isMalformedFragment(w))
    .join(' ');
  return dedupeWords(cleanText(kept));
}

/** বৈধ ল্যাটিন নাম হলে পরিষ্কার করে ফেরত দেয়, নইলে ফাঁকা। */
export function cleanScientificName(raw: string): string {
  const text = cleanText(raw);
  return text && !hasBengali(text) && !isMalformedFragment(text) ? text : '';
}

/** ডাকনাম ব্যবহারযোগ্য হলে পরিষ্কার করে ফেরত দেয়, নইলে ফাঁকা। */
export function cleanNickname(raw: string): string {
  const text = dedupeWords(cleanText(raw));
  return isMalformedFragment(text) ? '' : text;
}

export interface PlantNameSource {
  nickname: string;
  commonNameBn: string;
  scientificName: string;
}

export interface DisplayNames {
  titleBn: string;
  subtitleBn: string | null;
}

/**
 * কার্ডে দেখানোর নাম: শিরোনাম = পরিষ্কার বাংলা সাধারণ নাম;
 * নিচে = ডাকনাম (আলাদা হলে), নইলে বৈজ্ঞানিক নাম। একই লেখা দুবার দেখায় না।
 */
export function displayNames(plant: PlantNameSource): DisplayNames {
  const common = cleanCommonNameBn(plant.commonNameBn);
  const nick = cleanNickname(plant.nickname);
  const scientific = cleanScientificName(plant.scientificName);

  const title =
    common || (nick && hasBengali(nick) ? nick : '') || scientific || nick || cleanText(plant.commonNameBn) || 'অচেনা গাছ';

  const candidates = [nick, scientific].filter((c) => c && !sameName(c, title));
  return { titleBn: title, subtitleBn: candidates[0] ?? null };
}
