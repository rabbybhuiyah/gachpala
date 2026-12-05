import { Ionicons } from '@expo/vector-icons';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, shadow, spacing } from '@/constants/theme';
import type { SavedPlant } from '@/types/plant';
import { daysUntilWatering, healthStatus, wateringCountdownText } from '@/utils/plantStatus';

import { AppText } from './AppText';
import { HealthBadge } from './HealthBadge';

interface PlantCardProps {
  plant: SavedPlant;
  onPress: () => void;
}

export function PlantCard({ plant, onPress }: PlantCardProps) {
  const days = daysUntilWatering(plant);
  const due = days <= 0;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${plant.nickname}, ${plant.commonNameBn}, ${wateringCountdownText(days)}`}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.9, transform: [{ scale: 0.985 }] }]}
    >
      <Image source={{ uri: plant.imageUri }} style={styles.image} />
      {plant.reminderEnabled ? (
        <View style={styles.bell}>
          <Ionicons name="notifications" size={13} color={colors.white} />
        </View>
      ) : null}
      <View style={styles.body}>
        <HealthBadge status={healthStatus(plant)} />
        <AppText variant="bodyStrong" numberOfLines={1} style={styles.nickname}>
          {plant.nickname}
        </AppText>
        <AppText variant="caption" numberOfLines={1}>
          {plant.commonNameBn}
        </AppText>
        <View style={[styles.countdown, due && styles.countdownDue]}>
          <Ionicons name="water" size={13} color={due ? colors.terracotta : colors.leaf} />
          <AppText variant="label" color={due ? colors.terracottaText : colors.forest} numberOfLines={2} style={styles.flex}>
            {wateringCountdownText(days)}
          </AppText>
        </View>
      </View>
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
  body: { padding: spacing.md, gap: spacing.xxs },
  nickname: { marginTop: spacing.xs },
  countdown: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.sm,
    backgroundColor: colors.leafSoft,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  countdownDue: { backgroundColor: colors.terracottaSoft },
  flex: { flex: 1 },
});
