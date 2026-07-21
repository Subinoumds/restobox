import React, { useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Dimensions, TouchableOpacity } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, router } from 'expo-router';
import { Colors, Fonts, FontSizes, BorderRadius, Spacing } from '../../constants/Colors';
import { MaterialIcons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { ReviewCard } from '../../components/ReviewCard';
import { ReviewSkeleton } from '../../components/ReviewSkeleton';
import { Button } from '../../components/ui/Button';
import { FlashList } from '@shopify/flash-list';
import { useAuth } from '../../contexts/AuthContext';
import { useReviewAction } from '../../hooks/useReviewAction';
import { useFollows } from '../../hooks/useFollows';

const GRADES = [
  { title: 'Foodie Novice', icon: '🍽️', color: '#9CA3AF', min: 0, desc: 'Bienvenue ! Vous débutez votre aventure gastronomique.' },
  { title: 'Explorateur', icon: '🧭', color: '#006a60', min: 5, desc: 'Vous avez goûté à 5 restos différents. L\'aventure commence !' },
  { title: 'Gourmet', icon: '👨‍🍳', color: '#b7102a', min: 20, desc: '20 restos ! Vous avez un palais affûté et de bons spots.' },
  { title: 'Gastronome', icon: '⭐', color: '#E11D48', min: 50, desc: '50 restos explorés. Vous êtes une référence dans votre ville !' },
  { title: 'Critique Étoilé', icon: '👑', color: '#F59E0B', min: 100, desc: '100+ restos ! Les plus grands critiques vous envient.' },
];

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function UserProfileScreen() {
  const { id } = useLocalSearchParams();
  const { user, blockedIds } = useAuth();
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
          restaurant:restaurants(id, name, city),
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

  if (loadingProfile || loadingStats) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (!profile) {
    return (
      <View style={styles.centerContainer}>
        <MaterialIcons name="person-off" size={64} color={Colors.outlineVariant} />
        <Text style={styles.errorText}>Utilisateur introuvable.</Text>
        <Button title="Retour" onPress={() => router.back()} style={{ marginTop: Spacing.lg }} />
      </View>
    );
  }

  if (profile.is_public === false) {
    return (
      <View style={styles.centerContainer}>
        <MaterialIcons name="lock" size={64} color={Colors.outlineVariant} />
        <Text style={styles.errorText}>Ce profil est privé.</Text>
        <Button title="Retour" onPress={() => router.back()} style={{ marginTop: Spacing.lg }} />
      </View>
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
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.avatarContainer}>
          {profile.avatar_url && !avatarError ? (
            <Image 
              source={{ uri: profile.avatar_url }} 
              style={styles.avatar} 
              contentFit="cover" 
              transition={200} 
              onError={() => setAvatarError(true)}
            />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarInitial}>{profile.pseudo.charAt(0).toUpperCase()}</Text>
            </View>
          )}
        </View>

        <Text style={styles.pseudo}>{profile.pseudo}</Text>
        
        <View style={[styles.gradeBadge, { backgroundColor: currentGrade.color + '18', borderColor: currentGrade.color + '40' }]}>
          <Text style={styles.gradeEmoji}>{currentGrade.icon}</Text>
          <Text style={[styles.gradeTitle, { color: currentGrade.color }]}>{currentGrade.title}</Text>
        </View>

        {profile.main_city && (
          <View style={styles.cityBadge}>
            <MaterialIcons name="location-on" size={14} color={Colors.onSurfaceVariant} />
            <Text style={styles.cityText}>{profile.main_city}</Text>
          </View>
        )}
        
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

        {/* Follow Button */}
        {user && user.id !== profile.id && (
          <Button 
            title={isFollowing ? "Abonné" : "S'abonner"} 
            variant={isFollowing ? "outline" : "primary"}
            onPress={toggleFollow}
            loading={isFollowLoading}
            style={styles.followButton}
          />
        )}
      </View>

      {/* Stats Cards */}
      <View style={styles.statsContainer}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{stats?.total_distinct_restaurants || 0}</Text>
          <Text style={styles.statLabel}>Restos{'\n'}Visités</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{stats?.total_cities || 0}</Text>
          <Text style={styles.statLabel}>Villes{'\n'}Explorées</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>
            {stats?.avg_rating_given ? Number(stats.avg_rating_given).toFixed(1) : '-'}
          </Text>
          <Text style={styles.statLabel}>Note{'\n'}Moyenne</Text>
        </View>
        
        {user?.id !== profile.id && (
          <TouchableOpacity 
            style={{ padding: Spacing.sm }}
            onPress={() => showOptions(undefined, profile.id, false)}
          >
            <MaterialIcons name="more-horiz" size={24} color={Colors.onSurfaceVariant} />
          </TouchableOpacity>
        )}
      </View>
      <Text style={[styles.sectionTitle, { marginLeft: Spacing.containerMargin, marginTop: Spacing.xl, marginBottom: Spacing.md }]}>Ses avis publics</Text>
    </View>
  );

  const renderEmpty = () => {
    if (isBlocked) {
      return (
        <View style={styles.emptyContainer}>
          <MaterialIcons name="block" size={48} color={Colors.error} style={{ marginBottom: Spacing.sm }} />
          <Text style={styles.emptyText}>Vous avez bloqué cet utilisateur. Ses avis sont masqués.</Text>
        </View>
      );
    }
    return (
      <View style={styles.emptyContainer}>
        <MaterialIcons name="local-dining" size={48} color={Colors.primary} style={{ marginBottom: Spacing.sm }} />
        <Text style={styles.emptyText}>Aucun avis public pour le moment. Revenez plus tard !</Text>
      </View>
    );
  };

  const listData = isBlocked ? [] : (loadingVisits ? [1, 2, 3] : (visits || []));

  return (
    <View style={styles.container}>
      <FlashList
        data={listData}
        renderItem={({ item, index }: any) => {
          if (loadingVisits) {
            return (
              <View style={{ paddingHorizontal: Spacing.containerMargin, paddingBottom: Spacing.md }}>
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
            <View style={{ paddingHorizontal: Spacing.containerMargin, paddingBottom: Spacing.sm }}>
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
                style={styles.reviewCard}
                onPress={() => router.push(`/restaurant/${(visit.restaurant as any)?.id}`)}
                onLikePress={() => handleLike(visit.id, isLikedByMe)}
                onOptionsPress={() => showOptions('review', visit.id, false)}
              />
            </View>
          );
        }}
        keyExtractor={(item: any) => item.id}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surfaceCream },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.surfaceCream, padding: Spacing.xl },
  scrollContent: { paddingBottom: Spacing.xl * 2 },
  errorText: { fontFamily: Fonts.body, fontSize: FontSizes.bodyLg.fontSize, color: Colors.onSurfaceVariant, marginTop: Spacing.md, textAlign: 'center' },
  
  // Header
  header: { alignItems: 'center', padding: Spacing.xl, backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.border },
  avatarContainer: { marginBottom: Spacing.md },
  avatar: { width: 90, height: 90, borderRadius: 45, backgroundColor: Colors.surfaceContainerHigh },
  avatarPlaceholder: { width: 90, height: 90, borderRadius: 45, backgroundColor: Colors.surfaceContainerHigh, alignItems: 'center', justifyContent: 'center' },
  avatarInitial: { color: Colors.primary, fontFamily: Fonts.heading, fontSize: 40 },
  pseudo: { fontFamily: Fonts.heading, fontSize: FontSizes.headlineMd.fontSize, color: Colors.onSurface, marginBottom: Spacing.xs },
  
  // Grade
  gradeBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: Spacing.md, paddingVertical: 8,
    borderRadius: BorderRadius.full, borderWidth: 1.5, marginBottom: Spacing.sm,
  },
  gradeEmoji: { fontSize: 18 },
  gradeTitle: { fontFamily: Fonts.bodySemiBold, fontSize: FontSizes.labelLg.fontSize },
  
  // City
  cityBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
    marginTop: Spacing.xs,
  },
  cityText: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.sm,
    color: Colors.onSurfaceVariant,
    marginLeft: 4,
  },
  followStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  followStatText: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.md,
    color: Colors.onSurfaceVariant,
  },
  followStatNumber: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.onSurface,
  },
  followStatDot: {
    marginHorizontal: Spacing.sm,
    color: Colors.outline,
  },
  followButton: {
    marginTop: Spacing.sm,
    width: 140,
  },

  // Stats
  statsContainer: { flexDirection: 'row', paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, backgroundColor: Colors.surfaceCream, borderBottomWidth: 1, borderBottomColor: Colors.border },
  statCard: { alignItems: 'center', width: (SCREEN_WIDTH - Spacing.lg * 2) / 2 },
  statValue: { fontFamily: Fonts.heading, fontSize: 28, color: Colors.primary, marginBottom: 2 },
  statLabel: { fontFamily: Fonts.body, fontSize: FontSizes.labelMd.fontSize, color: Colors.onSurfaceVariant, textAlign: 'center', textTransform: 'uppercase', letterSpacing: 0.5 },

  // Visits
  visitsSection: { padding: Spacing.containerMargin, paddingTop: Spacing.xl },
  sectionTitle: { fontFamily: Fonts.heading, fontSize: FontSizes.titleLg.fontSize, color: Colors.onSurface, marginBottom: Spacing.md },
  feed: { gap: Spacing.md },
  reviewCard: { marginBottom: Spacing.sm },
  emptyContainer: { alignItems: 'center', paddingVertical: Spacing.xl * 2 },
  emptyText: { fontFamily: Fonts.body, fontSize: FontSizes.bodyMd.fontSize, color: Colors.onSurfaceVariant, marginTop: Spacing.md, textAlign: 'center' },
});
