# গাছপালা (Gachpala) 🌿

গাছ চেনার ও গাছের যত্নের হিসাব রাখার একটি সম্পূর্ণ বাংলা মোবাইল অ্যাপ। ছবি তুলুন, DeepSeek ভিশন AI দিয়ে গাছ শনাক্ত করুন, বাগানে যোগ করুন এবং সময়মতো পানি দেওয়ার রিমাইন্ডার পান।

A fully Bengali-language plant identification and care-tracker app built with Expo (SDK 58), Expo Router and TypeScript.

## 📥 ডাউনলোড (Android APK)

**[গাছপালা v1.0.0 APK ডাউনলোড করুন](https://expo.dev/artifacts/eas/dVJH5hh3LKbvkL_u6SaIzu7ppmXXKlOKtsHlM9Mi__k.apk)** (~১৩০ MB · versionCode ৩ · Android)

নতুন সংস্করণে: নতুন আইকন ও অ্যানিমেটেড স্প্ল্যাশ, Google/ইমেইল দিয়ে অ্যাকাউন্ট, পুশ নোটিফিকেশন। আগের সংস্করণের উপর আপডেট হিসেবে ইনস্টল হয়।

ইনস্টল করতে: ফোনে লিংকটি খুলে ফাইলটি ডাউনলোড করুন, তারপর ট্যাপ করুন। প্রথমবার Android ব্রাউজার বা ফাইল ম্যানেজার থেকে "অজানা অ্যাপ ইনস্টল" করার অনুমতি চাইবে। নিজের API কী ছাড়াই গাছ শনাক্ত করা যাবে — অ্যাপটি `gachpala.expo.app` সার্ভার ব্যবহার করে।

> Download the production APK above (built with EAS Build, profile `production-apk`). [Build details](https://expo.dev/accounts/webry-technologies/projects/gachpala/builds/4d9f7e9b-503e-485c-aa68-6dd0bb58451b)

## বৈশিষ্ট্য (Features)

| ট্যাব | কাজ |
|---|---|
| **শনাক্ত করুন** | ক্যামেরা বা গ্যালারি থেকে ছবি → DeepSeek `deepseek-flash` (ভিশন) দিয়ে শনাক্তকরণ (JSON মোড, সব লেখা বাংলায়) → ফলাফল ও যত্নের কার্ড → ডাকনাম দিয়ে বাগানে যোগ |
| **আমার বাগান** | সংরক্ষিত গাছের গ্রিড, স্বাস্থ্য-ব্যাজ ও পানি দেওয়ার কাউন্টডাউন। বিস্তারিত পাতায় "পানি দিয়েছি" (হ্যাপটিকসহ), যত্নের ইতিহাস (খ্রিস্টাব্দ + বঙ্গাব্দ তারিখ), রিমাইন্ডার চালু/বন্ধ, ডাকনাম বদলানো, গাছ মুছে ফেলা |
| **যত্ন ও রিমাইন্ডার** | আজকের কাজ, আসন্ন পরিচর্যা (৭ দিন), পরিসংখ্যান, API কী সেটিংস ও নোটিফিকেশনের অনুমতি |

- সব ডেটা অফলাইনে `expo-sqlite`-এ সংরক্ষিত; ছবি অ্যাপের ডকুমেন্ট ফোল্ডারে কপি হয়।
- আপলোডের আগে ছবি সর্বোচ্চ ১০২৪px ও ৭০% JPEG-এ ছোট করা হয় (`expo-image-manipulator`)।
- স্থানীয় নোটিফিকেশন নির্ধারিত দিনে সকাল ৯টায় বাংলায় আসে; পানি দিলে স্বয়ংক্রিয়ভাবে নতুন তারিখে সরে যায়।
- নেটিভ UI: রিমাইন্ডারের সুইচ ও ডাকনাম বদলানোর বটম শিট `@expo/ui` দিয়ে তৈরি (iOS-এ SwiftUI, Android-এ Jetpack Compose)।
- ফন্ট: Hind Siliguri (`@expo-google-fonts/hind-siliguri`)।

## AI মডেল সম্পর্কে

অ্যাপটি DeepSeek-এর OpenAI-সামঞ্জস্যপূর্ণ `https://api.deepseek.com/chat/completions` এন্ডপয়েন্টে ছবি (base64 JPEG, `image_url`) পাঠায় এবং `response_format: json_object` ব্যবহার করে। পরীক্ষামূলক `deepseek-v4-flash-vision-exp` মডেলটি DeepSeek অবসরে পাঠিয়েছে — ওই আইডি এখনো গ্রহণ করা হয়, কিন্তু অনুরোধ `deepseek-flash` (DeepSeek-V4.1-Flash, নেটিভ ভিশন)-এ যায়। তাই ডিফল্ট মডেল `deepseek-flash`; `EXPO_PUBLIC_DEEPSEEK_MODEL` দিয়ে বদলানো যায়। (`deepseek-v4-pro` ছবি সমর্থন করে না।)

## সেটআপ (Setup)

**প্রয়োজন:** Node.js 20+ ও একটি Android/iOS ফোন বা এমুলেটর।

```bash
npm install
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
```

`.env` ফাইলে আপনার DeepSeek API কী বসান ([platform.deepseek.com/api_keys](https://platform.deepseek.com/api_keys) থেকে পাওয়া যায়; অ্যাকাউন্টে ব্যালেন্স থাকতে হবে):

```
DEEPSEEK_API_KEY=আপনার_কী          # শুধু সার্ভার পড়ে — অ্যাপ বান্ডেলে যায় না
```

### AI কল কীভাবে যায়

| অবস্থা | পথ |
|---|---|
| অ্যাপে নিজের কী নেই (ডিফল্ট) | অ্যাপ → `POST /api/identify` (গাছপালা সার্ভার, কী সার্ভারে) → DeepSeek |
| সেটিংসে বা `EXPO_PUBLIC_DEEPSEEK_API_KEY`-এ কী আছে | অ্যাপ → সরাসরি DeepSeek (কী বান্ডেল/ফোনে থাকে) |

ডেভেলপমেন্টে `npx expo start` নিজেই `/api/identify` চালায়, তাই `EXPO_PUBLIC_API_URL` খালি রাখুন। প্রোডাকশন বিল্ডে `EXPO_PUBLIC_API_URL`-এ ডিপ্লয় করা সার্ভারের ঠিকানা দিন।

চালু করুন:

```bash
npx expo start
```

তারপর Expo Go দিয়ে QR কোড স্ক্যান করুন, অথবা `a` (Android) / `i` (iOS) চাপুন।

### ডেভেলপমেন্ট বিল্ড (প্রস্তাবিত)

Expo Go-তে Android-এ নোটিফিকেশনের কিছু সীমাবদ্ধতা আছে। পূর্ণ অভিজ্ঞতার জন্য ডেভেলপমেন্ট বিল্ড ব্যবহার করুন:

```bash
npx expo run:android      # অথবা: npx expo run:ios (macOS)
```

## সার্ভার ডিপ্লয় (EAS Hosting)

`/api/identify` রুটটি Expo Router API route; EAS Hosting (Cloudflare Workers)-এ ডিপ্লয় হয়। **EAS Hosting একটি পেইড সার্ভিস (ফ্রি-টিয়ার সীমাসহ)** — https://expo.dev/pricing

```bash
npx eas-cli@latest login
# কী সার্ভারের এনভায়রনমেন্টে রাখুন (রুটটি রানটাইমে process.env থেকে পড়ে; বিল্ডে কী যুক্ত হয় না)
npx eas-cli@latest env:create --name DEEPSEEK_API_KEY --value "<আপনার_কী>" --environment production --visibility secret
npx expo export -p web
npx eas-cli@latest deploy            # প্রিভিউ URL
npx eas-cli@latest deploy --prod     # প্রোডাকশন
```

**বর্তমান প্রোডাকশন:** https://gachpala.expo.app (EAS প্রজেক্ট `@webry-technologies/gachpala`)। EAS-এর `production` ও `preview` এনভায়রনমেন্টে `EXPO_PUBLIC_API_URL=https://gachpala.expo.app` সেট করা আছে, আর `eas.json`-এর বিল্ড প্রোফাইল সেই এনভায়রনমেন্ট ব্যবহার করে — তাই `npx eas-cli@latest build --profile production` করা অ্যাপ নিজে থেকেই এই সার্ভারে যাবে।

> **কী কোথা থেকে আসে:** `secret` ধরনের EAS ভেরিয়েবল CLI পড়তে পারে না, তাই `eas deploy` সার্ভারের কী নেয় **যে কম্পিউটার থেকে ডিপ্লয় করছেন তার `.env`** থেকে। অন্য কম্পিউটার বা CI থেকে ডিপ্লয় করলে সেখানে `.env`-এ `DEEPSEEK_API_KEY` রাখুন, অথবা EAS ভেরিয়েবলটি `sensitive` করে দিন (`npx eas-cli@latest env:update`)। স্থানীয়ভাবে পরীক্ষা: `npx expo export -p web && npx expo serve`, তারপর

```bash
curl -X POST http://localhost:8081/api/identify -H "Content-Type: application/json" -d "{\"imageBase64\":\"<base64>\"}"
```

**অপব্যবহার রোধ:** রুটটি প্রকাশ্য, তাই যে কেউ কল করে আপনার DeepSeek ব্যালেন্স খরচ করতে পারে। ন্যূনতম সুরক্ষা হিসেবে সার্ভারে `GACHPALA_ACCESS_TOKEN` ও অ্যাপে একই মান `EXPO_PUBLIC_GACHPALA_ACCESS_TOKEN`-এ দিন (এটি বান্ডেলে থাকে, তাই শুধু সাধারণ অপব্যবহার ঠেকায়)। সত্যিকারের সুরক্ষার জন্য ব্যবহারকারী-লগইন বা রেট-লিমিট যোগ করুন এবং DeepSeek ড্যাশবোর্ডে খরচের সীমা রাখুন। ওয়েব এক্সপোর্টে অ্যাপের ওয়েব সংস্করণও তৈরি হয়, তবে ক্যামেরা/নোটিফিকেশন মূলত মোবাইলের জন্য।

## স্ক্রিপ্ট

```bash
npm run typecheck     # npx tsc --noEmit
npx expo-doctor       # নির্ভরতা ও কনফিগ যাচাই
npx expo lint
```

## প্রজেক্ট কাঠামো

```
app/
  _layout.tsx            রুট স্ট্যাক, ফন্ট, ডাটাবেস, নোটিফিকেশন হ্যান্ডলার
  (tabs)/
    _layout.tsx          নিচের ট্যাব বার
    index.tsx            শনাক্ত করুন
    garden.tsx           আমার বাগান
    care.tsx             যত্ন ও রিমাইন্ডার + সেটিংস
  camera.tsx             ক্যামেরা (expo-camera)
  result.tsx             শনাক্তকরণের ফলাফল ও "আমার বাগানে যোগ করুন"
  plant/[id].tsx         গাছের বিস্তারিত
  api/identify+api.ts    সার্ভার রুট: DeepSeek প্রক্সি (কী সার্ভারে থাকে)
components/              AppText, Button, CareCard, HealthBadge, PlantCard, EmptyState
constants/theme.ts       রং, ফন্ট, স্পেসিং
services/
  deepseek.ts            DeepSeek ভিশন কল + JSON মোড + বাংলা ত্রুটি (RN-মুক্ত, সার্ভারেও চলে)
  plantIdentifier.ts     ছবি প্রস্তুত → সার্ভার প্রক্সি বা সরাসরি DeepSeek
  db.ts                  SQLite (plants, watering_logs, settings)
  notifications.ts       রিমাইন্ডার নির্ধারণ/বাতিল/সিঙ্ক
  imageStorage.ts        ছবি ছোট করা ও স্থায়ীভাবে সংরক্ষণ
  apiKey.ts              API কী (অ্যাপ সেটিংস → .env)
  auth.native.ts         Firebase অ্যাকাউন্ট: Google, ইমেইল, মোবাইল নম্বর
  phoneOtp.ts            মোবাইল OTP: SAVON লগইন API → AgentStack SMS (Firebase SMS নয়)
types/plant.ts
utils/
  banglaNumbers.ts       ইংরেজি ↔ বাংলা অঙ্ক
  banglaDate.ts          বাংলা তারিখ, সময় ও বঙ্গাব্দ (২০১৯ সংশোধিত পঞ্জিকা)
  plantStatus.ts         কাউন্টডাউন ও স্বাস্থ্য-অবস্থা
```

## ত্রুটি ব্যবস্থাপনা

`services/deepseek.ts` সব ত্রুটিকে `PlantIdError`-এ রূপান্তর করে বাংলা শিরোনাম ও বার্তা দেয়: API কী নেই / ভুল (401), ব্যালেন্স শেষ (402), ইন্টারনেট নেই, সময় শেষ (৬০ সেকেন্ড), অনুরোধের সীমা (429), সার্ভার ব্যস্ত (500/503), অ্যাক্সেস টোকেন মেলেনি, ছবিতে গাছ নেই (`isPlant: false`), নিরাপত্তাজনিত ব্লক, ভুল JSON, ছবি প্রস্তুত করতে ব্যর্থতা।

## নিরাপত্তা নোট

`EXPO_PUBLIC_` দিয়ে শুরু হওয়া ভেরিয়েবল অ্যাপ বান্ডেলে যুক্ত হয়ে যায়, তাই যে কেউ বিল্ড থেকে সেগুলো বের করতে পারে। DeepSeek কী তাই শুধু সার্ভারের `DEEPSEEK_API_KEY`-এ রাখুন; `EXPO_PUBLIC_DEEPSEEK_API_KEY` শুধু ব্যক্তিগত পরীক্ষার জন্য। `.env` গিটে কমিট করবেন না (ইতিমধ্যে `.gitignore`-এ আছে)।
