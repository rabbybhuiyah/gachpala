import { StyleSheet, View } from 'react-native';

import { colors, radius } from '@/constants/theme';
import type { HealthStatus } from '@/types/plant';
import { HEALTH_LABELS } from '@/utils/plantStatus';

import { AppText } from './AppText';

const TONES: Record<HealthStatus, { bg: string; fg: string }> = {
  healthy: { bg: colors.leafSoft, fg: colors.leaf },
  thirsty: { bg: colors.amberSoft, fg: '#9A5B0E' },
  needsCare: { bg: colors.dangerSoft, fg: colors.danger },
};

export function HealthBadge({ status }: { status: HealthStatus }) {
  const tone = TONES[status];
  return (
    <View style={[styles.badge, { backgroundColor: tone.bg }]}>
      <View style={[styles.dot, { backgroundColor: tone.fg }]} />
      <AppText variant="label" color={tone.fg}>
        {HEALTH_LABELS[status]}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
});
