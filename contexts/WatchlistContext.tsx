import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { useAuth } from './AuthContext';
import { supabase } from '../lib/supabase';
import { syncFridayWatchlistReminder } from '../lib/notifications';

export interface WatchlistItem {
  place_id: string;
  name: string;
  city?: string;
  address?: string;
  photoUrl?: string | null;
  rating?: number;
  priceLevel?: number;
  savedAt: string;
}

interface WatchlistContextType {
  items: WatchlistItem[];
  loading: boolean;
  isSaved: (placeId?: string | null) => boolean;
  toggleSave: (item: Omit<WatchlistItem, 'savedAt'>) => Promise<boolean>;
  removeItem: (placeId?: string | null) => Promise<void>;
}

const WatchlistContext = createContext<WatchlistContextType | undefined>(undefined);

const STORAGE_KEY_PREFIX = '@miamboxd_watchlist_v1_';

function mapRowToItem(row: any): WatchlistItem {
  return {
    place_id: row.place_id,
    name: row.name,
    city: row.city || undefined,
    address: row.address || undefined,
    photoUrl: row.photo_url || null,
    rating: row.rating != null ? Number(row.rating) : undefined,
    priceLevel: row.price_level != null ? Number(row.price_level) : undefined,
    savedAt: row.created_at || new Date().toISOString(),
  };
}

export function WatchlistProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [items, setItems] = useState<WatchlistItem[]>([]);
  const [loading, setLoading] = useState(true);

  const storageKey = `${STORAGE_KEY_PREFIX}${user?.id || 'guest'}`;

  useEffect(() => {
    let active = true;
    (async () => {
      let localItems: WatchlistItem[] = [];
      try {
        const raw = await AsyncStorage.getItem(storageKey);
        localItems = raw ? JSON.parse(raw) : [];
        if (active) {
          setItems(localItems);
        }
      } catch (err) {
        console.error('[Watchlist] Failed to load local cache:', err);
      }

      // Sync with Supabase if logged in
      if (user?.id) {
        try {
          const { data: remoteRows, error } = await supabase
            .from('watchlist')
            .select('place_id, name, city, address, photo_url, rating, price_level, created_at')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false });

          if (!error && Array.isArray(remoteRows)) {
            const remoteItems = remoteRows.map(mapRowToItem);
            const remoteIds = new Set(remoteItems.map((r) => r.place_id));

            // Push any local-only items up to Supabase so nothing is lost
            const localOnly = localItems.filter((l) => !remoteIds.has(l.place_id));
            if (localOnly.length > 0) {
              await supabase.from('watchlist').upsert(
                localOnly.map((l) => ({
                  user_id: user.id,
                  place_id: l.place_id,
                  name: l.name,
                  city: l.city || null,
                  address: l.address || null,
                  photo_url: l.photoUrl || null,
                  rating: l.rating ?? null,
                  price_level: l.priceLevel ?? 2,
                })),
                { onConflict: 'user_id,place_id' }
              );
            }

            const merged = [...localOnly, ...remoteItems];
            if (active) {
              setItems(merged);
              await AsyncStorage.setItem(storageKey, JSON.stringify(merged));
            }
          }
        } catch (err) {
          console.warn('[Watchlist] Supabase sync skipped:', err);
        }
      }

      if (active) setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [storageKey, user?.id]);

  useEffect(() => {
    if (!loading) {
      syncFridayWatchlistReminder(items.length).catch(() => {});
    }
  }, [items.length, loading]);

  const persistLocal = useCallback(
    async (next: WatchlistItem[]) => {
      setItems(next);
      try {
        await AsyncStorage.setItem(storageKey, JSON.stringify(next));
      } catch (err) {
        console.error('[Watchlist] Failed to save local cache:', err);
      }
    },
    [storageKey]
  );

  const isSaved = useCallback(
    (placeId?: string | null) => {
      if (!placeId) return false;
      return items.some((i) => i.place_id === placeId);
    },
    [items]
  );

  const toggleSave = useCallback(
    async (item: Omit<WatchlistItem, 'savedAt'>): Promise<boolean> => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const exists = items.some((i) => i.place_id === item.place_id);

      if (exists) {
        await persistLocal(items.filter((i) => i.place_id !== item.place_id));
        if (user?.id) {
          supabase
            .from('watchlist')
            .delete()
            .match({ user_id: user.id, place_id: item.place_id })
            .then(({ error }) => {
              if (error) console.warn('[Watchlist] Remote delete error:', error.message);
            });
        }
        return false;
      }

      const newItem: WatchlistItem = { ...item, savedAt: new Date().toISOString() };
      await persistLocal([newItem, ...items]);

      if (user?.id) {
        supabase
          .from('watchlist')
          .upsert(
            {
              user_id: user.id,
              place_id: item.place_id,
              name: item.name,
              city: item.city || null,
              address: item.address || null,
              photo_url: item.photoUrl || null,
              rating: item.rating ?? null,
              price_level: item.priceLevel ?? 2,
            },
            { onConflict: 'user_id,place_id' }
          )
          .then(({ error }) => {
            if (error) console.warn('[Watchlist] Remote upsert error:', error.message);
          });
      }
      return true;
    },
    [items, persistLocal, user?.id]
  );

  const removeItem = useCallback(
    async (placeId?: string | null) => {
      if (!placeId) return;
      if (!items.some((i) => i.place_id === placeId)) return;
      await persistLocal(items.filter((i) => i.place_id !== placeId));

      if (user?.id) {
        supabase
          .from('watchlist')
          .delete()
          .match({ user_id: user.id, place_id: placeId })
          .then(({ error }) => {
            if (error) console.warn('[Watchlist] Remote delete error:', error.message);
          });
      }
    },
    [items, persistLocal, user?.id]
  );

  return (
    <WatchlistContext.Provider value={{ items, loading, isSaved, toggleSave, removeItem }}>
      {children}
    </WatchlistContext.Provider>
  );
}

export function useWatchlist() {
  const ctx = useContext(WatchlistContext);
  if (!ctx) {
    throw new Error('useWatchlist must be used within a WatchlistProvider');
  }
  return ctx;
}
