import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import 'react-native-reanimated';
import { Login } from '@/components/Login';
import { useColorScheme } from '@/components/useColorScheme';
import { useSession } from '@/lib/data';
import { supabase } from '@/lib/supabase';

export { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { session, ready } = useSession();
  const scheme = useColorScheme();

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  // Keep the server's idea of "today" and event times in the user's own time zone.
  useEffect(() => {
    if (!session) return;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz) supabase.from('profiles').update({ timezone: tz }).eq('id', session.user.id).then(() => {});
  }, [session]);

  if (!ready) return null;
  return (
    <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
      {session ? (
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        </Stack>
      ) : (
        <Login />
      )}
    </ThemeProvider>
  );
}
