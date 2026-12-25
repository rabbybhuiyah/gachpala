/**
 * Firebase Authentication (React Native Firebase, মডিউলার API) —
 * ইমেইল/পাসওয়ার্ড, Google ও ফোন নম্বর দিয়ে সাইন-ইন।
 *
 * ফোনের SMS কোড Firebase পাঠায় না; `phoneOtp.ts` (AgentStack গেটওয়ে) পাঠায় ও যাচাই করে।
 *
 * নেটিভ মডিউল Expo Go-তে থাকে না, তাই মডিউলগুলো প্রথম ব্যবহারের সময়
 * (`load()`) লোড হয় এবং Expo Go-তে `available = false` থাকে — অ্যাপ ক্র্যাশ করে না।
 */
import Constants, { ExecutionEnvironment } from 'expo-constants';

import type { User } from '@react-native-firebase/auth';

import { AUTH_LANGUAGE, GOOGLE_WEB_CLIENT_ID } from '@/constants/firebase';

import { AuthUiError, toAuthUiError } from './authErrors';
import type { AppUser, AuthApi, PhoneVerification } from './authTypes';
import { phoneFromUid, sendOtp, verifyOtp } from './phoneOtp';

type AuthModule = typeof import('@react-native-firebase/auth');
type GoogleModule = typeof import('@react-native-google-signin/google-signin');

const available = Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

let modules: { fb: AuthModule; google: GoogleModule } | null = null;

function load(): { fb: AuthModule; google: GoogleModule } {
  if (!available) throw toAuthUiError({ code: 'gachpala/unavailable' });
  if (!modules) {
    /* eslint-disable @typescript-eslint/no-require-imports */
    const fb = require('@react-native-firebase/auth') as AuthModule;
    const google = require('@react-native-google-signin/google-signin') as GoogleModule;
    /* eslint-enable @typescript-eslint/no-require-imports */
    fb.setLanguageCode(fb.getAuth(), AUTH_LANGUAGE).catch(() => {});
    google.GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID });
    modules = { fb, google };
  }
  return modules;
}

function toAppUser(user: User | null): AppUser | null {
  if (!user) return null;
  const otpPhone = phoneFromUid(user.uid);
  const providers = (user.providerData ?? []).map((p) => p.providerId);
  if (otpPhone && !providers.includes('phone')) providers.push('phone');
  return {
    uid: user.uid,
    displayName: user.displayName ?? null,
    email: user.email ?? null,
    phoneNumber: user.phoneNumber ?? otpPhone,
    photoURL: user.photoURL ?? null,
    providers,
  };
}

// প্রোফাইল হালনাগাদের পর onAuthStateChanged আবার বাজে না, তাই নিজেরা জানাই
const listeners = new Set<(user: AppUser | null) => void>();
function emitCurrent(): void {
  const { fb } = load();
  const current = toAppUser(fb.getAuth().currentUser);
  listeners.forEach((l) => l(current));
}

async function run<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    throw toAuthUiError(err);
  }
}

export const auth: AuthApi = {
  available,

  subscribe(listener) {
    if (!available) {
      listener(null);
      return () => {};
    }
    const { fb } = load();
    listeners.add(listener);
    const unsubscribe = fb.onAuthStateChanged(fb.getAuth(), (user) => listener(toAppUser(user)));
    return () => {
      listeners.delete(listener);
      unsubscribe();
    };
  },

  signInWithEmail: (email, password) =>
    run(async () => {
      const { fb } = load();
      await fb.signInWithEmailAndPassword(fb.getAuth(), email.trim(), password);
    }),

  signUpWithEmail: (email, password, displayName) =>
    run(async () => {
      const { fb } = load();
      const cred = await fb.createUserWithEmailAndPassword(fb.getAuth(), email.trim(), password);
      const name = displayName?.trim();
      if (name) {
        await fb.updateProfile(cred.user, { displayName: name });
        emitCurrent();
      }
    }),

  sendPasswordReset: (email) =>
    run(async () => {
      const { fb } = load();
      await fb.sendPasswordResetEmail(fb.getAuth(), email.trim());
    }),

  signInWithGoogle: () =>
    run(async () => {
      const { fb, google } = load();
      const { GoogleSignin, isSuccessResponse, isErrorWithCode, statusCodes } = google;
      try {
        await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
        const response = await GoogleSignin.signIn();
        if (!isSuccessResponse(response)) return false; // ব্যবহারকারী বাতিল করেছেন
        const idToken = response.data.idToken;
        if (!idToken) throw { code: 'DEVELOPER_ERROR' };
        await fb.signInWithCredential(fb.getAuth(), fb.GoogleAuthProvider.credential(idToken));
        return true;
      } catch (err) {
        if (isErrorWithCode(err) && err.code === statusCodes.SIGN_IN_CANCELLED) return false;
        throw err;
      }
    }),

  startPhoneSignIn: (phoneE164) =>
    run(async (): Promise<PhoneVerification> => {
      const { fb } = load();
      await sendOtp(phoneE164);
      return {
        confirm: (code) =>
          run(async () => {
            const token = await verifyOtp(phoneE164, code.trim());
            await fb.signInWithCustomToken(fb.getAuth(), token);
          }),
      };
    }),

  signOut: () =>
    run(async () => {
      if (!available) return;
      const { fb, google } = load();
      const usedGoogle = fb.getAuth().currentUser?.providerData.some((p) => p.providerId === 'google.com');
      await fb.signOut(fb.getAuth());
      if (usedGoogle) await google.GoogleSignin.signOut().catch(() => {});
    }),
};

export { AuthUiError };
