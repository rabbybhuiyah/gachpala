import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Image, StyleSheet, View } from 'react-native';

import { colors, radius, shadow, spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/useAuth';
import { auth } from '@/services/auth';
import { toAuthUiError } from '@/services/authErrors';
import { toBanglaNumber } from '@/utils/banglaNumbers';

import { AppText } from './AppText';
import { Button } from './Button';

const PROVIDER_LABELS: Record<string, string> = {
  'google.com': 'Google',
  password: 'ইমেইল',
  phone: 'মোবাইল নম্বর',
};

/** যত্ন ট্যাবের সেটিংসে অ্যাকাউন্টের অবস্থা: সাইন ইন / ব্যবহারকারী / সাইন আউট। */
export function AccountCard() {
  const { user, available } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const onSignOut = () => {
    Alert.alert('সাইন আউট করবেন?', 'আপনার বাগানের তথ্য এই ফোনেই থাকবে; শুধু অ্যাকাউন্ট থেকে বের হবেন।', [
      { text: 'বাতিল', style: 'cancel' },
      {
        text: 'সাইন আউট',
        style: 'destructive',
        onPress: async () => {
          setSigningOut(true);
          try {
            await auth.signOut();
          } catch (err) {
            const e = toAuthUiError(err);
            Alert.alert(e.title, e.message);
          } finally {
            setSigningOut(false);
          }
        },
      },
    ]);
  };

  const header = (
    <View style={styles.head}>
      <Ionicons name="person-circle" size={22} color={colors.forest} />
      <AppText variant="bodyStrong" style={styles.flex}>
        অ্যাকাউন্ট
      </AppText>
    </View>
  );

  if (!available) {
    return (
      <View style={styles.card}>
        {header}
        <AppText variant="caption">
          অ্যাকাউন্ট সুবিধা শুধু গাছপালার মোবাইল অ্যাপে (APK বা ডেভেলপমেন্ট বিল্ড) পাওয়া যায়।
        </AppText>
      </View>
    );
  }

  if (user === undefined) {
    return (
      <View style={styles.card}>
        {header}
        <ActivityIndicator color={colors.forest} />
      </View>
    );
  }

  if (user === null) {
    return (
      <View style={styles.card}>
        {header}
        <AppText variant="caption">
          Google, ইমেইল বা মোবাইল নম্বর দিয়ে সাইন ইন করুন। বাগানের তথ্য ফোনেই থাকবে।
        </AppText>
        <Button label="সাইন ইন করুন" icon="log-in-outline" onPress={() => router.push('/sign-in')} />
      </View>
    );
  }

  const title = user.displayName || user.email || (user.phoneNumber ? toBanglaNumber(user.phoneNumber) : 'ব্যবহারকারী');
  const subtitle = [user.displayName ? user.email : null, user.phoneNumber && user.displayName ? toBanglaNumber(user.phoneNumber) : null]
    .filter(Boolean)
    .join(' • ');
  const via = user.providers.map((p) => PROVIDER_LABELS[p] ?? p).join(', ');
  const initial = (user.displayName || user.email || '?').trim().charAt(0).toUpperCase();

  return (
    <View style={styles.card}>
      {header}
      <View style={styles.userRow}>
        {user.photoURL ? (
          <Image source={{ uri: user.photoURL }} style={styles.avatar} accessibilityIgnoresInvertColors />
        ) : (
          <View style={[styles.avatar, styles.avatarFallback]}>
            <AppText variant="heading" color={colors.white}>
              {initial}
            </AppText>
          </View>
        )}
        <View style={styles.flex}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="caption" numberOfLines={1}>
              {subtitle}
            </AppText>
          ) : null}
          {via ? (
            <AppText variant="label" color={colors.leaf}>
              {via} দিয়ে সাইন ইন
            </AppText>
          ) : null}
        </View>
      </View>
      <Button label="সাইন আউট" icon="log-out-outline" variant="danger" loading={signingOut} onPress={onSignOut} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: spacing.lg, gap: spacing.md, ...shadow },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  userRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.sand },
  avatarFallback: { backgroundColor: colors.forest, alignItems: 'center', justifyContent: 'center' },
});
