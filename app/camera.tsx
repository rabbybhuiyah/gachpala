import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions, type CameraType } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { colors, spacing } from '@/constants/theme';

export default function CameraScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [facing, setFacing] = useState<CameraType>('back');
  const [ready, setReady] = useState(false);
  const [capturing, setCapturing] = useState(false);

  if (!permission) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.forest} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.permissionWrap}>
        <View style={styles.permIcon}>
          <Ionicons name="camera" size={44} color={colors.forest} />
        </View>
        <AppText variant="title" align="center">
          ক্যামেরার অনুমতি প্রয়োজন
        </AppText>
        <AppText variant="body" align="center" color={colors.muted}>
          গাছের ছবি তুলে শনাক্ত করার জন্য ক্যামেরা ব্যবহারের অনুমতি দিন।
        </AppText>
        <View style={styles.permActions}>
          {permission.canAskAgain ? (
            <Button label="অনুমতি দিন" icon="checkmark-circle" onPress={requestPermission} />
          ) : (
            <Button label="সেটিংস খুলুন" icon="settings" onPress={() => Linking.openSettings()} />
          )}
          <Button label="ফিরে যান" variant="ghost" onPress={() => router.back()} />
        </View>
      </SafeAreaView>
    );
  }

  const takePhoto = async () => {
    if (!cameraRef.current || capturing || !ready) return;
    setCapturing(true);
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.85 });
      if (!photo?.uri) throw new Error('NO_PHOTO');
      router.replace({
        pathname: '/result',
        params: { uri: photo.uri, w: String(photo.width), h: String(photo.height) },
      });
    } catch {
      Alert.alert('ছবি তোলা যায়নি', 'ক্যামেরা থেকে ছবি নিতে সমস্যা হয়েছে। আবার চেষ্টা করুন।');
    } finally {
      setCapturing(false);
    }
  };

  return (
    <View style={styles.container}>
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing={facing}
        onCameraReady={() => setReady(true)}
        onMountError={() =>
          Alert.alert('ক্যামেরা চালু হয়নি', 'ক্যামেরা চালু করা সম্ভব হয়নি। গ্যালারি থেকে ছবি বাছাই করে দেখুন।', [
            { text: 'ঠিক আছে', onPress: () => router.back() },
          ])
        }
      />
      <SafeAreaView style={styles.overlay} edges={['top', 'bottom']}>
        <View style={styles.topBar}>
          <Pressable style={styles.roundBtn} onPress={() => router.back()} accessibilityLabel="বন্ধ করুন">
            <Ionicons name="close" size={26} color={colors.white} />
          </Pressable>
          <View style={styles.hint}>
            <AppText variant="label" color={colors.white}>
              পাতা বা ফুল ফ্রেমের মাঝে রাখুন
            </AppText>
          </View>
          <Pressable
            style={styles.roundBtn}
            onPress={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))}
            accessibilityLabel="ক্যামেরা ঘোরান"
          >
            <Ionicons name="camera-reverse" size={24} color={colors.white} />
          </Pressable>
        </View>

        <View style={styles.frame} pointerEvents="none" />

        <View style={styles.bottomBar}>
          <Pressable
            onPress={takePhoto}
            disabled={!ready || capturing}
            style={({ pressed }) => [styles.shutter, pressed && { transform: [{ scale: 0.94 }] }]}
            accessibilityRole="button"
            accessibilityLabel="ছবি তুলুন"
          >
            {capturing ? <ActivityIndicator color={colors.forest} /> : <View style={styles.shutterInner} />}
          </Pressable>
          <AppText variant="label" color={colors.white}>
            {ready ? 'ছবি তুলতে ট্যাপ করুন' : 'ক্যামেরা চালু হচ্ছে...'}
          </AppText>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.black },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cream },
  permissionWrap: {
    flex: 1,
    backgroundColor: colors.cream,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxxl,
    gap: spacing.md,
  },
  permIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.leafSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  permActions: { alignSelf: 'stretch', gap: spacing.sm, marginTop: spacing.lg },
  overlay: { flex: 1, justifyContent: 'space-between' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.lg },
  roundBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: { backgroundColor: colors.scrim, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: 999 },
  frame: {
    alignSelf: 'center',
    width: '78%',
    aspectRatio: 1,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: colors.overlayLightStrong,
    borderStyle: 'dashed',
  },
  bottomBar: { alignItems: 'center', gap: spacing.md, paddingBottom: spacing.xxl },
  shutter: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 5,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.overlayLight,
  },
  shutterInner: { width: 58, height: 58, borderRadius: 29, backgroundColor: colors.white },
});
