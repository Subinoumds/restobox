import React, { useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Alert, TextInput, Modal, Dimensions } from 'react-native';
import { Image } from 'expo-image';
import { Colors, Fonts, FontSizes, BorderRadius, Spacing, Shadows } from '../../constants/Colors';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../../components/ui/Button';
import { StarRating } from '../../components/ui/StarRating';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import * as Haptics from 'expo-haptics';
import { useAlert } from '../../contexts/AlertContext';
import { ActivityIndicator } from 'react-native';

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
          restaurant:restaurants(id, name, city)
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
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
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
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      setSelectedId(null);
      setRejectReason('');
      queryClient.invalidateQueries({ queryKey: ['moderation-queue'] });
    },
    onSettled: () => setActionLoadingId(null),
  });

  // Security check
  if (!profile?.is_admin) {
    return (
      <View style={styles.centerContainer}>
        <MaterialIcons name="security" size={64} color={Colors.error} />
        <Text style={styles.errorTitle}>Accès Refusé</Text>
        <Text style={styles.errorMessage}>Vous n'avez pas les droits d'administration.</Text>
        <Button title="Retour" onPress={() => router.back()} style={{ marginTop: Spacing.lg }} />
      </View>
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
    // Convert public URL to authenticated endpoint
    return url.replace('/object/public/', '/object/authenticated/');
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialIcons name="arrow-back" size={24} color={Colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Modération</Text>
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{queue?.length || 0}</Text>
        </View>
      </View>

      {/* Info Banner */}
      <View style={styles.infoBanner}>
        <MaterialIcons name="info-outline" size={18} color={Colors.primary} />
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
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <MaterialIcons name="done-all" size={56} color={Colors.validated} />
            <Text style={styles.emptyTitle}>Tout est à jour !</Text>
            <Text style={styles.emptyText}>Il n'y a aucun avis en attente de validation.</Text>
          </View>
        }
        renderItem={({ item }: { item: any }) => {
          const userName = item.visibility === 'anonyme' ? 'Anonyme' : (item.profile as any)?.pseudo || '?';
          const restoName = (item.restaurant as any)?.name || 'Restaurant inconnu';
          const restoCity = (item.restaurant as any)?.city || '';

          return (
            <View style={styles.card}>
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
                <Text style={[styles.reviewText, { fontStyle: 'italic', color: Colors.outline }]}>
                  (Aucun commentaire)
                </Text>
              )}

              {/* Photos Row */}
              <View style={styles.photosRow}>
                {/* Receipt — PRIMARY */}
                <TouchableOpacity
                  style={styles.photoCard}
                  onPress={() => setZoomedImage(getAuthUrl(item.receipt_photo_url))}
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
                    <MaterialIcons name="receipt" size={14} color={Colors.onPrimary} />
                    <Text style={styles.photoLabelText}>Ticket</Text>
                  </View>
                  <View style={styles.zoomOverlay}>
                    <MaterialIcons name="zoom-in" size={22} color="#FFF" />
                  </View>
                </TouchableOpacity>

                {/* Food photo (if any) */}
                {item.food_photo_url && (
                  <TouchableOpacity
                    style={styles.photoCard}
                    onPress={() => setZoomedImage(item.food_photo_url)}
                  >
                    <Image source={{ uri: item.food_photo_url }} style={styles.photoImage} contentFit="cover" transition={200} />
                    <View style={[styles.photoLabel, { backgroundColor: Colors.secondary }]}>
                      <MaterialIcons name="restaurant" size={14} color={Colors.onSecondary} />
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
                    placeholderTextColor={Colors.onSurfaceVariant}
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
                    <Button
                      title="Annuler"
                      variant="ghost"
                      onPress={() => { setSelectedId(null); setRejectReason(''); }}
                      style={{ flex: 1 }}
                    />
                    <Button
                      title="Confirmer le rejet"
                      variant="danger"
                      onPress={() => handleReject(item.id)}
                      loading={rejectMutation.isPending || actionLoadingId === item.id}
                      style={{ flex: 1 }}
                    />
                  </>
                ) : actionLoadingId === item.id ? (
                  <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: Spacing.sm }}>
                    <ActivityIndicator size="small" color={Colors.primary} />
                  </View>
                ) : (
                  <>
                    <TouchableOpacity
                      style={styles.rejectBtn}
                      onPress={() => setSelectedId(item.id)}
                    >
                      <MaterialIcons name="close" size={20} color={Colors.error} />
                      <Text style={styles.rejectBtnText}>Rejeter</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.validateBtn}
                      onPress={() => handleValidate(item.id)}
                    >
                      <MaterialIcons name="check" size={20} color="#FFFFFF" />
                      <Text style={styles.validateBtnText}>Valider</Text>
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
          <TouchableOpacity style={styles.zoomCloseBtn} onPress={() => setZoomedImage(null)}>
            <MaterialIcons name="close" size={28} color="#FFF" />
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surfaceCream },
  centerContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl, backgroundColor: Colors.surfaceCream },
  errorTitle: { fontFamily: Fonts.heading, fontSize: FontSizes.headlineMd.fontSize, color: Colors.error, marginTop: Spacing.md, marginBottom: Spacing.xs },
  errorMessage: { fontFamily: Fonts.body, fontSize: FontSizes.bodyLg.fontSize, color: Colors.onSurfaceVariant, textAlign: 'center' },

  // Header
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingTop: 50, paddingBottom: Spacing.md, paddingHorizontal: Spacing.containerMargin,
    backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  backBtn: { marginRight: Spacing.sm },
  headerTitle: { fontFamily: Fonts.heading, fontSize: FontSizes.titleLg.fontSize, color: Colors.onSurface, flex: 1 },
  countBadge: {
    backgroundColor: Colors.primary, borderRadius: BorderRadius.full,
    minWidth: 28, height: 28, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8,
  },
  countText: { fontFamily: Fonts.bodySemiBold, fontSize: FontSizes.labelLg.fontSize, color: Colors.onPrimary },

  // Info Banner
  infoBanner: {
    flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm,
    padding: Spacing.md, marginHorizontal: Spacing.containerMargin, marginTop: Spacing.md,
    backgroundColor: Colors.surfaceContainerLowest, borderRadius: BorderRadius.lg,
    borderWidth: 1, borderColor: Colors.border,
  },
  infoText: { flex: 1, fontFamily: Fonts.body, fontSize: FontSizes.labelMd.fontSize, color: Colors.onSurfaceVariant, lineHeight: 18 },

  // List
  listContainer: { padding: Spacing.containerMargin, gap: Spacing.lg, paddingBottom: 100 },

  // Card
  card: {
    backgroundColor: Colors.surfaceContainerLowest, borderRadius: BorderRadius.xl,
    borderWidth: 1, borderColor: Colors.border, padding: Spacing.lg, ...Shadows.card,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: Spacing.md },
  restaurantName: { fontFamily: Fonts.bodyBold, fontSize: FontSizes.titleLg.fontSize, color: Colors.onSurface },
  submissionInfo: { fontFamily: Fonts.body, fontSize: FontSizes.labelMd.fontSize, color: Colors.onSurfaceVariant, marginTop: 2 },
  ratingBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Colors.surfaceContainerLow, paddingHorizontal: 10, paddingVertical: 6, borderRadius: BorderRadius.full },
  ratingText: { fontFamily: Fonts.bodyBold, fontSize: FontSizes.bodyMd.fontSize, color: Colors.star },

  reviewText: { fontFamily: Fonts.body, fontSize: FontSizes.bodyMd.fontSize, lineHeight: 22, color: Colors.onSurface, marginBottom: Spacing.md },

  // Photos
  photosRow: { flexDirection: 'row', gap: Spacing.md, marginBottom: Spacing.md },
  photoCard: { flex: 1, height: 160, borderRadius: BorderRadius.lg, overflow: 'hidden', backgroundColor: Colors.surfaceContainer, position: 'relative' },
  photoImage: { width: '100%', height: '100%' },
  photoLabel: {
    position: 'absolute', top: 8, left: 8,
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: Colors.primary, paddingHorizontal: 8, paddingVertical: 4, borderRadius: BorderRadius.full,
  },
  photoLabelText: { fontFamily: Fonts.bodySemiBold, fontSize: 11, color: '#FFFFFF' },
  zoomOverlay: {
    position: 'absolute', bottom: 8, right: 8,
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center',
  },

  // Reject
  rejectContainer: {
    backgroundColor: Colors.errorContainer + '30', padding: Spacing.md,
    borderRadius: BorderRadius.lg, marginBottom: Spacing.md, borderWidth: 1, borderColor: Colors.errorContainer,
  },
  rejectLabel: { fontFamily: Fonts.bodySemiBold, fontSize: FontSizes.labelMd.fontSize, color: Colors.error, marginBottom: Spacing.xs },
  rejectInput: {
    backgroundColor: Colors.surfaceContainerLowest, borderWidth: 1, borderColor: Colors.outlineVariant,
    borderRadius: BorderRadius.lg, padding: Spacing.md, fontFamily: Fonts.body, color: Colors.onSurface, minHeight: 60,
  },

  // Actions
  actionsRow: { flexDirection: 'row', gap: Spacing.md },
  rejectBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 12, borderRadius: BorderRadius.full,
    backgroundColor: Colors.errorContainer + '30', borderWidth: 1, borderColor: Colors.error + '40',
  },
  rejectBtnText: { fontFamily: Fonts.bodySemiBold, fontSize: FontSizes.bodyMd.fontSize, color: Colors.error },
  validateBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 12, borderRadius: BorderRadius.full, backgroundColor: Colors.validated,
  },
  validateBtnText: { fontFamily: Fonts.bodySemiBold, fontSize: FontSizes.bodyMd.fontSize, color: '#FFFFFF' },

  // Empty
  emptyState: { alignItems: 'center', justifyContent: 'center', paddingTop: Spacing.xl * 3 },
  emptyTitle: { fontFamily: Fonts.heading, fontSize: FontSizes.headlineMd.fontSize, color: Colors.validated, marginTop: Spacing.md, marginBottom: Spacing.xs },
  emptyText: { fontFamily: Fonts.body, fontSize: FontSizes.bodyLg.fontSize, color: Colors.onSurfaceVariant },

  // Zoom Modal
  zoomModal: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.95)',
    alignItems: 'center', justifyContent: 'center',
  },
  zoomCloseBtn: { position: 'absolute', top: 50, right: 20, zIndex: 10 },
  zoomedImage: { width: SCREEN_WIDTH - 40, height: SCREEN_WIDTH * 1.4, borderRadius: BorderRadius.lg },
  zoomHint: { fontFamily: Fonts.body, fontSize: FontSizes.labelMd.fontSize, color: 'rgba(255,255,255,0.5)', marginTop: Spacing.lg },
});
