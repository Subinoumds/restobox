import { FontAwesome } from '@expo/vector-icons';
import { useFonts } from 'expo-font';
import { DMSerifDisplay_400Regular } from '@expo-google-fonts/dm-serif-display';
import { 
  HankenGrotesk_400Regular, 
  HankenGrotesk_500Medium, 
  HankenGrotesk_600SemiBold, 
  HankenGrotesk_700Bold 
} from '@expo-google-fonts/hanken-grotesk';
import {
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold
} from '@expo-google-fonts/outfit';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { AuthProvider } from '../contexts/AuthContext';
import { AlertProvider } from '../contexts/AlertContext';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Colors } from '../constants/Colors';
import { View, LogBox } from 'react-native';

LogBox.ignoreLogs(['VirtualizedLists should never be nested']);

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  // Ensure that reloading on `/modal` keeps a back button present.
  initialRouteName: '(tabs)',
};

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    DMSerifDisplay: DMSerifDisplay_400Regular,
    HankenGrotesk: HankenGrotesk_400Regular,
    'HankenGrotesk-Medium': HankenGrotesk_500Medium,
    'HankenGrotesk-SemiBold': HankenGrotesk_600SemiBold,
    'HankenGrotesk-Bold': HankenGrotesk_700Bold,
    Outfit: Outfit_400Regular,
    'Outfit-Medium': Outfit_500Medium,
    'Outfit-SemiBold': Outfit_600SemiBold,
    'Outfit-Bold': Outfit_700Bold,
    ...FontAwesome.font,
  });

  // Expo Router uses Error Boundaries to catch errors in the navigation tree.
  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded) {
    return <View style={{ flex: 1, backgroundColor: Colors.surfaceCream }} />;
  }

  return <RootLayoutNav />;
}

function RootLayoutNav() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <AlertProvider>
            <Stack
              screenOptions={{
                headerStyle: { backgroundColor: Colors.surfaceCream },
                headerTintColor: Colors.primary,
                headerTitleAlign: 'center',
                headerTitleStyle: {
                  fontFamily: 'DMSerifDisplay',
                  fontSize: 24,
                },
                headerBackTitle: 'Retour',
              }}
            >
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="(auth)" options={{ headerShown: false }} />
              <Stack.Screen name="restaurant/[id]" options={{ headerShown: false }} />
              <Stack.Screen 
                name="log-visit" 
                options={{ 
                  title: 'Nouvelle Visite',
                  headerShown: true,
                }} 
              />
              <Stack.Screen 
                name="hall-of-fame" 
                options={{ 
                  title: 'Hall of Fame',
                }} 
              />
              <Stack.Screen 
                name="admin/moderation" 
                options={{ 
                  title: 'Modération',
                }} 
              />
              <Stack.Screen 
                name="user/[id]" 
                options={{ 
                  title: 'Profil',
                  headerBackTitle: 'Retour',
                  headerShown: true,
                }} 
              />
            </Stack>
          </AlertProvider>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
