import { BottomSheet, Host, Switch, TextInput as NativeTextInput, useNativeState } from '@expo/ui';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CareGuideList } from '@/components/CareCard';
import { EmptyState } from '@/components/EmptyState';
import { HealthBadge } from '@/components/HealthBadge';
import { colors, radius, shadow, spacing, typography } from '@/constants/theme';
import { deletePlant, getPlant, getWateringLogs, logWatering, setCutFlower, updateNickname } from '@/services/db';
import { deletePlantImage } from '@/services/imageStorage';
import {
  cancelReminderFor,
  disableReminder,
  enableReminder,
  getReminderTime,
  reminderTimeLabel,
  rescheduleReminder,
} from '@/services/notifications';
import type { SavedPlant, WateringLog } from '@/types/plant';
import {
  formatBanglaDate,
  formatBanglaTime,
  formatBanglaWeekday,
  formatBongabdo,
  formatRelativeBanglaDay,
} from '@/utils/banglaDate';
import { toBanglaNumber } from '@/utils/banglaNumbers';
import { CUT_FLOWER_MAX_INTERVAL_DAYS, effectiveInterval } from '@/utils/careState';
import { displayNames } from '@/utils/plantNames';
import {
  daysUntilWatering,
  healthStatus,
  intervalText,
  nextWateringDate,
  wateredToday,
  wateringCountdownText,
} from '@/utils/plantStatus';

export default function PlantDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const plantId = Number(id);
  const insets = useSafeAreaInsets();

  const [plant, setPlant] = useState<SavedPlant | null | undefined>(undefined);
  const [logs, setLogs] = useState<WateringLog[]>([]);
  const [watering, setWatering] = useState(false);
  const [togglingReminder, setTogglingReminder] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [changingType, setChangingType] = useState(false);
  const nicknameDraft = useNativeState('');

  const load = useCallback(async () => {
    if (!Number.isFinite(plantId)) {
      setPlant(null);
      return;
    }
    try {
      const [p, l] = await Promise.all([getPlant(plantId), getWateringLogs(plantId), getReminderTime()]);
      setPlant(p);
      setLogs(l);
    } catch {
      setPlant(null);
    }
  }, [plantId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (plant === undefined) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.forest} />
      </View>
    );
  }

  if (plant === null) {
    return (
      <EmptyState
        icon="leaf-outline"
        title="গাছটি পাওয়া যায়নি"
        message="এই গাছটি হয়তো মুছে ফেলা হয়েছে।"
        actionLabel="বাগানে ফিরে যান"
        onAction={() => router.navigate('/garden')}
      />
    );
  }

  const days = daysUntilWatering(plant);
  const alreadyToday = wateredToday(plant);
  const names = displayNames(plant);
  const interval = effectiveInterval(plant.wateringIntervalDays, plant.isCutFlower);

  const onChangeType = async (isCutFlower: boolean) => {
    if (changingType || isCutFlower === plant.isCutFlower) return;
    setChangingType(true);
    try {
      await setCutFlower(plant.id, isCutFlower);
      Haptics.selectionAsync().catch(() => {});
      const updated = await getPlant(plant.id);
      // বিরতি বদলালে রিমাইন্ডারের দিনও বদলায়
      if (updated) await rescheduleReminder(updated).catch(() => {});
      await load();
    } catch {
      Alert.alert('পরিবর্তন করা যায়নি', 'অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setChangingType(false);
    }
  };

  const onWatered = async () => {
    if (watering) return;
    setWatering(true);
    try {
      await logWatering(plant.id);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      const updated = await getPlant(plant.id);
      if (updated) await rescheduleReminder(updated).catch(() => {});
      await load();
    } catch {
      Alert.alert('সংরক্ষণ করা যায়নি', 'পানি দেওয়ার তথ্য সংরক্ষণ করা সম্ভব হয়নি। আবার চেষ্টা করুন।');
    } finally {
      setWatering(false);
    }
  };

  const onToggleReminder = async (value: boolean) => {
    if (togglingReminder) return;
    setTogglingReminder(true);
    try {
      if (value) {
        const ok = await enableReminder(plant);
        if (!ok) {
          Alert.alert(
            'নোটিফিকেশনের অনুমতি নেই',
            'রিমাইন্ডার পেতে নোটিফিকেশনের অনুমতি দিন। ফোনের সেটিংস থেকে অনুমতি চালু করতে পারেন।',
            [
              { text: 'পরে', style: 'cancel' },
              { text: 'সেটিংস খুলুন', onPress: () => Linking.openSettings() },
            ],
          );
        } else {
          Haptics.selectionAsync().catch(() => {});
        }
      } else {
        await disableReminder(plant);
        Haptics.selectionAsync().catch(() => {});
      }
      await load();
    } catch {
      Alert.alert('রিমাইন্ডার পরিবর্তন করা যায়নি', 'অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setTogglingReminder(false);
    }
  };

  const onDelete = () => {
    Alert.alert('গাছটি মুছে ফেলবেন?', `"${names.titleBn}" এবং এর যত্নের সব ইতিহাস স্থায়ীভাবে মুছে যাবে।`, [
      { text: 'বাতিল', style: 'cancel' },
      {
        text: 'মুছে ফেলুন',
        style: 'destructive',
        onPress: async () => {
          try {
            await cancelReminderFor(plant);
            await deletePlant(plant.id);
            deletePlantImage(plant.imageUri);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
            router.back();
          } catch {
            Alert.alert('মুছে ফেলা যায়নি', 'অনুগ্রহ করে আবার চেষ্টা করুন।');
          }
        },
      },
    ]);
  };

  const openRename = () => {
    nicknameDraft.set(plant.nickname);
    setRenameOpen(true);
  };

  const saveNickname = async () => {
    const name = nicknameDraft.get().trim();
    if (!name) {
      Alert.alert('নাম খালি রাখা যাবে না', 'গাছটির জন্য একটি ডাকনাম লিখুন।');
      return;
    }
    setRenaming(true);
    try {
      await updateNickname(plant.id, name);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setRenameOpen(false);
      const updated = await getPlant(plant.id);
      // রিমাইন্ডারের লেখায় নতুন নাম দেখাতে আবার নির্ধারণ করা হয়
      if (updated) await rescheduleReminder(updated).catch(() => {});
      await load();
    } catch {
      Alert.alert('নাম বদলানো যায়নি', 'অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setRenaming(false);
    }
  };

  const next = nextWateringDate(plant);

  return (
    <>
      <Stack.Screen
        options={{
          title: names.titleBn,
          headerRight: () => (
            <Pressable onPress={openRename} hitSlop={10} accessibilityRole="button" accessibilityLabel="নাম বদলান">
              <Ionicons name="create-outline" size={24} color={colors.forest} />
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxxl }]}>
        <Image source={{ uri: plant.imageUri }} style={styles.hero} />

        <View style={styles.titleBlock}>
          <HealthBadge status={healthStatus(plant)} />
          <AppText variant="display" color={colors.forest}>
            {names.titleBn}
          </AppText>
          {names.subtitleBn ? (
            <AppText variant="bodyStrong" color={colors.muted}>
              {names.subtitleBn === plant.scientificName ? (
                <AppText style={styles.italic}>{names.subtitleBn}</AppText>
              ) : (
                names.subtitleBn
              )}
            </AppText>
          ) : null}
        </View>

        {/* পানি দেওয়ার কার্ড */}
        <View style={[styles.waterCard, days <= 0 && styles.waterCardDue]}>
          <View style={styles.waterTop}>
            <View style={styles.waterIcon}>
              <Ionicons name="water" size={26} color={colors.white} />
            </View>
            <View style={styles.flex}>
              <AppText variant="heading" color={days <= 0 ? colors.terracottaText : colors.forest}>
                {wateringCountdownText(days)}
              </AppText>
              <AppText variant="caption">
                পরবর্তী: {formatBanglaWeekday(next)}, {formatBanglaDate(next)} • {intervalText(interval)}
              </AppText>
            </View>
          </View>
          <Button
            label={alreadyToday ? 'আজ আবার পানি দিয়েছি' : 'পানি দিয়েছি'}
            icon="checkmark-done"
            size="lg"
            variant={days <= 0 ? 'accent' : 'primary'}
            loading={watering}
            onPress={onWatered}
          />
          {plant.lastWateredAt ? (
            <AppText variant="caption" align="center">
              শেষবার পানি দেওয়া হয়েছে: {formatRelativeBanglaDay(plant.lastWateredAt)},{' '}
              {formatBanglaTime(plant.lastWateredAt)}
            </AppText>
          ) : (
            <AppText variant="caption" align="center">
              এখনো পানি দেওয়ার কোনো রেকর্ড নেই
            </AppText>
          )}
        </View>

        {/* রিমাইন্ডার */}
        <View style={styles.reminderRow}>
          <Ionicons name="notifications-outline" size={22} color={colors.forest} />
          <View style={styles.flex}>
            <AppText variant="bodyStrong">পানি দেওয়ার রিমাইন্ডার</AppText>
            <AppText variant="caption">নির্ধারিত দিনে {reminderTimeLabel()}-এ বাংলায় মনে করিয়ে দেওয়া হবে</AppText>
          </View>
          <Host matchContents seedColor={colors.leaf}>
            <Switch value={plant.reminderEnabled} onValueChange={onToggleReminder} disabled={togglingReminder} />
          </Host>
        </View>

        {/* ধরন: টব/বাগানের গাছ নাকি ভাসে রাখা কাটা ফুল */}
        <View style={styles.section}>
          <AppText variant="bodyStrong">এটি কী ধরনের?</AppText>
          <View style={styles.typeRow} accessibilityRole="radiogroup">
            {[
              { value: false, label: 'টব বা বাগানের গাছ', icon: 'leaf-outline' as const },
              { value: true, label: 'কাটা ফুল (ভাসে রাখা)', icon: 'flower-outline' as const },
            ].map((opt) => {
              const selected = plant.isCutFlower === opt.value;
              return (
                <Pressable
                  key={opt.label}
                  onPress={() => onChangeType(opt.value)}
                  disabled={changingType}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected, disabled: changingType }}
                  style={({ pressed }) => [styles.typeOption, selected && styles.typeOptionSelected, pressed && { opacity: 0.85 }]}
                >
                  <Ionicons name={opt.icon} size={18} color={selected ? colors.white : colors.forest} />
                  <AppText variant="label" color={selected ? colors.white : colors.forest} style={styles.typeLabel}>
                    {opt.label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
          <AppText variant="caption">
            {plant.isCutFlower
              ? `ভাসের পানি প্রতি ${toBanglaNumber(CUT_FLOWER_MAX_INTERVAL_DAYS)} দিনে বদলান। প্রতিবার ডাঁটার নিচ থেকে একটু তেরছা করে কেটে দিন, আর সরাসরি রোদ ও পাকা ফল থেকে দূরে রাখুন।`
              : 'মাটিতে শিকড় থাকা গাছ; নিচের যত্নের নির্দেশিকা অনুযায়ী পানি দিন।'}
          </AppText>
        </View>

        <View style={styles.section}>
          <AppText variant="heading">গাছের পরিচিতি</AppText>
          <AppText variant="body">{plant.descriptionBn}</AppText>
          <AppText variant="caption">শনাক্তকরণের নিশ্চয়তা: {plant.confidence}</AppText>
        </View>

        <AppText variant="heading" style={styles.sectionTitle}>
          যত্নের নির্দেশিকা
        </AppText>
        <CareGuideList
          sunlightBn={plant.sunlightBn}
          wateringBn={plant.wateringBn}
          soilBn={plant.soilBn}
          toxicityBn={plant.toxicityBn}
        />

        {/* যত্নের ইতিহাস */}
        <View style={styles.historyHeader}>
          <AppText variant="heading">যত্নের ইতিহাস</AppText>
          <AppText variant="label" color={colors.muted}>
            মোট {toBanglaNumber(logs.length)} বার
          </AppText>
        </View>
        <View style={styles.history}>
          {logs.length === 0 ? (
            <AppText variant="caption" align="center" style={styles.historyEmpty}>
              “পানি দিয়েছি” চাপলে এখানে তারিখসহ ইতিহাস জমা হবে।
            </AppText>
          ) : (
            logs.map((log, i) => (
              <View key={log.id} style={[styles.logRow, i < logs.length - 1 && styles.logDivider]}>
                <View style={styles.logDot}>
                  <Ionicons name="water" size={14} color={colors.water} />
                </View>
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">
                    {formatBanglaWeekday(log.wateredAt)}, {formatBanglaDate(log.wateredAt)}
                  </AppText>
                  <AppText variant="caption">
                    {formatBongabdo(log.wateredAt)} • {formatBanglaTime(log.wateredAt)}
                  </AppText>
                </View>
              </View>
            ))
          )}
        </View>

        <AppText variant="caption" align="center">
          বাগানে যোগ করা হয়েছে: {formatBanglaDate(plant.createdAt)}
        </AppText>

        <Button label="গাছটি মুছে ফেলুন" icon="trash-outline" variant="danger" onPress={onDelete} />
      </ScrollView>

      {/* নাম বদলানোর নেটিভ বটম শিট (@expo/ui) */}
      <Host matchContents seedColor={colors.forest}>
        <BottomSheet
          isPresented={renameOpen}
          onDismiss={() => setRenameOpen(false)}
          containerColor={colors.cream}
          contentPadding={{ top: spacing.sm, bottom: insets.bottom + spacing.lg, left: spacing.xl, right: spacing.xl }}
        >
          <View style={styles.sheet}>
            <AppText variant="heading">ডাকনাম বদলান</AppText>
            <AppText variant="caption">
              {plant.commonNameBn} গাছটির জন্য নতুন একটি নাম দিন, যেমন “বারান্দার {plant.commonNameBn}”।
            </AppText>
            <Host matchContents={{ vertical: true }} style={styles.sheetInputHost}>
              <NativeTextInput
                value={nicknameDraft}
                onChangeText={(text) => {
                  'worklet';
                  nicknameDraft.set(text);
                }}
                placeholder="নতুন ডাকনাম"
                placeholderTextColor={colors.placeholder}
                accessibilityLabel="গাছের নতুন ডাকনাম"
                maxLength={40}
                autoFocus
                returnKeyType="done"
                onSubmitEditing={saveNickname}
                style={styles.sheetInput}
                textStyle={{ fontFamily: typography.input.fontFamily, fontSize: typography.input.fontSize, color: colors.text }}
              />
            </Host>
            <Button label="সংরক্ষণ করুন" icon="checkmark" loading={renaming} onPress={saveNickname} />
            <Button label="বাতিল" variant="ghost" onPress={() => setRenameOpen(false)} />
          </View>
        </BottomSheet>
      </Host>
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cream },
  content: { padding: spacing.xl, gap: spacing.lg, backgroundColor: colors.cream },
  flex: { flex: 1 },
  hero: { width: '100%', aspectRatio: 1.3, borderRadius: radius.lg, backgroundColor: colors.sand },
  titleBlock: { gap: spacing.xxs },
  italic: { fontStyle: 'italic', fontFamily: undefined },
  waterCard: {
    backgroundColor: colors.leafSoft,
    borderRadius: radius.lg,
    padding: spacing.xl,
    gap: spacing.lg,
  },
  waterCardDue: { backgroundColor: colors.terracottaSoft },
  waterTop: { flexDirection: 'row', gap: spacing.lg, alignItems: 'center' },
  waterIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.water,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.lg,
    ...shadow,
  },
  section: { backgroundColor: colors.card, borderRadius: radius.md, padding: spacing.lg, gap: spacing.sm, ...shadow },
  sectionTitle: { marginTop: spacing.xs },
  historyHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.xs },
  history: { backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: spacing.lg, ...shadow },
  historyEmpty: { paddingVertical: spacing.xl },
  logRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  logDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  sheet: { gap: spacing.md },
  typeRow: { flexDirection: 'row', gap: spacing.sm },
  typeOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: 48,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.forest,
    backgroundColor: colors.card,
  },
  typeOptionSelected: { backgroundColor: colors.forest },
  typeLabel: { fontSize: 13, flexShrink: 1 },
  sheetInputHost: { alignSelf: 'stretch' },
  sheetInput: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  logDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.waterSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
