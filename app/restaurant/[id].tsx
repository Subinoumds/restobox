import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Linking, Platform, Modal } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, router, Stack } from 'expo-router';
import { ScrapbookColors, ScrapbookFonts } from '../../constants/Colors';
import { MaterialIcons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { ReviewCard } from '../../components/ReviewCard';
import { ReviewSkeleton } from '../../components/ReviewSkeleton';
import { StarRating } from '../../components/ui/StarRating';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../contexts/AuthContext';
import { useWatchlist } from '../../contexts/WatchlistContext';
import { useReviewAction } from '../../hooks/useReviewAction';
import { getPlaceDetails, getPlacePhotoUrl, NormalizedPlaceDetails } from '../../lib/googlePlaces';
import { notifyUserById } from '../../lib/notifications';

export default function RestaurantDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, profile, blockedIds } = useAuth();
  const { isSaved, toggleSave } = useWatchlist();
  const { showOptions } = useReviewAction();
  const queryClient = useQueryClient();
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);

  // Fetch restaurant details from Google Places (New), with Supabase fallback
  const { data: place, isLoading: loadingPlace } = useQuery({
    queryKey: ['place-details', id],
    queryFn: async (): Promise<NormalizedPlaceDetails | null> => {
      if (!id) return null;
      try {
        const googlePlace = await getPlaceDetails(id);
        if (googlePlace) return googlePlace;
      } catch (err) {
        console.warn('[RestaurantDetail] Google Places failed, trying Supabase fallback:', err);
      }

      // Fallback: look up restaurant in Supabase by google_place_id or uuid
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
      const query = supabase.from('restaurants').select('*');
      const { data: dbResto } = await (isUuid
        ? query.eq('id', id)
        : query.eq('google_place_id', id)
      ).maybeSingle();

      if (!dbResto) return null;

      return {
        place_id: dbResto.google_place_id || dbResto.id,
        name: dbResto.name,
        formatted_address: dbResto.address || dbResto.city || '',
        address_components: dbResto.city
          ? [{ long_name: dbResto.city, short_name: dbResto.city, types: ['locality'] }]
          : [],
        geometry: { location: { lat: 0, lng: 0 } },
        rating: Number(dbResto.average_rating) || undefined,
        user_ratings_total: dbResto.validated_review_count || 0,
        photos: dbResto.photo_url
          ? [{ name: dbResto.photo_url, photo_reference: dbResto.photo_url }]
          : [],
        types: dbResto.categories?.length ? dbResto.categories : ['restaurant'],
        price_level: dbResto.price_level || 2,
      };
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
        const likedVisit = communityData?.reviews?.find((v: any) => v.id === visitId);
        const author = likedVisit ? (Array.isArray(likedVisit.profile) ? likedVisit.profile[0] : likedVisit.profile) : null;
        if (author?.id) {
          notifyUserById(
            author.id,
            'Nouveau like ❤️',
            `@${profile?.pseudo || 'Un foodie'} a aimé ton avis sur ${place?.name || 'un restaurant'}.`,
            { route: `/restaurant/${id}` },
            user.id
          ).catch(() => {});
        }
      }
    } catch (error) {
      console.error('Error toggling like:', error);
      queryClient.invalidateQueries({ queryKey: ['community-reviews-preview', id] });
    }
  };

  // Helpers
  const getPhotoUrl = (photoRef: string, maxWidth = 800) =>
    getPlacePhotoUrl(photoRef, maxWidth) || '';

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
    const hasCoords = lat !== 0 || lng !== 0;
    const query = encodeURIComponent(`${place.name} ${place.formatted_address || ''}`.trim());
    const url = Platform.select({
      ios: hasCoords ? `maps:0,0?q=${encodeURIComponent(place.name)}@${lat},${lng}` : `maps:0,0?q=${query}`,
      android: hasCoords ? `geo:0,0?q=${lat},${lng}(${encodeURIComponent(place.name)})` : `geo:0,0?q=${query}`,
    });
    if (url) Linking.openURL(url);
  };

  if (loadingPlace) {
    return (
      <View style={styles.loadingContainer}>
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator size="large" color={ScrapbookColors.ink} />
      </View>
    );
  }

  if (!place) {
    return (
      <View style={styles.loadingContainer}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.emptyState}>
          <MaterialIcons name="error-outline" size={44} color={ScrapbookColors.ink} style={{ opacity: 0.6 }} />
          <Text style={styles.emptyText}>Restaurant introuvable</Text>
          <Button title="Retour" onPress={() => router.back()} style={{ marginTop: 16 }} />
        </View>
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
      <Stack.Screen options={{ headerShown: false }} />

      {/* Header Floating Action Buttons */}
      <View style={styles.headerNav}>
        <TouchableOpacity style={styles.iconButton} onPress={() => router.back()} activeOpacity={0.8}>
          <MaterialIcons name="arrow-back" size={20} color={ScrapbookColors.ink} />
        </TouchableOpacity>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {place.website && (
            <TouchableOpacity style={styles.iconButton} onPress={() => place.website && Linking.openURL(place.website)} activeOpacity={0.8}>
              <MaterialIcons name="language" size={20} color={ScrapbookColors.ink} />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[
              styles.iconButton,
              isSaved(id) && { backgroundColor: ScrapbookColors.coral, borderColor: ScrapbookColors.ink },
            ]}
            onPress={() => {
              const city = place?.address_components?.find((c: any) => c.types.includes('locality'))?.long_name || '';
              toggleSave({
                place_id: id || place.place_id,
                name: place.name,
                city,
                address: place.formatted_address,
                photoUrl: heroPhoto,
                rating: place.rating,
                priceLevel: place.price_level,
              });
            }}
            activeOpacity={0.8}
          >
            <MaterialIcons
              name={isSaved(id) ? 'bookmark' : 'bookmark-border'}
              size={20}
              color={isSaved(id) ? '#FFF' : ScrapbookColors.ink}
            />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} bounces={false} showsVerticalScrollIndicator={false}>
        {/* Hero Image Header */}
        <TouchableOpacity 
          style={styles.heroContainer} 
          activeOpacity={heroPhoto ? 0.9 : 1}
          onPress={() => heroPhoto && setSelectedPhoto(heroPhoto)}
        >
          {heroPhoto ? (
            <Image source={{ uri: heroPhoto }} style={styles.heroImage} contentFit="cover" transition={300} />
          ) : (
            <View style={[styles.heroImage, { backgroundColor: ScrapbookColors.cobalt, justifyContent: 'center', alignItems: 'center' }]}>
              <MaterialIcons name="restaurant" size={64} color="#FFF" />
            </View>
          )}
          <View style={styles.heroOverlay}>
            <View style={styles.categoryBadge}>
              <Text style={styles.categoryText}>{getCategory(place.types)}</Text>
            </View>
            <Text style={styles.heroTitle}>{place.name}</Text>
          </View>
        </TouchableOpacity>

        <View style={styles.detailsContainer}>
          {/* Info Card */}
          <View style={styles.infoSection}>
            <TouchableOpacity style={styles.infoRow} onPress={openMaps} activeOpacity={0.7}>
              <MaterialIcons name="location-on" size={18} color={ScrapbookColors.coral} />
              <Text style={styles.infoText}>{place.formatted_address}</Text>
              <MaterialIcons name="chevron-right" size={18} color={ScrapbookColors.ink} style={{ opacity: 0.4 }} />
            </TouchableOpacity>

            {place.formatted_phone_number && (
              <TouchableOpacity style={styles.infoRow} onPress={() => Linking.openURL(`tel:${place.formatted_phone_number}`)} activeOpacity={0.7}>
                <MaterialIcons name="phone" size={18} color={ScrapbookColors.coral} />
                <Text style={styles.infoText}>{place.formatted_phone_number}</Text>
              </TouchableOpacity>
            )}

            {place.opening_hours && (
              <View style={styles.infoRow}>
                <MaterialIcons name="schedule" size={18} color={place.opening_hours.open_now ? '#059669' : ScrapbookColors.coral} />
                <Text style={[styles.infoText, { color: place.opening_hours.open_now ? '#059669' : ScrapbookColors.coral, fontFamily: ScrapbookFonts.workSansBold }]}>
                  {place.opening_hours.open_now ? 'Ouvert maintenant' : 'Fermé'}
                </Text>
              </View>
            )}

            {priceLevelText && (
              <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
                <MaterialIcons name="euro" size={18} color={ScrapbookColors.coral} />
                <Text style={styles.infoText}>Prix : {priceLevelText}</Text>
              </View>
            )}
          </View>

          {/* Ratings Cards Section */}
          <View style={styles.ratingsSection}>
            {/* Google Rating */}
            <View style={styles.ratingCard}>
              <Text style={styles.ratingCardLabel}>Note Google</Text>
              <View style={styles.ratingCardContent}>
                <Text style={styles.ratingCardNumber}>{place.rating?.toFixed(1) || '—'}</Text>
                <View style={{ flex: 1, minWidth: 60 }}>
                  <StarRating rating={place.rating || 0} size={14} />
                  <Text style={styles.ratingCardSubtext}>{place.user_ratings_total || 0} avis</Text>
                </View>
              </View>
            </View>

            {/* Restobox Rating */}
            <View style={[styles.ratingCard, styles.ratingCardRestobox]}>
              <Text style={[styles.ratingCardLabel, { color: ScrapbookColors.coral }]}>Note Restobox</Text>
              <View style={styles.ratingCardContent}>
                <Text style={[styles.ratingCardNumber, { color: ScrapbookColors.coral }]}>
                  {communityAvg != null ? communityAvg.toFixed(1) : '—'}
                </Text>
                <View style={{ flex: 1, minWidth: 60 }}>
                  <StarRating rating={communityAvg || 0} size={14} />
                  <Text style={styles.ratingCardSubtext}>{communityCount} avis</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Photos Gallery */}
          {place.photos && place.photos.length > 1 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.galleryScroll} contentContainerStyle={styles.galleryContainer}>
              {place.photos.slice(1, 10).map((photo: any, index: number) => {
                const fullUrl = getPhotoUrl(photo.photo_reference, 1200);
                const thumbUrl = getPhotoUrl(photo.photo_reference, 400);
                return (
                  <TouchableOpacity 
                    key={index} 
                    style={[styles.galleryItem, index % 2 === 0 ? { transform: [{ rotate: '-2deg' }] } : { transform: [{ rotate: '2deg' }] }]}
                    activeOpacity={0.8}
                    onPress={() => setSelectedPhoto(fullUrl)}
                  >
                    <Image source={{ uri: thumbUrl }} style={styles.galleryImage} contentFit="cover" transition={200} />
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          {/* Action Button CTA */}
          <TouchableOpacity 
            style={styles.logButton}
            activeOpacity={0.85}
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
          >
            <MaterialIcons name="edit-note" size={22} color="#FFF" />
            <Text style={styles.logButtonText}>J'y étais aussi</Text>
          </TouchableOpacity>

          {/* Divider line */}
          <View style={styles.divider} />

          {/* Community Reviews Section */}
          <Text style={styles.sectionTitle}>Avis de la communauté</Text>

          <View style={styles.reviewsList}>
            {loadingReviews ? (
              <View>
                <ReviewSkeleton />
                <ReviewSkeleton />
              </View>
            ) : communityReviews.length > 0 ? (
              communityReviews
                .filter((r: any) => !blockedIds.includes(r.profile?.id))
                .slice(0, 3)
                .map((item: any, idx: number) => {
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
                    index={idx}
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
                <MaterialIcons name="rate-review" size={40} color={ScrapbookColors.ink} style={{ opacity: 0.6 }} />
                <Text style={styles.emptyText}>Aucun avis pour le moment.</Text>
                <Text style={styles.emptySubtext}>Soyez le premier à partager votre expérience !</Text>
              </View>
            )}
          </View>

          {/* Voir plus button */}
          {communityCount > 3 && (
            <TouchableOpacity
              style={styles.seeMoreButton}
              activeOpacity={0.8}
              onPress={() => router.push({ pathname: '/restaurant/reviews', params: { googlePlaceId: id, restaurantName: place.name } })}
            >
              <Text style={styles.seeMoreText}>Voir les {communityCount} avis</Text>
              <MaterialIcons name="chevron-right" size={20} color={ScrapbookColors.ink} />
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      {/* Photo Preview Modal */}
      <Modal visible={!!selectedPhoto} transparent animationType="fade" onRequestClose={() => setSelectedPhoto(null)}>
        <TouchableOpacity 
          style={styles.photoModalOverlay} 
          activeOpacity={1} 
          onPress={() => setSelectedPhoto(null)}
        >
          <TouchableOpacity style={styles.photoModalClose} onPress={() => setSelectedPhoto(null)} activeOpacity={0.8}>
            <MaterialIcons name="close" size={24} color="#FFF" />
          </TouchableOpacity>
          {selectedPhoto && (
            <Image 
              source={{ uri: selectedPhoto }} 
              style={styles.photoModalImage} 
              contentFit="contain" 
            />
          )}
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ScrapbookColors.kraft,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: ScrapbookColors.kraft,
  },
  headerNav: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingTop: Platform.OS === 'ios' ? 54 : 34,
    paddingHorizontal: 24,
    flexDirection: 'row',
    justifyContent: 'space-between',
    zIndex: 20,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 0,
    elevation: 4,
  },
  scrollContent: {
    paddingBottom: 60,
  },
  heroContainer: {
    width: '100%',
    height: 320,
    position: 'relative',
    borderBottomWidth: 3,
    borderBottomColor: ScrapbookColors.ink,
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  categoryBadge: {
    backgroundColor: ScrapbookColors.sunflower,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
    alignSelf: 'flex-start',
    marginBottom: 8,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
  },
  categoryText: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 10.5,
    color: ScrapbookColors.ink,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  heroTitle: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 24,
    color: '#FFFFFF',
    textShadowColor: 'rgba(0, 0, 0, 0.6)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  detailsContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  infoSection: {
    backgroundColor: ScrapbookColors.card,
    borderRadius: 16,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    padding: 14,
    marginBottom: 16,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 0,
    elevation: 3,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1.5,
    borderBottomColor: 'rgba(36, 28, 20, 0.25)',
    borderStyle: 'dashed',
  },
  infoText: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 13,
    color: ScrapbookColors.ink,
    marginLeft: 10,
    flex: 1,
  },
  ratingsSection: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  ratingCard: {
    flex: 1,
    backgroundColor: ScrapbookColors.card,
    borderRadius: 14,
    padding: 12,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 0,
    elevation: 3,
  },
  ratingCardRestobox: {
    borderColor: ScrapbookColors.coral,
  },
  ratingCardLabel: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 10,
    color: ScrapbookColors.ink,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    opacity: 0.7,
  },
  ratingCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  ratingCardNumber: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 26,
    color: ScrapbookColors.ink,
  },
  ratingCardSubtext: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 10,
    color: ScrapbookColors.ink,
    opacity: 0.6,
    marginTop: 2,
  },
  galleryScroll: {
    marginBottom: 16,
  },
  galleryContainer: {
    gap: 10,
    paddingVertical: 6,
  },
  galleryItem: {
    width: 130,
    height: 100,
    borderRadius: 8,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    padding: 3,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 2, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 0,
    elevation: 3,
  },
  galleryImage: {
    width: '100%',
    height: '100%',
    borderRadius: 4,
  },
  logButton: {
    backgroundColor: ScrapbookColors.coral,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 20,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 16,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 0,
    elevation: 4,
  },
  logButtonText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 15,
    color: '#FFF',
  },
  divider: {
    height: 2,
    backgroundColor: ScrapbookColors.ink,
    opacity: 0.2,
    marginBottom: 16,
  },
  sectionTitle: {
    fontFamily: ScrapbookFonts.caveat,
    fontSize: 22,
    color: ScrapbookColors.ink,
    marginBottom: 12,
  },
  reviewsList: {
    gap: 10,
  },
  emptyState: {
    alignItems: 'center',
    padding: 24,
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
  seeMoreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    marginTop: 16,
    backgroundColor: ScrapbookColors.card,
    borderRadius: 20,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    gap: 4,
  },
  seeMoreText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 13.5,
    color: ScrapbookColors.ink,
  },
  photoModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoModalClose: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 50 : 30,
    right: 20,
    zIndex: 30,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoModalImage: {
    width: '90%',
    height: '75%',
  },
});
