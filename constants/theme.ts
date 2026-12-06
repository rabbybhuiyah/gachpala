/**
 * গাছপালার ডিজাইন টোকেন।
 *
 * রঙের কনট্রাস্ট WCAG AA (সাধারণ লেখা ≥ ৪.৫:১) মেনে নির্ধারিত:
 * - `*Text` টোকেন লেখার জন্য (হালকা/সাদা পটভূমিতে)।
 * - মূল টোকেন (যেমন `terracotta`) পটভূমি, আইকন ও সাদা লেখার পেছনে।
 */
export const colors = {
  // ব্র্যান্ড প্যালেট
  forest: '#1F4D2B',
  forestDark: '#143620',
  leaf: '#377741', // leafSoft-এর উপর ৪.৫৬:১
  leafSoft: '#E3EFDF',
  leafPale: '#A9CBA6', // গাঢ় সবুজের উপর সাজসজ্জা (ভিউফাইন্ডারের কোণ)
  cream: '#FBF6EC',
  sand: '#F1E8D6',
  terracotta: '#B45F43', // সাদা লেখার পেছনে ৪.৫১:১
  terracottaText: '#9E533A', // card/cream/terracottaSoft-এর উপর ≥ ৪.৫২:১
  terracottaSoft: '#F7E3DA',
  amber: '#D98E2B', // শুধু আইকন
  amberText: '#9A5B0E', // amberSoft-এর উপর ৪.৬২:১
  amberSoft: '#FBEBD2',
  water: '#2B7BB9',
  waterSoft: '#DCEBF6',

  // সেমান্টিক
  surface: '#FFFFFF',
  card: '#FFFFFF',
  danger: '#B23A2E',
  dangerSoft: '#F6DEDB',
  text: '#1E2A20',
  muted: '#5E6B5F',
  placeholder: '#6C726D', // card-এ ৪.৯২:১, cream-এ ৪.৫৭:১
  tabInactive: '#707971', // card-এ ৪.৫০:১
  onForestMuted: '#CFE1CF', // forest-এর উপর গৌণ লেখা, ৭.১১:১
  border: '#E4DCCB',
  white: '#FFFFFF',
  black: '#000000',

  // ওভারলে
  scrim: 'rgba(0,0,0,0.45)', // ক্যামেরার উপর বোতাম/লেবেলের পটভূমি
  scrimForest: 'rgba(20,54,32,0.75)', // ছবির উপর ছোট ব্যাজ
  overlayLight: 'rgba(255,255,255,0.25)',
  overlayLightStrong: 'rgba(255,255,255,0.8)',
} as const;

/**
 * ব্র্যান্ড (আইকন ও স্প্ল্যাশ) — "Splash screen · Canopy" ডিজাইন থেকে।
 * scripts/generate-brand-assets.mjs-এর রঙের সাথে মিল রাখুন।
 */
export const brand = {
  background: '#222325',
  onBackground: '#FFFFFF',
  onBackgroundMuted: '#ADADAD', // background-এর উপর ৭.০১:১
  track: '#404145',
  leafDark: '#0C7F49',
  leafVivid: '#1DBF73',
  leafLight: '#3FD08B',
} as const;

export const fonts = {
  light: 'HindSiliguri_300Light',
  regular: 'HindSiliguri_400Regular',
  medium: 'HindSiliguri_500Medium',
  semibold: 'HindSiliguri_600SemiBold',
  bold: 'HindSiliguri_700Bold',
} as const;

/**
 * টাইপ স্কেল। বাংলা যুক্তাক্ষর ও মাত্রার জন্য লাইন-উচ্চতা ফন্ট-সাইজের ~১.৫–১.৬ গুণ।
 */
export const typography = {
  display: { fontFamily: fonts.bold, fontSize: 30, lineHeight: 44 },
  stat: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 38 },
  title: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 34 },
  heading: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 28 },
  bodyLarge: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 27 },
  input: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 25 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 25 },
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 21 },
  label: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 19 },
} as const;

export const radius = { sm: 10, md: 16, lg: 24, pill: 999 } as const;

/** ৪-পয়েন্ট ভিত্তিক স্পেসিং স্কেল। */
export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  x4l: 40,
  x5l: 48,
} as const;

export const shadow = {
  shadowColor: '#143620',
  shadowOpacity: 0.08,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 3,
} as const;
