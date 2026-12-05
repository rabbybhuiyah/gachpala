import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { colors, radius, shadow, spacing } from '@/constants/theme';
import { resolveApiKey } from '@/services/apiKey';
import { SERVER_AVAILABLE } from '@/services/plantIdentifier';

const TIPS: { icon: keyof typeof Ionicons.glyphMap; text: string }[] = [
  { icon: 'sunny-outline', text: 'দিনের আলোতে ছবি তুলুন, সরাসরি কড়া রোদ এড়িয়ে চলুন।' },
  { icon: 'scan-outline', text: 'একটি পাতা বা ফুল ফ্রেমের মাঝখানে রাখুন।' },
  { icon: 'hand-left-outline', text: 'ক্যামেরা স্থির রাখুন যাতে ছবি ঝাপসা না হয়।' },
  { icon: 'flower-outline', text: 'ফুল বা ফল থাকলে সেটিও ছবিতে রাখলে শনাক্ত করা সহজ হয়।' },
];

export default function IdentifyScreen() {
  const [hasKey, setHasKey] = useState(true);
  const [picking, setPicking] = useState(false);

  useFocusEffect(
    useCallback(() => {
      resolveApiKey()
        .then(({ key }) => setHasKey(!!key || SERVER_AVAILABLE))
        .catch(() => setHasKey(SERVER_AVAILABLE));
    }, []),
  );

  const openCamera = () => router.push('/camera');

  const pickFromGallery = async () => {
    if (picking) return;
    setPicking(true);
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'গ্যালারির অনুমতি প্রয়োজন',
          'গ্যালারি থেকে ছবি বাছাই করতে অনুমতি দিন। সেটিংসে গিয়ে অনুমতি চালু করতে পারেন।',
          [
            { text: 'বাতিল', style: 'cancel' },
            { text: 'সেটিংস খুলুন', onPress: () => Linking.openSettings() },
          ],
        );
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.9,
        allowsEditing: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      router.push({
        pathname: '/result',
        params: { uri: asset.uri, w: String(asset.width ?? ''), h: String(asset.height ?? '') },
      });
    } catch {
      Alert.alert('ছবি খোলা যায়নি', 'গ্যালারি থেকে ছবি আনতে সমস্যা হয়েছে। আবার চেষ্টা করুন।');
    } finally {
      setPicking(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <AppText variant="display" color={colors.forest}>
            গাছপালা
          </AppText>
          <AppText variant="caption">ছবি তুলুন, গাছ চিনুন, যত্ন নিন।</AppText>
        </View>

        {!hasKey ? (
          <Pressable style={styles.warning} onPress={() => router.navigate('/care')} accessibilityRole="button">
            <Ionicons name="key-outline" size={20} color={colors.terracotta} />
            <AppText variant="body" style={styles.flex}>
              DeepSeek API কী যোগ করা হয়নি। যোগ করতে এখানে ট্যাপ করুন।
            </AppText>
            <Ionicons name="chevron-forward" size={18} color={colors.terracotta} />
          </Pressable>
        ) : null}

        <Pressable
          style={({ pressed }) => [styles.viewfinder, pressed && { opacity: 0.92 }]}
          onPress={openCamera}
          accessibilityRole="button"
          accessibilityLabel="ক্যামেরা খুলুন"
        >
          <View style={[styles.corner, styles.tl]} />
          <View style={[styles.corner, styles.tr]} />
          <View style={[styles.corner, styles.bl]} />
          <View style={[styles.corner, styles.br]} />
          <View style={styles.leafCircle}>
            <Ionicons name="leaf" size={56} color={colors.cream} />
          </View>
          <AppText variant="heading" color={colors.cream} align="center">
            গাছের ছবি তুলে চিনে নিন
          </AppText>
          <AppText variant="caption" color={colors.onForestMuted} align="center">
            পাতা, ফুল বা পুরো গাছ — যেকোনো কিছুর ছবি দিন
          </AppText>
        </Pressable>

        <View style={styles.actions}>
          <Button label="ছবি তুলুন" icon="camera" size="lg" onPress={openCamera} />
          <Button
            label="গ্যালারি থেকে বাছুন"
            icon="images"
            size="lg"
            variant="secondary"
            loading={picking}
            onPress={pickFromGallery}
          />
        </View>

        <View style={styles.tipsCard}>
          <View style={styles.tipsHeader}>
            <Ionicons name="bulb" size={20} color={colors.amber} />
            <AppText variant="heading">ভালো ছবি তোলার টিপস</AppText>
          </View>
          {TIPS.map((tip) => (
            <View key={tip.text} style={styles.tipRow}>
              <Ionicons name={tip.icon} size={18} color={colors.leaf} style={styles.tipIcon} />
              <AppText variant="body" style={styles.flex}>
                {tip.text}
              </AppText>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const CORNER = 28;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.cream },
  content: { padding: spacing.xl, paddingBottom: spacing.x4l, gap: spacing.xl },
  header: { gap: 0 },
  flex: { flex: 1 },
  warning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.terracottaSoft,
    borderRadius: radius.md,
    padding: spacing.lg,
  },
  viewfinder: {
    backgroundColor: colors.forest,
    borderRadius: radius.lg,
    aspectRatio: 1.05,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
    gap: spacing.sm,
    ...shadow,
  },
  leafCircle: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: colors.leaf,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  corner: { position: 'absolute', width: CORNER, height: CORNER, borderColor: colors.leafPale },
  tl: { top: 18, left: 18, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 10 },
  tr: { top: 18, right: 18, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 10 },
  bl: { bottom: 18, left: 18, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 10 },
  br: { bottom: 18, right: 18, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 10 },
  actions: { gap: spacing.md },
  tipsCard: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.xl, gap: spacing.md, ...shadow },
  tipsHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  tipRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  tipIcon: { marginTop: spacing.xs },
});
