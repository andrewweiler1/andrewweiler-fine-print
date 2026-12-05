import { Tabs } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ComponentProps } from 'react';
import { useClientOnlyValue } from '@/components/useClientOnlyValue';
import { useTheme } from '@/lib/theme';

type Tint = ComponentProps<typeof SymbolView>['tintColor'];
const icon = (name: SymbolViewProps['name']) => ({ color }: { color: unknown }) => <SymbolView name={name} tintColor={color as Tint} size={26} />;

export default function TabLayout() {
  const { c } = useTheme();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: c.red,
        headerShown: useClientOnlyValue(false, true),
        headerStyle: { backgroundColor: c.bg },
        headerTintColor: c.ink,
        tabBarStyle: { backgroundColor: c.bg, borderTopColor: c.rule },
      }}>
      <Tabs.Screen name="index" options={{ title: 'To do', tabBarIcon: icon({ ios: 'checklist', android: 'checklist', web: 'checklist' }) }} />
      <Tabs.Screen name="add" options={{ title: 'Add', tabBarIcon: icon({ ios: 'plus.circle', android: 'add_circle', web: 'add_circle' }) }} />
      <Tabs.Screen name="ledger" options={{ title: 'Ledger', tabBarIcon: icon({ ios: 'list.bullet.rectangle', android: 'list', web: 'list' }) }} />
      <Tabs.Screen name="settings" options={{ title: 'Setup', tabBarIcon: icon({ ios: 'gearshape', android: 'settings', web: 'settings' }) }} />
    </Tabs>
  );
}
