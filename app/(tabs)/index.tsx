import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { colors, radius, shadow, spacing } from '@/constants/theme';
import { resolveApiKey } from '@/services/apiKey';
import { SERVER_AVAILABLE } from '@/services/plantIdentifier';

/** এক লাইনের ছোট চেকলিস্ট। */
const TIPS = [
  'দিনের আলোতে তুলুন, কড়া রোদে নয়',
  'পাতা বা ফুল ফ্রেমের মাঝখানে রাখুন',
  'ক্যামেরা স্থির রাখুন',
  'ফুল বা ফল থাকলে ছবিতে রাখুন',
];

export default function IdentifyScreen() {
  const [hasKey, setHasKey] = useState(true);
  const [picking, setPicking] = useState(false);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  // একসাথে একটিই ক্যামেরা প্রিভিউ চলতে পারে, তাই ট্যাব দেখা না গেলে প্রিভিউ সরিয়ে ফেলা হয়
  const [focused, setFocused] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraFailed, setCameraFailed] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const cameraRef = useRef<CameraView>(null);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      resolveApiKey()
        .then(({ key }) => setHasKey(!!key || SERVER_AVAILABLE))
        .catch(() => setHasKey(SERVER_AVAILABLE));
      return () => {
        setFocused(false);
        setCameraReady(false);
      };
    }, []),
  );

  const livePreview = !!cameraPermission?.granted && focused && !cameraFailed;

  const leaveTab = () => {
    setFocused(false);
    setCameraReady(false);
  };

  const openFullCamera = () => {
    leaveTab();
    router.push('/camera');
  };

  /** প্রিভিউ চালু থাকলে এখান থেকেই ছবি; নইলে পূর্ণ পর্দার ক্যামেরা। */
  const takePhoto = async () => {
    if (!livePreview || !cameraReady || !cameraRef.current) {
      openFullCamera();
      return;
    }
    if (capturing) return;
    setCapturing(true);
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.85 });
      if (!photo?.uri) throw new Error('NO_PHOTO');
      leaveTab();
      router.push({
        pathname: '/result',
        params: { uri: photo.uri, w: String(photo.width), h: String(photo.height) },
      });
    } catch {
      Alert.alert('ছবি তোলা যায়নি', 'ক্যামেরা থেকে ছবি নিতে সমস্যা হয়েছে। আবার চেষ্টা করুন।');
    } finally {
      setCapturing(false);
    }
  };

  const onEnableCamera = async () => {
    if (cameraPermission && !cameraPermission.granted && !cameraPermission.canAskAgain) {
      Linking.openSettings();
      return;
    }
    await requestCameraPermission();
  };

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
      leaveTab();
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
          <Pressable
            style={styles.warning}
            onPress={() => router.navigate({ pathname: '/care', params: { advanced: '1' } })}
            accessibilityRole="button"
          >
            <Ionicons name="key-outline" size={20} color={colors.terracotta} />
            <AppText variant="body" style={styles.flex}>
              DeepSeek API কী যোগ করা হয়নি। যোগ করতে এখানে ট্যাপ করুন।
            </AppText>
            <Ionicons name="chevron-forward" size={18} color={colors.terracotta} />
          </Pressable>
        ) : null}

        <View style={styles.viewfinder}>
          {livePreview ? (
            <CameraView
              ref={cameraRef}
              style={StyleSheet.absoluteFill}
              facing="back"
              onCameraReady={() => setCameraReady(true)}
              onMountError={() => setCameraFailed(true)}
              accessibilityLabel="ক্যামেরার লাইভ প্রিভিউ"
            />
          ) : (
            <View style={styles.placeholder}>
              <View style={styles.leafCircle}>
                <Ionicons name="leaf" size={48} color={colors.cream} />
              </View>
              {cameraPermission && !cameraPermission.granted ? (
                <Pressable
                  onPress={onEnableCamera}
                  style={({ pressed }) => [styles.enableCamera, pressed && { opacity: 0.85 }]}
                  accessibilityRole="button"
                >
                  <Ionicons name="camera-outline" size={18} color={colors.forest} />
                  <AppText variant="label" color={colors.forest} style={styles.enableLabel}>
                    {cameraPermission.canAskAgain ? 'ক্যামেরা চালু করুন' : 'সেটিংসে ক্যামেরার অনুমতি দিন'}
                  </AppText>
                </Pressable>
              ) : null}
            </View>
          )}
          {livePreview && !cameraReady ? (
            <View style={styles.cameraLoading} pointerEvents="none">
              <ActivityIndicator color={colors.cream} />
            </View>
          ) : null}
          <View pointerEvents="none" style={[styles.corner, styles.tl]} />
          <View pointerEvents="none" style={[styles.corner, styles.tr]} />
          <View pointerEvents="none" style={[styles.corner, styles.bl]} />
          <View pointerEvents="none" style={[styles.corner, styles.br]} />
          {livePreview ? (
            <Pressable
              onPress={openFullCamera}
              style={styles.expandBtn}
              accessibilityRole="button"
              accessibilityLabel="পূর্ণ পর্দায় ক্যামেরা খুলুন"
              hitSlop={8}
            >
              <Ionicons name="expand" size={18} color={colors.white} />
            </Pressable>
          ) : null}
        </View>

        {/* সহায়ক লেখা প্রিভিউর বাইরে, যাতে ছবি ঢেকে না যায় */}
        <View style={styles.prompt}>
          <AppText variant="heading" align="center">
            গাছের ছবি তুলে চিনে নিন
          </AppText>
          <AppText variant="caption" align="center">
            পাতা, ফুল বা পুরো গাছ — যেকোনো কিছুর ছবি দিন
          </AppText>
        </View>

        <View style={styles.actions}>
          <Button
            label="ছবি তুলুন"
            icon="camera"
            size="lg"
            loading={capturing}
            onPress={takePhoto}
            accessibilityHint={livePreview ? 'প্রিভিউ থেকে সরাসরি ছবি তোলে' : 'ক্যামেরা খোলে'}
          />
          <Button
            label="গ্যালারি থেকে বাছুন"
            icon="images-outline"
            variant="secondary"
            loading={picking}
            onPress={pickFromGallery}
          />
        </View>

        <View style={styles.tipsCard}>
          <View style={styles.tipsHeader}>
            <Ionicons name="bulb" size={20} color={colors.amber} />
            <AppText variant="heading" accessibilityRole="header">
              ভালো ছবি তোলার টিপস
            </AppText>
          </View>
          {TIPS.map((tip) => (
            <View key={tip} style={styles.tipRow}>
              <Ionicons name="checkmark-circle" size={20} color={colors.leaf} />
              <AppText variant="bodyStrong" color={colors.text} numberOfLines={1} style={styles.flex}>
                {tip}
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
    aspectRatio: 1,
    overflow: 'hidden',
    ...shadow,
  },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, padding: spacing.xxl },
  leafCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.leaf,
    alignItems: 'center',
    justifyContent: 'center',
  },
  enableCamera: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.cream,
  },
  enableLabel: { fontSize: 14 },
  cameraLoading: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  expandBtn: {
    position: 'absolute',
    bottom: 18,
    alignSelf: 'center',
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prompt: { gap: spacing.xxs, marginTop: -spacing.sm },
  corner: { position: 'absolute', width: CORNER, height: CORNER, borderColor: colors.leafPale },
  tl: { top: 18, left: 18, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 10 },
  tr: { top: 18, right: 18, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 10 },
  bl: { bottom: 18, left: 18, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 10 },
  br: { bottom: 18, right: 18, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 10 },
  actions: { gap: spacing.md },
  tipsCard: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.xl, gap: spacing.md, ...shadow },
  tipsHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  tipRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
});
