import { Figtree_700Bold } from '@expo-google-fonts/figtree';
import {
  HindSiliguri_300Light,
  HindSiliguri_400Regular,
  HindSiliguri_500Medium,
  HindSiliguri_600SemiBold,
  HindSiliguri_700Bold,
  useFonts,
} from '@expo-google-fonts/hind-siliguri';
import { NotoSansBengali_500Medium } from '@expo-google-fonts/noto-sans-bengali';
import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AnimatedSplash } from '@/components/AnimatedSplash';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { colors, spacing, typography } from '@/constants/theme';
import { getDb } from '@/services/db';
import { configureNotificationHandler, syncReminders } from '@/services/notifications';
import { registerPushToken, watchPushToken } from '@/services/push';

SplashScreen.preventAutoHideAsync().catch(() => {});
configureNotificationHandler();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    HindSiliguri_300Light,
    HindSiliguri_400Regular,
    HindSiliguri_500Medium,
    HindSiliguri_600SemiBold,
    HindSiliguri_700Bold,
    // স্প্ল্যাশ ডিজাইনের ফন্ট
    Figtree_700Bold,
    NotoSansBengali_500Medium,
  });
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getDb()
      .then(() => {
        if (cancelled) return;
        setDbReady(true);
        setDbError(false);
        syncReminders().catch(() => {});
        registerPushToken().catch(() => {});
      })
      .catch(() => {
        if (!cancelled) setDbError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const fontsReady = fontsLoaded || !!fontError;
  const ready = fontsReady && (dbReady || dbError);

  // অ্যানিমেটেড স্প্ল্যাশ প্রথম ফ্রেম আঁকার পরেই নেটিভ স্প্ল্যাশ লুকানো হয়, যাতে ফাঁকা ঝলক না দেখা যায়
  const hideNativeSplash = useCallback(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);
  const finishSplash = useCallback(() => setShowSplash(false), []);

  // FCM টোকেন ঘুরলে নতুনটি সংরক্ষণ
  useEffect(() => watchPushToken(), []);

  // রিমাইন্ডারে ট্যাপ করলে সংশ্লিষ্ট গাছের পাতায় নিয়ে যায়
  useEffect(() => {
    // স্থানীয় নোটিফিকেশন শুধু মোবাইলে; ওয়েবে এই API নেই
    if (!dbReady || Platform.OS === 'web') return;
    const open =(response: Notifications.NotificationResponse | null) => {
      const plantId = response?.notification.request.content.data?.plantId;
      if (typeof plantId === 'number') {
        router.push({ pathname: '/plant/[id]', params: { id: String(plantId) } });
      }
    };
    const last = Notifications.getLastNotificationResponse();
    if (last) open(last);
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [dbReady]);

  // ফন্ট লোড না হওয়া পর্যন্ত নেটিভ স্প্ল্যাশ দেখা যায়
  if (!fontsReady) return null;

  let content: React.ReactNode = null;
  if (ready && dbError) {
    content = (
      <View style={styles.errorWrap}>
        <AppText variant="title" align="center">
          ডাটাবেস খোলা যায়নি
        </AppText>
        <AppText variant="caption" align="center">
          আপনার সংরক্ষিত গাছের তথ্য লোড করা সম্ভব হয়নি। অ্যাপটি আবার চালু করে দেখুন।
        </AppText>
        <Button label="আবার চেষ্টা করুন" icon="refresh" onPress={() => setAttempt((a) => a + 1)} />
      </View>
    );
  } else if (ready) {
    content = (
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.cream },
          headerTintColor: colors.forest,
          headerTitleStyle: { fontFamily: typography.heading.fontFamily, fontSize: typography.heading.fontSize },
          headerShadowVisible: false,
          headerBackTitle: 'ফিরে যান',
          contentStyle: { backgroundColor: colors.cream },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="camera"
          options={{ headerShown: false, presentation: 'fullScreenModal', animation: 'fade' }}
        />
        <Stack.Screen name="result" options={{ title: 'শনাক্তকরণের ফলাফল', presentation: 'modal' }} />
        <Stack.Screen name="plant/[id]" options={{ title: 'গাছের বিস্তারিত' }} />
        <Stack.Screen name="sign-in" options={{ title: 'অ্যাকাউন্টে সাইন ইন', presentation: 'modal' }} />
      </Stack>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style={showSplash ? 'light' : 'dark'} />
      {content}
      {showSplash ? (
        <AnimatedSplash appReady={ready} onFirstLayout={hideNativeSplash} onFinish={finishSplash} />
      ) : null}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  errorWrap: {
    flex: 1,
    backgroundColor: colors.cream,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxxl,
    gap: spacing.md,
  },
});
