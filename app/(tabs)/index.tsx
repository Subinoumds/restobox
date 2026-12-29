import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, RefreshControl, ActivityIndicator, TouchableOpacity, ScrollView } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Colors, ScrapbookColors, ScrapbookFonts, Spacing, BorderRadius } from '../../constants/Colors';
import { RestaurantCard } from '../../components/RestaurantCard';
import { ReviewCard } from '../../components/ReviewCard';
import { ReviewSkeleton } from '../../components/ReviewSkeleton';
import { MaterialIcons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import { useReviewAction } from '../../hooks/useReviewAction';
import { useFollows } from '../../hooks/useFollows';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { searchNearbyRestaurants, isFastFoodChain } from '../../lib/googlePlaces';
import { notifyUserById } from '../../lib/notifications';

export default function FeedScreen() {
  const { profile, session, blockedIds } = useAuth();
  const { showOptions } = useReviewAction();
  const { myFollowingIds } = useFollows();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [feedMode, setFeedMode] = useState<'all' | 'following'>('all');
  const [localGemsOnly, setLocalGemsOnly] = useState(true);
  const listRef = React.useRef<any>(null);
  const [headerHeight, setHeaderHeight] = useState(0);

  const handleModeChange = (mode: 'all' | 'following') => {
    if (mode === feedMode) return;
    setFeedMode(mode);
    // Scroll to the top of the feed part (just above the toggle)
    setTimeout(() => {
      listRef.current?.scrollToOffset({ 
        offset: Math.max(0, headerHeight - 60), 
        animated: true 
      });
    }, 50);
  };

  // Get user location
  useEffect(() => {
    (async () => {
      try {
        let { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          let location = await Location.getCurrentPositionAsync({});
          setUserLocation({ lat: location.coords.latitude, lng: location.coords.longitude });
        } else if (profile?.main_city) {
          const geocode = await Location.geocodeAsync(profile.main_city);
          if (geocode?.[0]) {
            setUserLocation({ lat: geocode[0].latitude, lng: geocode[0].longitude });
          }
        }
      } catch (e) {
        console.error('Location error:', e);
      }
    })();
  }, [profile?.main_city]);

  // Fetch 3 random nearby restaurants automatically on every refresh
  const { data: nearbyRestos, isLoading: loadingNearby } = useQuery({
    queryKey: ['nearby-restaurants', userLocation?.lat, userLocation?.lng, localGemsOnly],
    queryFn: async () => {
      let results: any[] = [];

      if (userLocation) {
        try {
          const nearbyData = await searchNearbyRestaurants(userLocation.lat, userLocation.lng, 20000, 20);
          if (nearbyData.length > 0) {
            const EXCLUDED_KEYWORDS = [
              'hotel',
              'hôtel',
              'resort',
              'hostel',
              'chambre d\'hôte',
              'chambres d\'hôtes',
              'gîte',
              'gite',
              'auberge',
            ];

            const candidates = nearbyData.filter((r) => {
              const hasRating = r.rating && r.rating >= 3.5;
              const nameLower = (r.name || '').toLowerCase();
              const hasExcludedKeyword = EXCLUDED_KEYWORDS.some((kw) => nameLower.includes(kw));
              const isChain = localGemsOnly && isFastFoodChain(r.name, r.primaryType);
              return hasRating && !hasExcludedKeyword && !isChain;
            });

            const fallbackFiltered = localGemsOnly
              ? nearbyData.filter((r) => !isFastFoodChain(r.name, r.primaryType))
              : nearbyData;
            const sourceList = candidates.length >= 3 ? candidates : (fallbackFiltered.length > 0 ? fallbackFiltered : nearbyData);

            // Randomly shuffle to display 3 random restaurants every time!
            const shuffled = [...sourceList].sort(() => Math.random() - 0.5).slice(0, 3);

            results = shuffled.map((r) => ({
              place_id: r.place_id,
              name: r.name,
              rating: r.rating,
              priceLevel: r.price_level || 2,
              photoUrl: r.photoUrl,
            }));
          }
        } catch (e) {
          console.error("Error fetching nearby places:", e);
        }
      }

      // Fallback: If Google Places has no results or no location, pick 3 random restaurants from Supabase DB
      if (results.length === 0) {
        const { data: dbRestos } = await supabase
          .from('restaurants')
          .select('*')
          .limit(20);

        if (dbRestos && dbRestos.length > 0) {
          const shuffledDb = [...dbRestos].sort(() => Math.random() - 0.5).slice(0, 3);
          results = shuffledDb.map((r: any) => ({
            place_id: r.google_place_id || r.id,
            name: r.name,
            rating: Number(r.average_rating) || 4.5,
            priceLevel: r.price_level || 2,
            photoUrl: r.photo_url || null,
          }));
        }
      }

      return results;
    },
  });

  // Fetch recent community activity
  const { data: activity, isLoading: loadingActivity, refetch } = useQuery({
    queryKey: ['recent-activity', feedMode],
    queryFn: async () => {
      if (feedMode === 'following' && myFollowingIds.length === 0) return [];

      let query = supabase
        .from('visits')
        .select(`
          id, rating, review_text, food_photo_url, created_at, status, visibility, is_anonymous, user_id,
          restaurant:restaurants(id, name, google_place_id),
          profile:profiles(id, pseudo, avatar_url),
          likes(user_id)
        `)
        .eq('status', 'valide')
        .eq('visibility', 'public');
      
      if (feedMode === 'following') {
        query = query.in('user_id', myFollowingIds).eq('is_anonymous', false);
      }

      const { data, error } = await query
        .order('created_at', { ascending: false })
        .limit(20);
        
      if (error) throw error;
      return data || [];
    },
    enabled: !!session,
  });

  const filteredActivity = React.useMemo(() => {
    if (!activity) return [];
    return activity.filter((item: any) => !blockedIds.includes((item.profile as any)?.id));
  }, [activity, blockedIds]);

  const formatTimeAgo = (dateStr: string) => {
    const now = new Date();
    const d = new Date(dateStr);
    const diffMs = now.getTime() - d.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 60) return `Il y a ${diffMins} min`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `Il y a ${diffHours}h`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return 'Hier';
    if (diffDays < 7) return `Il y a ${diffDays} jours`;
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  };

  const handleLike = async (visitId: string, isCurrentlyLiked: boolean) => {
    if (!profile) return;
    
    queryClient.setQueryData(['recent-activity', feedMode], (oldData: any[]) => {
      if (!oldData) return oldData;
      return oldData.map(visit => {
        if (visit.id === visitId) {
          const newLikes = isCurrentlyLiked 
            ? visit.likes.filter((l: any) => l.user_id !== profile.id)
            : [...(visit.likes || []), { user_id: profile.id }];
          return { ...visit, likes: newLikes };
        }
        return visit;
      });
    });

    try {
      if (isCurrentlyLiked) {
        await supabase.from('likes').delete().match({ visit_id: visitId, user_id: profile.id });
      } else {
        await supabase.from('likes').insert({ visit_id: visitId, user_id: profile.id });
        const likedVisit = (activity || []).find((v: any) => v.id === visitId);
        if (likedVisit && likedVisit.user_id) {
          const resto = Array.isArray(likedVisit.restaurant) ? likedVisit.restaurant[0] : likedVisit.restaurant;
          notifyUserById(
            likedVisit.user_id,
            'Nouveau like ❤️',
            `@${profile.pseudo} a aimé ton avis sur ${resto?.name || 'un restaurant'}.`,
            { route: resto?.google_place_id ? `/restaurant/${resto.google_place_id}` : '/(tabs)/diary' },
            profile.id
          ).catch(() => {});
        }
      }
    } catch (error) {
      console.error('Error toggling like:', error);
      refetch();
    }
  };

  const isRefreshing = loadingActivity || loadingNearby;

  const renderHeader = () => (
    <View 
      style={{ paddingTop: insets.top + Spacing.sm }}
      onLayout={(e) => setHeaderHeight(e.nativeEvent.layout.height)}
    >
      {/* Topbar */}
      <View style={styles.topbar}>
        <View style={{ width: 40 }} />
        <View style={styles.wordmarkContainer}>
          <Text style={styles.wordmarkText}>
            Miam<Text style={{ color: ScrapbookColors.coral }}>boxd</Text>
          </Text>
        </View>
        <TouchableOpacity 
          style={styles.searchFriendsBtn}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.push('/search');
          }}
          activeOpacity={0.8}
        >
          <MaterialIcons name="person-search" size={20} color={ScrapbookColors.ink} />
        </TouchableOpacity>
      </View>

      {/* Nearby gems */}
      <View style={styles.section}>
        <View style={[styles.sectionLabelContainer, { justifyContent: 'space-between' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <MaterialIcons name="local-fire-department" size={20} color={ScrapbookColors.coral} />
            <Text style={styles.sectionLabel}>Coups de cœur du coin</Text>
          </View>
          <TouchableOpacity
            style={[styles.localGemsPill, localGemsOnly && styles.localGemsPillActive]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setLocalGemsOnly((prev) => !prev);
            }}
            activeOpacity={0.8}
          >
            <MaterialIcons
              name="auto-awesome"
              size={13}
              color={localGemsOnly ? '#FFF' : ScrapbookColors.ink}
            />
            <Text style={[styles.localGemsText, localGemsOnly && styles.localGemsTextActive]}>
              Pépites locales
            </Text>
          </TouchableOpacity>
        </View>

        {loadingNearby ? (
          <ActivityIndicator size="small" color={ScrapbookColors.coral} style={{ marginVertical: Spacing.lg }} />
        ) : nearbyRestos && nearbyRestos.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.carousel}
          >
            {nearbyRestos.map((resto: any, index: number) => (
              <RestaurantCard
                key={resto.place_id}
                placeId={resto.place_id}
                name={resto.name}
                rating={resto.rating}
                priceLevel={resto.priceLevel}
                photoUrl={resto.photoUrl}
                onPress={() => router.push(`/restaurant/${resto.place_id}`)}
                index={index}
                style={{ marginRight: 16 }}
              />
            ))}
          </ScrollView>
        ) : (
          <View style={styles.emptySection}>
            <MaterialIcons name="explore" size={32} color={ScrapbookColors.ink} style={{ opacity: 0.5 }} />
            <Text style={styles.emptyText}>
              {userLocation ? 'Aucune pépite trouvée à proximité.' : 'Activez la localisation pour découvrir les restos autour de vous.'}
            </Text>
          </View>
        )}
      </View>

      <View style={[styles.sectionLabelContainer, { marginTop: Spacing.xl }]}>
        <MaterialIcons name="menu-book" size={20} color={ScrapbookColors.coral} />
        <Text style={styles.sectionLabel}>Le carnet du jour</Text>
      </View>

      {/* Feed Toggle */}
      <View style={styles.feedToggleContainer}>
        <TouchableOpacity 
          style={[styles.toggleButton, feedMode === 'all' && styles.toggleButtonActive]}
          onPress={() => handleModeChange('all')}
        >
          <Text style={[styles.toggleText, feedMode === 'all' && styles.toggleTextActive]}>Pour Vous</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.toggleButton, feedMode === 'following' && styles.toggleButtonActive]}
          onPress={() => handleModeChange('following')}
        >
          <Text style={[styles.toggleText, feedMode === 'following' && styles.toggleTextActive]}>Abonnements</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderEmpty = () => {
    if (feedMode === 'following') {
      return (
        <View style={styles.emptySection}>
          <MaterialIcons name="people-outline" size={48} color={ScrapbookColors.ink} style={{ marginBottom: Spacing.sm, opacity: 0.5 }} />
          <Text style={styles.emptyText}>
            Vos abonnements n'ont encore rien publié.
          </Text>
        </View>
      );
    }
    return (
      <View style={styles.emptySection}>
        <MaterialIcons name="forum" size={48} color={ScrapbookColors.ink} style={{ marginBottom: Spacing.sm, opacity: 0.5 }} />
        <Text style={styles.emptyText}>
          Aucune activité pour le moment. Soyez le premier à partager votre expérience !
        </Text>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {loadingActivity ? (
        <View style={{ flex: 1 }}>
          {renderHeader()}
          <View style={styles.activityFeed}>
            <ReviewSkeleton />
            <ReviewSkeleton />
            <ReviewSkeleton />
          </View>
        </View>
      ) : (
        <FlashList
          ref={listRef}
          data={filteredActivity}
          renderItem={({ item, index }: any) => {
            const likesCount = item.likes?.length || 0;
            const isLikedByMe = item.likes?.some((l: any) => l.user_id === profile?.id);

            return (
              <ReviewCard
                userName={(item.profile as any)?.pseudo || 'Anonyme'}
                userAvatar={(item.profile as any)?.avatar_url}
                timeAgo={formatTimeAgo(item.created_at)}
                status={item.status as any}
                photoUrl={item.food_photo_url || ''}
                restaurantName={(item.restaurant as any)?.name || 'Restaurant'}
                rating={Number(item.rating)}
                reviewText={item.review_text}
                isAnonymous={item.is_anonymous}
                likesCount={likesCount}
                isLikedByMe={isLikedByMe}
                style={styles.reviewCard}
                index={index}
                onUserPress={() => {
                  const profileId = (item.profile as any)?.id;
                  if (profileId) {
                    router.push(`/user/${profileId}`);
                  }
                }}
                onRestoPress={() => {
                  const restoId = (item.restaurant as any)?.google_place_id || (item.restaurant as any)?.id;
                  if (restoId) {
                    router.push(`/restaurant/${restoId}`);
                  }
                }}
                onLikePress={() => handleLike(item.id, isLikedByMe)}
                onOptionsPress={() => showOptions(item.id, (item.profile as any)?.id, item.is_anonymous)}
              />
            );
          }}
          keyExtractor={(item: any) => item.id}
          // @ts-ignore - FlashList typing issue in this env
          estimatedItemSize={400}
          ListHeaderComponent={renderHeader()}
          ListEmptyComponent={renderEmpty()}
          refreshControl={
            <RefreshControl 
              refreshing={isRefreshing} 
              onRefresh={() => { refetch(); }} 
              colors={[ScrapbookColors.coral]} 
              tintColor={ScrapbookColors.coral} 
            />
          }
          contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: ScrapbookColors.kraft,
  },
  topbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 24,
    zIndex: 2,
  },
  searchFriendsBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 0,
    elevation: 3,
  },
  wordmarkContainer: {
    position: 'relative',
    alignItems: 'center',
  },
  wordmarkText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 28, // enlarged
    color: ScrapbookColors.ink,
    letterSpacing: -0.5,
  },
  section: { 
    paddingHorizontal: 0,
  },
  sectionLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 12,
    gap: 8,
  },
  sectionLabel: {
    fontFamily: ScrapbookFonts.caveat,
    fontSize: 22,
    color: ScrapbookColors.ink,
  },
  localGemsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    borderWidth: 1.5,
    borderColor: ScrapbookColors.ink,
    backgroundColor: ScrapbookColors.card,
  },
  localGemsPillActive: {
    backgroundColor: ScrapbookColors.ink,
  },
  localGemsText: {
    fontFamily: ScrapbookFonts.workSansSemiBold,
    fontSize: 11,
    color: ScrapbookColors.ink,
  },
  localGemsTextActive: {
    color: '#FFF',
  },
  carousel: {
    paddingHorizontal: 20,
    paddingBottom: 24,
    paddingTop: 10,
  },
  feedToggleContainer: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginBottom: 20,
    gap: 12,
  },
  toggleButton: {
    flex: 1,
    paddingVertical: 10,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 4,
  },
  toggleButtonActive: {
    backgroundColor: ScrapbookColors.sunflower,
    transform: [{ rotate: '-1.5deg' }],
  },
  toggleText: {
    fontFamily: ScrapbookFonts.bricolage, // more editorial
    fontSize: 14,
    color: ScrapbookColors.ink,
    opacity: 0.6,
  },
  toggleTextActive: {
    opacity: 1,
  },
  activityFeed: {
    paddingHorizontal: 0,
  },
  reviewCard: {
    marginBottom: 30,
  },
  emptySection: {
    alignItems: 'center',
    paddingVertical: Spacing.xl * 2,
    paddingHorizontal: Spacing.xl,
  },
  emptyText: {
    fontFamily: ScrapbookFonts.workSans,
    fontSize: 14,
    color: ScrapbookColors.ink,
    textAlign: 'center',
    marginTop: Spacing.sm,
    lineHeight: 22,
    opacity: 0.8,
  },
});
