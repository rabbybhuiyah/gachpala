import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { colors, radius, shadow, spacing, typography } from '@/constants/theme';
import { auth } from '@/services/auth';
import { normalizePhone, toAuthUiError } from '@/services/authErrors';
import type { PhoneVerification } from '@/services/authTypes';
import { toBanglaNumber } from '@/utils/banglaNumbers';

type Method = 'email' | 'phone';
type EmailMode = 'signIn' | 'signUp';

const RESEND_SECONDS = 60;

function showError(err: unknown) {
  const e = toAuthUiError(err);
  Alert.alert(e.title, e.message);
}

/** আগের পাতায় ফেরে; সরাসরি লিংক থেকে খোলা হলে (ইতিহাস নেই) যত্ন ট্যাবে যায়। */
function leave() {
  if (router.canGoBack()) router.back();
  else router.replace('/care');
}

function done() {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  leave();
}

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const [method, setMethod] = useState<Method>('email');
  const [busy, setBusy] = useState<null | 'google' | 'email' | 'reset' | 'sendCode' | 'verify'>(null);

  // ইমেইল
  const [emailMode, setEmailMode] = useState<EmailMode>('signIn');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // ফোন
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [verification, setVerification] = useState<PhoneVerification | null>(null);
  const [sentTo, setSentTo] = useState('');
  const [resendIn, setResendIn] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
  }, []);

  const startResendTimer = () => {
    setResendIn(RESEND_SECONDS);
    if (timer.current) clearInterval(timer.current);
    timer.current = setInterval(() => {
      setResendIn((s) => {
        if (s <= 1 && timer.current) clearInterval(timer.current);
        return Math.max(0, s - 1);
      });
    }, 1000);
  };

  if (!auth.available) {
    return (
      <View style={[styles.unavailable, { paddingBottom: insets.bottom + spacing.xxl }]}>
        <Ionicons name="phone-portrait-outline" size={48} color={colors.leaf} />
        <AppText variant="heading" align="center">
          এখানে সাইন-ইন নেই
        </AppText>
        <AppText variant="body" align="center" color={colors.muted}>
          অ্যাকাউন্ট সুবিধা শুধু গাছপালার মোবাইল অ্যাপে (APK বা ডেভেলপমেন্ট বিল্ড) পাওয়া যায়। Expo Go ও ওয়েবে এটি কাজ করে না।
        </AppText>
        <Button label="ফিরে যান" variant="secondary" onPress={leave} />
      </View>
    );
  }

  const onGoogle = async () => {
    setBusy('google');
    try {
      if (await auth.signInWithGoogle()) done();
    } catch (err) {
      showError(err);
    } finally {
      setBusy(null);
    }
  };

  const onEmailSubmit = async () => {
    if (!email.trim() || !password) {
      Alert.alert('তথ্য দিন', 'ইমেইল ও পাসওয়ার্ড দুটোই লিখুন।');
      return;
    }
    setBusy('email');
    try {
      if (emailMode === 'signIn') await auth.signInWithEmail(email, password);
      else await auth.signUpWithEmail(email, password, name);
      done();
    } catch (err) {
      showError(err);
    } finally {
      setBusy(null);
    }
  };

  const onReset = async () => {
    if (!email.trim()) {
      Alert.alert('ইমেইল দিন', 'পাসওয়ার্ড রিসেটের লিংক পেতে উপরে আপনার ইমেইল লিখুন।');
      return;
    }
    setBusy('reset');
    try {
      await auth.sendPasswordReset(email);
      Alert.alert('ইমেইল পাঠানো হয়েছে', `${email.trim()} ঠিকানায় পাসওয়ার্ড রিসেটের লিংক পাঠানো হয়েছে।`);
    } catch (err) {
      showError(err);
    } finally {
      setBusy(null);
    }
  };

  const onSendCode = async () => {
    const e164 = normalizePhone(phone);
    if (!e164) {
      showError({ code: 'auth/invalid-phone-number' });
      return;
    }
    setBusy('sendCode');
    try {
      const v = await auth.startPhoneSignIn(e164);
      setVerification(v);
      setSentTo(e164);
      setCode('');
      startResendTimer();
    } catch (err) {
      showError(err);
    } finally {
      setBusy(null);
    }
  };

  const onVerify = async () => {
    if (!verification) return;
    if (!/^\d{6}$/.test(code.trim())) {
      showError({ code: 'auth/missing-verification-code' });
      return;
    }
    setBusy('verify');
    try {
      await verification.confirm(code);
      done();
    } catch (err) {
      showError(err);
    } finally {
      setBusy(null);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxxl }]}
        keyboardShouldPersistTaps="handled"
      >
        <AppText variant="body" color={colors.muted}>
          অ্যাকাউন্ট থাকলে গাছপালার খবর ও পরামর্শ সরাসরি আপনার কাছে পাঠানো যাবে। আপনার বাগানের তথ্য ফোনেই থাকে।
        </AppText>

        <Pressable
          onPress={onGoogle}
          disabled={busy !== null}
          style={({ pressed }) => [styles.googleBtn, (pressed || busy === 'google') && { opacity: 0.85 }]}
          accessibilityRole="button"
          accessibilityLabel="Google দিয়ে সাইন ইন করুন"
          accessibilityState={{ busy: busy === 'google', disabled: busy !== null }}
        >
          <Ionicons name="logo-google" size={20} color={colors.text} />
          <AppText variant="bodyStrong">{busy === 'google' ? 'অপেক্ষা করুন...' : 'Google দিয়ে চালিয়ে যান'}</AppText>
        </Pressable>

        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <AppText variant="caption">অথবা</AppText>
          <View style={styles.dividerLine} />
        </View>

        <View style={styles.segment} accessibilityRole="tablist">
          {(
            [
              ['email', 'ইমেইল', 'mail-outline'],
              ['phone', 'মোবাইল নম্বর', 'call-outline'],
            ] as const
          ).map(([key, label, icon]) => {
            const active = method === key;
            return (
              <Pressable
                key={key}
                onPress={() => setMethod(key)}
                style={[styles.segmentItem, active && styles.segmentActive]}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <Ionicons name={icon} size={16} color={active ? colors.white : colors.forest} />
                <AppText variant="label" color={active ? colors.white : colors.forest}>
                  {label}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        {method === 'email' ? (
          <View style={styles.card}>
            {emailMode === 'signUp' ? (
              <Field label="আপনার নাম (ঐচ্ছিক)" value={name} onChangeText={setName} autoComplete="name" />
            ) : null}
            <Field
              label="ইমেইল"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoComplete="email"
              autoCapitalize="none"
            />
            <Field
              label="পাসওয়ার্ড"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete={emailMode === 'signUp' ? 'new-password' : 'current-password'}
              autoCapitalize="none"
              onSubmitEditing={onEmailSubmit}
            />
            <Button
              label={emailMode === 'signIn' ? 'সাইন ইন করুন' : 'অ্যাকাউন্ট খুলুন'}
              icon={emailMode === 'signIn' ? 'log-in-outline' : 'person-add-outline'}
              loading={busy === 'email'}
              disabled={busy !== null && busy !== 'email'}
              onPress={onEmailSubmit}
            />
            <View style={styles.linksRow}>
              <Pressable onPress={() => setEmailMode(emailMode === 'signIn' ? 'signUp' : 'signIn')} hitSlop={8}>
                <AppText variant="label" color={colors.leaf}>
                  {emailMode === 'signIn' ? 'নতুন অ্যাকাউন্ট খুলুন' : 'আগেই অ্যাকাউন্ট আছে? সাইন ইন'}
                </AppText>
              </Pressable>
              {emailMode === 'signIn' ? (
                <Pressable onPress={onReset} hitSlop={8} disabled={busy !== null}>
                  <AppText variant="label" color={colors.leaf}>
                    {busy === 'reset' ? 'পাঠানো হচ্ছে...' : 'পাসওয়ার্ড ভুলে গেছেন?'}
                  </AppText>
                </Pressable>
              ) : null}
            </View>
          </View>
        ) : (
          <View style={styles.card}>
            {!verification ? (
              <>
                <Field
                  label="মোবাইল নম্বর"
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                  autoComplete="tel"
                  placeholder="০১৭১২৩৪৫৬৭৮"
                  onSubmitEditing={onSendCode}
                />
                <AppText variant="caption">বাংলাদেশি নম্বরে +৮৮ নিজে থেকে যুক্ত হবে। SAVON-এর নামে SMS-এ ৬ সংখ্যার কোড আসবে।</AppText>
                <Button
                  label="কোড পাঠান"
                  icon="chatbox-ellipses-outline"
                  loading={busy === 'sendCode'}
                  disabled={busy !== null && busy !== 'sendCode'}
                  onPress={onSendCode}
                />
              </>
            ) : (
              <>
                <AppText variant="body">
                  {toBanglaNumber(sentTo)} নম্বরে কোড পাঠানো হয়েছে।
                </AppText>
                <Field
                  label="৬ সংখ্যার কোড"
                  value={code}
                  onChangeText={(t) => setCode(t.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d))).replace(/\D/g, '').slice(0, 6))}
                  keyboardType="number-pad"
                  autoComplete="sms-otp"
                  textContentType="oneTimeCode"
                  maxLength={6}
                  onSubmitEditing={onVerify}
                />
                <Button
                  label="যাচাই করুন"
                  icon="shield-checkmark-outline"
                  loading={busy === 'verify'}
                  disabled={busy !== null && busy !== 'verify'}
                  onPress={onVerify}
                />
                <View style={styles.linksRow}>
                  <Pressable onPress={() => setVerification(null)} hitSlop={8}>
                    <AppText variant="label" color={colors.leaf}>
                      নম্বর বদলান
                    </AppText>
                  </Pressable>
                  <Pressable onPress={onSendCode} hitSlop={8} disabled={resendIn > 0 || busy !== null}>
                    <AppText variant="label" color={resendIn > 0 ? colors.muted : colors.leaf}>
                      {resendIn > 0 ? `আবার পাঠান (${toBanglaNumber(resendIn)} সে.)` : 'আবার কোড পাঠান'}
                    </AppText>
                  </Pressable>
                </View>
              </>
            )}
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({
  label,
  ...props
}: { label: string } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={styles.field}>
      <AppText variant="label" color={colors.muted}>
        {label}
      </AppText>
      <TextInput
        {...props}
        placeholderTextColor={colors.placeholder}
        style={styles.input}
        accessibilityLabel={label}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.cream },
  content: { padding: spacing.xl, gap: spacing.lg },
  unavailable: {
    flex: 1,
    backgroundColor: colors.cream,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxxl,
    gap: spacing.md,
  },
  googleBtn: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow,
  },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dividerLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.sand,
    borderRadius: radius.pill,
    padding: spacing.xs,
  },
  segmentItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
  },
  segmentActive: { backgroundColor: colors.forest },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md, ...shadow },
  field: { gap: spacing.xs },
  input: {
    backgroundColor: colors.cream,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontFamily: typography.input.fontFamily,
    fontSize: typography.input.fontSize,
    color: colors.text,
  },
  linksRow: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.sm },
});
