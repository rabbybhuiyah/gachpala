import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, fonts, radius } from '@/constants/theme';

import { AppText } from './AppText';

type Variant = 'primary' | 'secondary' | 'accent' | 'ghost' | 'danger';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  size?: 'md' | 'lg';
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
}

const PALETTE: Record<Variant, { bg: string; fg: string; border?: string }> = {
  primary: { bg: colors.forest, fg: colors.white },
  secondary: { bg: colors.card, fg: colors.forest, border: colors.forest },
  accent: { bg: colors.terracotta, fg: colors.white },
  ghost: { bg: 'transparent', fg: colors.forest },
  danger: { bg: colors.dangerSoft, fg: colors.danger },
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading,
  disabled,
  size = 'md',
  style,
  accessibilityHint,
}: ButtonProps) {
  const p = PALETTE[variant];
  const isDisabled = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        size === 'lg' && styles.lg,
        { backgroundColor: p.bg, borderColor: p.border ?? 'transparent', opacity: isDisabled ? 0.55 : pressed ? 0.85 : 1 },
        pressed && { transform: [{ scale: 0.98 }] },
        style,
      ]}
    >
      <View style={styles.row}>
        {loading ? (
          <ActivityIndicator color={p.fg} />
        ) : icon ? (
          <Ionicons name={icon} size={size === 'lg' ? 22 : 18} color={p.fg} />
        ) : null}
        <AppText style={[styles.label, size === 'lg' && styles.labelLg, { color: p.fg }]}>{label}</AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    borderRadius: radius.pill,
    paddingHorizontal: 20,
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  lg: { minHeight: 58, paddingHorizontal: 24 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  label: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 24 },
  labelLg: { fontSize: 17, lineHeight: 27 },
});
