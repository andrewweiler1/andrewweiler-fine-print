import { Link, Stack } from 'expo-router';
import { View } from 'react-native';
import { P } from '@/components/ui';
import { useTheme } from '@/lib/theme';

export default function NotFoundScreen() {
  const { c } = useTheme();
  return (
    <>
      <Stack.Screen options={{ title: 'Not found' }} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: c.bg }}>
        <P>This screen doesn't exist.</P>
        <Link href="/" style={{ marginTop: 16, color: c.slate, fontSize: 16 }}>Go to your list</Link>
      </View>
    </>
  );
}
