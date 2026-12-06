import { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { brand } from '@/constants/theme';

/**
 * অ্যাপ চালুর অ্যানিমেটেড স্প্ল্যাশ ("Splash screen · Canopy" ডিজাইন অনুযায়ী)।
 *
 * নেটিভ স্প্ল্যাশ লোগোটি স্ক্রিনের ঠিক মাঝে দেখায়; এই স্ক্রিন সেখান থেকেই শুরু
 * করে, তাই হস্তান্তরে লোগো লাফায় না। তারপর লোগো উপরে ওঠে, নাম ও বাংলা উপশিরোনাম
 * আসে, প্রগ্রেস বার পূর্ণ হয় এবং অ্যাপ প্রস্তুত থাকলে স্ক্রিনটি মিলিয়ে যায়।
 */

// ডিজাইনের ইজিং কার্ভ: cubic-bezier(0.33, 0, 0.1, 1)
const EASE = Easing.bezier(0.33, 0, 0.1, 1);

// ডিজাইনের লেআউট মান (pt)
const LOGO = 200;
const GLOW_INSET = 40;
const COLUMN_GAP = 28;
const TEXT_GAP = 6;
const WORD_LINE = 44;
const SUB_LINE = 24;
const COLUMN_PAD_BOTTOM = 40;
/** চূড়ান্ত লেআউটে লোগোর কেন্দ্র স্ক্রিনের কেন্দ্র থেকে কতটা উপরে — শুরুতে এটুকু নিচে রাখা হয়। */
const LOGO_START_OFFSET = (COLUMN_GAP + WORD_LINE + TEXT_GAP + SUB_LINE + COLUMN_PAD_BOTTOM) / 2;

// সময়রেখা (ms) — ডিজাইনের ৫ সেকেন্ডের লুপের ক্রম, প্রথম চালুর জন্য সংক্ষিপ্ত
const T = {
  glow: { delay: 0, duration: 500 },
  logo: { delay: 100, duration: 500 },
  word: { delay: 300, duration: 400 },
  sub: { delay: 420, duration: 400 },
  track: { delay: 550, duration: 150 },
  bar: { delay: 650, duration: 800 },
  exit: 280,
  reducedHold: 500,
};

const timing = (to: number, { delay, duration }: { delay: number; duration: number }) =>
  withDelay(delay, withTiming(to, { duration, easing: EASE }));

interface AnimatedSplashProps {
  /** অ্যাপ (ফন্ট, ডাটাবেস) প্রস্তুত কি না — প্রস্তুত না হলে বার পূর্ণ হয়েও স্প্ল্যাশ থাকে। */
  appReady: boolean;
  /** স্প্ল্যাশ প্রথমবার আঁকা হলে — এখানে নেটিভ স্প্ল্যাশ লুকানো নিরাপদ। */
  onFirstLayout?: () => void;
  /** মিলিয়ে যাওয়া শেষ হলে। */
  onFinish: () => void;
}

export function AnimatedSplash({ appReady, onFirstLayout, onFinish }: AnimatedSplashProps) {
  const reduceMotion = useReducedMotion();
  const [introDone, setIntroDone] = useState(false);

  const glow = useSharedValue(reduceMotion ? 1 : 0);
  const logo = useSharedValue(reduceMotion ? 1 : 0);
  const word = useSharedValue(reduceMotion ? 1 : 0);
  const sub = useSharedValue(reduceMotion ? 1 : 0);
  const track = useSharedValue(reduceMotion ? 1 : 0);
  const bar = useSharedValue(reduceMotion ? 1 : 0);
  const exit = useSharedValue(1);

  // প্রবেশ অ্যানিমেশন
  useEffect(() => {
    if (reduceMotion) {
      const t = setTimeout(() => setIntroDone(true), T.reducedHold);
      return () => clearTimeout(t);
    }
    glow.value = timing(1, T.glow);
    logo.value = timing(1, T.logo);
    word.value = timing(1, T.word);
    sub.value = timing(1, T.sub);
    track.value = timing(1, T.track);
    bar.value = withDelay(
      T.bar.delay,
      withTiming(1, { duration: T.bar.duration, easing: EASE }, (finished) => {
        if (finished) scheduleOnRN(setIntroDone, true);
      }),
    );
    // shared value গুলো স্থিতিশীল রেফারেন্স; শুধু শুরুতে একবার চলে
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduceMotion]);

  // ভূমিকা শেষ ও অ্যাপ প্রস্তুত → মিলিয়ে যাওয়া
  useEffect(() => {
    if (!introDone || !appReady) return;
    exit.value = withTiming(0, { duration: T.exit, easing: Easing.out(Easing.quad) }, (finished) => {
      if (finished) scheduleOnRN(onFinish);
    });
  }, [introDone, appReady, exit, onFinish]);

  const rootStyle = useAnimatedStyle(() => ({ opacity: exit.value }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: glow.value,
    transform: [{ scale: 0.6 + 0.4 * glow.value }],
  }));
  const logoStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: LOGO_START_OFFSET * (1 - logo.value) }],
  }));
  const wordStyle = useAnimatedStyle(() => ({
    opacity: word.value,
    transform: [{ translateY: 12 * (1 - word.value) }],
  }));
  const subStyle = useAnimatedStyle(() => ({
    opacity: sub.value,
    transform: [{ translateY: 8 * (1 - sub.value) }],
  }));
  const trackStyle = useAnimatedStyle(() => ({ opacity: track.value }));
  const barStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: bar.value }] }));

  return (
    <Animated.View
      style={[styles.root, rootStyle]}
      onLayout={onFirstLayout}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="গাছপালা লোড হচ্ছে"
    >
      <View style={styles.column}>
        <Animated.View style={[styles.logoBox, logoStyle]}>
          <Animated.Image
            source={require('../assets/splash-glow.png')}
            style={[styles.glow, glowStyle]}
            accessibilityIgnoresInvertColors
          />
          <Image source={require('../assets/splash-icon.png')} style={styles.logo} />
        </Animated.View>
        <View style={styles.texts}>
          <Animated.Text style={[styles.word, wordStyle]} allowFontScaling={false}>
            Gachpala
          </Animated.Text>
          <Animated.Text style={[styles.sub, subStyle]} allowFontScaling={false}>
            গাছপালা
          </Animated.Text>
        </View>
      </View>
      <Animated.View style={[styles.track, trackStyle]}>
        <Animated.View style={[styles.bar, barStyle]} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    backgroundColor: brand.background,
    zIndex: 1000,
    elevation: 1000,
  },
  column: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: COLUMN_GAP,
    paddingBottom: COLUMN_PAD_BOTTOM,
  },
  logoBox: { width: LOGO, height: LOGO, alignItems: 'center', justifyContent: 'center' },
  glow: {
    position: 'absolute',
    width: LOGO + GLOW_INSET * 2,
    height: LOGO + GLOW_INSET * 2,
    top: -GLOW_INSET,
    left: -GLOW_INSET,
  },
  logo: { width: LOGO, height: LOGO },
  texts: { alignItems: 'center', gap: TEXT_GAP },
  word: {
    fontFamily: 'Figtree_700Bold',
    fontSize: 36,
    lineHeight: WORD_LINE,
    letterSpacing: -0.36,
    color: brand.onBackground,
  },
  sub: {
    fontFamily: 'NotoSansBengali_500Medium',
    fontSize: 16,
    lineHeight: SUB_LINE,
    color: brand.onBackgroundMuted,
  },
  track: {
    position: 'absolute',
    bottom: 96,
    alignSelf: 'center',
    width: 120,
    height: 4,
    borderRadius: 9999,
    backgroundColor: brand.track,
    overflow: 'hidden',
  },
  bar: {
    width: '100%',
    height: '100%',
    borderRadius: 9999,
    backgroundColor: brand.leafVivid,
    transformOrigin: 'left',
  },
});
