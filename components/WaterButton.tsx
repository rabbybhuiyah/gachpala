import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { colors, radius, spacing } from '@/constants/theme';

import { AppText } from './AppText';

interface WaterButtonProps {
  plantName: string;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
  /** কার্ডের পুরো প্রস্থ জুড়ে */
  block?: boolean;
}

/** এক ট্যাপে "পানি দিয়েছি"। */
export function WaterButton({ plantName, onPress, busy, disabled, block }: WaterButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={busy || disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={`${plantName}-এ পানি দিয়েছি`}
      accessibilityState={{ busy: !!busy, disabled: !!(busy || disabled) }}
      style={({ pressed }) => [
        styles.btn,
        block && styles.block,
        (pressed || disabled) && { opacity: 0.8 },
        pressed && { transform: [{ scale: 0.97 }] },
      ]}
    >
      {busy ? (
        <ActivityIndicator size="small" color={colors.white} />
      ) : (
        <>
          <Ionicons name="water" size={15} color={colors.white} />
          <AppText variant="label" color={colors.white} style={styles.label}>
            পানি দিয়েছি
          </AppText>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: 40,
    minWidth: 104,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.forest,
  },
  block: { alignSelf: 'stretch' },
  label: { fontSize: 13 },
});
