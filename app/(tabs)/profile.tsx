import { MaterialIcons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { decode } from 'base64-arraybuffer';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Linking, LogBox, Modal, Platform, RefreshControl, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { GooglePlacesAutocomplete, GooglePlacesAutocompleteRef } from 'react-native-google-places-autocomplete';
import { Button } from '../../components/ui/Button';
import { BorderRadius, Colors, Fonts, FontSizes, Shadows, Spacing } from '../../constants/Colors';
import { useAlert } from '../../contexts/AlertContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';

LogBox.ignoreLogs(['VirtualizedLists should never be nested']);

const GRADES = [
  { title: 'Foodie Novice', icon: '🍽️', color: '#9CA3AF', min: 0, desc: 'Bienvenue ! Vous débutez votre aventure gastronomique.' },
  { title: 'Explorateur', icon: '🧭', color: '#006a60', min: 5, desc: 'Vous avez goûté à 5 restos différents. L\'aventure commence !' },
  { title: 'Gourmet', icon: '👨‍🍳', color: '#b7102a', min: 20, desc: '20 restos ! Vous avez un palais affûté et de bons spots.' },
  { title: 'Gastronome', icon: '⭐', color: '#E11D48', min: 50, desc: '50 restos explorés. Vous êtes une référence dans votre ville !' },
  { title: 'Critique Étoilé', icon: '👑', color: '#F59E0B', min: 100, desc: '100+ restos ! Les plus grands critiques vous envient.' },
];

export default function ProfileScreen() {
  const { profile, signOut, refreshProfile } = useAuth();
  const queryClient = useQueryClient();
  const [showGradesModal, setShowGradesModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);

  const [editPseudo, setEditPseudo] = useState('');
  const [editCity, setEditCity] = useState('');
  const [isCitySelected, setIsCitySelected] = useState(true);
  const [editIsPublic, setEditIsPublic] = useState(true);
  const cityAutocompleteRef = useRef<GooglePlacesAutocompleteRef>(null);
  const [avatarError, setAvatarError] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [showDeleteModal1, setShowDeleteModal1] = useState(false);
  const [showDeleteModal2, setShowDeleteModal2] = useState(false);
  const [deleteConfirmationText, setDeleteConfirmationText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const { showAlert } = useAlert();

  const { data: stats, isLoading, refetch } = useQuery({
    queryKey: ['user-stats', profile?.id],
    queryFn: async () => {
      if (!profile?.id) return null;

      const { data, error } = await supabase
        .from('v_cumulative_rankings')
        .select('*')
        .eq('user_id', profile.id)
        .single();

      if (error && error.code !== 'PGRST116') throw error;

      return data || { total_distinct_restaurants: 0, total_cities: 0, avg_rating_given: 0 };
    },
    enabled: !!profile?.id,
  });

  const visitCount = stats?.total_distinct_restaurants || 0;

  const getCurrentGrade = (count: number) => {
    for (let i = GRADES.length - 1; i >= 0; i--) {
      if (count >= GRADES[i].min) return { ...GRADES[i], index: i };
    }
    return { ...GRADES[0], index: 0 };
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmationText !== 'Confirmer') return;
    try {
      setIsDeleting(true);
      const { error } = await supabase.rpc('delete_user');
      if (error) throw error;
      await signOut();
      setShowDeleteModal2(false);
      setDeleteConfirmationText('');
      router.replace('/(auth)/login');
    } catch (e: any) {
      showAlert('Erreur', e.message || 'Impossible de supprimer le compte.');
    } finally {
      setIsDeleting(false);
    }
  };

  const currentGrade = getCurrentGrade(visitCount);
  const nextGrade = currentGrade.index < GRADES.length - 1 ? GRADES[currentGrade.index + 1] : null;
  const progress = nextGrade ? (visitCount - currentGrade.min) / (nextGrade.min - currentGrade.min) : 1;

  const openEditModal = () => {
    if (!profile) return;
    setEditPseudo(profile.pseudo);
    setEditCity(profile.main_city || '');
    setEditIsPublic(profile.is_public ?? true);
    setIsCitySelected(true);
    setShowEditModal(true);
    setTimeout(() => {
      cityAutocompleteRef.current?.setAddressText(profile.main_city || '');
    }, 100);
  };

  const saveProfile = async () => {
    if (!profile) return;

    if (!editCity.trim() || !isCitySelected) {
      showAlert('Erreur', 'Veuillez sélectionner une ville valide depuis la liste des suggestions.');
      return;
    }

    try {
      setIsSaving(true);
      const { error } = await supabase
        .from('profiles')
        .update({
          pseudo: editPseudo.trim(),
          main_city: editCity.trim(),
          is_public: editIsPublic,
        })
        .eq('id', profile.id);

      if (error) throw error;
      await refreshProfile();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setShowEditModal(false);
    } catch (e: any) {
      showAlert('Erreur', e.message || 'Impossible de sauvegarder.');
    } finally {
      setIsSaving(false);
    }
  };

  const changeAvatar = async () => {
    if (!profile) return;
    try {
      setIsUploadingAvatar(true);
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
        base64: true,
      });

      if (result.canceled || !result.assets?.[0]) return;

      const asset = result.assets[0];
      const fileExt = asset.uri.split('.').pop() || 'jpg';
      const filePath = `${profile.id}/avatar_${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, decode(asset.base64!), { upsert: true, contentType: `image/${fileExt}` });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(filePath);
      const avatarUrl = `${urlData.publicUrl}?t=${Date.now()}`;

      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: avatarUrl })
        .eq('id', profile.id);

      if (updateError) throw updateError;

      await refreshProfile();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e: any) {
      showAlert('Erreur', e.message || 'Impossible de changer la photo.');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const changePassword = () => {
    Alert.prompt(
      'Nouveau mot de passe',
      'Entrez votre nouveau mot de passe (min. 6 caractères)',
      async (newPassword) => {
        if (!newPassword || newPassword.length < 6) {
          showAlert('Erreur', 'Le mot de passe doit faire au moins 6 caractères.');
          return;
        }
        const { error } = await supabase.auth.updateUser({ password: newPassword });
        if (error) {
          showAlert('Erreur', error.message);
        } else {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          showAlert('Succès', 'Mot de passe modifié !');
        }
      },
      'secure-text'
    );
  };

  const handleSignOut = () => {
    showAlert('Déconnexion', 'Voulez-vous vraiment vous déconnecter ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Se déconnecter', style: 'destructive', onPress: async () => { await signOut(); router.replace('/(auth)/login'); } },
    ]);
  };

  if (!profile) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.message}>Vous n'êtes pas connecté.</Text>
        <Button title="Se connecter" onPress={() => router.replace('/(auth)/login')} />
      </View>
    );
  }

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={isLoading} onRefresh={refetch} />}
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={changeAvatar} style={styles.avatarContainer} disabled={isUploadingAvatar}>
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

            {isUploadingAvatar ? (
              <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255,255,255,0.6)', borderRadius: 45, justifyContent: 'center', alignItems: 'center' }]}>
                <ActivityIndicator size="small" color={Colors.primary} />
              </View>
            ) : (
              <View style={styles.avatarEditBadge}>
                <MaterialIcons name="camera-alt" size={14} color={Colors.onPrimary} />
              </View>
            )}
          </TouchableOpacity>

          <Text style={styles.pseudo}>{profile.pseudo}</Text>

          <TouchableOpacity
            style={[styles.gradeBadge, { backgroundColor: currentGrade.color + '18', borderColor: currentGrade.color + '40' }]}
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setShowGradesModal(true); }}
          >
            <Text style={styles.gradeEmoji}>{currentGrade.icon}</Text>
            <Text style={[styles.gradeTitle, { color: currentGrade.color }]}>{currentGrade.title}</Text>
            <MaterialIcons name="info-outline" size={14} color={currentGrade.color} />
          </TouchableOpacity>

          {nextGrade && (
            <View style={styles.progressSection}>
              <View style={styles.progressBarBg}>
                <View style={[styles.progressBarFill, { width: `${Math.min(progress * 100, 100)}%`, backgroundColor: currentGrade.color }]} />
              </View>
              <Text style={styles.progressText}>
                Encore {nextGrade.min - visitCount} restos pour {nextGrade.title}
              </Text>
            </View>
          )}

          {profile.main_city && (
            <View style={styles.cityBadge}>
              <MaterialIcons name="location-on" size={14} color={Colors.onSurfaceVariant} />
              <Text style={styles.cityText}>{profile.main_city}</Text>
            </View>
          )}
        </View>

        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{stats?.total_distinct_restaurants || 0}</Text>
            <Text style={styles.statLabel}>Restos{'\n'}Différents</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{stats?.total_cities || 0}</Text>
            <Text style={styles.statLabel}>Villes{'\n'}Explorées</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{Number(stats?.avg_rating_given || 0).toFixed(1)}</Text>
            <Text style={styles.statLabel}>Note{'\n'}Moyenne</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Mon compte</Text>
          <TouchableOpacity style={styles.menuItem} onPress={openEditModal}>
            <View style={styles.menuItemLeft}>
              <View style={[styles.iconContainer, { backgroundColor: Colors.primaryContainer }]}>
                <MaterialIcons name="edit" size={20} color={Colors.onPrimaryContainer} />
              </View>
              <View>
                <Text style={styles.menuItemText}>Modifier mon profil</Text>
                <Text style={styles.menuItemSubtext}>Pseudo, ville, visibilité</Text>
              </View>
            </View>
            <MaterialIcons name="chevron-right" size={24} color={Colors.outline} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={changeAvatar}>
            <View style={styles.menuItemLeft}>
              <View style={[styles.iconContainer, { backgroundColor: Colors.secondaryContainer }]}>
                <MaterialIcons name="photo-camera" size={20} color={Colors.onSecondaryContainer} />
              </View>
              <Text style={styles.menuItemText}>Changer ma photo</Text>
            </View>
            <MaterialIcons name="chevron-right" size={24} color={Colors.outline} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={changePassword}>
            <View style={styles.menuItemLeft}>
              <View style={[styles.iconContainer, { backgroundColor: Colors.errorContainer }]}>
                <MaterialIcons name="lock" size={20} color={Colors.onErrorContainer} />
              </View>
              <Text style={styles.menuItemText}>Changer mon mot de passe</Text>
            </View>
            <MaterialIcons name="chevron-right" size={24} color={Colors.outline} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={() => setShowDeleteModal1(true)}>
            <View style={styles.menuItemLeft}>
              <View style={[styles.iconContainer, { backgroundColor: Colors.error + '15' }]}>
                <MaterialIcons name="delete-outline" size={20} color={Colors.error} />
              </View>
              <Text style={[styles.menuItemText, { color: Colors.error }]}>Supprimer mon compte</Text>
            </View>
            <MaterialIcons name="chevron-right" size={24} color={Colors.error} />
          </TouchableOpacity>
        </View>

        {profile.is_admin && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Administration</Text>
            <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/admin/moderation')}>
              <View style={styles.menuItemLeft}>
                <View style={[styles.iconContainer, { backgroundColor: Colors.primaryContainer }]}>
                  <MaterialIcons name="admin-panel-settings" size={20} color={Colors.onPrimaryContainer} />
                </View>
                <Text style={styles.menuItemText}>Panel Modération</Text>
              </View>
              <MaterialIcons name="chevron-right" size={24} color={Colors.outline} />
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Autres</Text>
          <TouchableOpacity style={styles.menuItem} onPress={() => setShowGradesModal(true)}>
            <View style={styles.menuItemLeft}>
              <View style={[styles.iconContainer, { backgroundColor: '#F59E0B' + '20' }]}>
                <MaterialIcons name="military-tech" size={20} color="#F59E0B" />
              </View>
              <Text style={styles.menuItemText}>Système de Grades</Text>
            </View>
            <MaterialIcons name="chevron-right" size={24} color={Colors.outline} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={() => Linking.openURL('https://miamboxd.netlify.app/')}>
            <View style={styles.menuItemLeft}>
              <View style={[styles.iconContainer, { backgroundColor: Colors.surfaceContainerHigh }]}>
                <MaterialIcons name="gavel" size={20} color={Colors.onSurfaceVariant} />
              </View>
              <Text style={styles.menuItemText}>Conditions d'Utilisation</Text>
            </View>
            <MaterialIcons name="open-in-new" size={20} color={Colors.outline} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={() => Linking.openURL('https://miamboxd.netlify.app/')}>
            <View style={styles.menuItemLeft}>
              <View style={[styles.iconContainer, { backgroundColor: Colors.surfaceContainerHigh }]}>
                <MaterialIcons name="privacy-tip" size={20} color={Colors.onSurfaceVariant} />
              </View>
              <Text style={styles.menuItemText}>Politique de Confidentialité</Text>
            </View>
            <MaterialIcons name="open-in-new" size={20} color={Colors.outline} />
          </TouchableOpacity>
        </View>

        <View style={styles.footer}>
          <Button title="Se déconnecter" variant="outline" onPress={handleSignOut} icon="logout" fullWidth />
        </View>
      </ScrollView>

      <Modal visible={showGradesModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Système de Grades</Text>
              <TouchableOpacity onPress={() => setShowGradesModal(false)}>
                <MaterialIcons name="close" size={24} color={Colors.onSurface} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.gradesList}>
              {GRADES.map((grade, index) => {
                const isActive = currentGrade.index >= index;
                return (
                  <View key={grade.title} style={[styles.gradeRow, isActive && { backgroundColor: grade.color + '10', borderColor: grade.color + '30' }]}>
                    <Text style={styles.gradeRowEmoji}>{grade.icon}</Text>
                    <View style={styles.gradeRowContent}>
                      <View style={styles.gradeRowHeader}>
                        <Text style={[styles.gradeRowTitle, isActive && { color: grade.color }]}>{grade.title}</Text>
                        {isActive && currentGrade.index === index && (
                          <View style={[styles.currentBadge, { backgroundColor: grade.color }]}>
                            <Text style={styles.currentBadgeText}>Vous</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.gradeRowDesc}>{grade.desc}</Text>
                      <Text style={styles.gradeRowMin}>{grade.min === 0 ? 'Dès l\'inscription' : `À partir de ${grade.min} restos`}</Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={showEditModal} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Modifier mon profil</Text>
              <TouchableOpacity onPress={() => setShowEditModal(false)}>
                <MaterialIcons name="close" size={24} color={Colors.onSurface} />
              </TouchableOpacity>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Pseudo</Text>
                <TextInput
                  style={styles.formInput}
                  value={editPseudo}
                  onChangeText={setEditPseudo}
                  placeholder="Votre pseudo"
                  placeholderTextColor={Colors.onSurfaceVariant}
                />
              </View>

              <View style={[styles.formGroup, { zIndex: 1000 }]}>
                <Text style={styles.formLabel}>Ville principale</Text>
                <GooglePlacesAutocomplete
                  ref={cityAutocompleteRef}
                  placeholder="Ex: Angers, Paris..."
                  onPress={(data, details = null) => {
                    setEditCity(data.description);
                    setIsCitySelected(true);
                  }}
                  textInputProps={{
                    onChangeText: (text) => {
                      setEditCity(text);
                      setIsCitySelected(false);
                    },
                    placeholderTextColor: Colors.onSurfaceVariant,
                  }}
                  query={{
                    key: process.env.EXPO_PUBLIC_GOOGLE_PLACES_API_KEY,
                    language: 'fr',
                    types: '(cities)',
                    components: 'country:fr',
                  }}
                  styles={{
                    textInput: [styles.formInput, { marginBottom: 0 }],
                    container: { flex: 0 },
                    listView: { position: 'absolute', top: 52, zIndex: 1000, width: '100%', backgroundColor: Colors.surfaceContainerLowest, elevation: 5, borderRadius: BorderRadius.md, borderWidth: 1, borderColor: Colors.border }
                  }}
                  fetchDetails={false}
                  enablePoweredByContainer={false}
                  keyboardShouldPersistTaps="handled"
                  keepResultsAfterBlur={true}
                />
                {!isCitySelected && editCity.length > 0 && (
                  <Text style={{ color: Colors.error, fontSize: FontSizes.labelMd.fontSize, marginTop: 4 }}>
                    Veuillez sélectionner une ville dans la liste.
                  </Text>
                )}
              </View>

              <View style={[styles.formGroup, { zIndex: 1 }]}>
                <Text style={styles.formLabel}>Visibilité</Text>
                <View style={styles.visibilityRow}>
                  <TouchableOpacity
                    style={[styles.visibilityOption, editIsPublic && styles.visibilityOptionActive]}
                    onPress={() => setEditIsPublic(true)}
                  >
                    <MaterialIcons name="public" size={18} color={editIsPublic ? Colors.onPrimary : Colors.onSurfaceVariant} />
                    <Text style={[styles.visibilityText, editIsPublic && styles.visibilityTextActive]}>Public</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.visibilityOption, !editIsPublic && styles.visibilityOptionActive]}
                    onPress={() => setEditIsPublic(false)}
                  >
                    <MaterialIcons name="visibility-off" size={18} color={!editIsPublic ? Colors.onPrimary : Colors.onSurfaceVariant} />
                    <Text style={[styles.visibilityText, !editIsPublic && styles.visibilityTextActive]}>Privé</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <Button title="Enregistrer" onPress={saveProfile} loading={isSaving} fullWidth style={{ marginTop: Spacing.md }} />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Delete Modal 1 */}
      <Modal visible={showDeleteModal1} animationType="fade" transparent>
        <View style={styles.alertOverlay}>
          <View style={styles.alertBox}>
            <MaterialIcons name="warning" size={48} color={Colors.error} style={{ marginBottom: Spacing.md }} />
            <Text style={styles.alertTitle}>Supprimer mon compte</Text>
            <Text style={styles.alertMessage}>Êtes-vous sûr de vouloir supprimer votre compte ? Cette action est irréversible et supprimera toutes vos données.</Text>
            <View style={styles.alertButtons}>
              <Button title="Annuler" variant="outline" onPress={() => setShowDeleteModal1(false)} style={{ flex: 1 }} />
              <Button title="Oui, supprimer" onPress={() => { setShowDeleteModal1(false); setShowDeleteModal2(true); }} style={{ flex: 1, backgroundColor: Colors.error }} />
            </View>
          </View>
        </View>
      </Modal>

      {/* Delete Modal 2 */}
      <Modal visible={showDeleteModal2} animationType="fade" transparent>
        <View style={styles.alertOverlay}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ width: '100%', alignItems: 'center' }}>
            <View style={styles.alertBox}>
              <Text style={styles.alertTitle}>Confirmation finale</Text>
              <Text style={styles.alertMessage}>Veuillez taper "Confirmer" ci-dessous pour supprimer définitivement votre compte.</Text>

              <TextInput
                style={[styles.formInput, { width: '100%', marginBottom: Spacing.lg, textAlign: 'center' }]}
                value={deleteConfirmationText}
                onChangeText={setDeleteConfirmationText}
                placeholder="Confirmer"
                autoCapitalize="none"
              />

              <View style={styles.alertButtons}>
                <Button title="Annuler" variant="outline" onPress={() => { setShowDeleteModal2(false); setDeleteConfirmationText(''); }} style={{ flex: 1 }} />
                <Button
                  title="Supprimer"
                  onPress={handleDeleteAccount}
                  loading={isDeleting}
                  disabled={deleteConfirmationText !== 'Confirmer'}
                  style={{ flex: 1, backgroundColor: deleteConfirmationText === 'Confirmer' ? Colors.error : Colors.onSurfaceVariant }}
                />
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surfaceCream },
  scrollContent: { paddingTop: 100, paddingBottom: 100 },
  centerContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.surfaceCream, padding: Spacing.xl },
  message: { fontFamily: Fonts.body, fontSize: FontSizes.bodyLg.fontSize, marginBottom: Spacing.lg },

  header: { alignItems: 'center', padding: Spacing.xl, backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.border },
  avatarContainer: { position: 'relative', marginBottom: Spacing.md },
  avatar: { width: 90, height: 90, borderRadius: 45, backgroundColor: Colors.surfaceContainerHigh },
  avatarPlaceholder: { width: 90, height: 90, borderRadius: 45, backgroundColor: Colors.surfaceContainerHigh, alignItems: 'center', justifyContent: 'center' },
  avatarInitial: { color: Colors.primary, fontFamily: Fonts.heading, fontSize: 40 },
  avatarEditBadge: {
    position: 'absolute', bottom: 0, right: 0,
    width: 30, height: 30, borderRadius: 15,
    backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: Colors.surface,
  },
  pseudo: { fontFamily: Fonts.heading, fontSize: FontSizes.headlineMd.fontSize, color: Colors.onSurface, marginBottom: Spacing.xs },

  gradeBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: Spacing.md, paddingVertical: 8,
    borderRadius: BorderRadius.full, borderWidth: 1.5, marginBottom: Spacing.sm,
  },
  gradeEmoji: { fontSize: 18 },
  gradeTitle: { fontFamily: Fonts.bodySemiBold, fontSize: FontSizes.labelLg.fontSize },

  progressSection: { width: '80%', alignItems: 'center', marginBottom: Spacing.md },
  progressBarBg: { width: '100%', height: 6, backgroundColor: Colors.surfaceContainer, borderRadius: 3, overflow: 'hidden', marginBottom: 6 },
  progressBarFill: { height: '100%', borderRadius: 3 },
  progressText: { fontFamily: Fonts.body, fontSize: FontSizes.labelMd.fontSize, color: Colors.onSurfaceVariant, textAlign: 'center' },

  cityBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surfaceContainer, paddingHorizontal: Spacing.sm, paddingVertical: 4, borderRadius: BorderRadius.full },
  cityText: { fontFamily: Fonts.bodySemiBold, fontSize: FontSizes.labelMd.fontSize, color: Colors.onSurfaceVariant, marginLeft: 4 },

  statsContainer: { flexDirection: 'row', justifyContent: 'space-between', padding: Spacing.containerMargin, gap: Spacing.sm },
  statCard: { flex: 1, backgroundColor: Colors.surfaceContainerLowest, padding: Spacing.md, borderRadius: BorderRadius.xl, alignItems: 'center', borderWidth: 1, borderColor: Colors.border },
  statValue: { fontFamily: Fonts.heading, fontSize: FontSizes.headlineMd.fontSize, color: Colors.primary, marginBottom: 4 },
  statLabel: { fontFamily: Fonts.body, fontSize: FontSizes.labelMd.fontSize, color: Colors.onSurfaceVariant, textAlign: 'center' },

  section: { marginTop: Spacing.md, paddingHorizontal: Spacing.containerMargin },
  sectionTitle: { fontFamily: Fonts.bodySemiBold, fontSize: FontSizes.titleLg.fontSize, color: Colors.onSurface, marginBottom: Spacing.sm },
  menuItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: Colors.surfaceContainerLowest, padding: Spacing.md, borderRadius: BorderRadius.lg, marginBottom: Spacing.sm, borderWidth: 1, borderColor: Colors.border },
  menuItemLeft: { flexDirection: 'row', alignItems: 'center' },
  iconContainer: { width: 36, height: 36, borderRadius: BorderRadius.full, backgroundColor: Colors.surfaceContainer, alignItems: 'center', justifyContent: 'center', marginRight: Spacing.md },
  menuItemText: { fontFamily: Fonts.bodySemiBold, fontSize: FontSizes.bodyLg.fontSize, color: Colors.onSurface },
  menuItemSubtext: { fontFamily: Fonts.body, fontSize: FontSizes.labelMd.fontSize, color: Colors.onSurfaceVariant },
  footer: { padding: Spacing.containerMargin, marginTop: Spacing.xl, marginBottom: Spacing.xl * 2 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: {
    backgroundColor: Colors.surfaceContainerLowest,
    borderTopLeftRadius: BorderRadius.xl * 2,
    borderTopRightRadius: BorderRadius.xl * 2,
    padding: Spacing.xl,
    maxHeight: '85%',
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.md },
  modalTitle: { fontFamily: Fonts.heading, fontSize: FontSizes.headlineMd.fontSize, color: Colors.onSurface },

  gradesList: { flex: 1 },
  gradeRow: {
    flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md,
    padding: Spacing.md, borderRadius: BorderRadius.lg,
    marginBottom: Spacing.sm, borderWidth: 1, borderColor: Colors.border,
    backgroundColor: Colors.surfaceContainerLowest,
  },
  gradeRowEmoji: { fontSize: 32, marginTop: 2 },
  gradeRowContent: { flex: 1 },
  gradeRowHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  gradeRowTitle: { fontFamily: Fonts.bodySemiBold, fontSize: FontSizes.bodyLg.fontSize, color: Colors.onSurface },
  gradeRowDesc: { fontFamily: Fonts.body, fontSize: FontSizes.bodyMd.fontSize, color: Colors.onSurfaceVariant, marginTop: 4, lineHeight: 20 },
  gradeRowMin: { fontFamily: Fonts.bodySemiBold, fontSize: FontSizes.labelMd.fontSize, color: Colors.onSurfaceVariant, marginTop: 6 },
  currentBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: BorderRadius.full },
  currentBadgeText: { fontFamily: Fonts.bodySemiBold, fontSize: 11, color: '#FFFFFF' },

  formGroup: { marginBottom: Spacing.lg },
  formLabel: { fontFamily: Fonts.bodySemiBold, fontSize: FontSizes.labelLg.fontSize, color: Colors.onSurface, marginBottom: Spacing.xs },
  formInput: {
    backgroundColor: Colors.surfaceContainer, borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md, paddingVertical: 14,
    fontFamily: Fonts.body, fontSize: FontSizes.bodyMd.fontSize, color: Colors.onSurface,
    borderWidth: 1, borderColor: Colors.border,
  },
  visibilityRow: { flexDirection: 'row', gap: Spacing.sm },
  visibilityOption: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 12, borderRadius: BorderRadius.lg,
    backgroundColor: Colors.surfaceContainer, borderWidth: 1, borderColor: Colors.border,
  },
  visibilityOptionActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  visibilityText: { fontFamily: Fonts.bodySemiBold, fontSize: FontSizes.bodyMd.fontSize, color: Colors.onSurfaceVariant },
  visibilityTextActive: { color: Colors.onPrimary },

  alertOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: Spacing.xl },
  alertBox: { width: '100%', backgroundColor: Colors.surfaceContainerLowest, borderRadius: BorderRadius.xl, padding: Spacing.xl, alignItems: 'center', ...Shadows.card },
  alertTitle: { fontFamily: Fonts.heading, fontSize: FontSizes.headlineMd.fontSize, color: Colors.onSurface, marginBottom: Spacing.sm, textAlign: 'center' },
  alertMessage: { fontFamily: Fonts.body, fontSize: FontSizes.bodyLg.fontSize, color: Colors.onSurfaceVariant, textAlign: 'center', marginBottom: Spacing.xl },
  alertButtons: { flexDirection: 'row', gap: Spacing.md, width: '100%' },
});
