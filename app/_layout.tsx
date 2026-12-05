import {
  HindSiliguri_300Light,
  HindSiliguri_400Regular,
  HindSiliguri_500Medium,
  HindSiliguri_600SemiBold,
  HindSiliguri_700Bold,
  useFonts,
} from '@expo-google-fonts/hind-siliguri';
import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { colors, spacing, typography } from '@/constants/theme';
import { getDb } from '@/services/db';
import { configureNotificationHandler, syncReminders } from '@/services/notifications';

SplashScreen.preventAutoHideAsync().catch(() => {});
configureNotificationHandler();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    HindSiliguri_300Light,
    HindSiliguri_400Regular,
    HindSiliguri_500Medium,
    HindSiliguri_600SemiBold,
    HindSiliguri_700Bold,
  });
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getDb()
      .then(() => {
        if (cancelled) return;
        setDbReady(true);
        setDbError(false);
        syncReminders().catch(() => {});
      })
      .catch(() => {
        if (!cancelled) setDbError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const ready = (fontsLoaded || !!fontError) && (dbReady || dbError);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  // রিমাইন্ডারে ট্যাপ করলে সংশ্লিষ্ট গাছের পাতায় নিয়ে যায়
  useEffect(() => {
    if (!dbReady) return;
    const open = (response: Notifications.NotificationResponse | null) => {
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

  if (!ready) return null;

  if (dbError) {
    return (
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
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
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
      </Stack>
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
