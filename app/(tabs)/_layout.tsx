import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router/js-tabs';
import type { ColorValue } from 'react-native';

import { colors, spacing, typography } from '@/constants/theme';

type IconName = keyof typeof Ionicons.glyphMap;

function tabIcon(active: IconName, inactive: IconName) {
  return function TabIcon({ focused, color, size }: { focused: boolean; color: ColorValue; size: number }) {
    return <Ionicons name={focused ? active : inactive} size={size} color={color as string} />;
  };
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.forest,
        tabBarInactiveTintColor: colors.tabInactive,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          height: 64,
          paddingTop: spacing.sm,
        },
        tabBarLabelStyle: { fontFamily: typography.label.fontFamily, fontSize: typography.label.fontSize },
        sceneStyle: { backgroundColor: colors.cream },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'শনাক্ত করুন', tabBarIcon: tabIcon('scan-circle', 'scan-circle-outline') }}
      />
      <Tabs.Screen name="garden" options={{ title: 'আমার বাগান', tabBarIcon: tabIcon('leaf', 'leaf-outline') }} />
      <Tabs.Screen
        name="care"
        options={{ title: 'যত্ন ও রিমাইন্ডার', tabBarIcon: tabIcon('water', 'water-outline') }}
      />
    </Tabs>
  );
}
