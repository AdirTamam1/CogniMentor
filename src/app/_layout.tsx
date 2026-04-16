import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';
import { AppSessionProvider } from '../router/state/AppSessionContext';

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    'AlefMultiGndr-Regular': require('../assets/fonts/AlefMultiGndr-Regular.ttf'),
  });

  if (!fontsLoaded) {
    return null;
  }

  return (
    <>
      <AppSessionProvider>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(researcher)" />
          <Stack.Screen name="(participant)" />
        </Stack>
      </AppSessionProvider>
      <StatusBar style="auto" />
    </>
  );
}
