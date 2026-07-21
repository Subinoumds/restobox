import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Linking, Platform } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, router } from 'expo-router';
import { Colors, Fonts, FontSizes, BorderRadius, Spacing, Shadows } from '../../constants/Colors';
import { MaterialIcons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { ReviewCard } from '../../components/ReviewCard';
import { ReviewSkeleton } from '../../components/ReviewSkeleton';
import { StarRating } from '../../components/ui/StarRating';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../contexts/AuthContext';
import { useReviewAction } from '../../hooks/useReviewAction';

const API_KEY = process.env.EXPO_PUBLIC_GOOGLE_PLACES_API_KEY;

export default function RestaurantDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, blockedIds } = useAuth();
  const { showOptions } = useReviewAction();
  const queryClient = useQueryClient();

  // Fetch restaurant details from Google Places
  const { data: place, isLoading: loadingPlace } = useQuery({
    queryKey: ['place-details', id],
    queryFn: async () => {
      if (!API_KEY) throw new Error('No Google Places API key');
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/place/details/json?place_id=${id}&fields=name,formatted_address,address_components,geometry,rating,user_ratings_total,photos,types,opening_hours,formatted_phone_number,website,price_level&language=fr&key=${API_KEY}`
      );
      const data = await response.json();
      if (data.error_message) throw new Error(data.error_message);
      return data.result;
    },
    enabled: !!id,
  });

  // Fetch community reviews (3 most recent) from Supabase
  const { data: communityData, isLoading: loadingReviews } = useQuery({
    queryKey: ['community-reviews-preview', id],
    queryFn: async () => {
      const { data: resto } = await supabase
        .from('restaurants')
        .select('id')
        .eq('google_place_id', id)
        .maybeSingle();

      if (!resto) return { reviews: [], avg: null, count: 0 };

      const { data: reviews, error } = await supabase
        .from('visits')
        .select(`
          id, rating, review_text, food_photo_url, created_at, status, visibility, is_anonymous,
          profile:profiles(id, pseudo, avatar_url),
          likes(user_id)
        `)
        .eq('restaurant_id', resto.id)
        .eq('status', 'valide')
        .order('created_at', { ascending: false })
        .limit(3);

      if (error) throw error;

      // Calculate community average
      const { data: statsData } = await supabase
        .from('visits')
        .select('rating')
        .eq('restaurant_id', resto.id)
        .eq('status', 'valide');

      const ratings = statsData?.map((v: any) => Number(v.rating)) || [];
      const avg = ratings.length > 0 ? ratings.reduce((a: number, b: number) => a + b, 0) / ratings.length : null;

      return { reviews: reviews || [], avg, count: ratings.length };
    },
    enabled: !!id,
  });

  const handleLike = async (visitId: string, isCurrentlyLiked: boolean) => {
    if (!user) return;
    
    // Optimistic update
    queryClient.setQueryData(['community-reviews-preview', id], (oldData: any) => {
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
      queryClient.invalidateQueries({ queryKey: ['community-reviews-preview', id] });
    }
  };

  // Helpers
  const getPhotoUrl = (photoRef: string, maxWidth = 800) =>
    `https://maps.googleapis.com/maps/api/place/photo?maxwidth=${maxWidth}&photoreference=${photoRef}&key=${API_KEY}`;

  const getCategory = (types: string[] | undefined) => {
    if (!types) return 'Restaurant';
    const map: Record<string, string> = {
      restaurant: 'Restaurant', cafe: 'Café', bakery: 'Boulangerie',
      bar: 'Bar', meal_delivery: 'Livraison', meal_takeaway: 'À emporter',
    };
    for (const t of types) { if (map[t]) return map[t]; }
    return 'Restaurant';
  };

  const openMaps = () => {
    if (!place) return;
    const { lat, lng } = place.geometry.location;
    const url = Platform.select({
      ios: `maps:0,0?q=${place.name}@${lat},${lng}`,
      android: `geo:0,0?q=${lat},${lng}(${place.name})`,
    });
    if (url) Linking.openURL(url);
  };

  if (loadingPlace) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (!place) {
    return (
      <View style={styles.loadingContainer}>
        <MaterialIcons name="error-outline" size={48} color={Colors.onSurfaceVariant} />
        <Text style={styles.errorText}>Restaurant introuvable</Text>
        <Button title="Retour" onPress={() => router.back()} style={{ marginTop: Spacing.md }} />
      </View>
    );
  }

  const heroPhoto = place.photos?.[0]?.photo_reference ? getPhotoUrl(place.photos[0].photo_reference) : null;
  const priceLevelText = place.price_level ? '€'.repeat(place.price_level) : null;
  const communityAvg = communityData?.avg;
  const communityCount = communityData?.count || 0;
  const communityReviews = communityData?.reviews || [];

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.headerNav}>
        <TouchableOpacity style={styles.iconButton} onPress={() => router.back()}>
          <MaterialIcons name="arrow-back" size={24} color={Colors.primary} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.iconButton} onPress={() => { if (place.website) Linking.openURL(place.website); }}>
          <MaterialIcons name="language" size={24} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} bounces={false}>
        {/* Hero Image */}
        <View style={styles.heroContainer}>
          {heroPhoto ? (
            <Image source={{ uri: heroPhoto }} style={styles.heroImage} contentFit="cover" transition={300} />
          ) : (
            <View style={[styles.heroImage, { backgroundColor: Colors.surfaceContainer, justifyContent: 'center', alignItems: 'center' }]}>
              <MaterialIcons name="restaurant" size={64} color={Colors.onSurfaceVariant} />
            </View>
          )}
          <View style={styles.heroOverlay}>
            <View style={styles.categoryBadge}>
              <Text style={styles.categoryText}>{getCategory(place.types)}</Text>
            </View>
            <Text style={styles.heroTitle}>{place.name}</Text>
          </View>
        </View>

        <View style={styles.detailsContainer}>
          {/* Info Section */}
          <View style={styles.infoSection}>
            <TouchableOpacity style={styles.infoRow} onPress={openMaps}>
              <MaterialIcons name="location-on" size={18} color={Colors.primary} />
              <Text style={styles.infoText}>{place.formatted_address}</Text>
              <MaterialIcons name="chevron-right" size={18} color={Colors.onSurfaceVariant} />
            </TouchableOpacity>

            {place.formatted_phone_number && (
              <TouchableOpacity style={styles.infoRow} onPress={() => Linking.openURL(`tel:${place.formatted_phone_number}`)}>
                <MaterialIcons name="phone" size={18} color={Colors.primary} />
                <Text style={styles.infoText}>{place.formatted_phone_number}</Text>
              </TouchableOpacity>
            )}

            {place.opening_hours && (
              <View style={styles.infoRow}>
                <MaterialIcons name="schedule" size={18} color={place.opening_hours.open_now ? Colors.validated : Colors.error} />
                <Text style={[styles.infoText, { color: place.opening_hours.open_now ? Colors.validated : Colors.error, fontFamily: Fonts.bodySemiBold }]}>
                  {place.opening_hours.open_now ? 'Ouvert maintenant' : 'Fermé'}
                </Text>
              </View>
            )}

            {priceLevelText && (
              <View style={styles.infoRow}>
                <MaterialIcons name="euro" size={18} color={Colors.primary} />
                <Text style={styles.infoText}>Niveau de prix : {priceLevelText}</Text>
              </View>
            )}
          </View>

          {/* Ratings Cards */}
          <View style={styles.ratingsSection}>
            {/* Google Rating */}
            <View style={styles.ratingCard}>
              <Text style={styles.ratingCardLabel}>Note Google</Text>
              <View style={styles.ratingCardContent}>
                <Text style={styles.ratingCardNumber}>{place.rating?.toFixed(1) || '—'}</Text>
                <View style={{ flex: 1, minWidth: 70 }}>
                  <StarRating rating={place.rating || 0} size={14} />
                  <Text style={styles.ratingCardSubtext}>{place.user_ratings_total || 0} avis</Text>
                </View>
              </View>
            </View>

            {/* Restobox Rating */}
            <View style={[styles.ratingCard, styles.ratingCardRestobox]}>
              <Text style={styles.ratingCardLabel}>Note Restobox</Text>
              <View style={styles.ratingCardContent}>
                <Text style={[styles.ratingCardNumber, { color: Colors.primary }]}>
                  {communityAvg != null ? communityAvg.toFixed(1) : '—'}
                </Text>
                <View style={{ flex: 1, minWidth: 70 }}>
                  <StarRating rating={communityAvg || 0} size={14} />
                  <Text style={styles.ratingCardSubtext}>{communityCount} avis</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Photos Gallery */}
          {place.photos && place.photos.length > 1 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.galleryScroll} contentContainerStyle={styles.galleryContainer}>
              {place.photos.slice(1, 6).map((photo: any, index: number) => (
                <Image key={index} source={{ uri: getPhotoUrl(photo.photo_reference, 400) }} style={styles.galleryImage} contentFit="cover" transition={200} />
              ))}
            </ScrollView>
          )}

          {/* CTA */}
          <Button 
            title="J'y étais aussi" 
            icon="edit-square" 
            onPress={() => {
              const city = place?.address_components?.find((c: any) => c.types.includes('locality'))?.long_name || 'Inconnue';
              const photoUrl = place?.photos?.length > 0 ? getPhotoUrl(place.photos[0].photo_reference, 400) : '';
              router.push({ 
                pathname: '/log-visit', 
                params: { 
                  restaurantId: id, 
                  restaurantName: place.name, 
                  googlePlaceId: id,
                  city: city,
                  address: place.formatted_address || '',
                  photoUrl: photoUrl,
                  priceLevel: place.price_level || 2
                } 
              });
            }}
            style={styles.logButton}
            fullWidth
          />

          <View style={styles.divider} />

          {/* Community Reviews Preview */}
          <View style={styles.reviewsHeader}>
            <Text style={styles.sectionTitle}>Avis de la communauté</Text>
          </View>

          <View style={styles.reviewsList}>
            {loadingReviews ? (
              <View>
                <ReviewSkeleton />
                <ReviewSkeleton />
                <ReviewSkeleton />
              </View>
            ) : communityReviews.length > 0 ? (
              communityReviews
                .filter((r: any) => !blockedIds.includes(r.profile?.id))
                .slice(0, 3)
                .map((item: any) => {
                const likesCount = item.likes?.length || 0;
                const isLikedByMe = item.likes?.some((l: any) => l.user_id === user?.id);

                return (
                  <ReviewCard
                    key={item.id}
                    userName={(item.visibility === 'anonyme') ? 'Anonyme' : (item.profile as any)?.pseudo || 'Utilisateur'}
                    userAvatar={(item.visibility === 'anonyme') ? null : (item.profile as any)?.avatar_url || null}
                    timeAgo={new Date(item.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
                    status={item.status}
                    photoUrl={item.food_photo_url || ''}
                    restaurantName={place.name}
                    rating={Number(item.rating)}
                    reviewText={item.review_text}
                    isAnonymous={item.is_anonymous}
                    likesCount={likesCount}
                    isLikedByMe={isLikedByMe}
                    style={styles.reviewCard}
                    onUserPress={() => {
                      if (item.visibility !== 'anonyme' && !item.is_anonymous && (item.profile as any)?.id) {
                        router.push(`/user/${(item.profile as any).id}`);
                      }
                    }}
                    onLikePress={() => handleLike(item.id, isLikedByMe)}
                    onOptionsPress={() => showOptions(item.id, (item.profile as any)?.id, item.is_anonymous)}
                  />
                );
              })
            ) : (
              <View style={styles.emptyState}>
                <MaterialIcons name="rate-review" size={40} color={Colors.onSurfaceVariant} />
                <Text style={styles.emptyText}>Aucun avis pour le moment.</Text>
                <Text style={styles.emptySubtext}>Soyez le premier à partager votre expérience !</Text>
              </View>
            )}
          </View>

          {/* Voir plus button */}
          {communityCount > 3 && (
            <TouchableOpacity
              style={styles.seeMoreButton}
              onPress={() => router.push({ pathname: '/restaurant/reviews', params: { googlePlaceId: id, restaurantName: place.name } })}
            >
              <Text style={styles.seeMoreText}>Voir les {communityCount} avis</Text>
              <MaterialIcons name="chevron-right" size={20} color={Colors.primary} />
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surface },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.surfaceCream },
  errorText: { fontFamily: Fonts.bodySemiBold, fontSize: FontSizes.bodyLg.fontSize, color: Colors.onSurfaceVariant, marginTop: Spacing.md },
  headerNav: {
    position: 'absolute', top: 0, left: 0, right: 0, height: 90,
    paddingTop: 45, paddingHorizontal: Spacing.containerMargin,
    flexDirection: 'row', justifyContent: 'space-between', zIndex: 10,
  },
  iconButton: {
    width: 40, height: 40, borderRadius: BorderRadius.full,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    alignItems: 'center', justifyContent: 'center', ...Shadows.card,
  },
  scrollContent: { paddingBottom: Spacing.xl * 2 },
  heroContainer: { width: '100%', height: 350, position: 'relative' },
  heroImage: { width: '100%', height: '100%' },
  heroOverlay: {
    position: 'absolute', bottom: 0, left: 0, right: 0, height: 150,
    justifyContent: 'flex-end', padding: Spacing.containerMargin,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  categoryBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: Spacing.sm, paddingVertical: 4,
    borderRadius: BorderRadius.full, alignSelf: 'flex-start', marginBottom: Spacing.sm,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)',
  },
  categoryText: {
    fontFamily: Fonts.bodySemiBold, fontSize: FontSizes.labelMd.fontSize,
    color: '#FFFFFF', textTransform: 'uppercase', letterSpacing: 1,
  },
  heroTitle: {
    fontFamily: Fonts.heading, fontSize: FontSizes.headlineLgMobile.fontSize,
    color: '#FFFFFF', textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 4,
  },
  detailsContainer: { padding: Spacing.containerMargin },
  infoSection: {
    backgroundColor: Colors.surfaceContainerLowest, borderRadius: BorderRadius.xl,
    padding: Spacing.md, marginBottom: Spacing.lg, borderWidth: 1, borderColor: Colors.border,
  },
  infoRow: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: Spacing.sm,
    borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  infoText: {
    fontFamily: Fonts.body, fontSize: FontSizes.bodyMd.fontSize,
    color: Colors.onSurfaceVariant, marginLeft: Spacing.sm, flex: 1,
  },
  ratingsSection: {
    flexDirection: 'row', gap: Spacing.md, marginBottom: Spacing.lg,
  },
  ratingCard: {
    flex: 1, backgroundColor: Colors.surfaceContainerLowest, borderRadius: BorderRadius.xl,
    padding: Spacing.md, borderWidth: 1, borderColor: Colors.border,
  },
  ratingCardRestobox: {
    borderColor: Colors.primary, borderWidth: 2,
  },
  ratingCardLabel: {
    fontFamily: Fonts.bodySemiBold, fontSize: FontSizes.labelMd.fontSize,
    color: Colors.onSurfaceVariant, marginBottom: Spacing.sm, textTransform: 'uppercase', letterSpacing: 0.5,
  },
  ratingCardContent: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, flexWrap: 'wrap'
  },
  ratingCardNumber: {
    fontFamily: Fonts.heading, fontSize: 32, color: Colors.onSurface,
  },
  ratingCardSubtext: {
    fontFamily: Fonts.body, fontSize: FontSizes.labelMd.fontSize,
    color: Colors.onSurfaceVariant, marginTop: 2,
  },
  galleryScroll: { marginBottom: Spacing.lg },
  galleryContainer: { gap: Spacing.sm },
  galleryImage: {
    width: 150, height: 120, borderRadius: BorderRadius.lg,
    backgroundColor: Colors.surfaceContainer,
  },
  logButton: { marginBottom: Spacing.lg },
  divider: { height: 1, backgroundColor: Colors.border, marginBottom: Spacing.lg },
  reviewsHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontFamily: Fonts.bodyBold, fontSize: FontSizes.titleLg.fontSize,
    color: Colors.onSurface,
  },
  reviewsList: { gap: Spacing.md },
  reviewCard: { marginBottom: Spacing.sm },
  emptyState: { alignItems: 'center', paddingVertical: Spacing.xl * 2 },
  emptyText: {
    fontFamily: Fonts.bodySemiBold, fontSize: FontSizes.bodyLg.fontSize,
    color: Colors.onSurfaceVariant, marginTop: Spacing.md, textAlign: 'center',
  },
  emptySubtext: {
    fontFamily: Fonts.body, fontSize: FontSizes.bodyMd.fontSize,
    color: Colors.onSurfaceVariant, marginTop: Spacing.xs, textAlign: 'center',
  },
  seeMoreButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: Spacing.md, marginTop: Spacing.md,
    backgroundColor: Colors.surfaceContainerLowest, borderRadius: BorderRadius.full,
    borderWidth: 1, borderColor: Colors.primary,
  },
  seeMoreText: {
    fontFamily: Fonts.bodySemiBold, fontSize: FontSizes.bodyMd.fontSize,
    color: Colors.primary, marginRight: Spacing.xs,
  },
});
