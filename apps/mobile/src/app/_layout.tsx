import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';

import { DailyLogProvider } from '@/features/daily-log/daily-log-provider';
import { useColorScheme } from '@/hooks/use-color-scheme';

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <DailyLogProvider>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="settings" options={{ presentation: 'modal' }} />
          <Stack.Screen name="food/[id]" options={{ presentation: 'modal' }} />
          <Stack.Screen name="playlist/[id]" options={{ presentation: 'modal' }} />
        </Stack>
      </DailyLogProvider>
    </ThemeProvider>
  );
}
