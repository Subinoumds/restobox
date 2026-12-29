import React, { useState, useMemo } from 'react';
import { View, StyleSheet, SectionList, ActivityIndicator, Text, TouchableOpacity, ScrollView, Modal, Dimensions, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Colors, Spacing, Fonts, FontSizes, BorderRadius, Shadows, ScrapbookColors, ScrapbookFonts } from '../../constants/Colors';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useAlert } from '../../contexts/AlertContext';
import { useWatchlist } from '../../contexts/WatchlistContext';
import { PlacesAutocomplete } from '../../components/PlacesAutocomplete';
import { RouletteModal } from '../../components/RouletteModal';
import { getPlacePhotoUrl } from '../../lib/googlePlaces';
import { MaterialIcons, Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { StarRating } from '../../components/ui/StarRating';
import { ReviewSkeleton } from '../../components/ReviewSkeleton';
import { Share as RNShare } from 'react-native';
import * as Haptics from 'expo-haptics';

const DashedLine = ({ marginTop = 14 }: { marginTop?: number }) => (
  <View style={{ flexDirection: 'row', overflow: 'hidden', width: '100%', height: 1.5, opacity: 0.5, marginTop, marginBottom: 12 }}>
    {Array.from({ length: 40 }).map((_, i) => (
      <View key={i} style={{ width: 5, height: 1.5, backgroundColor: ScrapbookColors.ink, marginRight: 4 }} />
    ))}
  </View>
);

export default function DiaryScreen() {
  const { user, profile } = useAuth();
  const { items: watchlistItems, removeItem: removeFromWatchlist, toggleSave, isSaved } = useWatchlist();
  const queryClient = useQueryClient();
  const { showAlert } = useAlert();
  const [activeTab, setActiveTab] = useState<'visits' | 'watchlist'>('visits');
  const [isAddWatchlistVisible, setIsAddWatchlistVisible] = useState(false);
  const [showWatchlistRoulette, setShowWatchlistRoulette] = useState(false);
  const [selectedPhotos, setSelectedPhotos] = useState<string[]>([]);
  const [isPhotoModalVisible, setIsPhotoModalVisible] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const screenWidth = Dimensions.get('window').width;

  const { data: visits, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['my-visits', user?.id],
    queryFn: async () => {
      if (!user) return [];
      
      const { data, error } = await supabase
        .from('visits')
        .select(`
          id,
          rating,
          review_text,
          food_photo_url,
          food_photos,
          created_at,
          status,
          visibility,
          restaurants (
            id,
            name,
            city,
            photo_url
          ),
          likes(user_id)
        `)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const sections = useMemo(() => {
    if (!visits) return [];
    const groups: Record<string, any[]> = {};
    visits.forEach((visit) => {
      const resto = Array.isArray(visit.restaurants) ? visit.restaurants[0] : visit.restaurants;
      const city = resto?.city || 'Ville inconnue';
      if (!groups[city]) groups[city] = [];
      groups[city].push(visit);
    });
    
    // Convert to SectionList format
    return Object.keys(groups).sort().map(city => ({
      title: city,
      data: groups[city]
    }));
  }, [visits]);

  const openPhotos = (photos: string[]) => {
    setSelectedPhotos(photos);
    setIsPhotoModalVisible(true);
  };

  const toggleVisibility = async (visitId: string, currentVisibility: string) => {
    try {
      setActionLoadingId(visitId);
      const newVisibility = currentVisibility === 'public' ? 'anonyme' : 'public';
      
      const { error } = await supabase
        .from('visits')
        .update({ visibility: newVisibility })
        .eq('id', visitId);

      if (error) throw error;
      await queryClient.invalidateQueries(); // Clear all caches to avoid stale public profiles
    } catch (e: any) {
      showAlert('Erreur', 'Impossible de modifier la visibilité.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const deleteVisit = (visitId: string) => {
    showAlert(
      'Supprimer',
      'Voulez-vous vraiment supprimer cet avis ? Cette action est irréversible.',
      [
        { text: 'Annuler', style: 'cancel' },
        { 
          text: 'Supprimer', 
          style: 'destructive',
          onPress: async () => {
            try {
              setActionLoadingId(visitId);
              const { error } = await supabase
                .from('visits')
                .delete()
                .eq('id', visitId);

              if (error) throw error;
              await queryClient.invalidateQueries(); // Clear all caches
            } catch (e: any) {
              showAlert('Erreur', 'Impossible de supprimer cet avis.');
            } finally {
              setActionLoadingId(null);
            }
          }
        }
      ]
    );
  };

  if (isLoading && !visits) {
    return (
      <View style={{ flex: 1, backgroundColor: ScrapbookColors.kraft, paddingTop: 60, paddingHorizontal: 20 }}>
        <ReviewSkeleton />
        <ReviewSkeleton />
      </View>
    );
  }

  return (
    <View style={styles.device}>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.topbar}>
          <Text style={styles.wordmark}>Mon <Text style={styles.wordmarkHighlight}>Journal</Text></Text>
        </View>

        {/* Segmented Control: Mes visites / À tester */}
        <View style={styles.tabsRow}>
          <TouchableOpacity
            style={[styles.tabPill, activeTab === 'visits' && styles.tabPillActive]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setActiveTab('visits');
            }}
            activeOpacity={0.85}
          >
            <MaterialIcons
              name="menu-book"
              size={15}
              color={activeTab === 'visits' ? '#FFF' : ScrapbookColors.ink}
            />
            <Text style={[styles.tabPillText, activeTab === 'visits' && styles.tabPillTextActive]}>
              Mes visites ({visits?.length || 0})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabPill, activeTab === 'watchlist' && styles.tabPillActive]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setActiveTab('watchlist');
            }}
            activeOpacity={0.85}
          >
            <MaterialIcons
              name="bookmark"
              size={15}
              color={activeTab === 'watchlist' ? '#FFF' : ScrapbookColors.coral}
            />
            <Text style={[styles.tabPillText, activeTab === 'watchlist' && styles.tabPillTextActive]}>
              À tester ({watchlistItems.length})
            </Text>
          </TouchableOpacity>
        </View>

        {activeTab === 'watchlist' ? (
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            {watchlistItems.length === 0 ? (
              <View style={styles.empty}>
                <View style={styles.emptyIconWrap}>
                  <MaterialIcons name="bookmark-border" size={38} color={ScrapbookColors.coral} />
                </View>
                <Text style={styles.emptyTitle}>Ta liste « À tester » est vide</Text>
                <Text style={styles.emptySub}>
                  Appuie sur le marque-page d'un resto sur le Feed{'\n'}ou la Carte pour le garder pour ton prochain dîner.
                </Text>
              </View>
            ) : (
              <View style={styles.watchlistContainer}>
                {watchlistItems.length >= 2 && (
                  <TouchableOpacity
                    style={styles.rouletteBanner}
                    activeOpacity={0.85}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      setShowWatchlistRoulette(true);
                    }}
                  >
                    <MaterialIcons name="casino" size={20} color="#FFF" />
                    <Text style={styles.rouletteBannerText}>
                      Tirer un resto au sort dans ma liste 🎲
                    </Text>
                  </TouchableOpacity>
                )}
                {watchlistItems.map((resto) => (
                  <TouchableOpacity
                    key={resto.place_id}
                    style={styles.watchlistCard}
                    activeOpacity={0.85}
                    onPress={() => router.push(`/restaurant/${resto.place_id}`)}
                  >
                    {resto.photoUrl ? (
                      <Image source={{ uri: resto.photoUrl }} style={styles.watchlistThumb} contentFit="cover" />
                    ) : (
                      <View style={[styles.watchlistThumb, styles.watchlistThumbPlaceholder]}>
                        <MaterialIcons name="restaurant" size={24} color={ScrapbookColors.ink} style={{ opacity: 0.4 }} />
                      </View>
                    )}

                    <View style={styles.watchlistInfo}>
                      <Text style={styles.watchlistName} numberOfLines={1}>{resto.name}</Text>
                      {!!resto.city && (
                        <Text style={styles.watchlistCity} numberOfLines={1}>{resto.city}</Text>
                      )}
                      <View style={styles.watchlistActions}>
                        {resto.rating ? (
                          <View style={styles.watchlistRatingPill}>
                            <Text style={styles.watchlistRatingText}>★ {Number(resto.rating).toFixed(1)}</Text>
                          </View>
                        ) : null}
                        <TouchableOpacity
                          style={styles.watchlistLogBtn}
                          onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            router.push({
                              pathname: '/log-visit',
                              params: {
                                restaurantId: resto.place_id,
                                restaurantName: resto.name,
                                googlePlaceId: resto.place_id,
                                city: resto.city || 'Inconnue',
                                address: resto.address || '',
                                photoUrl: resto.photoUrl || '',
                                priceLevel: String(resto.priceLevel || 2),
                              },
                            });
                          }}
                        >
                          <MaterialIcons name="edit-note" size={14} color="#FFF" />
                          <Text style={styles.watchlistLogBtnText}>Noter</Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    <TouchableOpacity
                      style={styles.watchlistRemoveBtn}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        removeFromWatchlist(resto.place_id);
                      }}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <MaterialIcons name="bookmark" size={20} color={ScrapbookColors.coral} />
                    </TouchableOpacity>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </ScrollView>
        ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.scroll}
          refreshing={isRefetching}
          onRefresh={refetch}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={() => (
            <View style={styles.empty}>
              <View style={styles.emptyIconWrap}>
                <MaterialIcons name="menu-book" size={38} color={ScrapbookColors.ink} style={{ opacity: 0.5 }} />
              </View>
              <Text style={styles.emptyTitle}>Pas d'autre visite pour le moment</Text>
              <Text style={styles.emptySub}>Ajoute un nouveau ticket pour{'\n'}continuer ton carnet.</Text>
            </View>
          )}
          renderSectionHeader={({ section: { title } }) => (
            <View style={styles.header}>
              <View style={styles.location}>
                <MaterialIcons name="place" size={16} color={ScrapbookColors.coral} />
                <Text style={styles.locationText}>{title}</Text>
                <View style={styles.locationUnderline} />
              </View>
            </View>
          )}
          renderItem={({ item }) => {
            const restaurantData = Array.isArray(item.restaurants) ? item.restaurants[0] : item.restaurants;
            const restaurantName = restaurantData?.name || 'Restaurant Inconnu';
            
            let photosToShow: string[] = [];
            if (item.food_photos && item.food_photos.length > 0) {
              photosToShow = item.food_photos;
            } else if (item.food_photo_url) {
              photosToShow = [item.food_photo_url];
            }

            const dateObj = new Date(item.created_at);
            const day = dateObj.getDate().toString().padStart(2, '0');
            const month = dateObj.toLocaleDateString('fr-FR', { month: 'short' }).toUpperCase().replace('.', '');
            const year = dateObj.getFullYear();

            return (
              <View style={styles.entry}>
                <View style={styles.datebadge}>
                  <Text style={styles.datebadgeD}>{day}</Text>
                  <Text style={styles.datebadgeM}>{month}</Text>
                  <Text style={styles.datebadgeY}>{year}</Text>
                </View>

                <View style={styles.card}>
                  <View style={styles.cardTop}>
                    <Text style={styles.restoName} numberOfLines={2}>{restaurantName}</Text>
                    <View style={[
                      styles.status, 
                      item.status === 'valide' && styles.statusValid,
                      item.status === 'en_attente' && styles.statusPending,
                      item.status === 'rejete' && styles.statusRejected,
                    ]}>
                      <Text style={[styles.statusText, (item.status === 'valide' || item.status === 'rejete') && styles.statusTextValid]}>
                        {item.status === 'valide' ? 'Validé' : item.status === 'rejete' ? 'Rejeté' : 'En attente'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.starsRow}>
                    {[1, 2, 3, 4, 5].map((s) => (
                      <MaterialIcons key={s} name="star" size={13} color={s <= Math.round(item.rating) ? ScrapbookColors.coral : ScrapbookColors.ink + '40'} />
                    ))}
                    <Text style={styles.starsNum}>{item.rating.toFixed(1)}</Text>
                  </View>

                  {item.review_text ? (
                    <Text style={styles.review} numberOfLines={4}>{item.review_text}</Text>
                  ) : null}

                  {photosToShow.length > 0 && (
                    <ScrollView 
                      horizontal 
                      showsHorizontalScrollIndicator={false}
                      style={{ marginTop: 10, marginHorizontal: -10 }}
                      contentContainerStyle={{ paddingHorizontal: 10, paddingVertical: 10, gap: 10 }}
                    >
                      {photosToShow.map((photo, idx) => (
                        <TouchableOpacity 
                          key={idx} 
                          style={[
                            styles.thumb, 
                            idx % 3 === 0 && { transform: [{ rotate: '-4deg' }] },
                            idx % 3 === 1 && { transform: [{ rotate: '2deg' }] },
                            idx % 3 === 2 && { transform: [{ rotate: '-2deg' }] }
                          ]}
                          activeOpacity={0.8} 
                          onPress={() => openPhotos(photosToShow)}
                        >
                          <Image source={{ uri: photo }} style={styles.thumbInner} contentFit="cover" />
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  )}

                  <DashedLine marginTop={photosToShow.length > 0 ? 4 : 14} />
                  <View style={styles.cardFooter}>
                    <View style={styles.like}>
                      <MaterialIcons name="favorite" size={18} color={ScrapbookColors.coral} />
                      <Text style={styles.likeText}>{item.likes?.length || 0}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      {actionLoadingId === item.id ? (
                        <ActivityIndicator size="small" color={ScrapbookColors.ink} style={{ width: 30, height: 30 }} />
                      ) : (
                        <>
                          <TouchableOpacity style={styles.iconbtn} onPress={() => toggleVisibility(item.id, item.visibility)}>
                            <MaterialIcons name={item.visibility === 'anonyme' ? 'visibility-off' : 'visibility'} size={18} color={ScrapbookColors.ink} />
                          </TouchableOpacity>
                          <TouchableOpacity style={styles.iconbtn} onPress={() => deleteVisit(item.id)}>
                            <MaterialIcons name="delete-outline" size={18} color={ScrapbookColors.ink} />
                          </TouchableOpacity>
                        </>
                      )}
                    </View>
                  </View>
                </View>
              </View>
            );
          }}
        />
        )}

        <TouchableOpacity
          style={[
            styles.fab,
            activeTab === 'watchlist' && { backgroundColor: ScrapbookColors.cobalt },
          ]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            if (activeTab === 'watchlist') {
              setIsAddWatchlistVisible(true);
            } else {
              router.push('/log-visit');
            }
          }}
        >
          <MaterialIcons
            name={activeTab === 'watchlist' ? 'bookmark-add' : 'add'}
            size={24}
            color="#FFF"
          />
        </TouchableOpacity>

        {/* Add Restaurant to Watchlist Modal */}
        <Modal
          visible={isAddWatchlistVisible}
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={() => setIsAddWatchlistVisible(false)}
        >
          <SafeAreaView style={styles.watchlistModalContainer}>
            <View style={styles.watchlistModalHeader}>
              <Text style={styles.watchlistModalTitle}>Ajouter à tester</Text>
              <TouchableOpacity
                onPress={() => setIsAddWatchlistVisible(false)}
                style={styles.watchlistModalCloseBtn}
              >
                <MaterialIcons name="close" size={22} color={ScrapbookColors.ink} />
              </TouchableOpacity>
            </View>
            <PlacesAutocomplete
              placeholder="Rechercher un restaurant..."
              fetchDetails={true}
              includedPrimaryTypes={['restaurant', 'cafe', 'bakery']}
              includedRegionCodes={['fr']}
              onPress={async (data, details) => {
                if (!details) return;
                const city =
                  details.address_components?.find((c) => c.types.includes('locality'))?.long_name || '';
                const photoUrl = details.photos?.[0]?.name
                  ? getPlacePhotoUrl(details.photos[0].name, 400)
                  : null;
                if (!isSaved(details.place_id)) {
                  await toggleSave({
                    place_id: details.place_id,
                    name: details.name || data.structured_formatting.main_text,
                    city,
                    address: details.formatted_address,
                    photoUrl,
                    rating: details.rating,
                    priceLevel: details.price_level,
                  });
                }
                setIsAddWatchlistVisible(false);
              }}
              styles={{
                container: { flex: 1, padding: 16 },
                textInputContainer: {
                  backgroundColor: ScrapbookColors.card,
                  borderRadius: 14,
                  borderWidth: 2.5,
                  borderColor: ScrapbookColors.ink,
                  paddingHorizontal: 12,
                  marginBottom: 12,
                },
                textInput: {
                  height: 48,
                  color: ScrapbookColors.ink,
                  fontFamily: ScrapbookFonts.workSansMedium,
                  fontSize: 14,
                },
              }}
            />
          </SafeAreaView>
        </Modal>

        <RouletteModal
          visible={showWatchlistRoulette}
          onClose={() => setShowWatchlistRoulette(false)}
          candidates={watchlistItems}
          title="Parmi tes envies 🎲"
        />

        {/* Fullscreen Photo Gallery Modal */}
        <Modal
          visible={isPhotoModalVisible}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setIsPhotoModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <SafeAreaView style={styles.modalSafeArea}>
              <View style={styles.modalHeader}>
                <TouchableOpacity 
                  style={styles.closeModalButton} 
                  activeOpacity={0.8}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setIsPhotoModalVisible(false);
                  }}
                  hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
                >
                  <MaterialIcons name="close" size={18} color={ScrapbookColors.ink} />
                  <Text style={styles.closeModalText}>Fermer</Text>
                </TouchableOpacity>
              </View>
              
              <ScrollView 
                horizontal 
                pagingEnabled 
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.galleryScrollContainer}
              >
                {selectedPhotos.map((photo, idx) => (
                  <View key={idx} style={[styles.galleryImageWrapper, { width: screenWidth }]}>
                    <Image 
                      source={{ uri: photo }} 
                      style={styles.fullScreenImage} 
                      contentFit="contain"
                    />
                    {selectedPhotos.length > 1 && (
                      <Text style={styles.galleryCounter}>{idx + 1} / {selectedPhotos.length}</Text>
                    )}
                  </View>
                ))}
              </ScrollView>
            </SafeAreaView>
          </View>
        </Modal>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  device: {
    flex: 1,
    backgroundColor: ScrapbookColors.kraft,
  },
  topbar: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 6,
    zIndex: 2,
  },
  wordmark: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 22,
    color: ScrapbookColors.ink,
    textAlign: 'center',
  },
  wordmarkHighlight: {
    color: ScrapbookColors.coral,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 8,
    zIndex: 2,
  },
  location: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
  },
  locationText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 16,
    color: ScrapbookColors.ink,
  },
  locationUnderline: {
    position: 'absolute',
    left: 0,
    right: -6,
    bottom: -2,
    height: 8,
    backgroundColor: 'rgba(255,201,60,.7)',
    zIndex: -1,
    borderRadius: 2,
  },
  scroll: {
    paddingTop: 14,
    paddingBottom: 130,
  },
  entry: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 20,
    marginBottom: 26,
  },
  datebadge: {
    width: 60,
    height: 76,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    transform: [{ rotate: '-3deg' }],
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 4,
  },
  datebadgeD: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 24,
    color: ScrapbookColors.coral,
    lineHeight: 24,
  },
  datebadgeM: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 9.5,
    color: ScrapbookColors.ink,
    letterSpacing: 0.5,
    marginTop: 4,
  },
  datebadgeY: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 9,
    color: ScrapbookColors.ink,
    opacity: 0.55,
  },
  card: {
    flex: 1,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 16,
    padding: 16,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 5,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  restoName: {
    flex: 1,
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 18,
    color: ScrapbookColors.ink,
    lineHeight: 21,
  },
  status: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: ScrapbookColors.ink,
  },
  statusPending: {
    backgroundColor: ScrapbookColors.sunflower,
  },
  statusValid: {
    backgroundColor: ScrapbookColors.teal,
  },
  statusRejected: {
    backgroundColor: ScrapbookColors.coral,
  },
  statusText: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 9.5,
    textTransform: 'uppercase',
    color: ScrapbookColors.ink,
  },
  statusTextValid: {
    color: '#FFF',
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 8,
  },
  starsNum: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 12.5,
    color: ScrapbookColors.ink,
    marginLeft: 4,
  },
  review: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 13,
    lineHeight: 20,
    color: ScrapbookColors.ink,
    opacity: 0.85,
    marginTop: 10,
  },
  photostrip: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
    paddingTop: 2,
  },
  thumb: {
    width: 76,
    height: 76,
    borderRadius: 4,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    padding: 3,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 2, height: 3 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 3,
  },
  thumbInner: {
    width: '100%',
    height: '100%',
    borderRadius: 2,
    backgroundColor: ScrapbookColors.ink,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    opacity: 0.9,
  },
  like: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  likeText: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 13,
    color: ScrapbookColors.ink,
  },
  iconbtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    backgroundColor: ScrapbookColors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    marginHorizontal: 20,
    marginTop: 30,
    padding: 30,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderStyle: 'dashed',
    borderRadius: 16,
    alignItems: 'center',
  },
  emptyIconWrap: {
    marginBottom: 8,
  },
  emptyTitle: {
    fontFamily: ScrapbookFonts.caveat,
    fontSize: 20,
    color: ScrapbookColors.ink,
    textAlign: 'center',
  },
  emptySub: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 12,
    color: ScrapbookColors.ink,
    opacity: 0.6,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 114,
    zIndex: 11,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: ScrapbookColors.coral,
    borderWidth: 3,
    borderColor: ScrapbookColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-4deg' }],
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(18, 14, 10, 0.94)',
  },
  modalSafeArea: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
    zIndex: 20,
  },
  closeModalButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 14,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 2.5, height: 2.5 },
    shadowOpacity: 0.3,
    shadowRadius: 0,
    elevation: 4,
  },
  closeModalText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 13.5,
    color: ScrapbookColors.ink,
  },
  galleryScrollContainer: {
    alignItems: 'center',
  },
  galleryImageWrapper: {
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullScreenImage: {
    width: '100%',
    height: '80%',
  },
  galleryCounter: {
    position: 'absolute',
    bottom: 40,
    color: '#FFF',
    fontFamily: ScrapbookFonts.workSansSemiBold,
    fontSize: 16,
  },
  tabsRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 8,
  },
  tabPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    backgroundColor: ScrapbookColors.card,
  },
  tabPillActive: {
    backgroundColor: ScrapbookColors.ink,
  },
  tabPillText: {
    fontFamily: ScrapbookFonts.bricolage,
    fontSize: 13,
    color: ScrapbookColors.ink,
  },
  tabPillTextActive: {
    color: '#FFF',
  },
  watchlistContainer: {
    paddingHorizontal: 20,
    gap: 14,
  },
  rouletteBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: ScrapbookColors.coral,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    paddingVertical: 12,
    paddingHorizontal: 16,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.9,
    shadowRadius: 0,
    elevation: 4,
  },
  rouletteBannerText: {
    fontFamily: ScrapbookFonts.bricolage,
    fontSize: 14,
    color: '#FFF',
  },
  watchlistCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ScrapbookColors.card,
    borderRadius: 16,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    padding: 10,
    gap: 12,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.9,
    shadowRadius: 0,
    elevation: 4,
  },
  watchlistThumb: {
    width: 68,
    height: 68,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: ScrapbookColors.ink,
  },
  watchlistThumbPlaceholder: {
    backgroundColor: ScrapbookColors.kraft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  watchlistInfo: {
    flex: 1,
    gap: 4,
  },
  watchlistName: {
    fontFamily: ScrapbookFonts.bricolage,
    fontSize: 15,
    color: ScrapbookColors.ink,
  },
  watchlistCity: {
    fontFamily: ScrapbookFonts.workSans,
    fontSize: 12,
    color: ScrapbookColors.ink,
    opacity: 0.65,
  },
  watchlistActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  watchlistRatingPill: {
    backgroundColor: ScrapbookColors.sunflower,
    borderWidth: 1.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  watchlistRatingText: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 10,
    color: ScrapbookColors.ink,
  },
  watchlistLogBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: ScrapbookColors.coral,
    borderWidth: 1.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  watchlistLogBtnText: {
    fontFamily: ScrapbookFonts.workSansSemiBold,
    fontSize: 11,
    color: '#FFF',
  },
  watchlistRemoveBtn: {
    padding: 6,
  },
  watchlistModalContainer: {
    flex: 1,
    backgroundColor: ScrapbookColors.kraft,
  },
  watchlistModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 2,
    borderBottomColor: ScrapbookColors.ink,
  },
  watchlistModalTitle: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 20,
    color: ScrapbookColors.ink,
  },
  watchlistModalCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
