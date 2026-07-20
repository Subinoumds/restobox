import React, { useState } from 'react';
import { View, Text, StyleSheet, FlatList, Image, TouchableOpacity, Alert, TextInput } from 'react-native';
import { Colors, Fonts, FontSizes, BorderRadius, Spacing, Shadows } from '../../constants/Colors';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../../components/ui/Button';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';

// Mock data for moderation queue
const MOCK_QUEUE = [
  { 
    id: '1', 
    userName: 'Thomas B.', 
    restaurantName: 'Le Chateaubriand', 
    rating: 4.5, 
    reviewText: 'Excellent repas, service un peu long mais la qualité est là.', 
    receiptPhoto: 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?q=80&w=400&auto=format&fit=crop', // placeholder receipt
    submittedAt: 'Aujourd\'hui 12:45'
  },
  { 
    id: '2', 
    userName: 'Anonyme', 
    restaurantName: 'Pizzeria Popolare', 
    rating: 4.0, 
    reviewText: null, 
    receiptPhoto: 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?q=80&w=400&auto=format&fit=crop',
    submittedAt: 'Hier 20:30'
  },
];

export default function ModerationScreen() {
  const { profile } = useAuth();
  const [queue, setQueue] = useState(MOCK_QUEUE);
  const [rejectReason, setRejectReason] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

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
    // In real app: call supabase to update status to 'valide'
    Alert.alert('Succès', 'L\'avis a été validé et publié.', [
      { text: 'OK', onPress: () => setQueue(q => q.filter(item => item.id !== id)) }
    ]);
  };

  const handleReject = (id: string) => {
    if (!rejectReason) {
      Alert.alert('Erreur', 'Veuillez préciser un motif de rejet.');
      return;
    }
    // In real app: call supabase to update status to 'rejete' and save reason
    Alert.alert('Avis rejeté', 'L\'utilisateur sera notifié du motif : ' + rejectReason, [
      { 
        text: 'OK', 
        onPress: () => {
          setQueue(q => q.filter(item => item.id !== id));
          setSelectedId(null);
          setRejectReason('');
        } 
      }
    ]);
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerInfo}>
        <MaterialIcons name="info-outline" size={20} color={Colors.onSurfaceVariant} />
        <Text style={styles.headerText}>
          {queue.length} soumission{queue.length !== 1 ? 's' : ''} en attente
        </Text>
      </View>

      <FlatList
        data={queue}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContainer}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <MaterialIcons name="done-all" size={48} color={Colors.validated} />
            <Text style={styles.emptyTitle}>Tout est à jour !</Text>
            <Text style={styles.emptyText}>Il n'y a plus aucun ticket à vérifier.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            {/* Header */}
            <View style={styles.cardHeader}>
              <View>
                <Text style={styles.restaurantName}>{item.restaurantName}</Text>
                <Text style={styles.submissionInfo}>Par {item.userName} • {item.submittedAt}</Text>
              </View>
              <View style={styles.ratingBadge}>
                <MaterialIcons name="star" size={16} color={Colors.star} />
                <Text style={styles.ratingText}>{item.rating.toFixed(1)}</Text>
              </View>
            </View>

            {/* Content (Text + Image side by side) */}
            <View style={styles.contentRow}>
              <View style={styles.textContent}>
                {item.reviewText ? (
                  <Text style={styles.reviewText}>"{item.reviewText}"</Text>
                ) : (
                  <Text style={[styles.reviewText, { fontStyle: 'italic', color: Colors.outline }]}>
                    (Aucun avis textuel)
                  </Text>
                )}
              </View>
              
              <TouchableOpacity style={styles.imageContainer}>
                <Image source={{ uri: item.receiptPhoto }} style={styles.receiptImage} />
                <View style={styles.imageOverlay}>
                  <MaterialIcons name="zoom-in" size={24} color="#FFF" />
                </View>
              </TouchableOpacity>
            </View>

            {/* Reject Reason Input (shows only if reject is clicked) */}
            {selectedId === item.id && (
              <View style={styles.rejectContainer}>
                <Text style={styles.rejectLabel}>Motif de rejet :</Text>
                <TextInput
                  style={styles.rejectInput}
                  placeholder="Ex: Ticket illisible, mauvais restaurant..."
                  value={rejectReason}
                  onChangeText={setRejectReason}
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
                    style={{ flex: 1 }}
                  />
                </>
              ) : (
                <>
                  <Button 
                    title="Rejeter" 
                    variant="outline" 
                    onPress={() => setSelectedId(item.id)} 
                    style={{ flex: 1 }}
                  />
                  <Button 
                    title="Valider" 
                    variant="primary" 
                    onPress={() => handleValidate(item.id)} 
                    style={{ flex: 1, backgroundColor: Colors.validated }}
                  />
                </>
              )}
            </View>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.surfaceCream,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    backgroundColor: Colors.surfaceCream,
  },
  errorTitle: {
    fontFamily: Fonts.heading,
    fontSize: FontSizes.headlineMd.fontSize,
    color: Colors.error,
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
  },
  errorMessage: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.bodyLg.fontSize,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
  },
  headerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    backgroundColor: Colors.surfaceContainer,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.bodyMd.fontSize,
    color: Colors.onSurfaceVariant,
    marginLeft: Spacing.xs,
  },
  listContainer: {
    padding: Spacing.containerMargin,
    gap: Spacing.lg,
  },
  card: {
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    ...Shadows.elevated,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.md,
  },
  restaurantName: {
    fontFamily: Fonts.bodyBold,
    fontSize: FontSizes.titleLg.fontSize,
    color: Colors.onSurface,
  },
  submissionInfo: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.labelMd.fontSize,
    color: Colors.onSurfaceVariant,
    marginTop: 2,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceContainerLow,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.md,
  },
  ratingText: {
    fontFamily: Fonts.bodyBold,
    fontSize: FontSizes.bodyMd.fontSize,
    color: Colors.star,
    marginLeft: 4,
  },
  contentRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  textContent: {
    flex: 1,
  },
  reviewText: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.bodyMd.fontSize,
    lineHeight: FontSizes.bodyMd.lineHeight,
    color: Colors.onSurface,
  },
  imageContainer: {
    width: 100,
    height: 140,
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
  receiptImage: {
    width: '100%',
    height: '100%',
    opacity: 0.8,
  },
  imageOverlay: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rejectContainer: {
    backgroundColor: Colors.errorContainer + '40',
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.errorContainer,
  },
  rejectLabel: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.labelMd.fontSize,
    color: Colors.error,
    marginBottom: Spacing.xs,
  },
  rejectInput: {
    backgroundColor: Colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    fontFamily: Fonts.body,
    color: Colors.onSurface,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: Spacing.xl * 2,
  },
  emptyTitle: {
    fontFamily: Fonts.heading,
    fontSize: FontSizes.headlineMd.fontSize,
    color: Colors.validated,
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
  },
  emptyText: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.bodyLg.fontSize,
    color: Colors.onSurfaceVariant,
  },
});
