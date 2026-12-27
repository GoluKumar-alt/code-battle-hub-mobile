import { Tabs } from 'expo-router';
import React from 'react';
import type { ColorValue } from 'react-native';

import { TabIcon, type TabIconName } from '@/components/TabIcon';
import { useAppTheme } from '@/theme/useAppTheme';

export default function TabsLayout() {
  const { colors, typography } = useAppTheme();

  const renderTabIcon =
    (name: TabIconName) =>
    ({ color, focused }: { color: ColorValue; focused: boolean }) => {
      const resolvedColor =
        typeof color === 'string' ? color : focused ? colors.primary : colors.textSubtle;
      return <TabIcon name={name} color={resolvedColor} focused={focused} />;
    };

  return (
    <Tabs
      screenOptions={{
        headerStyle: {
          backgroundColor: colors.surface,
        },
        headerTintColor: colors.text,
        headerTitleStyle: {
          ...typography.subtitle,
          color: colors.text,
        },
        headerShadowVisible: true,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSubtle,
        tabBarStyle: {
          backgroundColor: colors.tabBarBackground,
          borderTopColor: colors.tabBarBorder,
          borderTopWidth: 1,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Code Battle Hub',
          tabBarLabel: 'Home',
          tabBarIcon: renderTabIcon('home'),
        }}
      />
      <Tabs.Screen
        name="courses"
        options={{
          title: 'Courses',
          tabBarLabel: 'Courses',
          tabBarIcon: renderTabIcon('courses'),
        }}
      />
      <Tabs.Screen
        name="battle"
        options={{
          title: 'Battle Arena',
          tabBarLabel: 'Battle',
          tabBarIcon: renderTabIcon('battle'),
        }}
      />
      <Tabs.Screen
        name="community"
        options={{
          title: 'Community',
          tabBarLabel: 'Community',
          tabBarIcon: renderTabIcon('community'),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarLabel: 'Profile',
          tabBarIcon: renderTabIcon('profile'),
        }}
      />
    </Tabs>
  );
}
