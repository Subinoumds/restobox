import React, { useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Colors, Fonts, FontSizes, BorderRadius, Spacing } from '../../constants/Colors';
import { MaterialIcons } from '@expo/vector-icons';
import { ReviewCard } from '../../components/ReviewCard';
import { StarRating } from '../../components/ui/StarRating';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';

type SortOption = 'recent' | 'best' | 'worst';

const SORT_OPTIONS: { key: SortOption; label: string; icon: string }[] = [
  { key: 'recent', label: 'Plus récents', icon: 'schedule' },
  { key: 'best', label: 'Meilleure note', icon: 'trending-up' },
  { key: 'worst', label: 'Pire note', icon: 'trending-down' },
];

export default function AllReviewsScreen() {
  const { googlePlaceId, restaurantName } = useLocalSearchParams<{ googlePlaceId: string; restaurantName: string }>();
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [filterVisibility, setFilterVisibility] = useState<'all' | 'public' | 'anonyme'>('all');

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
          profile:profiles(id, pseudo, avatar_url)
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

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <MaterialIcons name="arrow-back" size={24} color={Colors.primary} />
        </TouchableOpacity>
        <View style={styles.headerTextContainer}>
          <Text style={styles.headerTitle} numberOfLines={1}>{restaurantName}</Text>
          <Text style={styles.headerSubtitle}>{count} avis Restobox</Text>
        </View>
      </View>

      {/* Stats Card */}
      {avg != null && (
        <View style={styles.statsCard}>
          <View style={styles.statsLeft}>
            <Text style={styles.statsBigNumber}>{avg.toFixed(1)}</Text>
            <StarRating rating={avg} size={20} />
            <Text style={styles.statsSubtext}>{count} avis</Text>
          </View>
          <View style={styles.statsRight}>
            {[5, 4, 3, 2, 1].map((star) => (
              <View key={star} style={styles.distributionRow}>
                <Text style={styles.distributionLabel}>{star}</Text>
                <MaterialIcons name="star" size={12} color={Colors.star} />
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
      )}

      {/* Sort Options */}
      <View style={styles.sortContainer}>
        <Text style={styles.sortLabel}>Trier par</Text>
        <View style={styles.sortChips}>
          {SORT_OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt.key}
              style={[styles.sortChip, sortBy === opt.key && styles.sortChipActive]}
              onPress={() => setSortBy(opt.key)}
            >
              <MaterialIcons
                name={opt.icon as any}
                size={14}
                color={sortBy === opt.key ? Colors.onPrimary : Colors.onSurfaceVariant}
              />
              <Text style={[styles.sortChipText, sortBy === opt.key && styles.sortChipTextActive]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Visibility Filter */}
      <View style={styles.filterRow}>
        {(['all', 'public', 'anonyme'] as const).map((vis) => (
          <TouchableOpacity
            key={vis}
            style={[styles.filterChip, filterVisibility === vis && styles.filterChipActive]}
            onPress={() => setFilterVisibility(vis)}
          >
            <Text style={[styles.filterChipText, filterVisibility === vis && styles.filterChipTextActive]}>
              {vis === 'all' ? 'Tous' : vis === 'public' ? 'Publics' : 'Anonymes'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Reviews List */}
      {isLoading ? (
        <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: Spacing.xl }} />
      ) : (
        <FlatList
          data={reviews}
          keyExtractor={(item: any) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <MaterialIcons name="rate-review" size={48} color={Colors.onSurfaceVariant} />
              <Text style={styles.emptyText}>Aucun avis trouvé</Text>
              <Text style={styles.emptySubtext}>Changez vos filtres ou soyez le premier à donner votre avis !</Text>
            </View>
          }
          renderItem={({ item }: { item: any }) => (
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
              style={styles.reviewCard}
              onUserPress={() => {
                if (item.visibility !== 'anonyme' && !item.is_anonymous && (item.profile as any)?.id) {
                  router.push(`/user/${(item.profile as any).id}`);
                }
              }}
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.surfaceCream,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 50,
    paddingBottom: Spacing.md,
    paddingHorizontal: Spacing.containerMargin,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  headerTextContainer: {
    flex: 1,
  },
  headerTitle: {
    fontFamily: Fonts.heading,
    fontSize: FontSizes.titleLg.fontSize,
    color: Colors.onSurface,
  },
  headerSubtitle: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.labelMd.fontSize,
    color: Colors.onSurfaceVariant,
  },
  statsCard: {
    flexDirection: 'row',
    margin: Spacing.containerMargin,
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.lg,
  },
  statsLeft: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 80,
  },
  statsBigNumber: {
    fontFamily: Fonts.heading,
    fontSize: 48,
    color: Colors.primary,
    lineHeight: 52,
  },
  statsSubtext: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.labelMd.fontSize,
    color: Colors.onSurfaceVariant,
    marginTop: 4,
  },
  statsRight: {
    flex: 1,
    justifyContent: 'center',
    gap: 4,
  },
  distributionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  distributionLabel: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.onSurfaceVariant,
    width: 12,
    textAlign: 'right',
  },
  distributionBarBg: {
    flex: 1,
    height: 8,
    backgroundColor: Colors.surfaceContainer,
    borderRadius: 4,
    overflow: 'hidden',
  },
  distributionBarFill: {
    height: '100%',
    backgroundColor: Colors.star,
    borderRadius: 4,
  },
  distributionCount: {
    fontFamily: Fonts.body,
    fontSize: 11,
    color: Colors.onSurfaceVariant,
    width: 20,
    textAlign: 'right',
  },
  sortContainer: {
    paddingHorizontal: Spacing.containerMargin,
    marginBottom: Spacing.sm,
  },
  sortLabel: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.labelMd.fontSize,
    color: Colors.onSurfaceVariant,
    marginBottom: Spacing.xs,
  },
  sortChips: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  sortChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  sortChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  sortChipText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.labelMd.fontSize,
    color: Colors.onSurfaceVariant,
  },
  sortChipTextActive: {
    color: Colors.onPrimary,
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.containerMargin,
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  filterChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surfaceContainer,
  },
  filterChipActive: {
    backgroundColor: Colors.primaryContainer,
  },
  filterChipText: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.labelMd.fontSize,
    color: Colors.onSurfaceVariant,
  },
  filterChipTextActive: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.onPrimaryContainer,
  },
  listContent: {
    paddingHorizontal: Spacing.containerMargin,
    paddingBottom: Spacing.xl * 2,
  },
  reviewCard: {
    marginBottom: Spacing.md,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: Spacing.xl * 3,
  },
  emptyText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.bodyLg.fontSize,
    color: Colors.onSurfaceVariant,
    marginTop: Spacing.md,
  },
  emptySubtext: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.bodyMd.fontSize,
    color: Colors.onSurfaceVariant,
    marginTop: Spacing.xs,
    textAlign: 'center',
    paddingHorizontal: Spacing.xl,
  },
});
