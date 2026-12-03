import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';

import { colors, fonts } from '@/constants/theme';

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
  display: { fontFamily: fonts.bold, fontSize: 30, lineHeight: 44 },
  title: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 34 },
  heading: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 28 },
  body: { fontSize: 15, lineHeight: 25 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 25 },
  caption: { fontSize: 13, lineHeight: 21, color: colors.muted },
  label: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 19 },
});
