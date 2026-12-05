import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { colors, radius, shadow, spacing } from '@/constants/theme';

import { AppText } from './AppText';

interface CareCardProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  value: string;
  tint: string;
  tintBg: string;
}

export function CareCard({ icon, title, value, tint, tintBg }: CareCardProps) {
  return (
    <View style={styles.card} accessible accessibilityLabel={`${title}: ${value}`}>
      <View style={[styles.iconWrap, { backgroundColor: tintBg }]}>
        <Ionicons name={icon} size={22} color={tint} />
      </View>
      <View style={styles.body}>
        <AppText variant="label" color={colors.muted}>
          {title}
        </AppText>
        <AppText variant="bodyStrong">{value}</AppText>
      </View>
    </View>
  );
}

interface CareGuideListProps {
  sunlightBn: string;
  wateringBn: string;
  soilBn: string;
  toxicityBn: string;
}

export function CareGuideList({ sunlightBn, wateringBn, soilBn, toxicityBn }: CareGuideListProps) {
  return (
    <View style={styles.list}>
      <CareCard icon="sunny" title="সূর্যালোক" value={sunlightBn} tint={colors.amber} tintBg={colors.amberSoft} />
      <CareCard icon="water" title="পানি দেওয়ার নিয়ম" value={wateringBn} tint={colors.water} tintBg={colors.waterSoft} />
      <CareCard icon="layers" title="মাটির ধরন" value={soilBn} tint={colors.terracotta} tintBg={colors.terracottaSoft} />
      <CareCard icon="warning" title="সতর্কতা" value={toxicityBn} tint={colors.danger} tintBg={colors.dangerSoft} />
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  card: {
    flexDirection: 'row',
    gap: spacing.lg,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.lg,
    alignItems: 'flex-start',
    ...shadow,
  },
  iconWrap: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1 },
});
