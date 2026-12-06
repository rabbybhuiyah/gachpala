import { Ionicons } from '@expo/vector-icons';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, shadow, spacing } from '@/constants/theme';
import type { CareEntry } from '@/utils/careState';
import { healthFromDiff, wateringCountdownText } from '@/utils/plantStatus';

import { AppText } from './AppText';
import { HealthBadge } from './HealthBadge';
import { WaterButton } from './WaterButton';

interface PlantCardProps {
  entry: CareEntry;
  onPress: () => void;
  onWater: () => void;
  watering?: boolean;
  waterDisabled?: boolean;
}

export function PlantCard({ entry, onPress, onWater, watering, waterDisabled }: PlantCardProps) {
  const due = entry.diffDays <= 0 && !entry.wateredToday;
  const countdown = entry.wateredToday ? 'আজ পানি দেওয়া হয়েছে' : wateringCountdownText(entry.diffDays);
  return (
    <View style={styles.card}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={[entry.titleBn, entry.subtitleBn, entry.isCutFlower ? 'কাটা ফুল' : null, countdown]
          .filter(Boolean)
          .join(', ')}
        style={({ pressed }) => [pressed && { opacity: 0.9 }]}
      >
        <Image source={{ uri: entry.photoUri }} style={styles.image} />
        {entry.reminderEnabled ? (
          <View style={styles.bell} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Ionicons name="notifications" size={13} color={colors.white} />
          </View>
        ) : null}
        {entry.isCutFlower ? (
          <View style={styles.vaseTag} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Ionicons name="flower-outline" size={12} color={colors.white} />
            <AppText variant="label" color={colors.white}>
              কাটা ফুল
            </AppText>
          </View>
        ) : null}
        <View style={styles.body}>
          <HealthBadge status={healthFromDiff(entry.diffDays)} />
          <AppText variant="bodyStrong" numberOfLines={1} style={styles.title}>
            {entry.titleBn}
          </AppText>
          {entry.subtitleBn ? (
            <AppText variant="caption" numberOfLines={1}>
              {entry.subtitleBn}
            </AppText>
          ) : null}
        </View>
      </Pressable>
      <View style={styles.footer}>
        {due ? (
          <>
            <AppText variant="label" color={colors.terracottaText} numberOfLines={1}>
              {countdown}
            </AppText>
            <WaterButton plantName={entry.titleBn} onPress={onWater} busy={watering} disabled={waterDisabled} block />
          </>
        ) : (
          <View style={styles.countdown}>
            <Ionicons name={entry.wateredToday ? 'checkmark-circle' : 'water'} size={13} color={colors.leaf} />
            <AppText variant="label" color={colors.forest} numberOfLines={2} style={styles.flex}>
              {countdown}
            </AppText>
          </View>
        )}
      </View>
    </View>
  );
}

/** বাগানে কম গাছ থাকলে "নতুন গাছ যোগ করুন" খালি ঘর। */
export function AddPlantCard({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="নতুন গাছ যোগ করুন"
      style={({ pressed }) => [styles.addCard, pressed && { opacity: 0.8 }]}
    >
      <View style={styles.addIcon}>
        <Ionicons name="add" size={28} color={colors.forest} />
      </View>
      <AppText variant="bodyStrong" color={colors.forest} align="center">
        নতুন গাছ যোগ করুন
      </AppText>
      <AppText variant="caption" align="center">
        ছবি তুলে শনাক্ত করুন
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    overflow: 'hidden',
    ...shadow,
  },
  image: { width: '100%', aspectRatio: 1, backgroundColor: colors.sand },
  bell: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.scrimForest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vaseTag: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.scrimForest,
  },
  body: { paddingHorizontal: spacing.md, paddingTop: spacing.md, gap: spacing.xxs },
  title: { marginTop: spacing.xs },
  footer: { padding: spacing.md, paddingTop: spacing.sm, gap: spacing.sm, marginTop: 'auto' },
  countdown: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 40,
    backgroundColor: colors.leafSoft,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  flex: { flex: 1 },
  addCard: {
    flex: 1,
    minHeight: 220,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.leafPale,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    padding: spacing.lg,
  },
  addIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.leafSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
});
