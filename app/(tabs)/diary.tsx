import React, { useState, useMemo } from 'react';
import { View, StyleSheet, SectionList, ActivityIndicator, Text, TouchableOpacity, ScrollView, Modal, SafeAreaView, Dimensions, Alert } from 'react-native';
import { router } from 'expo-router';
import { Colors, Spacing, Fonts, FontSizes, BorderRadius, Shadows } from '../../constants/Colors';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useAlert } from '../../contexts/AlertContext';
import { MaterialIcons, Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { StarRating } from '../../components/ui/StarRating';
import { ReviewSkeleton } from '../../components/ReviewSkeleton';
import { Share as RNShare } from 'react-native';

export default function DiaryScreen() {
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();
  const { showAlert } = useAlert();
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
      <View style={[styles.container, { padding: Spacing.md }]}>
        <ReviewSkeleton />
        <ReviewSkeleton />
        <ReviewSkeleton />
      </View>
    );
  }

  if (visits?.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <MaterialIcons name="menu-book" size={64} color={Colors.outlineVariant} />
        <Text style={styles.emptyTitle}>Votre Journal est vide</Text>
        <Text style={styles.emptySubtitle}>Commencez à noter des restaurants pour remplir votre carnet personnel.</Text>
        <TouchableOpacity 
          style={styles.emptyButton}
          onPress={() => router.push('/log-visit')}
        >
          <Text style={styles.emptyButtonText}>Ajouter une visite</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContainer}
        refreshing={isRefetching}
        onRefresh={refetch}
        renderSectionHeader={({ section: { title } }) => (
          <View style={styles.sectionHeader}>
            <MaterialIcons name="place" size={20} color={Colors.primary} />
            <Text style={styles.sectionTitle}>{title}</Text>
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
          } else if (restaurantData?.photo_url) {
            photosToShow = [restaurantData.photo_url];
          }

          const dateObj = new Date(item.created_at);
          const day = dateObj.getDate();
          const month = dateObj.toLocaleDateString('fr-FR', { month: 'short' });
          const year = dateObj.getFullYear();

          return (
            <View style={styles.diaryEntry}>
              <View style={styles.dateColumn}>
                <Text style={styles.dateDay}>{day}</Text>
                <Text style={styles.dateMonth}>{month}</Text>
                <Text style={styles.dateYear}>{year}</Text>
              </View>

              <View style={styles.cardContent}>
                <View style={styles.cardHeader}>
                  <Text style={styles.restaurantName} numberOfLines={1}>{restaurantName}</Text>
                  {actionLoadingId === item.id ? (
                    <ActivityIndicator size="small" color={Colors.primary} />
                  ) : (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <TouchableOpacity onPress={() => toggleVisibility(item.id, item.visibility)}>
                        <MaterialIcons 
                          name={item.visibility === 'anonyme' ? 'visibility-off' : 'visibility'} 
                          size={20} 
                          color={Colors.onSurfaceVariant} 
                        />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => deleteVisit(item.id)}>
                        <MaterialIcons name="delete-outline" size={20} color={Colors.error} />
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
                
                <View style={styles.ratingRow}>
                  <StarRating rating={item.rating} size={16} />
                  <Text style={styles.ratingText}>{item.rating.toFixed(1)}</Text>
                  {item.status === 'en_attente' && (
                    <View style={styles.pendingBadge}>
                      <Text style={styles.pendingText}>En attente</Text>
                    </View>
                  )}
                </View>

                {item.review_text ? (
                  <Text style={styles.reviewText} numberOfLines={4}>
                    {item.review_text}
                  </Text>
                ) : null}

                {photosToShow.length > 0 && (
                  <ScrollView 
                    horizontal 
                    showsHorizontalScrollIndicator={false} 
                    style={styles.photosScroll}
                    contentContainerStyle={styles.photosScrollContent}
                  >
                    {photosToShow.map((photo, idx) => (
                      <TouchableOpacity key={idx} activeOpacity={0.8} onPress={() => openPhotos(photosToShow)}>
                        <Image 
                          source={{ uri: photo }} 
                          style={styles.thumbnail} 
                          transition={200}
                          contentFit="cover"
                          placeholder={undefined}
                          onError={() => console.log('Image failed to load:', photo)}
                        />
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                )}

                {/* Interaction Bar for Diary */}
                <View style={styles.interactionBar}>
                  <View style={styles.likeInfo}>
                    <MaterialIcons name="favorite" size={20} color={Colors.error} />
                    <Text style={styles.likeCount}>{item.likes?.length || 0}</Text>
                  </View>
                  <TouchableOpacity 
                    style={styles.shareButton}
                    onPress={() => {
                      RNShare.share({
                        message: `Découvre mon avis sur ${restaurantName} (Note : ${item.rating.toFixed(1)}/5) sur Miamboxd !`,
                        title: `Avis sur ${restaurantName}`,
                      });
                    }}
                  >
                    <MaterialIcons name="ios-share" size={20} color={Colors.onSurfaceVariant} />
                  </TouchableOpacity>
                </View>

              </View>
            </View>
          );
        }}
      />

      <TouchableOpacity 
        style={styles.fab}
        onPress={() => router.push('/log-visit')}
      >
        <MaterialIcons name="add" size={32} color="#FFFFFF" />
      </TouchableOpacity>

      {/* Fullscreen Photo Gallery Modal */}
      <Modal
        visible={isPhotoModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsPhotoModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <SafeAreaView style={styles.modalSafeArea}>
            <TouchableOpacity 
              style={styles.closeModalButton} 
              onPress={() => setIsPhotoModalVisible(false)}
            >
              <MaterialIcons name="close" size={28} color="#FFF" />
            </TouchableOpacity>
            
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.surfaceCream,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.surfaceCream,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.surfaceCream,
    padding: Spacing.xl,
  },
  emptyTitle: {
    fontFamily: Fonts.heading,
    fontSize: FontSizes.titleLg.fontSize,
    color: Colors.onSurface,
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  },
  emptySubtitle: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.bodyLg.fontSize,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
    marginBottom: Spacing.xl,
  },
  emptyButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.full,
  },
  emptyButtonText: {
    color: '#FFF',
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.labelLg.fontSize,
  },
  listContainer: {
    padding: Spacing.md,
    paddingTop: 110, // Increased to avoid header overlap
    paddingBottom: 120,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceCream,
    paddingVertical: Spacing.sm,
    marginBottom: Spacing.md,
    borderBottomWidth: 2,
    borderBottomColor: Colors.primary,
    alignSelf: 'flex-start',
    paddingRight: Spacing.md,
  },
  sectionTitle: {
    fontFamily: Fonts.heading,
    fontSize: FontSizes.titleLg.fontSize,
    color: Colors.primary,
    marginLeft: 4,
  },
  diaryEntry: {
    flexDirection: 'row',
    marginBottom: Spacing.xl,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingBottom: Spacing.md,
  },
  dateColumn: {
    width: 50,
    alignItems: 'center',
    paddingTop: 4,
  },
  dateDay: {
    fontFamily: Fonts.heading,
    fontSize: 24,
    color: Colors.primary,
    lineHeight: 28,
  },
  dateMonth: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.labelMd.fontSize,
    color: Colors.onSurfaceVariant,
    textTransform: 'uppercase',
  },
  dateYear: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.labelMd.fontSize,
    color: Colors.onSurfaceVariant,
    opacity: 0.7,
  },
  cardContent: {
    flex: 1,
    marginLeft: Spacing.sm,
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    ...Shadows.card,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  restaurantName: {
    fontFamily: Fonts.heading,
    fontSize: FontSizes.titleLg.fontSize,
    color: Colors.onSurface,
    flex: 1,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  ratingText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.labelMd.fontSize,
    color: Colors.onSurfaceVariant,
    marginLeft: Spacing.xs,
  },
  pendingBadge: {
    backgroundColor: Colors.surfaceContainerHigh,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    marginLeft: Spacing.sm,
  },
  pendingText: {
    fontFamily: Fonts.body,
    fontSize: 10,
    color: Colors.onSurfaceVariant,
  },
  reviewText: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.bodyMd.fontSize,
    lineHeight: FontSizes.bodyMd.lineHeight,
    color: Colors.onSurface,
    marginBottom: Spacing.sm,
  },
  photosScroll: {
    marginTop: Spacing.xs,
  },
  photosScrollContent: {
    gap: Spacing.sm,
    paddingRight: Spacing.md,
  },
  thumbnail: {
    width: 80,
    height: 100,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surfaceContainer,
  },
  interactionBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.md,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  likeInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  likeCount: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.bodyMd.fontSize,
    color: Colors.onSurfaceVariant,
  },
  shareButton: {
    padding: Spacing.xs,
  },
  fab: {
    position: 'absolute',
    bottom: 90,
    right: Spacing.xl,
    backgroundColor: Colors.primary,
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.card,
    zIndex: 10,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
  },
  modalSafeArea: {
    flex: 1,
  },
  closeModalButton: {
    position: 'absolute',
    top: 40,
    right: 20,
    zIndex: 20,
    padding: Spacing.sm,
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
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.bodyLg.fontSize,
  }
});
