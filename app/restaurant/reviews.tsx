import React, { useState, useRef, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, ScrollView, SafeAreaView, FlatList, Platform } from 'react-native';
import { useLocalSearchParams, router, Stack } from 'expo-router';
import { ScrapbookColors, ScrapbookFonts } from '../../constants/Colors';
import { MaterialIcons } from '@expo/vector-icons';
import { ReviewCard } from '../../components/ReviewCard';
import { ReviewSkeleton } from '../../components/ReviewSkeleton';
import { StarRating } from '../../components/ui/StarRating';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useReviewAction } from '../../hooks/useReviewAction';

type SortOption = 'recent' | 'best' | 'worst';

const SORT_OPTIONS: { key: SortOption; label: string; icon: string }[] = [
  { key: 'recent', label: 'Plus récents', icon: 'schedule' },
  { key: 'best', label: 'Meilleure note', icon: 'trending-up' },
  { key: 'worst', label: 'Pire note', icon: 'trending-down' },
];

export default function AllReviewsScreen() {
  const { googlePlaceId, restaurantName } = useLocalSearchParams<{ googlePlaceId: string; restaurantName: string }>();
  const { user, blockedIds } = useAuth();
  const { showOptions } = useReviewAction();
  const queryClient = useQueryClient();
  const listRef = useRef<any>(null);
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [filterVisibility, setFilterVisibility] = useState<'all' | 'public' | 'anonyme'>('all');

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollToOffset({ offset: 0, animated: true });
    }
  }, [sortBy, filterVisibility]);

  const { data, isLoading } = useQuery({
    queryKey: ['all-reviews', googlePlaceId, sortBy, filterVisibility],
    queryFn: async () => {
      // Find restaurant by google_place_id
      const { data: resto } = await supabase
        .from('restaurants')
        .select('id, average_rating, validated_review_count')
        .eq('google_place_id', googlePlaceId)
        .maybeSingle();

      if (!resto) return { reviews: [], avg: null, count: 0 };

      let query = supabase
        .from('visits')
        .select(`
          id, rating, review_text, food_photo_url, created_at, status, visibility, is_anonymous,
          profile:profiles(id, pseudo, avatar_url),
          likes(user_id)
        `)
        .eq('restaurant_id', resto.id)
        .eq('status', 'valide');

      if (filterVisibility !== 'all') {
        query = query.eq('visibility', filterVisibility);
      }

      // Sort
      if (sortBy === 'recent') {
        query = query.order('created_at', { ascending: false });
      } else if (sortBy === 'best') {
        query = query.order('rating', { ascending: false });
      } else {
        query = query.order('rating', { ascending: true });
      }

      const { data: reviews, error } = await query;
      if (error) throw error;

      // Calculate stats
      const allRatings = reviews?.map((v: any) => Number(v.rating)) || [];
      const avg = allRatings.length > 0
        ? allRatings.reduce((a: number, b: number) => a + b, 0) / allRatings.length
        : null;

      // Rating distribution (1-5)
      const distribution = [0, 0, 0, 0, 0];
      allRatings.forEach((r: number) => {
        const idx = Math.min(Math.max(Math.round(r) - 1, 0), 4);
        distribution[idx]++;
      });

      return { reviews: reviews || [], avg, count: allRatings.length, distribution };
    },
    enabled: !!googlePlaceId,
  });

  const reviews = data?.reviews || [];
  const avg = data?.avg;
  const count = data?.count || 0;
  const distribution = data?.distribution || [0, 0, 0, 0, 0];
  const maxDistribution = Math.max(...distribution, 1);

  const handleLike = async (visitId: string, isCurrentlyLiked: boolean) => {
    if (!user) return;
    
    // Optimistic update
    queryClient.setQueryData(['all-reviews', googlePlaceId, sortBy, filterVisibility], (oldData: any) => {
      if (!oldData || !oldData.reviews) return oldData;
      return {
        ...oldData,
        reviews: oldData.reviews.map((visit: any) => {
          if (visit.id === visitId) {
            const newLikes = isCurrentlyLiked 
              ? visit.likes.filter((l: any) => l.user_id !== user.id)
              : [...(visit.likes || []), { user_id: user.id }];
            return { ...visit, likes: newLikes };
          }
          return visit;
        })
      };
    });

    try {
      if (isCurrentlyLiked) {
        await supabase.from('likes').delete().match({ visit_id: visitId, user_id: user.id });
      } else {
        await supabase.from('likes').insert({ visit_id: visitId, user_id: user.id });
      }
    } catch (error) {
      console.error('Error toggling like:', error);
      queryClient.invalidateQueries({ queryKey: ['all-reviews', googlePlaceId, sortBy, filterVisibility] });
    }
  };

  const renderStatsCard = () => {
    if (avg == null) return null;
    return (
      <View style={styles.statsCard}>
        <View style={styles.statsLeft}>
          <Text style={styles.statsBigNumber}>{avg.toFixed(1)}</Text>
          <StarRating rating={avg} size={16} />
          <Text style={styles.statsSubtext}>{count} avis</Text>
        </View>
        <View style={styles.statsRight}>
          {[5, 4, 3, 2, 1].map((star) => (
            <View key={star} style={styles.distributionRow}>
              <Text style={styles.distributionLabel}>{star}</Text>
              <MaterialIcons name="star" size={12} color={ScrapbookColors.sunflower} />
              <View style={styles.distributionBarBg}>
                <View
                  style={[
                    styles.distributionBarFill,
                    { width: `${(distribution[star - 1] / maxDistribution) * 100}%` },
                  ]}
                />
              </View>
              <Text style={styles.distributionCount}>{distribution[star - 1]}</Text>
            </View>
          ))}
        </View>
      </View>
    );
  };

  const renderFiltersSection = () => (
    <View style={styles.filtersWrapper}>
      {/* Sort Options */}
      <View style={styles.sortContainer}>
        <Text style={styles.sortLabel}>Trier par</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sortChips}>
          {SORT_OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt.key}
              style={[styles.sortChip, sortBy === opt.key && styles.sortChipActive]}
              onPress={() => setSortBy(opt.key)}
              activeOpacity={0.8}
            >
              <MaterialIcons
                name={opt.icon as any}
                size={14}
                color={sortBy === opt.key ? '#FFF' : ScrapbookColors.ink}
              />
              <Text style={[styles.sortChipText, sortBy === opt.key && styles.sortChipTextActive]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Visibility Filter */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
        {(['all', 'public', 'anonyme'] as const).map((vis) => (
          <TouchableOpacity
            key={vis}
            style={[styles.filterChip, filterVisibility === vis && styles.filterChipActive]}
            onPress={() => setFilterVisibility(vis)}
            activeOpacity={0.8}
          >
            <Text style={[styles.filterChipText, filterVisibility === vis && styles.filterChipTextActive]}>
              {vis === 'all' ? 'Tous' : vis === 'public' ? 'Publics' : 'Anonymes'}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );

  const listData = useMemo(() => {
    const arr: any[] = [];
    if (avg != null) arr.push({ id: 'header_stats', type: 'stats' });
    arr.push({ id: 'header_filters', type: 'filters' });
    
    if (isLoading) {
      arr.push({ id: 'skel_1', type: 'skeleton' }, { id: 'skel_2', type: 'skeleton' }, { id: 'skel_3', type: 'skeleton' });
    } else {
      const filteredReviews = reviews.filter((r: any) => !blockedIds.includes(r.profile?.id));
      arr.push(...filteredReviews.map((r: any) => ({ ...r, type: 'review' })));
    }
    return arr;
  }, [avg, isLoading, reviews, blockedIds]);

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()} activeOpacity={0.8}>
          <MaterialIcons name="arrow-back" size={20} color={ScrapbookColors.ink} />
        </TouchableOpacity>
        <View style={styles.headerTextContainer}>
          <Text style={styles.headerTitle} numberOfLines={1}>{restaurantName}</Text>
          <Text style={styles.headerSubtitle}>{count} avis Restobox</Text>
        </View>
        <View style={{ width: 36 }} />
      </View>

      {/* Reviews List */}
      <View style={{ flex: 1 }}>
        <FlatList
          ref={listRef}
          data={listData}
          keyExtractor={(item: any) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            !isLoading ? (
              <View style={styles.emptyState}>
                <MaterialIcons name="rate-review" size={44} color={ScrapbookColors.ink} style={{ opacity: 0.6 }} />
                <Text style={styles.emptyText}>Aucun avis trouvé</Text>
                <Text style={styles.emptySubtext}>Changez vos filtres ou soyez le premier à donner votre avis !</Text>
              </View>
            ) : null
          }
          renderItem={({ item, index }: { item: any; index: number }) => {
            if (item.type === 'stats') return renderStatsCard();
            if (item.type === 'filters') return renderFiltersSection();
            if (item.type === 'skeleton') {
              return (
                <View style={{ marginBottom: 12 }}>
                  <ReviewSkeleton />
                </View>
              );
            }

            const likesCount = item.likes?.length || 0;
            const isLikedByMe = item.likes?.some((l: any) => l.user_id === user?.id);

            return (
              <View style={styles.reviewWrapper}>
                <ReviewCard
                  userName={item.visibility === 'anonyme' ? 'Anonyme' : (item.profile as any)?.pseudo || 'Utilisateur'}
                  userAvatar={item.visibility === 'anonyme' ? null : (item.profile as any)?.avatar_url || null}
                  timeAgo={new Date(item.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
                  status={item.status}
                  photoUrl={item.food_photo_url || ''}
                  restaurantName={restaurantName || ''}
                  rating={Number(item.rating)}
                  reviewText={item.review_text}
                  isAnonymous={item.is_anonymous}
                  likesCount={likesCount}
                  isLikedByMe={isLikedByMe}
                  index={index}
                  style={styles.reviewCard}
                  onUserPress={() => {
                    if (item.profile?.id) {
                      router.push(`/user/${item.profile.id}`);
                    }
                  }}
                  onLikePress={() => handleLike(item.id, isLikedByMe)}
                  onOptionsPress={() => showOptions(item.id, item.profile?.id, item.is_anonymous)}
                />
              </View>
            );
          }}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ScrapbookColors.kraft,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 10 : 20,
    paddingBottom: 10,
    backgroundColor: ScrapbookColors.kraft,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextContainer: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  headerTitle: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 20,
    color: ScrapbookColors.ink,
    textAlign: 'center',
  },
  headerSubtitle: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 11,
    color: ScrapbookColors.ink,
    opacity: 0.65,
    marginTop: 2,
  },
  statsCard: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: 10,
    marginBottom: 16,
    backgroundColor: ScrapbookColors.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    gap: 16,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 0,
    elevation: 3,
  },
  statsLeft: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 80,
  },
  statsBigNumber: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 44,
    color: ScrapbookColors.coral,
    lineHeight: 48,
  },
  statsSubtext: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 11,
    color: ScrapbookColors.ink,
    opacity: 0.65,
    marginTop: 4,
  },
  statsRight: {
    flex: 1,
    justifyContent: 'center',
    gap: 5,
  },
  distributionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  distributionLabel: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 12,
    color: ScrapbookColors.ink,
    width: 10,
    textAlign: 'right',
  },
  distributionBarBg: {
    flex: 1,
    height: 8,
    backgroundColor: 'rgba(36, 28, 20, 0.15)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  distributionBarFill: {
    height: '100%',
    backgroundColor: ScrapbookColors.sunflower,
    borderRadius: 4,
  },
  distributionCount: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 11,
    color: ScrapbookColors.ink,
    width: 18,
    textAlign: 'right',
    opacity: 0.7,
  },
  filtersWrapper: {
    backgroundColor: ScrapbookColors.kraft,
    paddingBottom: 10,
  },
  sortContainer: {
    marginBottom: 10,
  },
  sortLabel: {
    fontFamily: ScrapbookFonts.caveat,
    fontSize: 18,
    color: ScrapbookColors.ink,
    marginBottom: 6,
    paddingHorizontal: 20,
  },
  sortChips: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 20,
  },
  sortChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
  },
  sortChipActive: {
    backgroundColor: ScrapbookColors.coral,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 0,
    elevation: 3,
  },
  sortChipText: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 12,
    color: ScrapbookColors.ink,
  },
  sortChipTextActive: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    color: '#FFF',
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 18,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
  },
  filterChipActive: {
    backgroundColor: ScrapbookColors.cobalt,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 0,
    elevation: 3,
  },
  filterChipText: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 12,
    color: ScrapbookColors.ink,
  },
  filterChipTextActive: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    color: '#FFF',
  },
  listContent: {
    paddingBottom: 60,
  },
  reviewWrapper: {
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  reviewCard: {
    marginBottom: 0,
  },
  emptyState: {
    alignItems: 'center',
    marginHorizontal: 20,
    marginTop: 20,
    padding: 30,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderStyle: 'dashed',
    borderRadius: 16,
  },
  emptyText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 16,
    color: ScrapbookColors.ink,
    marginTop: 8,
    textAlign: 'center',
  },
  emptySubtext: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 12,
    color: ScrapbookColors.ink,
    opacity: 0.65,
    marginTop: 4,
    textAlign: 'center',
  },
});
