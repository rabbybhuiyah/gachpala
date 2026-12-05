import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CareGuideList } from '@/components/CareCard';
import { colors, radius, shadow, spacing, typography } from '@/constants/theme';
import { insertPlant } from '@/services/db';
import { persistPlantImage } from '@/services/imageStorage';
import { identifyPlant, PlantIdError, type PlantIdErrorCode } from '@/services/plantIdentifier';
import type { PlantIdentification } from '@/types/plant';
import { intervalText } from '@/utils/plantStatus';

const LOADING_MESSAGES = [
  'ছবি প্রস্তুত করা হচ্ছে...',
  'পাতা ও ফুল বিশ্লেষণ করা হচ্ছে...',
  'গাছের প্রজাতি খোঁজা হচ্ছে...',
  'যত্নের নির্দেশিকা তৈরি হচ্ছে...',
  'আর একটু অপেক্ষা করুন...',
];

type State =
  | { kind: 'loading' }
  | { kind: 'error'; code: PlantIdErrorCode; title: string; message: string }
  | { kind: 'success'; data: PlantIdentification; processedUri: string };

export default function ResultScreen() {
  const params = useLocalSearchParams<{ uri?: string; w?: string; h?: string }>();
  const uri = params.uri ?? '';
  const insets = useSafeAreaInsets();

  const [state, setState] = useState<State>(() =>
    uri
      ? { kind: 'loading' }
      : { kind: 'error', code: 'IMAGE', title: 'ছবি পাওয়া যায়নি', message: 'কোনো ছবি নির্বাচন করা হয়নি।' },
  );
  const [msgIndex, setMsgIndex] = useState(0);
  const [nickname, setNickname] = useState('');
  const [saving, setSaving] = useState(false);
  const runId = useRef(0);

  /** বিশ্লেষণ চালিয়ে পরবর্তী state ফেরত দেয় (নিজে state বদলায় না)। */
  const analyze = useCallback(async (): Promise<State> => {
    try {
      const width = Number(params.w) || undefined;
      const height = Number(params.h) || undefined;
      const res = await identifyPlant(uri, { width, height });
      return { kind: 'success', data: res.identification, processedUri: res.processedUri };
    } catch (err) {
      const e = err instanceof PlantIdError ? err : new PlantIdError('UNKNOWN', err);
      return { kind: 'error', code: e.code, title: e.title, message: e.message };
    }
  }, [uri, params.w, params.h]);

  const start = useCallback(() => {
    const id = ++runId.current;
    analyze().then((next) => {
      if (id !== runId.current) return;
      setState(next);
      Haptics.notificationAsync(
        next.kind === 'success' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error,
      ).catch(() => {});
    });
  }, [analyze]);

  const retry = () => {
    setState({ kind: 'loading' });
    setMsgIndex(0);
    start();
  };

  useEffect(() => {
    if (uri) start();
    return () => {
      runId.current += 1;
    };
  }, [uri, start]);

  useEffect(() => {
    if (state.kind !== 'loading') return;
    const t = setInterval(() => setMsgIndex((i) => (i + 1) % LOADING_MESSAGES.length), 2200);
    return () => clearInterval(t);
  }, [state.kind]);

  const addToGarden = async () => {
    if (state.kind !== 'success' || saving) return;
    setSaving(true);
    try {
      const storedUri = await persistPlantImage(state.processedUri);
      const name = nickname.trim() || state.data.commonNameBn;
      const id = await insertPlant(state.data, name, storedUri);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.replace({ pathname: '/plant/[id]', params: { id: String(id) } });
    } catch {
      Alert.alert('সংরক্ষণ করা যায়নি', 'গাছটি আপনার বাগানে যোগ করা সম্ভব হয়নি। আবার চেষ্টা করুন।');
      setSaving(false);
    }
  };

  if (state.kind === 'loading') {
    return (
      <View style={styles.loadingWrap}>
        {uri ? <Image source={{ uri }} style={styles.loadingImage} blurRadius={2} /> : null}
        <View style={styles.loadingCard}>
          <ActivityIndicator size="large" color={colors.forest} />
          <AppText variant="heading" align="center" accessibilityLiveRegion="polite">
            {LOADING_MESSAGES[msgIndex]}
          </AppText>
          <AppText variant="caption" align="center">
            সাধারণত কয়েক সেকেন্ড সময় লাগে
          </AppText>
        </View>
      </View>
    );
  }

  if (state.kind === 'error') {
    const keyProblem = state.code === 'MISSING_API_KEY' || state.code === 'INVALID_API_KEY';
    const notPlant = state.code === 'NOT_A_PLANT';
    return (
      <ScrollView contentContainerStyle={[styles.errorWrap, { paddingBottom: insets.bottom + spacing.xxl }]}>
        {uri ? <Image source={{ uri }} style={styles.errorImage} /> : null}
        <View style={[styles.errorIcon, notPlant && { backgroundColor: colors.amberSoft }]}>
          <Ionicons
            name={notPlant ? 'leaf-outline' : keyProblem ? 'key-outline' : 'cloud-offline-outline'}
            size={36}
            color={notPlant ? colors.amber : colors.danger}
          />
        </View>
        <AppText variant="title" align="center">
          {state.title}
        </AppText>
        <AppText variant="body" align="center" color={colors.muted}>
          {state.message}
        </AppText>
        <View style={styles.errorActions}>
          {keyProblem ? (
            <Button
              label="সেটিংসে যান"
              icon="settings"
              onPress={() => {
                router.back();
                router.navigate('/care');
              }}
            />
          ) : notPlant ? (
            <Button label="আবার ছবি তুলুন" icon="camera" onPress={() => router.replace('/camera')} />
          ) : (
            <Button label="আবার চেষ্টা করুন" icon="refresh" onPress={retry} />
          )}
          <Button label="ফিরে যান" variant="ghost" onPress={() => router.back()} />
        </View>
      </ScrollView>
    );
  }

  const { data } = state;
  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxxl }]}
        keyboardShouldPersistTaps="handled"
      >
        <Image source={{ uri }} style={styles.heroImage} />

        <View style={styles.nameBlock}>
          <View style={styles.confidence}>
            <Ionicons name="checkmark-circle" size={16} color={colors.leaf} />
            <AppText variant="label" color={colors.leaf}>
              নিশ্চয়তা {data.confidence}
            </AppText>
          </View>
          <AppText variant="display" color={colors.forest}>
            {data.commonNameBn}
          </AppText>
          <AppText variant="body" color={colors.muted} style={styles.scientific}>
            {data.scientificName}
          </AppText>
        </View>

        <View style={styles.section}>
          <AppText variant="body">{data.descriptionBn}</AppText>
        </View>

        <View style={styles.sectionHeader}>
          <AppText variant="heading">যত্নের নির্দেশিকা</AppText>
          <AppText variant="label" color={colors.leaf}>
            {intervalText(data.careGuide.wateringIntervalDays)} পানি
          </AppText>
        </View>
        <CareGuideList {...data.careGuide} />

        <View style={styles.addCard}>
          <AppText variant="heading">আমার বাগানে যোগ করুন</AppText>
          <AppText variant="caption">গাছটির একটি ডাকনাম দিন (ঐচ্ছিক)</AppText>
          <TextInput
            value={nickname}
            onChangeText={setNickname}
            placeholder={`যেমন: বারান্দার ${data.commonNameBn}`}
            placeholderTextColor={colors.placeholder}
            style={styles.input}
            maxLength={40}
            returnKeyType="done"
            onSubmitEditing={addToGarden}
            accessibilityLabel="গাছের ডাকনাম"
          />
          <Button label="আমার বাগানে যোগ করুন" icon="add-circle" size="lg" loading={saving} onPress={addToGarden} />
          <Button label="অন্য ছবি দিয়ে চেষ্টা করুন" variant="ghost" onPress={() => router.back()} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.cream },
  content: { padding: spacing.xl, gap: spacing.lg },
  loadingWrap: { flex: 1, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center', padding: spacing.xxl },
  loadingImage: { ...StyleSheet.absoluteFill, opacity: 0.25 },
  loadingCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    paddingVertical: spacing.xxxl,
    paddingHorizontal: spacing.xxl,
    alignItems: 'center',
    gap: spacing.md,
    width: '100%',
    ...shadow,
  },
  errorWrap: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xxxl, gap: spacing.md },
  errorImage: { width: 140, height: 140, borderRadius: radius.lg, marginBottom: spacing.sm, opacity: 0.85 },
  errorIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorActions: { alignSelf: 'stretch', gap: spacing.sm, marginTop: spacing.md },
  heroImage: { width: '100%', aspectRatio: 1.2, borderRadius: radius.lg, backgroundColor: colors.sand },
  nameBlock: { gap: 0 },
  confidence: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
    backgroundColor: colors.leafSoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xxs,
    marginBottom: spacing.xs,
  },
  scientific: { fontStyle: 'italic', fontFamily: undefined },
  section: { backgroundColor: colors.card, borderRadius: radius.md, padding: spacing.lg, ...shadow },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.xs },
  addCard: {
    backgroundColor: colors.sand,
    borderRadius: radius.lg,
    padding: spacing.xl,
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  input: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontFamily: typography.input.fontFamily,
    fontSize: typography.input.fontSize,
    color: colors.text,
  },
});
