import React, { useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Dimensions, TouchableOpacity, FlatList, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useLocalSearchParams, router, Stack } from 'expo-router';
import { ScrapbookColors, ScrapbookFonts } from '../../constants/Colors';
import { MaterialIcons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { ReviewCard } from '../../components/ReviewCard';
import { ReviewSkeleton } from '../../components/ReviewSkeleton';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../contexts/AuthContext';
import { useWatchlist } from '../../contexts/WatchlistContext';
import { useReviewAction } from '../../hooks/useReviewAction';
import { useFollows } from '../../hooks/useFollows';

const GRADES = [
  { title: 'Foodie Novice', icon: '🍽️', color: '#9CA3AF', min: 0, desc: 'Bienvenue ! Vous débutez votre aventure gastronomique.' },
  { title: 'Explorateur', icon: '🧭', color: '#006a60', min: 5, desc: 'Vous avez goûté à 5 restos différents. L\'aventure commence !' },
  { title: 'Gourmet', icon: '👨‍🍳', color: '#b7102a', min: 20, desc: '20 restos ! Vous avez un palais affûté et de bons spots.' },
  { title: 'Gastronome', icon: '⭐', color: '#E11D48', min: 50, desc: '50 restos explorés. Vous êtes une référence dans votre ville !' },
  { title: 'Critique Étoilé', icon: '👑', color: '#F59E0B', min: 100, desc: '100+ restos ! Les plus grands critiques vous envient.' },
];

export default function UserProfileScreen() {
  const { id } = useLocalSearchParams();
  const { user, blockedIds } = useAuth();
  const { items: myWatchlist } = useWatchlist();
  const { showOptions } = useReviewAction();
  const { isFollowing, stats: followStats, toggleFollow, isLoading: isFollowLoading } = useFollows(id as string);
  const queryClient = useQueryClient();
  const [avatarError, setAvatarError] = useState(false);
  
  const isBlocked = blockedIds.includes(id as string);

  // Fetch Profile
  const { data: profile, isLoading: loadingProfile } = useQuery({
    queryKey: ['user-profile', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, pseudo, avatar_url, main_city, is_public')
        .eq('id', id as string)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  // Fetch Stats
  const { data: stats, isLoading: loadingStats } = useQuery({
    queryKey: ['user-stats', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('v_cumulative_rankings')
        .select('*')
        .eq('user_id', id as string)
        .single();
      if (error && error.code !== 'PGRST116') throw error;
      return data || { total_distinct_restaurants: 0, total_cities: 0, avg_rating_given: 0 };
    },
    enabled: !!id,
  });

  // Fetch Public Visits
  const { data: visits, isLoading: loadingVisits } = useQuery({
    queryKey: ['user-public-visits', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('visits')
        .select(`
          id, rating, review_text, receipt_photo_url, food_photo_url, created_at, status, visibility,
          restaurant:restaurants(id, name, city, google_place_id),
          likes(user_id)
        `)
        .eq('user_id', id as string)
        .eq('status', 'valide')
        .eq('visibility', 'public')
        .eq('is_anonymous', false)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  // Fetch current user's validated visits to compute Taste Compatibility
  const { data: myVisits } = useQuery({
    queryKey: ['my-taste-visits', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data } = await supabase
        .from('visits')
        .select('restaurant_id, rating')
        .eq('user_id', user.id)
        .eq('status', 'valide');
      return data || [];
    },
    enabled: !!user?.id && user?.id !== id,
  });

  const tasteMatch = React.useMemo(() => {
    if (!user?.id || user.id === id || !myVisits?.length || !visits?.length) return null;
    const myRatings = new Map<string, number>();
    for (const v of myVisits as any[]) {
      myRatings.set(v.restaurant_id, Number(v.rating));
    }

    const common: Array<{ id: string; placeId: string; name: string; diff: number }> = [];
    const seen = new Set<string>();
    for (const v of visits as any[]) {
      const resto = Array.isArray(v.restaurant) ? v.restaurant[0] : v.restaurant;
      if (!resto?.id || seen.has(resto.id)) continue;
      if (myRatings.has(resto.id)) {
        seen.add(resto.id);
        const diff = Math.abs(myRatings.get(resto.id)! - Number(v.rating));
        common.push({
          id: resto.id,
          placeId: resto.google_place_id || resto.id,
          name: resto.name,
          diff,
        });
      }
    }

    if (common.length === 0) {
      return { percent: null, common: [] };
    }
    const avgDiff = common.reduce((sum, c) => sum + c.diff, 0) / common.length;
    const percent = Math.max(35, Math.min(99, Math.round(100 - (avgDiff / 4.5) * 100)));
    return { percent, common };
  }, [user?.id, id, myVisits, visits]);

  // Fetch viewed user's watchlist to find shared "À tester" restaurants
  const { data: friendWatchlist } = useQuery({
    queryKey: ['user-watchlist', id],
    queryFn: async () => {
      if (!id) return [];
      const { data, error } = await supabase
        .from('watchlist')
        .select('place_id, name, city')
        .eq('user_id', id as string);
      if (error) return [];
      return data || [];
    },
    enabled: !!id && user?.id !== id,
  });

  const commonWatchlist = React.useMemo(() => {
    if (!friendWatchlist?.length || !myWatchlist?.length) return [];
    const myIds = new Set(myWatchlist.map((w) => w.place_id));
    return friendWatchlist.filter((w: any) => myIds.has(w.place_id));
  }, [friendWatchlist, myWatchlist]);

  if (loadingProfile || loadingStats) {
    return (
      <SafeAreaView style={styles.device}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={ScrapbookColors.ink} />
        </View>
      </SafeAreaView>
    );
  }

  if (!profile) {
    return (
      <SafeAreaView style={styles.device}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.topbar}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.8}>
            <MaterialIcons name="arrow-back" size={20} color={ScrapbookColors.ink} />
          </TouchableOpacity>
          <Text style={styles.wordmark}>Profil</Text>
          <View style={{ width: 36 }} />
        </View>
        <View style={styles.centerContainer}>
          <View style={styles.empty}>
            <MaterialIcons name="person-off" size={44} color={ScrapbookColors.ink} style={{ opacity: 0.6 }} />
            <Text style={styles.emptyTitle}>Utilisateur introuvable</Text>
            <Button title="Retour" onPress={() => router.back()} style={{ marginTop: 16 }} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (profile.is_public === false) {
    return (
      <SafeAreaView style={styles.device}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.topbar}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.8}>
            <MaterialIcons name="arrow-back" size={20} color={ScrapbookColors.ink} />
          </TouchableOpacity>
          <Text style={styles.wordmark}>{profile.pseudo}</Text>
          <View style={{ width: 36 }} />
        </View>
        <View style={styles.centerContainer}>
          <View style={styles.empty}>
            <MaterialIcons name="lock" size={44} color={ScrapbookColors.ink} style={{ opacity: 0.6 }} />
            <Text style={styles.emptyTitle}>Profil privé</Text>
            <Text style={styles.emptySub}>Cet utilisateur a choisi de conserver son profil privé.</Text>
            <Button title="Retour" onPress={() => router.back()} style={{ marginTop: 16 }} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const visitCount = stats?.total_distinct_restaurants || 0;
  
  const getCurrentGrade = (count: number) => {
    for (let i = GRADES.length - 1; i >= 0; i--) {
      if (count >= GRADES[i].min) return GRADES[i];
    }
    return GRADES[0];
  };

  const currentGrade = getCurrentGrade(visitCount);

  const handleLike = async (visitId: string, isCurrentlyLiked: boolean) => {
    if (!user) return;
    
    // Optimistic update
    queryClient.setQueryData(['user-public-visits', id], (oldData: any[]) => {
      if (!oldData) return oldData;
      return oldData.map(visit => {
        if (visit.id === visitId) {
          const newLikes = isCurrentlyLiked 
            ? visit.likes.filter((l: any) => l.user_id !== user.id)
            : [...(visit.likes || []), { user_id: user.id }];
          return { ...visit, likes: newLikes };
        }
        return visit;
      });
    });

    try {
      if (isCurrentlyLiked) {
        await supabase.from('likes').delete().match({ visit_id: visitId, user_id: user.id });
      } else {
        await supabase.from('likes').insert({ visit_id: visitId, user_id: user.id });
      }
    } catch (error) {
      console.error('Error toggling like:', error);
      queryClient.invalidateQueries({ queryKey: ['user-public-visits', id] });
    }
  };

  const renderHeader = () => (
    <View>
      {/* Avatar & Pseudo Zone */}
      <View style={styles.avatarzone}>
        <View style={styles.avatarWrap}>
          {profile.avatar_url && !avatarError ? (
            <Image 
              source={{ uri: profile.avatar_url }} 
              style={styles.avatar} 
              contentFit="cover" 
              transition={200} 
              onError={() => setAvatarError(true)}
            />
          ) : (
            <View style={styles.avatar}>
              <Text style={styles.avatarInitial}>{profile.pseudo.charAt(0).toUpperCase()}</Text>
            </View>
          )}
        </View>

        <Text style={styles.pseudo}>{profile.pseudo}</Text>

        <View style={styles.gradeBadge}>
          <MaterialIcons name="restaurant" size={16} color={ScrapbookColors.coral} />
          <Text style={styles.gradeName}>{currentGrade.title}</Text>
        </View>

        {profile.main_city ? (
          <View style={styles.locchipCenter}>
            <View style={styles.locchip}>
              <MaterialIcons name="location-on" size={13} color={ScrapbookColors.coral} />
              <Text style={styles.locchipText}>{profile.main_city}</Text>
            </View>
          </View>
        ) : null}

        {/* Social Stats */}
        <View style={styles.followStatsRow}>
          <Text style={styles.followStatText}>
            <Text style={styles.followStatNumber}>{followStats.followers}</Text> abonnés
          </Text>
          <Text style={styles.followStatDot}>•</Text>
          <Text style={styles.followStatText}>
            <Text style={styles.followStatNumber}>{followStats.following}</Text> abonnements
          </Text>
        </View>

        {/* Follow Button & Options */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 }}>
          {user && user.id !== profile.id && (
            <TouchableOpacity 
              style={[
                styles.followBtn, 
                isFollowing ? styles.followBtnActive : styles.followBtnInactive
              ]}
              onPress={toggleFollow}
              disabled={isFollowLoading}
              activeOpacity={0.8}
            >
              {isFollowLoading ? (
                <ActivityIndicator size="small" color={isFollowing ? ScrapbookColors.ink : '#FFF'} />
              ) : (
                <Text style={[
                  styles.followBtnText, 
                  isFollowing ? styles.followBtnTextActive : styles.followBtnTextInactive
                ]}>
                  {isFollowing ? 'Abonné' : "S'abonner"}
                </Text>
              )}
            </TouchableOpacity>
          )}

          {user?.id !== profile.id && (
            <TouchableOpacity 
              style={styles.moreBtn}
              onPress={() => showOptions(undefined, profile.id, false)}
              activeOpacity={0.8}
            >
              <MaterialIcons name="more-horiz" size={20} color={ScrapbookColors.ink} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Stats Cards */}
      <View style={styles.statsrow}>
        <View style={[styles.statcard, { transform: [{ rotate: '-1.2deg' }] }]}>
          <Text style={styles.statNum}>{stats?.total_distinct_restaurants || 0}</Text>
          <Text style={styles.statLabel}>Restos{'\n'}visités</Text>
        </View>
        <View style={[styles.statcard, { transform: [{ rotate: '1deg' }] }]}>
          <Text style={styles.statNum}>{stats?.total_cities || 0}</Text>
          <Text style={styles.statLabel}>Villes{'\n'}explorées</Text>
        </View>
        <View style={[styles.statcard, { transform: [{ rotate: '-0.6deg' }] }]}>
          <Text style={styles.statNum}>
            {stats?.avg_rating_given ? Number(stats.avg_rating_given).toFixed(1) : '-'}
          </Text>
          <Text style={styles.statLabel}>Note{'\n'}moyenne</Text>
        </View>
      </View>

      {/* Taste Compatibility Card */}
      {tasteMatch && (
        <View style={styles.tasteCard}>
          <View style={styles.tasteHeader}>
            <View style={styles.tasteBadge}>
              <MaterialIcons name="favorite" size={14} color="#FFF" />
              <Text style={styles.tastePercent}>
                {tasteMatch.percent !== null ? `${tasteMatch.percent} %` : '—'}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.tasteTitle}>
                {tasteMatch.percent !== null
                  ? 'de goûts en commun'
                  : 'Aucun resto en commun'}
              </Text>
              <Text style={styles.tasteSub}>
                {tasteMatch.common.length > 0
                  ? `${tasteMatch.common.length} resto${tasteMatch.common.length > 1 ? 's' : ''} testé${tasteMatch.common.length > 1 ? 's' : ''} ensemble`
                  : 'Explore ses pépites ci-dessous !'}
              </Text>
            </View>
          </View>
          {tasteMatch.common.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.commonRow}>
              {tasteMatch.common.slice(0, 6).map((r) => (
                <TouchableOpacity
                  key={r.id}
                  style={styles.commonChip}
                  activeOpacity={0.8}
                  onPress={() => router.push(`/restaurant/${r.placeId}`)}
                >
                  <MaterialIcons name="restaurant" size={12} color={ScrapbookColors.coral} />
                  <Text style={styles.commonChipText} numberOfLines={1}>{r.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>
      )}

      {/* Shared "À tester" Watchlist Card */}
      {commonWatchlist.length > 0 && (
        <View style={styles.tasteCard}>
          <View style={styles.tasteHeader}>
            <View style={[styles.tasteBadge, { backgroundColor: ScrapbookColors.cobalt }]}>
              <MaterialIcons name="bookmark" size={14} color="#FFF" />
              <Text style={styles.tastePercent}>{commonWatchlist.length}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.tasteTitle}>À tester ensemble</Text>
              <Text style={styles.tasteSub}>
                Vous avez {commonWatchlist.length} envie{commonWatchlist.length > 1 ? 's' : ''} en commun !
              </Text>
            </View>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.commonRow}>
            {commonWatchlist.slice(0, 6).map((r: any) => (
              <TouchableOpacity
                key={r.place_id}
                style={styles.commonChip}
                activeOpacity={0.8}
                onPress={() => router.push(`/restaurant/${r.place_id}`)}
              >
                <MaterialIcons name="bookmark" size={12} color={ScrapbookColors.cobalt} />
                <Text style={styles.commonChipText} numberOfLines={1}>{r.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      <Text style={styles.sectionLabel}>Ses avis publics</Text>
    </View>
  );

  const renderEmpty = () => {
    if (isBlocked) {
      return (
        <View style={styles.empty}>
          <MaterialIcons name="block" size={44} color={ScrapbookColors.coral} style={{ marginBottom: 8 }} />
          <Text style={styles.emptyTitle}>Utilisateur bloqué</Text>
          <Text style={styles.emptySub}>Vous avez bloqué cet utilisateur. Ses avis sont masqués.</Text>
        </View>
      );
    }
    return (
      <View style={styles.empty}>
        <MaterialIcons name="restaurant" size={44} color={ScrapbookColors.ink} style={{ opacity: 0.6, marginBottom: 8 }} />
        <Text style={styles.emptyTitle}>Aucun avis public</Text>
        <Text style={styles.emptySub}>Aucun avis public pour le moment. Revenez plus tard !</Text>
      </View>
    );
  };

  const listData = isBlocked ? [] : (loadingVisits ? [1, 2, 3] : (visits || []));

  return (
    <SafeAreaView style={styles.device}>
      <Stack.Screen options={{ headerShown: false }} />
      {/* Topbar with Back Button */}
      <View style={styles.topbar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.8}>
          <MaterialIcons name="arrow-back" size={20} color={ScrapbookColors.ink} />
        </TouchableOpacity>
        <Text style={styles.wordmark} numberOfLines={1}>{profile.pseudo}</Text>
        <View style={{ width: 36 }} />
      </View>

      <FlatList
        data={listData}
        renderItem={({ item, index }: any) => {
          if (loadingVisits) {
            return (
              <View style={{ paddingHorizontal: 20, paddingBottom: 14 }}>
                <ReviewSkeleton />
              </View>
            );
          }

          const visit = item;
          const d = new Date(visit.created_at);
          const dateStr = d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
          const likesCount = visit.likes?.length || 0;
          const isLikedByMe = visit.likes?.some((l: any) => l.user_id === user?.id);
          
          return (
            <View style={{ paddingHorizontal: 20, paddingBottom: 14 }}>
              <ReviewCard
                userName={profile.pseudo}
                userAvatar={profile.avatar_url}
                timeAgo={dateStr}
                status={visit.status as any}
                photoUrl={visit.food_photo_url || ''}
                restaurantName={(visit.restaurant as any)?.name || 'Restaurant'}
                rating={Number(visit.rating)}
                reviewText={visit.review_text}
                isAnonymous={false}
                likesCount={likesCount}
                isLikedByMe={isLikedByMe}
                onPress={() => {
                  const rId = (visit.restaurant as any)?.google_place_id || (visit.restaurant as any)?.id;
                  if (rId) router.push(`/restaurant/${rId}`);
                }}
                onLikePress={() => handleLike(visit.id, isLikedByMe)}
                onOptionsPress={() => showOptions('review', visit.id, false)}
              />
            </View>
          );
        }}
        keyExtractor={(item: any, idx: number) => item?.id || String(idx)}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  device: {
    flex: 1,
    backgroundColor: ScrapbookColors.kraft,
  },
  topbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 8,
    zIndex: 2,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmark: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 22,
    color: ScrapbookColors.ink,
    textAlign: 'center',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  scrollContent: {
    paddingBottom: 60,
  },

  avatarzone: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 6,
  },
  avatarWrap: {
    position: 'relative',
  },
  avatar: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: ScrapbookColors.cobalt,
    borderWidth: 3,
    borderColor: ScrapbookColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 0,
    elevation: 4,
    overflow: 'hidden',
  },
  avatarInitial: {
    color: '#FFF',
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 40,
  },

  pseudo: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 20,
    color: ScrapbookColors.ink,
    marginTop: 12,
  },

  gradeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 7,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 0,
    elevation: 3,
  },
  gradeName: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 13.5,
    color: ScrapbookColors.ink,
  },

  locchipCenter: {
    alignItems: 'center',
    marginTop: 10,
  },
  locchip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  locchipText: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 11,
    color: ScrapbookColors.ink,
  },

  followStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  followStatText: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 13,
    color: ScrapbookColors.ink,
  },
  followStatNumber: {
    fontFamily: ScrapbookFonts.monoBold,
    color: ScrapbookColors.ink,
  },
  followStatDot: {
    marginHorizontal: 8,
    color: ScrapbookColors.ink,
    opacity: 0.5,
  },

  followBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 120,
  },
  followBtnInactive: {
    backgroundColor: ScrapbookColors.coral,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 0,
    elevation: 3,
  },
  followBtnActive: {
    backgroundColor: ScrapbookColors.card,
  },
  followBtnText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 13.5,
  },
  followBtnTextInactive: {
    color: '#FFF',
  },
  followBtnTextActive: {
    color: ScrapbookColors.ink,
  },

  moreBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },

  statsrow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 6,
  },
  statcard: {
    flex: 1,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 12,
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 4,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 0,
    elevation: 3,
  },
  statNum: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 22,
    color: ScrapbookColors.coral,
  },
  statLabel: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 10,
    color: ScrapbookColors.ink,
    opacity: 0.7,
    marginTop: 3,
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },

  sectionLabel: {
    fontFamily: ScrapbookFonts.caveat,
    fontSize: 22,
    color: ScrapbookColors.ink,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 10,
  },

  empty: {
    marginHorizontal: 20,
    marginTop: 20,
    padding: 30,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderStyle: 'dashed',
    borderRadius: 16,
    alignItems: 'center',
  },
  emptyTitle: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 18,
    color: ScrapbookColors.ink,
    textAlign: 'center',
  },
  emptySub: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 12.5,
    color: ScrapbookColors.ink,
    opacity: 0.65,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 18,
  },
  tasteCard: {
    marginHorizontal: 20,
    marginTop: 14,
    marginBottom: 4,
    backgroundColor: ScrapbookColors.card,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    padding: 14,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.85,
    shadowRadius: 0,
    elevation: 4,
  },
  tasteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  tasteBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: ScrapbookColors.coral,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  tastePercent: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 15,
    color: '#FFF',
  },
  tasteTitle: {
    fontFamily: ScrapbookFonts.bricolage,
    fontSize: 14,
    color: ScrapbookColors.ink,
  },
  tasteSub: {
    fontFamily: ScrapbookFonts.workSans,
    fontSize: 12,
    color: ScrapbookColors.ink,
    opacity: 0.65,
    marginTop: 1,
  },
  commonRow: {
    marginTop: 10,
    gap: 8,
  },
  commonChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: ScrapbookColors.kraft,
    borderWidth: 1.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 4,
    maxWidth: 160,
  },
  commonChipText: {
    fontFamily: ScrapbookFonts.workSansSemiBold,
    fontSize: 11,
    color: ScrapbookColors.ink,
  },
});
