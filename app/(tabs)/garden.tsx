import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { EmptyState } from '@/components/EmptyState';
import { PlantCard } from '@/components/PlantCard';
import { colors, spacing } from '@/constants/theme';
import { getAllPlants } from '@/services/db';
import type { SavedPlant } from '@/types/plant';
import { toBanglaNumber } from '@/utils/banglaNumbers';
import { daysUntilWatering } from '@/utils/plantStatus';

export default function GardenScreen() {
  const [plants, setPlants] = useState<SavedPlant[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setPlants(await getAllPlants());
    } catch {
      setPlants([]);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const dueCount = plants?.filter((p) => daysUntilWatering(p) <= 0).length ?? 0;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <AppText variant="title" color={colors.forest}>
          আমার বাগান
        </AppText>
        {plants && plants.length > 0 ? (
          <AppText variant="caption">
            মোট {toBanglaNumber(plants.length)}টি গাছ
            {dueCount > 0 ? ` • ${toBanglaNumber(dueCount)}টিতে আজ পানি দিতে হবে` : ' • সবাই ভালো আছে 🌿'}
          </AppText>
        ) : null}
      </View>

      {plants === null ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.forest} />
        </View>
      ) : (
        <FlatList
          data={plants}
          keyExtractor={(p) => String(p.id)}
          numColumns={2}
          columnWrapperStyle={plants.length > 0 ? styles.row : undefined}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.forest} />}
          renderItem={({ item, index }) => (
            <View style={[styles.cell, plants.length % 2 === 1 && index === plants.length - 1 && styles.lastOdd]}>
              <PlantCard
                plant={item}
                onPress={() => router.push({ pathname: '/plant/[id]', params: { id: String(item.id) } })}
              />
            </View>
          )}
          ListEmptyComponent={
            <EmptyState
              icon="leaf-outline"
              title="আপনার বাগান এখনো খালি"
              message="একটি গাছের ছবি তুলে শনাক্ত করুন, তারপর এখানে যোগ করে যত্নের হিসাব রাখুন।"
              actionLabel="প্রথম গাছ যোগ করুন"
              onAction={() => router.navigate('/')}
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.cream },
  header: { paddingHorizontal: spacing.xl, paddingTop: spacing.md, paddingBottom: spacing.sm },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { padding: spacing.lg, paddingBottom: spacing.xxxl, flexGrow: 1 },
  row: { gap: spacing.lg },
  cell: { flex: 1, marginBottom: spacing.lg },
  lastOdd: { maxWidth: '50%', paddingRight: spacing.sm },
});
