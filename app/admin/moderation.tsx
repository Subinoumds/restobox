import React, { useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput, Modal, Dimensions, ActivityIndicator, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { ScrapbookColors, ScrapbookFonts } from '../../constants/Colors';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../../components/ui/Button';
import { StarRating } from '../../components/ui/StarRating';
import { MaterialIcons } from '@expo/vector-icons';
import { router, Stack } from 'expo-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import * as Haptics from 'expo-haptics';
import { useAlert } from '../../contexts/AlertContext';
import { notifyUserById, notifyFollowersOfValidatedVisit } from '../../lib/notifications';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function ModerationScreen() {
  const { profile, session } = useAuth();
  const queryClient = useQueryClient();
  const [rejectReason, setRejectReason] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const { showAlert } = useAlert();

  // Fetch pending visits
  const { data: queue, isLoading, refetch } = useQuery({
    queryKey: ['moderation-queue'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('visits')
        .select(`
          id, rating, review_text, receipt_photo_url, food_photo_url, created_at, status, visibility,
          profile:profiles(id, pseudo, avatar_url),
          restaurant:restaurants(id, name, city, google_place_id)
        `)
        .eq('status', 'en_attente')
        .order('created_at', { ascending: true });

      if (error) throw error;
      return data;
    },
  });

  // Validate mutation
  const validateMutation = useMutation({
    mutationFn: async (visitId: string) => {
      const { error } = await supabase
        .from('visits')
        .update({ status: 'valide' })
        .eq('id', visitId);
      if (error) throw error;
    },
    onMutate: (id) => setActionLoadingId(id),
    onSuccess: (_data, visitId) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const visit = queue?.find((v: any) => v.id === visitId) as any;
      if (visit) {
        const author = Array.isArray(visit.profile) ? visit.profile[0] : visit.profile;
        const resto = Array.isArray(visit.restaurant) ? visit.restaurant[0] : visit.restaurant;
        if (author?.id && resto?.name) {
          const cityPart = resto.city ? ` de ${resto.city}` : '';
          notifyUserById(
            author.id,
            'Avis validé ! 🎉',
            `Ton avis chez ${resto.name} est publié et compte dans le classement${cityPart}.`,
            { route: `/restaurant/${resto.google_place_id || resto.id}` }
          ).catch(() => {});

          if (visit.visibility === 'public') {
            notifyFollowersOfValidatedVisit({
              authorId: author.id,
              authorPseudo: author.pseudo || 'Un ami',
              restaurantName: resto.name,
              city: resto.city,
              rating: visit.rating,
              googlePlaceId: resto.google_place_id,
              restaurantId: resto.id,
            }).catch(() => {});
          }
        }
      }
      queryClient.invalidateQueries({ queryKey: ['moderation-queue'] });
    },
    onSettled: () => setActionLoadingId(null),
  });

  // Reject mutation
  const rejectMutation = useMutation({
    mutationFn: async ({ visitId, reason }: { visitId: string; reason: string }) => {
      const { error } = await supabase
        .from('visits')
        .update({ status: 'rejete', reject_reason: reason })
        .eq('id', visitId);
      if (error) throw error;
    },
    onMutate: (vars) => setActionLoadingId(vars.visitId),
    onSuccess: (_data, vars) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      const visit = queue?.find((v: any) => v.id === vars.visitId) as any;
      if (visit) {
        const author = Array.isArray(visit.profile) ? visit.profile[0] : visit.profile;
        const resto = Array.isArray(visit.restaurant) ? visit.restaurant[0] : visit.restaurant;
        if (author?.id && resto?.name) {
          notifyUserById(
            author.id,
            'Ticket non validé',
            `Ton ticket chez ${resto.name} n'a pas pu être validé : ${vars.reason}`,
            { route: '/(tabs)/diary' }
          ).catch(() => {});
        }
      }
      setSelectedId(null);
      setRejectReason('');
      queryClient.invalidateQueries({ queryKey: ['moderation-queue'] });
    },
    onSettled: () => setActionLoadingId(null),
  });

  // Security check
  if (!profile?.is_admin) {
    return (
      <SafeAreaView style={styles.container}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.centerContainer}>
          <View style={styles.emptyCard}>
            <MaterialIcons name="security" size={48} color={ScrapbookColors.coral} style={{ marginBottom: 12 }} />
            <Text style={styles.errorTitle}>Accès Refusé</Text>
            <Text style={styles.errorMessage}>Vous n'avez pas les droits d'administration.</Text>
            <Button title="Retour" onPress={() => router.back()} style={{ marginTop: 16 }} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const handleValidate = (id: string) => {
    showAlert('Valider cet avis ?', 'L\'avis sera publié et comptera dans les classements.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Valider', style: 'default', onPress: () => validateMutation.mutate(id) },
    ]);
  };

  const handleReject = (id: string) => {
    if (!rejectReason.trim()) {
      showAlert('Erreur', 'Veuillez préciser un motif de rejet.');
      return;
    }
    rejectMutation.mutate({ visitId: id, reason: rejectReason.trim() });
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 60) return `Il y a ${diffMins} min`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `Il y a ${diffHours}h`;
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  };

  const getAuthUrl = (url: string) => {
    if (!url) return '';
    return url.replace('/object/public/', '/object/authenticated/');
  };

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} activeOpacity={0.8}>
          <MaterialIcons name="arrow-back" size={20} color={ScrapbookColors.ink} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Modération</Text>
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{queue?.length || 0}</Text>
        </View>
      </View>

      {/* Info Banner */}
      <View style={styles.infoBanner}>
        <MaterialIcons name="info-outline" size={18} color={ScrapbookColors.ink} />
        <Text style={styles.infoText}>
          Vérifiez le ticket de caisse pour confirmer la visite. Zoomez sur l'image pour vérifier le nom du resto et la date.
        </Text>
      </View>

      <FlatList
        data={queue}
        keyExtractor={(item: any) => item.id}
        contentContainerStyle={styles.listContainer}
        refreshing={isLoading}
        onRefresh={refetch}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <MaterialIcons name="done-all" size={48} color={ScrapbookColors.teal} style={{ marginBottom: 12 }} />
            <Text style={styles.emptyTitle}>Tout est à jour !</Text>
            <Text style={styles.emptyText}>Il n'y a aucun avis en attente de validation.</Text>
          </View>
        }
        renderItem={({ item, index }: { item: any; index: number }) => {
          const userName = item.visibility === 'anonyme' ? 'Anonyme' : (item.profile as any)?.pseudo || '?';
          const restoName = (item.restaurant as any)?.name || 'Restaurant inconnu';
          const restoCity = (item.restaurant as any)?.city || '';

          return (
            <View style={[styles.card, index % 2 === 0 ? { transform: [{ rotate: '-0.8deg' }] } : { transform: [{ rotate: '0.8deg' }] }]}>
              {/* Card Header */}
              <View style={styles.cardHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.restaurantName}>{restoName}</Text>
                  <Text style={styles.submissionInfo}>
                    Par {userName} • {restoCity} • {formatDate(item.created_at)}
                  </Text>
                </View>
                <View style={styles.ratingBadge}>
                  <StarRating rating={Number(item.rating)} size={14} />
                  <Text style={styles.ratingText}>{Number(item.rating).toFixed(1)}</Text>
                </View>
              </View>

              {/* Review Text */}
              {item.review_text ? (
                <Text style={styles.reviewText}>"{item.review_text}"</Text>
              ) : (
                <Text style={[styles.reviewText, { fontStyle: 'italic', opacity: 0.6 }]}>
                  (Aucun commentaire)
                </Text>
              )}

              {/* Photos Row */}
              <View style={styles.photosRow}>
                {/* Receipt — PRIMARY */}
                <TouchableOpacity
                  style={styles.photoCard}
                  onPress={() => setZoomedImage(getAuthUrl(item.receipt_photo_url))}
                  activeOpacity={0.8}
                >
                  <Image 
                    source={{ 
                      uri: getAuthUrl(item.receipt_photo_url),
                      headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined
                    }} 
                    style={styles.photoImage} 
                    contentFit="cover" 
                    transition={200} 
                  />
                  <View style={styles.photoLabel}>
                    <MaterialIcons name="receipt" size={13} color="#FFF" />
                    <Text style={styles.photoLabelText}>Ticket</Text>
                  </View>
                  <View style={styles.zoomOverlay}>
                    <MaterialIcons name="zoom-in" size={20} color="#FFF" />
                  </View>
                </TouchableOpacity>

                {/* Food photo (if any) */}
                {item.food_photo_url && (
                  <TouchableOpacity
                    style={styles.photoCard}
                    onPress={() => setZoomedImage(item.food_photo_url)}
                    activeOpacity={0.8}
                  >
                    <Image source={{ uri: item.food_photo_url }} style={styles.photoImage} contentFit="cover" transition={200} />
                    <View style={[styles.photoLabel, { backgroundColor: ScrapbookColors.teal }]}>
                      <MaterialIcons name="restaurant" size={13} color="#FFF" />
                      <Text style={styles.photoLabelText}>Plat</Text>
                    </View>
                  </TouchableOpacity>
                )}
              </View>

              {/* Reject Reason Input */}
              {selectedId === item.id && (
                <View style={styles.rejectContainer}>
                  <Text style={styles.rejectLabel}>Motif de rejet :</Text>
                  <TextInput
                    style={styles.rejectInput}
                    placeholder="Ex: Ticket illisible, date incohérente, mauvais restaurant..."
                    placeholderTextColor={ScrapbookColors.ink + '60'}
                    value={rejectReason}
                    onChangeText={setRejectReason}
                    multiline
                    autoFocus
                  />
                </View>
              )}

              {/* Actions */}
              <View style={styles.actionsRow}>
                {selectedId === item.id ? (
                  <>
                    <TouchableOpacity
                      style={[styles.btnAction, { backgroundColor: ScrapbookColors.card }]}
                      onPress={() => { setSelectedId(null); setRejectReason(''); }}
                    >
                      <Text style={[styles.btnActionText, { color: ScrapbookColors.ink }]}>Annuler</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.btnAction, { backgroundColor: ScrapbookColors.coral }]}
                      onPress={() => handleReject(item.id)}
                      disabled={rejectMutation.isPending || actionLoadingId === item.id}
                    >
                      {rejectMutation.isPending || actionLoadingId === item.id ? (
                        <ActivityIndicator size="small" color="#FFF" />
                      ) : (
                        <Text style={[styles.btnActionText, { color: '#FFF' }]}>Confirmer le rejet</Text>
                      )}
                    </TouchableOpacity>
                  </>
                ) : actionLoadingId === item.id ? (
                  <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 12 }}>
                    <ActivityIndicator size="small" color={ScrapbookColors.ink} />
                  </View>
                ) : (
                  <>
                    <TouchableOpacity
                      style={[styles.btnAction, styles.btnReject]}
                      onPress={() => setSelectedId(item.id)}
                      activeOpacity={0.8}
                    >
                      <MaterialIcons name="close" size={18} color={ScrapbookColors.coral} />
                      <Text style={[styles.btnActionText, { color: ScrapbookColors.coral }]}>Rejeter</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.btnAction, styles.btnValidate]}
                      onPress={() => handleValidate(item.id)}
                      activeOpacity={0.8}
                    >
                      <MaterialIcons name="check" size={18} color="#FFF" />
                      <Text style={[styles.btnActionText, { color: '#FFF' }]}>Valider</Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>
            </View>
          );
        }}
      />

      {/* Image Zoom Modal */}
      <Modal visible={!!zoomedImage} transparent animationType="fade" onRequestClose={() => setZoomedImage(null)}>
        <TouchableOpacity
          style={styles.zoomModal}
          activeOpacity={1}
          onPress={() => setZoomedImage(null)}
        >
          <TouchableOpacity style={styles.zoomCloseBtn} onPress={() => setZoomedImage(null)} activeOpacity={0.8}>
            <MaterialIcons name="close" size={24} color="#FFF" />
          </TouchableOpacity>
          {zoomedImage && (
            <Image
              source={{ 
                uri: zoomedImage,
                headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined
              }}
              style={styles.zoomedImage}
              contentFit="contain"
              transition={200}
            />
          )}
          <Text style={styles.zoomHint}>Appuyez n'importe où pour fermer</Text>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ScrapbookColors.kraft,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  errorTitle: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 20,
    color: ScrapbookColors.coral,
    marginBottom: 6,
  },
  errorMessage: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 13,
    color: ScrapbookColors.ink,
    textAlign: 'center',
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 8,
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
  headerTitle: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 22,
    color: ScrapbookColors.ink,
    textAlign: 'center',
  },
  countBadge: {
    backgroundColor: ScrapbookColors.coral,
    borderRadius: 14,
    minWidth: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
  },
  countText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 13,
    color: '#FFF',
  },

  infoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    marginHorizontal: 20,
    marginVertical: 10,
    backgroundColor: ScrapbookColors.card,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
  },
  infoText: {
    flex: 1,
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 12,
    color: ScrapbookColors.ink,
    lineHeight: 16,
  },

  listContainer: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },

  card: {
    backgroundColor: ScrapbookColors.card,
    borderRadius: 18,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    padding: 16,
    marginBottom: 14,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 0,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  restaurantName: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 18,
    color: ScrapbookColors.ink,
  },
  submissionInfo: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 11,
    color: ScrapbookColors.ink,
    opacity: 0.65,
    marginTop: 2,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: ScrapbookColors.sunflower + '30',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: ScrapbookColors.ink,
  },
  ratingText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 13,
    color: ScrapbookColors.ink,
  },

  reviewText: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 13.5,
    lineHeight: 20,
    color: ScrapbookColors.ink,
    marginBottom: 12,
  },

  photosRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  photoCard: {
    flex: 1,
    height: 140,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: ScrapbookColors.cobalt,
    position: 'relative',
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  photoLabel: {
    position: 'absolute',
    top: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: ScrapbookColors.coral,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: ScrapbookColors.ink,
  },
  photoLabelText: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 10,
    color: '#FFF',
  },
  zoomOverlay: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  rejectContainer: {
    backgroundColor: ScrapbookColors.coral + '15',
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: ScrapbookColors.coral,
  },
  rejectLabel: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 12,
    color: ScrapbookColors.coral,
    marginBottom: 6,
  },
  rejectInput: {
    backgroundColor: '#FFF',
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    borderRadius: 10,
    padding: 10,
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 13,
    color: ScrapbookColors.ink,
    minHeight: 60,
  },

  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  btnAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
  },
  btnReject: {
    backgroundColor: ScrapbookColors.coral + '20',
  },
  btnValidate: {
    backgroundColor: '#059669',
  },
  btnActionText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 13.5,
  },

  emptyCard: {
    alignItems: 'center',
    padding: 30,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderStyle: 'dashed',
    borderRadius: 16,
    marginTop: 20,
  },
  emptyTitle: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 18,
    color: ScrapbookColors.ink,
    marginBottom: 4,
  },
  emptyText: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 12.5,
    color: ScrapbookColors.ink,
    opacity: 0.65,
    textAlign: 'center',
  },

  zoomModal: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomCloseBtn: {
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
  zoomedImage: {
    width: SCREEN_WIDTH - 40,
    height: SCREEN_WIDTH * 1.4,
  },
  zoomHint: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.6)',
    marginTop: 16,
  },
});
