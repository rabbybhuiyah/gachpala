import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  TextInput,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AccountCard } from '@/components/AccountCard';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { WaterButton } from '@/components/WaterButton';
import { colors, radius, shadow, spacing, typography } from '@/constants/theme';
import { useMarkWatered } from '@/hooks/useMarkWatered';
import { clearApiKey, ENV_API_KEY, maskKey, resolveApiKey, saveApiKey, type ApiKeySource } from '@/services/apiKey';
import { getAllPlants } from '@/services/db';
import {
  DEFAULT_REMINDER_TIME,
  getPermissionState,
  getReminderTime,
  reminderTimeLabel,
  requestPermission,
  setReminderTime,
  type PermissionState,
  type ReminderTime,
} from '@/services/notifications';
import { SERVER_AVAILABLE } from '@/services/plantIdentifier';
import {
  FULL_SCREEN_SUPPORTED,
  getFullScreenAccess,
  openFullScreenSettings,
  type FullScreenAccess,
} from '@/services/reminderScheduler';
import { getSavedPushToken, PUSH_SUPPORTED, registerPushToken } from '@/services/push';
import type { SavedPlant } from '@/types/plant';
import { formatBanglaDate, formatBanglaWeekday } from '@/utils/banglaDate';
import { toBanglaNumber } from '@/utils/banglaNumbers';
import { buildCareState, todayTaskLabel, upcomingLabel, type CareEntry } from '@/utils/careState';
import { todayLocal } from '@/utils/localDate';

type SectionKey = 'today' | 'upcoming';

export default function CareScreen() {
  const params = useLocalSearchParams<{ advanced?: string }>();
  const [plants, setPlants] = useState<SavedPlant[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [permission, setPermission] = useState<PermissionState>('undetermined');
  const [now, setNow] = useState(() => Date.now());
  const [pushToken, setPushToken] = useState<string | null>(null);
  const [advancedOpen, setAdvancedOpen] = useState(params.advanced === '1');
  const [reminderTime, setReminderTimeState] = useState<ReminderTime>(DEFAULT_REMINDER_TIME);
  const [timePickerOpen, setTimePickerOpen] = useState(false);
  const [savingTime, setSavingTime] = useState(false);
  const [fullScreen, setFullScreen] = useState<FullScreenAccess>('unsupported');

  const [keySource, setKeySource] = useState<ApiKeySource>('none');
  const [activeKey, setActiveKey] = useState('');
  const [keyInput, setKeyInput] = useState('');
  const [savingKey, setSavingKey] = useState(false);

  const scrollRef = useRef<ScrollViewInstance>(null);
  const sectionY = useRef<Record<SectionKey | 'advanced', number>>({ today: 0, upcoming: 0, advanced: 0 });

  const load = useCallback(async () => {
    try {
      const [all, perm, key, token, time, fsAccess] = await Promise.all([
        getAllPlants(),
        getPermissionState().catch(() => 'undetermined' as PermissionState),
        resolveApiKey(),
        getSavedPushToken().catch(() => null),
        getReminderTime(),
        getFullScreenAccess(),
      ]);
      setReminderTimeState(time);
      setFullScreen(fsAccess);
      setNow(Date.now());
      setPlants(all);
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

  // শনাক্ত ট্যাবের "API কী যোগ করুন" থেকে এলে অ্যাডভান্সড অংশ খুলে দেখানো
  useFocusEffect(
    useCallback(() => {
      if (params.advanced !== '1') return;
      setAdvancedOpen(true);
      const t = setTimeout(() => scrollRef.current?.scrollTo({ y: sectionY.current.advanced, animated: true }), 350);
      return () => clearTimeout(t);
    }, [params.advanced]),
  );

  // সেটিংস থেকে পূর্ণ পর্দার অনুমতি দিয়ে ফিরে এলে অবস্থা হালনাগাদ
  useEffect(() => {
    if (!FULL_SCREEN_SUPPORTED) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') getFullScreenAccess().then(setFullScreen).catch(() => {});
    });
    return () => sub.remove();
  }, []);

  const { markWatered, busyId } = useMarkWatered(setPlants, load);

  const care = useMemo(() => buildCareState(plants ?? [], todayLocal(now)), [plants, now]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const scrollTo = (key: SectionKey) => {
    scrollRef.current?.scrollTo({ y: Math.max(0, sectionY.current[key] - spacing.md), animated: true });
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

  const onPickTime = async (date: Date) => {
    setTimePickerOpen(false);
    const next = { hour: date.getHours(), minute: date.getMinutes() };
    if (next.hour === reminderTime.hour && next.minute === reminderTime.minute) return;
    const previous = reminderTime;
    setReminderTimeState(next);
    setSavingTime(true);
    try {
      await setReminderTime(next);
      Haptics.selectionAsync().catch(() => {});
    } catch {
      setReminderTimeState(previous);
      Alert.alert('সময় বদলানো যায়নি', 'অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setSavingTime(false);
    }
  };

  const pickerValue = new Date();
  pickerValue.setHours(reminderTime.hour, reminderTime.minute, 0, 0);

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

  const { summary, todayTasks, upcoming } = care;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scrollRef}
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

          {/* পরিসংখ্যান — ট্যাপ করলে সংশ্লিষ্ট গাছগুলোতে নিয়ে যায় */}
          <View style={styles.stats}>
            <StatCard
              icon="leaf"
              label="মোট গাছ"
              value={summary.totalPlants}
              tint={colors.leaf}
              hint="আমার বাগানে সব গাছ দেখুন"
              onPress={() => router.navigate({ pathname: '/garden', params: { filter: 'all' } })}
            />
            <StatCard
              icon="water"
              label="আজ পানি পেয়েছে"
              value={summary.wateredToday}
              tint={colors.water}
              hint="আজ পানি পাওয়া গাছগুলো আসন্ন পরিচর্যায় দেখুন"
              onPress={() => scrollTo('upcoming')}
            />
            <StatCard
              icon="notifications"
              label="আসন্ন রিমাইন্ডার"
              value={summary.upcomingReminders}
              tint={colors.terracotta}
              hint="আসন্ন পরিচর্যার তালিকায় যান"
              onPress={() => scrollTo('upcoming')}
            />
          </View>

          {/* আজকের কাজ */}
          <View onLayout={(e) => (sectionY.current.today = e.nativeEvent.layout.y)} style={styles.section}>
            <SectionTitle icon="today" title="আজকের কাজ" count={todayTasks.length} urgent />
            {summary.totalPlants === 0 ? (
              <InfoBox text="বাগানে এখনো কোনো গাছ নেই। শনাক্ত করুন ট্যাবে গিয়ে প্রথম গাছটি যোগ করুন।" />
            ) : todayTasks.length === 0 ? (
              <InfoBox icon="checkmark-circle" text="দারুণ! আজ কোনো গাছে পানি দেওয়া বাকি নেই।" positive />
            ) : (
              <View style={styles.listCard}>
                {todayTasks.map((entry, i) => (
                  <TaskRow
                    key={entry.id}
                    entry={entry}
                    subtitle={todayTaskLabel(entry)}
                    urgent={entry.diffDays < 0}
                    divider={i < todayTasks.length - 1}
                    action={
                      <WaterButton
                        plantName={entry.titleBn}
                        busy={busyId === entry.id}
                        disabled={busyId !== null && busyId !== entry.id}
                        onPress={() => markWatered(entry.id)}
                      />
                    }
                  />
                ))}
              </View>
            )}
          </View>

          {/* আসন্ন পরিচর্যা */}
          <View onLayout={(e) => (sectionY.current.upcoming = e.nativeEvent.layout.y)} style={styles.section}>
            <SectionTitle icon="calendar" title="আসন্ন পরিচর্যা" count={upcoming.length} />
            {upcoming.length === 0 ? (
              <InfoBox text="আপাতত কোনো পরিচর্যা নির্ধারিত নেই।" />
            ) : (
              <View style={styles.listCard}>
                {upcoming.map((entry, i) => (
                  <TaskRow
                    key={entry.id}
                    entry={entry}
                    subtitle={upcomingLabel(entry)}
                    divider={i < upcoming.length - 1}
                    badge={entry.wateredToday ? 'আজ পানি পেয়েছে' : undefined}
                  />
                ))}
              </View>
            )}
          </View>

          {/* সেটিংস — রোজকার পছন্দ */}
          <SectionTitle icon="settings" title="সেটিংস" />

          <AccountCard />

          <View style={styles.settingsCard}>
            <View style={styles.settingHead}>
              <Ionicons name="notifications" size={20} color={colors.forest} />
              <AppText variant="bodyStrong" style={styles.flex}>
                নোটিফিকেশন
              </AppText>
              <StatusPill
                ok={permission === 'granted'}
                text={permission === 'granted' ? 'চালু' : permission === 'denied' ? 'বন্ধ' : 'অনির্ধারিত'}
              />
            </View>
            <AppText variant="caption">
              {permission === 'granted'
                ? 'রিমাইন্ডার চালু থাকা গাছগুলোর জন্য নির্ধারিত দিনে বাংলায় নোটিফিকেশন পাঠানো হবে।'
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
            {Platform.OS === 'ios' ? (
              // iOS: নেটিভ কমপ্যাক্ট পিকার, ট্যাপ করলে ঘড়ি খোলে
              <View style={styles.settingRow}>
                <Ionicons name="time-outline" size={18} color={colors.muted} />
                <AppText variant="body" style={styles.flex}>
                  রিমাইন্ডারের সময়
                </AppText>
                {savingTime ? <ActivityIndicator size="small" color={colors.forest} /> : null}
                <DateTimePicker
                  mode="time"
                  display="compact"
                  value={pickerValue}
                  accentColor={colors.forest}
                  locale="bn_BD"
                  onValueChange={(_, date) => onPickTime(date)}
                />
              </View>
            ) : (
              <Pressable
                onPress={() => setTimePickerOpen(true)}
                disabled={savingTime}
                style={({ pressed }) => [styles.settingRow, pressed && { opacity: 0.7 }]}
                accessibilityRole="button"
                accessibilityLabel={`রিমাইন্ডারের সময়: ${reminderTimeLabel(reminderTime)}`}
                accessibilityHint="সময় বদলাতে ট্যাপ করুন"
              >
                <Ionicons name="time-outline" size={18} color={colors.muted} />
                <AppText variant="body" style={styles.flex}>
                  রিমাইন্ডারের সময়
                </AppText>
                {savingTime ? (
                  <ActivityIndicator size="small" color={colors.forest} />
                ) : (
                  <View style={styles.timeChip}>
                    <AppText variant="bodyStrong" color={colors.forest}>
                      {reminderTimeLabel(reminderTime)}
                    </AppText>
                    <Ionicons name="chevron-forward" size={16} color={colors.forest} />
                  </View>
                )}
              </Pressable>
            )}
            {timePickerOpen && Platform.OS !== 'ios' ? (
              // Android: নেটিভ ঘড়ির ডায়ালগ; খোলার সাথে সাথেই দেখায়
              <DateTimePicker
                mode="time"
                presentation="dialog"
                value={pickerValue}
                accentColor={colors.forest}
                positiveButton={{ label: 'ঠিক আছে' }}
                negativeButton={{ label: 'বাতিল' }}
                onValueChange={(_, date) => onPickTime(date)}
                onDismiss={() => setTimePickerOpen(false)}
              />
            ) : null}
            {FULL_SCREEN_SUPPORTED && permission === 'granted' && fullScreen !== 'unsupported' ? (
              <View style={styles.settingRow}>
                <Ionicons name="phone-portrait-outline" size={18} color={colors.muted} />
                <View style={styles.flex}>
                  <AppText variant="body">পূর্ণ পর্দার রিমাইন্ডার</AppText>
                  <AppText variant="caption">
                    {fullScreen === 'enabled'
                      ? 'ফোন লক থাকলেও স্ক্রিন জ্বলে উঠে পুরো পর্দায় দেখাবে'
                      : 'চালু করলে ফোন লক থাকলেও পুরো পর্দায় দেখাবে'}
                  </AppText>
                </View>
                {fullScreen === 'enabled' ? (
                  <StatusPill ok text="চালু" />
                ) : (
                  <Pressable
                    onPress={() => openFullScreenSettings()}
                    style={({ pressed }) => [styles.timeChip, pressed && { opacity: 0.8 }]}
                    accessibilityRole="button"
                    accessibilityLabel="পূর্ণ পর্দার রিমাইন্ডার চালু করুন"
                    accessibilityHint="ফোনের সেটিংসে অনুমতির পাতা খোলে"
                  >
                    <AppText variant="bodyStrong" color={colors.forest}>
                      চালু করুন
                    </AppText>
                    <Ionicons name="open-outline" size={15} color={colors.forest} />
                  </Pressable>
                )}
              </View>
            ) : null}
            <AppText variant="caption">
              নির্ধারিত দিনে এই সময়ে নোটিফিকেশন আসবে। সময় বদলালে চালু থাকা সব রিমাইন্ডার নতুন সময়ে সরে যাবে।
            </AppText>
          </View>

          {/* অ্যাডভান্সড / ডেভেলপার সেটিংস — সাধারণ ব্যবহারকারীর জন্য লুকানো */}
          <View
            onLayout={(e) => (sectionY.current.advanced = e.nativeEvent.layout.y)}
            style={styles.advancedCard}
          >
            <Pressable
              onPress={() => setAdvancedOpen((v) => !v)}
              style={styles.advancedHead}
              accessibilityRole="button"
              accessibilityState={{ expanded: advancedOpen }}
              accessibilityLabel="অ্যাডভান্সড / ডেভেলপার সেটিংস"
            >
              <Ionicons name="construct-outline" size={20} color={colors.muted} />
              <View style={styles.flex}>
                <AppText variant="bodyStrong">অ্যাডভান্সড / ডেভেলপার সেটিংস</AppText>
                <AppText variant="caption">নিজের API কী ও পরীক্ষামূলক পুশ</AppText>
              </View>
              <Ionicons name={advancedOpen ? 'chevron-up' : 'chevron-down'} size={20} color={colors.muted} />
            </Pressable>

            {advancedOpen ? (
              <View style={styles.advancedBody}>
                <View style={styles.settingHead}>
                  <Ionicons name="key" size={18} color={colors.forest} />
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

                {PUSH_SUPPORTED && permission === 'granted' && pushToken ? (
                  <Pressable
                    onPress={() => Share.share({ message: pushToken }).catch(() => {})}
                    accessibilityRole="button"
                    accessibilityHint="Firebase কনসোল থেকে পরীক্ষামূলক পুশ পাঠাতে টোকেনটি শেয়ার করুন"
                    style={styles.pushLink}
                  >
                    <AppText variant="label" color={colors.leaf}>
                      পুশ টোকেন (FCM) শেয়ার করুন →
                    </AppText>
                  </Pressable>
                ) : null}
              </View>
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
  hint,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: number;
  tint: string;
  hint: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.statCard, pressed && styles.statPressed]}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${toBanglaNumber(value)}`}
      accessibilityHint={hint}
    >
      <Ionicons name={icon} size={20} color={tint} />
      <AppText style={[styles.statValue, { color: tint }]}>{toBanglaNumber(value)}</AppText>
      <AppText variant="label" color={colors.muted} align="center">
        {label}
      </AppText>
    </Pressable>
  );
}

function SectionTitle({
  icon,
  title,
  count,
  urgent,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  count?: number;
  urgent?: boolean;
}) {
  return (
    <View style={styles.sectionTitle}>
      <Ionicons name={icon} size={20} color={colors.forest} />
      <AppText variant="heading" style={styles.flex} accessibilityRole="header">
        {title}
      </AppText>
      {count !== undefined && count > 0 ? (
        <View style={[styles.countPill, urgent && styles.countPillUrgent]}>
          <AppText variant="label" color={urgent ? colors.white : colors.forest}>
            {toBanglaNumber(count)}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

function InfoBox({
  text,
  icon = 'information-circle',
  positive,
}: {
  text: string;
  icon?: keyof typeof Ionicons.glyphMap;
  positive?: boolean;
}) {
  return (
    <View style={[styles.infoBox, positive && { backgroundColor: colors.leafSoft }]} accessibilityLiveRegion="polite">
      <Ionicons name={icon} size={22} color={positive ? colors.leaf : colors.muted} />
      <AppText variant="bodyStrong" style={styles.flex} color={positive ? colors.forest : colors.muted}>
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
  entry,
  subtitle,
  urgent,
  divider,
  badge,
  action,
}: {
  entry: CareEntry;
  subtitle: string;
  urgent?: boolean;
  divider?: boolean;
  badge?: string;
  action?: ReactNode;
}) {
  return (
    <View style={[styles.taskRow, divider && styles.divider]}>
      <Pressable
        style={styles.taskMain}
        onPress={() => router.push({ pathname: '/plant/[id]', params: { id: String(entry.id) } })}
        accessibilityRole="button"
        accessibilityLabel={`${entry.titleBn}, ${subtitle}${badge ? `, ${badge}` : ''}`}
      >
        <Image source={{ uri: entry.photoUri }} style={styles.thumb} />
        <View style={styles.flex}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {entry.titleBn}
          </AppText>
          <AppText variant="caption" color={urgent ? colors.terracottaText : colors.muted} numberOfLines={1}>
            {subtitle}
          </AppText>
          {badge ? (
            <View style={styles.rowBadge}>
              <Ionicons name="checkmark" size={12} color={colors.leaf} />
              <AppText variant="label" color={colors.leaf}>
                {badge}
              </AppText>
            </View>
          ) : null}
        </View>
        {action ? null : <Ionicons name="chevron-forward" size={18} color={colors.muted} />}
      </Pressable>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.cream },
  center: { alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  content: { padding: spacing.xl, paddingBottom: spacing.x4l, gap: spacing.lg },
  section: { gap: spacing.md },
  stats: { flexDirection: 'row', gap: spacing.md },
  statCard: {
    flex: 1,
    minHeight: 112,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
    gap: spacing.xxs,
    ...shadow,
  },
  statPressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
  statValue: typography.stat,
  sectionTitle: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm },
  countPill: {
    backgroundColor: colors.leafSoft,
    borderRadius: radius.pill,
    minWidth: 26,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
  },
  countPillUrgent: { backgroundColor: colors.terracotta },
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
  taskMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 48 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  thumb: { width: 48, height: 48, borderRadius: 12, backgroundColor: colors.sand },
  rowBadge: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  settingsCard: { backgroundColor: colors.card, borderRadius: radius.md, padding: spacing.lg, gap: spacing.md, ...shadow },
  settingHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  timeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    minHeight: 36,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.leafSoft,
  },
  advancedCard: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  advancedHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, minHeight: 56 },
  advancedBody: {
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  pushLink: { paddingTop: spacing.xs },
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
