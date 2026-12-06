import * as Haptics from 'expo-haptics';
import { useCallback, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Alert } from 'react-native';

import { getPlant, logWatering } from '@/services/db';
import { rescheduleReminder } from '@/services/notifications';
import type { SavedPlant } from '@/types/plant';
import { withWateredNow } from '@/utils/careState';

/**
 * এক ট্যাপে "পানি দিয়েছি"।
 * স্ক্রিনের তালিকা সাথে সাথে হালনাগাদ হয় (lastWateredAt = আজ), তাই
 * গণনা, আজকের কাজ ও আসন্ন পরিচর্যা একই মুহূর্তে বদলে যায়। ডাটাবেসে লেখা
 * ব্যর্থ হলে ডাটাবেস থেকে আবার পড়ে আসল অবস্থা দেখানো হয়।
 */
export function useMarkWatered(
  setPlants: Dispatch<SetStateAction<SavedPlant[] | null>>,
  reload: () => Promise<void>,
) {
  const [busyId, setBusyId] = useState<number | null>(null);
  const inFlight = useRef(false);

  const markWatered = useCallback(
    async (plantId: number) => {
      if (inFlight.current) return;
      inFlight.current = true;
      setBusyId(plantId);
      const now = Date.now();
      setPlants((current) => (current ? withWateredNow(current, plantId, now) : current));
      try {
        await logWatering(plantId, now);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        const updated = await getPlant(plantId);
        if (updated) {
          await rescheduleReminder(updated).catch(() => {});
          // অনুমতি না থাকলে রিমাইন্ডার বন্ধ হয়ে যায়; সেটাও গণনায় দেখাতে আবার পড়া হয়
          const refreshed = await getPlant(plantId);
          if (refreshed) setPlants((current) => current?.map((p) => (p.id === plantId ? refreshed : p)) ?? current);
        }
      } catch {
        await reload().catch(() => {});
        Alert.alert('সংরক্ষণ করা যায়নি', 'পানি দেওয়ার তথ্য সংরক্ষণ করা সম্ভব হয়নি। আবার চেষ্টা করুন।');
      } finally {
        inFlight.current = false;
        setBusyId(null);
      }
    },
    [reload, setPlants],
  );

  return { markWatered, busyId };
}
