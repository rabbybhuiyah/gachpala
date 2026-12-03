const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'] as const;

/** ইংরেজি অঙ্ক (0-9) কে বাংলা অঙ্কে (০-৯) রূপান্তর করে। অন্য অক্ষর অপরিবর্তিত থাকে। */
export function toBanglaNumber(value: number | string): string {
  return String(value).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);
}

/** বাংলা অঙ্ককে ইংরেজি অঙ্কে রূপান্তর করে (পার্সিংয়ের জন্য)। */
export function toEnglishNumber(value: string): string {
  return value.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d as (typeof BN_DIGITS)[number])));
}

/** শতাংশ বাংলায়, যেমন 95 → "৯৫%"। */
export function toBanglaPercent(value: number): string {
  return `${toBanglaNumber(Math.round(value))}%`;
}
