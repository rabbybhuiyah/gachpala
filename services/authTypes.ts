/** অ্যাপের ভেতরে ব্যবহৃত ব্যবহারকারীর সরল রূপ (Firebase User থেকে)। */
export interface AppUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  phoneNumber: string | null;
  photoURL: string | null;
  /** যেমন 'password', 'google.com', 'phone' */
  providers: string[];
}

/** ফোন নম্বরে কোড পাঠানোর পর কোড যাচাইয়ের হাতল। */
export interface PhoneVerification {
  confirm(code: string): Promise<void>;
}

/** সব প্ল্যাটফর্মে একই API (auth.native.ts ও auth.ts দুটোই এটি মানে)। */
export interface AuthApi {
  /** এই বিল্ডে Firebase সাইন-ইন আছে কি না (Expo Go ও ওয়েবে নেই)। */
  readonly available: boolean;
  subscribe(listener: (user: AppUser | null) => void): () => void;
  signInWithEmail(email: string, password: string): Promise<void>;
  signUpWithEmail(email: string, password: string, displayName?: string): Promise<void>;
  sendPasswordReset(email: string): Promise<void>;
  /** ব্যবহারকারী বাতিল করলে `false` ফেরত দেয়। */
  signInWithGoogle(): Promise<boolean>;
  startPhoneSignIn(phoneE164: string): Promise<PhoneVerification>;
  signOut(): Promise<void>;
}
