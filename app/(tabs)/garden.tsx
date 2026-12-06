import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { EmptyState } from '@/components/EmptyState';
import { AddPlantCard, PlantCard } from '@/components/PlantCard';
import { colors, radius, spacing } from '@/constants/theme';
import { useMarkWatered } from '@/hooks/useMarkWatered';
import { getAllPlants } from '@/services/db';
import type { SavedPlant } from '@/types/plant';
import { toBanglaNumber } from '@/utils/banglaNumbers';
import { buildCareState, type CareEntry } from '@/utils/careState';
import { todayLocal } from '@/utils/localDate';

type Filter = 'all' | 'today' | 'healthy';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'সব' },
  { key: 'today', label: 'আজকের কাজ' },
  { key: 'healthy', label: 'সুস্থ' },
];

/** কতটির কম গাছ থাকলে "নতুন গাছ যোগ করুন" ঘর দেখানো হয়। */
const SPARSE_GARDEN_MAX = 5;

type GridItem = { kind: 'plant'; entry: CareEntry } | { kind: 'add' };

function isFilter(value: unknown): value is Filter {
  return value === 'all' || value === 'today' || value === 'healthy';
}

export default function GardenScreen() {
  const params = useLocalSearchParams<{ filter?: string }>();
  const [plants, setPlants] = useState<SavedPlant[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [filter, setFilter] = useState<Filter>(isFilter(params.filter) ? params.filter : 'all');

  // যত্ন ট্যাবের পরিসংখ্যান থেকে নতুন ফিল্টার নিয়ে এলে সেটি বেছে নেওয়া
  const [lastParam, setLastParam] = useState(params.filter);
  if (params.filter !== lastParam) {
    setLastParam(params.filter);
    if (isFilter(params.filter)) setFilter(params.filter);
  }

  const load = useCallback(async () => {
    try {
      const all = await getAllPlants();
      setNow(Date.now());
      setPlants(all);
    } catch {
      setPlants([]);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const { markWatered, busyId } = useMarkWatered(setPlants, load);

  const care = useMemo(() => buildCareState(plants ?? [], todayLocal(now)), [plants, now]);

  const healthy = care.entries.filter((e) => e.diffDays > 0);
  const counts: Record<Filter, number> = {
    all: care.entries.length,
    today: care.todayTasks.length,
    healthy: healthy.length,
  };

  const visible = filter === 'today' ? care.todayTasks : filter === 'healthy' ? healthy : care.entries;
  const items: GridItem[] = visible.map((entry) => ({ kind: 'plant', entry }));
  if (filter === 'all' && care.entries.length > 0 && care.entries.length <= SPARSE_GARDEN_MAX) {
    items.push({ kind: 'add' });
  }

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const dueCount = care.todayTasks.length;
  const hasPlants = care.entries.length > 0;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <AppText variant="title" color={colors.forest}>
          আমার বাগান
        </AppText>
        {hasPlants ? (
          <AppText variant="caption">
            মোট {toBanglaNumber(care.entries.length)}টি গাছ
            {dueCount > 0 ? ` • ${toBanglaNumber(dueCount)}টিতে আজ পানি দিতে হবে` : ' • সবাই ভালো আছে 🌿'}
          </AppText>
        ) : null}
      </View>

      {hasPlants ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
          style={styles.chipsBar}
          accessibilityRole="tablist"
        >
          {FILTERS.map((f) => {
            const selected = filter === f.key;
            return (
              <Pressable
                key={f.key}
                onPress={() => setFilter(f.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                accessibilityLabel={`${f.label}, ${toBanglaNumber(counts[f.key])}টি গাছ`}
                style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && { opacity: 0.85 }]}
              >
                <AppText variant="label" color={selected ? colors.white : colors.forest} style={styles.chipLabel}>
                  {f.label}
                </AppText>
                <View style={[styles.chipCount, selected && styles.chipCountSelected]}>
                  <AppText variant="label" color={selected ? colors.forest : colors.muted}>
                    {toBanglaNumber(counts[f.key])}
                  </AppText>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {plants === null ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.forest} />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => (item.kind === 'plant' ? String(item.entry.id) : 'add')}
          numColumns={2}
          columnWrapperStyle={items.length > 0 ? styles.row : undefined}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.forest} />}
          renderItem={({ item, index }) => (
            <View style={[styles.cell, items.length % 2 === 1 && index === items.length - 1 && styles.lastOdd]}>
              {item.kind === 'plant' ? (
                <PlantCard
                  entry={item.entry}
                  onPress={() => router.push({ pathname: '/plant/[id]', params: { id: String(item.entry.id) } })}
                  onWater={() => markWatered(item.entry.id)}
                  watering={busyId === item.entry.id}
                  waterDisabled={busyId !== null && busyId !== item.entry.id}
                />
              ) : (
                <AddPlantCard onPress={() => router.navigate('/')} />
              )}
            </View>
          )}
          ListEmptyComponent={
            hasPlants ? (
              <EmptyState
                icon={filter === 'today' ? 'checkmark-circle-outline' : 'water-outline'}
                title={filter === 'today' ? 'আজ কোনো গাছে পানি দেওয়া বাকি নেই' : 'এই মুহূর্তে সুস্থ তালিকায় কোনো গাছ নেই'}
                message={
                  filter === 'today'
                    ? 'সব গাছ সময়মতো পানি পেয়েছে। পরের পরিচর্যা যত্ন ট্যাবে দেখুন।'
                    : 'আজকের কাজের গাছগুলোতে পানি দিলে সেগুলো এখানে চলে আসবে।'
                }
                actionLabel="সব গাছ দেখুন"
                onAction={() => setFilter('all')}
              />
            ) : (
              <EmptyState
                icon="leaf-outline"
                title="আপনার বাগান এখনো খালি"
                message="একটি গাছের ছবি তুলে শনাক্ত করুন, তারপর এখানে যোগ করে যত্নের হিসাব রাখুন।"
                actionLabel="প্রথম গাছ যোগ করুন"
                onAction={() => router.navigate('/')}
              />
            )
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
  chipsBar: { flexGrow: 0 },
  chips: { paddingHorizontal: spacing.xl, paddingVertical: spacing.xs, gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 40,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  chipSelected: { backgroundColor: colors.forest, borderColor: colors.forest },
  chipLabel: { fontSize: 13 },
  chipCount: {
    minWidth: 24,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.sand,
    alignItems: 'center',
  },
  chipCountSelected: { backgroundColor: colors.leafSoft },
  list: { padding: spacing.lg, paddingBottom: spacing.xxxl, flexGrow: 1 },
  row: { gap: spacing.lg },
  cell: { flex: 1, marginBottom: spacing.lg },
  lastOdd: { maxWidth: '50%', paddingRight: spacing.sm },
});
