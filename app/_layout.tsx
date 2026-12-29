import { FontAwesome } from '@expo/vector-icons';
import { useFonts } from 'expo-font';
import { DMSerifDisplay_400Regular } from '@expo-google-fonts/dm-serif-display';
import { 
  HankenGrotesk_400Regular, 
  HankenGrotesk_500Medium, 
  HankenGrotesk_600SemiBold, 
  HankenGrotesk_700Bold 
} from '@expo-google-fonts/hanken-grotesk';
import { BricolageGrotesque_500Medium, BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque';
import { Caveat_600SemiBold, Caveat_700Bold } from '@expo-google-fonts/caveat';
import { WorkSans_400Regular, WorkSans_500Medium, WorkSans_600SemiBold, WorkSans_700Bold } from '@expo-google-fonts/work-sans';
import { IBMPlexMono_600SemiBold, IBMPlexMono_700Bold } from '@expo-google-fonts/ibm-plex-mono';
import { Stack, router } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { AuthProvider } from '../contexts/AuthContext';
import { AlertProvider } from '../contexts/AlertContext';
import { WatchlistProvider } from '../contexts/WatchlistContext';
import { OnboardingModal } from '../components/OnboardingModal';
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
    BricolageGrotesque_500Medium,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
    Caveat_600SemiBold,
    Caveat_700Bold,
    WorkSans_400Regular,
    WorkSans_500Medium,
    WorkSans_600SemiBold,
    WorkSans_700Bold,
    IBMPlexMono_600SemiBold,
    IBMPlexMono_700Bold,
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

  useEffect(() => {
    try {
      const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
        const route = response.notification.request.content.data?.route;
        if (typeof route === 'string' && route.startsWith('/')) {
          router.push(route as any);
        }
      });
      return () => subscription.remove();
    } catch (e) {
      console.warn('[Notifications] Listener unavailable:', e);
    }
  }, []);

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
          <WatchlistProvider>
            <AlertProvider>
              <OnboardingModal />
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
              <Stack.Screen name="complete-profile" options={{ headerShown: false }} />
              <Stack.Screen name="forgot-password" options={{ headerShown: false }} />
              <Stack.Screen name="reset-password" options={{ headerShown: false }} />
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
          </WatchlistProvider>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
