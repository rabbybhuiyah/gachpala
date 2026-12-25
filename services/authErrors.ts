/** Firebase Auth ও Google Sign-In ত্রুটিকে বাংলা বার্তায় রূপান্তর। */

export class AuthUiError extends Error {
  readonly title: string;
  readonly code: string;

  constructor(code: string, title: string, message: string) {
    super(message);
    this.name = 'AuthUiError';
    this.code = code;
    this.title = title;
  }
}

const MESSAGES: Record<string, [title: string, message: string]> = {
  'auth/invalid-email': ['ইমেইল সঠিক নয়', 'একটি বৈধ ইমেইল ঠিকানা লিখুন।'],
  'auth/user-not-found': ['অ্যাকাউন্ট পাওয়া যায়নি', 'এই ইমেইলে কোনো অ্যাকাউন্ট নেই। নতুন অ্যাকাউন্ট খুলুন।'],
  'auth/wrong-password': ['পাসওয়ার্ড ভুল', 'পাসওয়ার্ডটি সঠিক নয়। আবার চেষ্টা করুন বা পাসওয়ার্ড রিসেট করুন।'],
  'auth/invalid-credential': ['তথ্য মেলেনি', 'ইমেইল বা পাসওয়ার্ড সঠিক নয়। আবার পরীক্ষা করুন।'],
  'auth/invalid-login-credentials': ['তথ্য মেলেনি', 'ইমেইল বা পাসওয়ার্ড সঠিক নয়। আবার পরীক্ষা করুন।'],
  'auth/email-already-in-use': ['ইমেইল আগেই ব্যবহৃত', 'এই ইমেইলে ইতিমধ্যে অ্যাকাউন্ট আছে। সাইন ইন করুন।'],
  'auth/weak-password': ['পাসওয়ার্ড দুর্বল', 'অন্তত ৬ অক্ষরের একটি শক্ত পাসওয়ার্ড দিন।'],
  'auth/missing-password': ['পাসওয়ার্ড দিন', 'পাসওয়ার্ডের ঘরটি খালি রাখা যাবে না।'],
  'auth/user-disabled': ['অ্যাকাউন্ট বন্ধ', 'এই অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে।'],
  'auth/account-exists-with-different-credential': [
    'অন্য পদ্ধতিতে অ্যাকাউন্ট আছে',
    'এই ইমেইল দিয়ে অন্যভাবে (যেমন Google বা পাসওয়ার্ড) অ্যাকাউন্ট খোলা হয়েছে। সেই পদ্ধতিতে সাইন ইন করুন।',
  ],
  'auth/too-many-requests': ['অনেকবার চেষ্টা করা হয়েছে', 'নিরাপত্তার জন্য সাময়িকভাবে আটকানো হয়েছে। কিছুক্ষণ পরে চেষ্টা করুন।'],
  'auth/network-request-failed': ['ইন্টারনেট সংযোগ নেই', 'ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।'],
  'auth/invalid-phone-number': ['ফোন নম্বর সঠিক নয়', 'দেশের কোডসহ সঠিক মোবাইল নম্বর দিন, যেমন ০১৭১২৩৪৫৬৭৮।'],
  'auth/missing-verification-code': ['কোড দিন', 'SMS-এ পাওয়া ৬ সংখ্যার কোডটি লিখুন।'],
  'auth/operation-not-allowed': [
    'এই পদ্ধতি চালু নেই',
    'এই সাইন-ইন পদ্ধতিটি এখনো চালু করা হয়নি। অন্য পদ্ধতিতে সাইন ইন করুন।',
  ],
  'auth/app-not-authorized': ['অ্যাপ অনুমোদিত নয়', 'এই অ্যাপটি Firebase-এ সঠিকভাবে নিবন্ধিত নয়। ডেভেলপারকে জানান।'],
  'auth/requires-recent-login': ['আবার সাইন ইন করুন', 'নিরাপত্তার জন্য আবার সাইন ইন করে চেষ্টা করুন।'],
  // মোবাইল OTP (phoneOtp.ts; সার্ভারের error কোডের আগে `otp/` বসে)
  'otp/invalid_phone': ['ফোন নম্বর সঠিক নয়', 'কোড শুধু বাংলাদেশি মোবাইল নম্বরে পাঠানো যায়, যেমন ০১৭১২৩৪৫৬৭৮।'],
  'otp/otp_rate_limited': ['একটু অপেক্ষা করুন', 'অল্প সময়ে অনেকবার কোড চাওয়া হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।'],
  'otp/otp_send_failed': ['SMS পাঠানো যায়নি', 'এই মুহূর্তে SMS পাঠানো যাচ্ছে না। কিছুক্ষণ পরে আবার চেষ্টা করুন।'],
  'otp/otp_invalid': ['কোড ভুল', 'SMS-এ পাওয়া ৬ সংখ্যার কোডটি আবার দেখে লিখুন।'],
  'otp/otp_expired': ['কোডের মেয়াদ শেষ', 'কোডটির মেয়াদ শেষ হয়েছে। নতুন কোড পাঠিয়ে আবার চেষ্টা করুন।'],
  'otp/otp_too_many_attempts': ['অনেকবার ভুল কোড', 'অনেকবার ভুল কোড দেওয়া হয়েছে। নতুন কোড পাঠিয়ে আবার চেষ্টা করুন।'],
  'otp/server': ['সার্ভারে সমস্যা', 'মোবাইল নম্বর যাচাই এখন কাজ করছে না। কিছুক্ষণ পরে আবার চেষ্টা করুন।'],
  // Google Sign-In (statusCodes)
  PLAY_SERVICES_NOT_AVAILABLE: [
    'Google Play সার্ভিস নেই',
    'Google দিয়ে সাইন ইন করতে Google Play সার্ভিস হালনাগাদ বা চালু করুন।',
  ],
  IN_PROGRESS: ['অপেক্ষা করুন', 'Google সাইন-ইন ইতিমধ্যে চলছে।'],
  DEVELOPER_ERROR: [
    'Google সাইন-ইন কনফিগার করা নেই',
    'অ্যাপের SHA-1 বা ক্লায়েন্ট আইডি Firebase-এ সঠিকভাবে যুক্ত নেই। ডেভেলপারকে জানান।',
  ],
  // এই বিল্ডে Firebase নেই (Expo Go / ওয়েব)
  'gachpala/unavailable': [
    'এখানে সাইন-ইন নেই',
    'অ্যাকাউন্ট সুবিধা শুধু গাছপালার মোবাইল অ্যাপে (APK/ডেভেলপমেন্ট বিল্ড) পাওয়া যায়।',
  ],
};

const FALLBACK: [string, string] = ['কিছু একটা ভুল হয়েছে', 'সাইন-ইন সম্পূর্ণ হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'];

export function toAuthUiError(err: unknown): AuthUiError {
  if (err instanceof AuthUiError) return err;
  const raw = (err as { code?: unknown })?.code;
  let code = typeof raw === 'string' || typeof raw === 'number' ? String(raw) : '';
  // Google Sign-In-এর DEVELOPER_ERROR সংখ্যাসূচক কোড 10 হিসেবেও আসে
  if (code === '10' || /DEVELOPER_ERROR/i.test(String((err as Error)?.message ?? ''))) code = 'DEVELOPER_ERROR';
  const [title, message] = MESSAGES[code] ?? FALLBACK;
  return new AuthUiError(code || 'unknown', title, message);
}

/** বাংলাদেশি নম্বর (০১XXXXXXXXX / 01XXXXXXXXX / +8801XXXXXXXXX) বা যেকোনো E.164 নম্বরকে E.164-এ আনে। */
export function normalizePhone(input: string): string | null {
  const digits = input
    .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .replace(/[\s\-()]/g, '');
  if (/^01[3-9]\d{8}$/.test(digits)) return `+88${digits}`;
  if (/^8801[3-9]\d{8}$/.test(digits)) return `+${digits}`;
  if (/^\+8801[3-9]\d{8}$/.test(digits)) return digits;
  if (/^\+[1-9]\d{7,14}$/.test(digits)) return digits;
  return null;
}
