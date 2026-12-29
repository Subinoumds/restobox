import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { isRunningInExpoGo } from 'expo';
import { Platform } from 'react-native';
import { supabase } from './supabase';

// Show notifications even when the app is in the foreground (guarded for Expo Go Android)
try {
  if (!(Platform.OS === 'android' && isRunningInExpoGo())) {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  }
} catch (e) {
  console.warn('[Notifications] Handler skipped:', e);
}

const EXPO_PUSH_ENDPOINT = 'https://exp.host/--/api/v2/push/send';
const WATCHLIST_REMINDER_TAG = 'watchlist-friday-reminder';

export async function registerForPushNotificationsAsync(userId?: string | null): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  if (Platform.OS === 'android' && isRunningInExpoGo()) return null;

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Miamboxd',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#D32F2F',
      });
    }

    if (!Device.isDevice) {
      // Push tokens only work on physical devices
      return null;
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      return null;
    }

    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ??
      Constants?.easConfig?.projectId;

    if (!projectId) {
      console.warn('[Notifications] Missing EAS projectId for Expo Push Token');
      return null;
    }

    const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });
    const token = tokenData.data;

    if (userId && token) {
      const { error } = await supabase
        .from('profiles')
        .update({ expo_push_token: token })
        .eq('id', userId);
      if (error) {
        // Column may not be migrated yet — fail silently so app never crashes
        console.warn('[Notifications] Could not save push token:', error.message);
      }
    }

    return token;
  } catch (err) {
    console.warn('[Notifications] Registration skipped:', err);
    return null;
  }
}

export interface PushPayload {
  to: string | string[];
  title: string;
  body: string;
  data?: Record<string, any>;
}

export async function sendExpoPushNotification({ to, title, body, data }: PushPayload): Promise<void> {
  const tokens = (Array.isArray(to) ? to : [to]).filter(
    (t) => typeof t === 'string' && t.startsWith('ExponentPushToken[')
  );
  if (tokens.length === 0) return;

  const messages = tokens.map((token) => ({
    to: token,
    sound: 'default',
    title,
    body,
    data: data || {},
  }));

  try {
    await fetch(EXPO_PUSH_ENDPOINT, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-Encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messages),
    });
  } catch (err) {
    console.warn('[Notifications] Push send error:', err);
  }
}

export async function notifyUserById(
  recipientUserId: string,
  title: string,
  body: string,
  data?: Record<string, any>,
  excludeUserId?: string | null
): Promise<void> {
  if (!recipientUserId || recipientUserId === excludeUserId) return;

  try {
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('expo_push_token')
      .eq('id', recipientUserId)
      .maybeSingle();

    if (error || !profile?.expo_push_token) return;

    await sendExpoPushNotification({
      to: profile.expo_push_token,
      title,
      body,
      data,
    });
  } catch (err) {
    console.warn('[Notifications] notifyUserById error:', err);
  }
}

export async function notifyFollowersOfValidatedVisit(params: {
  authorId: string;
  authorPseudo: string;
  restaurantName: string;
  city?: string | null;
  rating: number;
  googlePlaceId?: string | null;
  restaurantId: string;
}): Promise<void> {
  try {
    const { data: followers, error } = await supabase
      .from('follows')
      .select('follower_id')
      .eq('following_id', params.authorId);

    if (error || !followers?.length) return;

    const followerIds = followers.map((f: any) => f.follower_id);
    const { data: profiles } = await supabase
      .from('profiles')
      .select('expo_push_token')
      .in('id', followerIds)
      .not('expo_push_token', 'is', null);

    const tokens = (profiles || [])
      .map((p: any) => p.expo_push_token)
      .filter(Boolean);

    if (!tokens.length) return;

    const cityPart = params.city ? ` à ${params.city}` : '';
    await sendExpoPushNotification({
      to: tokens,
      title: `Nouvel avis de @${params.authorPseudo}`,
      body: `${params.restaurantName}${cityPart} — noté ${Number(params.rating).toFixed(1)}★`,
      data: {
        route: `/restaurant/${params.googlePlaceId || params.restaurantId}`,
      },
    });
  } catch (err) {
    console.warn('[Notifications] notifyFollowers error:', err);
  }
}

export async function syncFridayWatchlistReminder(watchlistCount: number): Promise<void> {
  if (Platform.OS === 'web') return;

  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const notif of scheduled) {
      if (notif.content?.data?.tag === WATCHLIST_REMINDER_TAG) {
        await Notifications.cancelScheduledNotificationAsync(notif.identifier);
      }
    }

    if (watchlistCount <= 0) return;

    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Pas d\'idée pour ce soir ? 🍽️',
        body:
          watchlistCount === 1
            ? 'Tu as 1 resto qui t\'attend dans ta liste « À tester » !'
            : `Tu as ${watchlistCount} restos qui t'attendent dans ta liste « À tester » !`,
        data: {
          tag: WATCHLIST_REMINDER_TAG,
          route: '/(tabs)/diary',
        },
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday: 6, // Friday (1 = Sunday ... 7 = Saturday)
        hour: 18,
        minute: 30,
      },
    });
  } catch (err) {
    console.warn('[Notifications] Reminder sync skipped:', err);
  }
}
