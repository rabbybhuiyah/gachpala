import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  Share,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AccountCard } from '@/components/AccountCard';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { colors, radius, shadow, spacing, typography } from '@/constants/theme';
import { clearApiKey, ENV_API_KEY, maskKey, resolveApiKey, saveApiKey, type ApiKeySource } from '@/services/apiKey';
import { SERVER_AVAILABLE } from '@/services/plantIdentifier';
import { getAllPlants, getPlant, logWatering } from '@/services/db';
import {
  countScheduledReminders,
  getPermissionState,
  requestPermission,
  rescheduleReminder,
  type PermissionState,
} from '@/services/notifications';
import { getSavedPushToken, PUSH_SUPPORTED, registerPushToken } from '@/services/push';
import type { SavedPlant } from '@/types/plant';
import { formatBanglaDate, formatBanglaWeekday } from '@/utils/banglaDate';
import { toBanglaNumber } from '@/utils/banglaNumbers';
import { daysUntilWatering, nextWateringDate, wateredToday, wateringCountdownText } from '@/utils/plantStatus';

const UPCOMING_WINDOW_DAYS = 7;

export default function CareScreen() {
  const [plants, setPlants] = useState<SavedPlant[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [scheduledCount, setScheduledCount] = useState(0);
  const [permission, setPermission] = useState<PermissionState>('undetermined');
  const [now, setNow] = useState(() => Date.now());
  const [pushToken, setPushToken] = useState<string | null>(null);

  const [keySource, setKeySource] = useState<ApiKeySource>('none');
  const [activeKey, setActiveKey] = useState('');
  const [keyInput, setKeyInput] = useState('');
  const [savingKey, setSavingKey] = useState(false);

  const load = useCallback(async () => {
    try {
      const [all, count, perm, key, token] = await Promise.all([
        getAllPlants(),
        countScheduledReminders(),
        getPermissionState().catch(() => 'undetermined' as PermissionState),
        resolveApiKey(),
        getSavedPushToken().catch(() => null),
      ]);
      setNow(Date.now());
      setPlants(all);
      setScheduledCount(count);
      setPermission(perm);
      setKeySource(key.source);
      setActiveKey(key.key);
      setPushToken(token);
    } catch {
      setPlants([]);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const markWatered = async (plant: SavedPlant) => {
    setBusyId(plant.id);
    try {
      await logWatering(plant.id);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      const updated = await getPlant(plant.id);
      if (updated) await rescheduleReminder(updated).catch(() => {});
      await load();
    } catch {
      Alert.alert('সংরক্ষণ করা যায়নি', 'পানি দেওয়ার তথ্য সংরক্ষণ করা সম্ভব হয়নি।');
    } finally {
      setBusyId(null);
    }
  };

  const onSaveKey = async () => {
    const value = keyInput.trim();
    if (!value) {
      Alert.alert('কী লিখুন', 'সংরক্ষণ করার আগে আপনার DeepSeek API কী লিখুন।');
      return;
    }
    if (value.length < 20) {
      Alert.alert('কী সঠিক মনে হচ্ছে না', 'DeepSeek API কী সাধারণত আরও লম্বা হয়। আবার পরীক্ষা করুন।');
      return;
    }
    setSavingKey(true);
    try {
      await saveApiKey(value);
      setKeyInput('');
      await load();
      Alert.alert('সংরক্ষিত হয়েছে', 'API কী সফলভাবে সংরক্ষণ করা হয়েছে। এখন গাছ শনাক্ত করতে পারবেন।');
    } catch {
      Alert.alert('সংরক্ষণ করা যায়নি', 'অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setSavingKey(false);
    }
  };

  const onClearKey = () => {
    Alert.alert(
      'সংরক্ষিত কী মুছবেন?',
      ENV_API_KEY ? 'মুছে ফেললে .env ফাইলের কী ব্যবহার করা হবে।' : 'মুছে ফেললে গাছ শনাক্ত করতে নতুন কী লাগবে।',
      [
        { text: 'বাতিল', style: 'cancel' },
        {
          text: 'মুছে ফেলুন',
          style: 'destructive',
          onPress: async () => {
            await clearApiKey();
            await load();
          },
        },
      ],
    );
  };

  const onPermission = async () => {
    if (permission === 'denied') {
      Linking.openSettings();
      return;
    }
    const granted = await requestPermission();
    setPermission(granted ? 'granted' : 'denied');
    if (granted) setPushToken(await registerPushToken().catch(() => null));
  };

  if (plants === null) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]}>
        <ActivityIndicator color={colors.forest} />
      </SafeAreaView>
    );
  }

  const withDays = plants.map((p) => ({ plant: p, days: daysUntilWatering(p, now) }));
  const today = withDays.filter((x) => x.days <= 0).sort((a, b) => a.days - b.days);
  const upcoming = withDays
    .filter((x) => x.days > 0 && x.days <= UPCOMING_WINDOW_DAYS)
    .sort((a, b) => a.days - b.days);
  const wateredTodayCount = plants.filter((p) => wateredToday(p, now)).length;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.forest} />}
        >
          <View>
            <AppText variant="title" color={colors.forest}>
              যত্ন ও রিমাইন্ডার
            </AppText>
            <AppText variant="caption">
              {formatBanglaWeekday(now)}, {formatBanglaDate(now)}
            </AppText>
          </View>

          {/* পরিসংখ্যান */}
          <View style={styles.stats}>
            <StatCard icon="leaf" label="মোট গাছ" value={plants.length} tint={colors.leaf} />
            <StatCard icon="water" label="আজ পানি পেয়েছে" value={wateredTodayCount} tint={colors.water} />
            <StatCard icon="notifications" label="আসন্ন রিমাইন্ডার" value={scheduledCount} tint={colors.terracotta} />
          </View>

          {/* আজকের কাজ */}
          <SectionTitle icon="today" title="আজকের কাজ" count={today.length} />
          {plants.length === 0 ? (
            <InfoBox text="বাগানে এখনো কোনো গাছ নেই। শনাক্ত করুন ট্যাবে গিয়ে প্রথম গাছটি যোগ করুন।" />
          ) : today.length === 0 ? (
            <InfoBox icon="checkmark-circle" text="দারুণ! আজ কোনো গাছে পানি দেওয়া বাকি নেই। 🌱" positive />
          ) : (
            <View style={styles.listCard}>
              {today.map(({ plant, days }, i) => (
                <TaskRow
                  key={plant.id}
                  plant={plant}
                  subtitle={wateringCountdownText(days)}
                  urgent
                  divider={i < today.length - 1}
                  busy={busyId === plant.id}
                  onDone={() => markWatered(plant)}
                />
              ))}
            </View>
          )}

          {/* আসন্ন পরিচর্যা */}
          <SectionTitle icon="calendar" title="আসন্ন পরিচর্যা" count={upcoming.length} />
          {upcoming.length === 0 ? (
            <InfoBox text={`আগামী ${toBanglaNumber(UPCOMING_WINDOW_DAYS)} দিনে কোনো পরিচর্যা নির্ধারিত নেই।`} />
          ) : (
            <View style={styles.listCard}>
              {upcoming.map(({ plant, days }, i) => {
                const next = nextWateringDate(plant);
                return (
                  <TaskRow
                    key={plant.id}
                    plant={plant}
                    subtitle={`${wateringCountdownText(days)} • ${formatBanglaWeekday(next)}`}
                    divider={i < upcoming.length - 1}
                  />
                );
              })}
            </View>
          )}

          {/* সেটিংস */}
          <SectionTitle icon="settings" title="সেটিংস" />

          <AccountCard />

          <View style={styles.settingsCard}>
            <View style={styles.settingHead}>
              <Ionicons name="key" size={20} color={colors.forest} />
              <AppText variant="bodyStrong" style={styles.flex}>
                DeepSeek API কী
              </AppText>
              <StatusPill
                ok={keySource !== 'none' || SERVER_AVAILABLE}
                text={keySource !== 'none' ? 'সক্রিয়' : SERVER_AVAILABLE ? 'সার্ভার' : 'যুক্ত নেই'}
              />
            </View>
            <AppText variant="caption">
              {keySource === 'app'
                ? `অ্যাপে সংরক্ষিত কী ব্যবহার হচ্ছে: ${maskKey(activeKey)}`
                : keySource === 'env'
                  ? `.env ফাইলের কী ব্যবহার হচ্ছে: ${maskKey(activeKey)}`
                  : SERVER_AVAILABLE
                    ? 'নিজের কী ছাড়াই গাছপালা সার্ভারের মাধ্যমে গাছ শনাক্ত করা হচ্ছে। চাইলে নিজের DeepSeek API কী যোগ করে সরাসরি ব্যবহার করতে পারেন।'
                    : 'গাছ শনাক্ত করতে DeepSeek প্ল্যাটফর্ম থেকে একটি API কী নিয়ে এখানে যোগ করুন।'}
            </AppText>
            <TextInput
              value={keyInput}
              onChangeText={setKeyInput}
              placeholder={keySource === 'none' ? 'API কী পেস্ট করুন' : 'নতুন কী দিয়ে বদলাতে পেস্ট করুন'}
              placeholderTextColor={colors.placeholder}
              style={styles.input}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              accessibilityLabel="DeepSeek API কী"
            />
            <View style={styles.keyActions}>
              <Button label="সংরক্ষণ করুন" icon="save" loading={savingKey} onPress={onSaveKey} style={styles.flex} />
              {keySource === 'app' ? (
                <Button label="মুছুন" icon="trash-outline" variant="danger" onPress={onClearKey} />
              ) : null}
            </View>
            <Pressable onPress={() => Linking.openURL('https://platform.deepseek.com/api_keys')} accessibilityRole="link">
              <AppText variant="label" color={colors.leaf}>
                API কী কোথায় পাবেন? (DeepSeek প্ল্যাটফর্ম) →
              </AppText>
            </Pressable>
          </View>

          <View style={styles.settingsCard}>
            <View style={styles.settingHead}>
              <Ionicons name="notifications" size={20} color={colors.forest} />
              <AppText variant="bodyStrong" style={styles.flex}>
                নোটিফিকেশনের অনুমতি
              </AppText>
              <StatusPill
                ok={permission === 'granted'}
                text={permission === 'granted' ? 'চালু' : permission === 'denied' ? 'বন্ধ' : 'অনির্ধারিত'}
              />
            </View>
            <AppText variant="caption">
              {permission === 'granted'
                ? 'রিমাইন্ডার চালু থাকা গাছগুলোর জন্য সময়মতো বাংলায় নোটিফিকেশন পাঠানো হবে।'
                : 'পানি দেওয়ার রিমাইন্ডার পেতে নোটিফিকেশনের অনুমতি দিন।'}
            </AppText>
            {permission !== 'granted' ? (
              <Button
                label={permission === 'denied' ? 'সেটিংস খুলুন' : 'অনুমতি দিন'}
                icon="notifications-outline"
                variant="secondary"
                onPress={onPermission}
              />
            ) : null}
            {PUSH_SUPPORTED && permission === 'granted' && pushToken ? (
              <Pressable
                onPress={() => Share.share({ message: pushToken }).catch(() => {})}
                accessibilityRole="button"
                accessibilityHint="Firebase কনসোল থেকে পরীক্ষামূলক পুশ পাঠাতে টোকেনটি শেয়ার করুন"
              >
                <AppText variant="label" color={colors.leaf}>
                  পুশ টোকেন (FCM) শেয়ার করুন →
                </AppText>
              </Pressable>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function StatCard({
  icon,
  label,
  value,
  tint,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: number;
  tint: string;
}) {
  return (
    <View style={styles.statCard} accessible accessibilityLabel={`${label}: ${toBanglaNumber(value)}`}>
      <Ionicons name={icon} size={20} color={tint} />
      <AppText style={[styles.statValue, { color: tint }]}>{toBanglaNumber(value)}</AppText>
      <AppText variant="label" color={colors.muted} align="center">
        {label}
      </AppText>
    </View>
  );
}

function SectionTitle({ icon, title, count }: { icon: keyof typeof Ionicons.glyphMap; title: string; count?: number }) {
  return (
    <View style={styles.sectionTitle}>
      <Ionicons name={icon} size={20} color={colors.forest} />
      <AppText variant="heading" style={styles.flex}>
        {title}
      </AppText>
      {count !== undefined && count > 0 ? (
        <View style={styles.countPill}>
          <AppText variant="label" color={colors.white}>
            {toBanglaNumber(count)}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

function InfoBox({ text, icon = 'information-circle', positive }: { text: string; icon?: keyof typeof Ionicons.glyphMap; positive?: boolean }) {
  return (
    <View style={[styles.infoBox, positive && { backgroundColor: colors.leafSoft }]}>
      <Ionicons name={icon} size={20} color={positive ? colors.leaf : colors.muted} />
      <AppText variant="body" style={styles.flex} color={positive ? colors.forest : colors.muted}>
        {text}
      </AppText>
    </View>
  );
}

function StatusPill({ ok, text }: { ok: boolean; text: string }) {
  return (
    <View style={[styles.pill, { backgroundColor: ok ? colors.leafSoft : colors.terracottaSoft }]}>
      <AppText variant="label" color={ok ? colors.leaf : colors.terracottaText}>
        {text}
      </AppText>
    </View>
  );
}

function TaskRow({
  plant,
  subtitle,
  urgent,
  divider,
  busy,
  onDone,
}: {
  plant: SavedPlant;
  subtitle: string;
  urgent?: boolean;
  divider?: boolean;
  busy?: boolean;
  onDone?: () => void;
}) {
  return (
    <Pressable
      style={[styles.taskRow, divider && styles.divider]}
      onPress={() => router.push({ pathname: '/plant/[id]', params: { id: String(plant.id) } })}
      accessibilityRole="button"
      accessibilityLabel={`${plant.nickname}, ${subtitle}`}
    >
      <Image source={{ uri: plant.imageUri }} style={styles.thumb} />
      <View style={styles.flex}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {plant.nickname}
        </AppText>
        <AppText variant="caption" color={urgent ? colors.terracottaText : colors.muted} numberOfLines={1}>
          {subtitle}
        </AppText>
      </View>
      {onDone ? (
        <Pressable
          onPress={onDone}
          disabled={busy}
          style={({ pressed }) => [styles.doneBtn, pressed && { opacity: 0.8 }]}
          accessibilityRole="button"
          accessibilityLabel={`${plant.nickname}-এ পানি দিয়েছি`}
          hitSlop={8}
        >
          {busy ? (
            <ActivityIndicator size="small" color={colors.white} />
          ) : (
            <>
              <Ionicons name="water" size={14} color={colors.white} />
              <AppText variant="label" color={colors.white}>
                পানি দিয়েছি
              </AppText>
            </>
          )}
        </Pressable>
      ) : (
        <Ionicons name="chevron-forward" size={18} color={colors.muted} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.cream },
  center: { alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  content: { padding: spacing.xl, paddingBottom: spacing.x4l, gap: spacing.lg },
  stats: { flexDirection: 'row', gap: spacing.md },
  statCard: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
    gap: spacing.xxs,
    ...shadow,
  },
  statValue: typography.stat,
  sectionTitle: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm },
  countPill: {
    backgroundColor: colors.terracotta,
    borderRadius: radius.pill,
    minWidth: 26,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
  },
  infoBox: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
    backgroundColor: colors.sand,
    borderRadius: radius.md,
    padding: spacing.lg,
  },
  listCard: { backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: spacing.lg, ...shadow },
  taskRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  thumb: { width: 48, height: 48, borderRadius: 12, backgroundColor: colors.sand },
  doneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.forest,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minWidth: 96,
    justifyContent: 'center',
  },
  settingsCard: { backgroundColor: colors.card, borderRadius: radius.md, padding: spacing.lg, gap: spacing.md, ...shadow },
  settingHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  pill: { borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xxs },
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
  keyActions: { flexDirection: 'row', gap: spacing.md },
});
