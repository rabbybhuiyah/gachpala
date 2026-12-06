/**
 * ওয়েব সংস্করণ: Firebase নেটিভ SDK ওয়েবে চলে না, তাই অ্যাকাউন্ট সুবিধা বন্ধ।
 * মোবাইলে Metro এর বদলে `auth.native.ts` ব্যবহার করে।
 */
import { AuthUiError, toAuthUiError } from './authErrors';
import type { AuthApi } from './authTypes';

const unavailable = (): never => {
  throw toAuthUiError({ code: 'gachpala/unavailable' });
};

export const auth: AuthApi = {
  available: false,
  subscribe(listener) {
    listener(null);
    return () => {};
  },
  signInWithEmail: async () => unavailable(),
  signUpWithEmail: async () => unavailable(),
  sendPasswordReset: async () => unavailable(),
  signInWithGoogle: async () => unavailable(),
  startPhoneSignIn: async () => unavailable(),
  signOut: async () => {},
};

export { AuthUiError };
