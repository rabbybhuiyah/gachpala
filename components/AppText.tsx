import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';

import { colors, fonts, typography } from '@/constants/theme';

type Variant = 'display' | 'title' | 'heading' | 'body' | 'bodyStrong' | 'caption' | 'label';

export interface AppTextProps extends TextProps {
  variant?: Variant;
  color?: string;
  align?: TextStyle['textAlign'];
}

/** বাংলা ফন্ট (হিন্দ শিলিগুড়ি) সহ টেক্সট। বাংলা যুক্তাক্ষরের জন্য লাইন-উচ্চতা বাড়ানো। */
export function AppText({ variant = 'body', color, align, style, ...rest }: AppTextProps) {
  return (
    <Text
      {...rest}
      style={[styles.base, styles[variant], color ? { color } : null, align ? { textAlign: align } : null, style]}
    />
  );
}

const styles = StyleSheet.create({
  base: { color: colors.text, fontFamily: fonts.regular },
  display: typography.display,
  title: typography.title,
  heading: typography.heading,
  body: typography.body,
  bodyStrong: typography.bodyStrong,
  caption: { ...typography.caption, color: colors.muted },
  label: typography.label,
});
