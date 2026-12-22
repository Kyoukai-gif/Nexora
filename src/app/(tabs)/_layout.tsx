import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Tabs } from 'expo-router';
import { BookOpen, Route, BarChart3, User } from 'lucide-react-native';
import { typography, useTheme } from '@/theme';

export default function TabsLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textTertiary,
        tabBarLabelStyle: { ...typography.caption, fontWeight: '600' },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 84,
          paddingTop: 8,
          paddingBottom: 8,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Mes parcours',
          tabBarIcon: ({ color, focused }) => <TabIcon icon="paths" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen name="paths" options={{ href: null }} />
      <Tabs.Screen
        name="courses"
        options={{
          title: 'Mes matières',
          tabBarIcon: ({ color, focused }) => <TabIcon icon="subjects" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="stats"
        options={{
          title: 'Mes statistiques',
          tabBarIcon: ({ color, focused }) => <TabIcon icon="stats" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: 'Mon compte',
          tabBarIcon: ({ color, focused }) => <TabIcon icon="account" color={color} focused={focused} />,
        }}
      />
    </Tabs>
  );
}

function TabIcon({ icon, color, focused }: { icon: 'paths' | 'subjects' | 'stats' | 'account'; color: string; focused: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={styles.iconWrap}>
      {icon === 'paths' ? <Route size={22} color={color} /> : null}
      {icon === 'subjects' ? <BookOpen size={22} color={color} /> : null}
      {icon === 'stats' ? <BarChart3 size={22} color={color} /> : null}
      {icon === 'account' ? <User size={22} color={color} /> : null}
      {focused ? <View style={[styles.indicator, { backgroundColor: colors.primarySoft }]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  iconWrap: { alignItems: 'center', justifyContent: 'center', minWidth: 32, minHeight: 28 },
  indicator: { position: 'absolute', bottom: -3, width: 18, height: 3, borderRadius: 2 },
});
