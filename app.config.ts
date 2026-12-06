import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * app.json-এর উপর ডায়নামিক কনফিগ।
 *
 * google-services.json গিটে রাখা হয় না (পাবলিক রিপো; এতে API কী ও একই Firebase
 * প্রজেক্টের অন্যান্য অ্যাপের তথ্য আছে)। EAS বিল্ডে এটি `GOOGLE_SERVICES_JSON`
 * নামের secret file ভেরিয়েবল থেকে আসে; লোকালি প্রজেক্ট রুটের ফাইলটি ব্যবহৃত হয়।
 */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  android: {
    ...config.android,
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json',
  },
});
