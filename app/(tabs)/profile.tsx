import { MaterialIcons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { decode } from 'base64-arraybuffer';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Linking, LogBox, Modal, Platform, RefreshControl, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PlacesAutocomplete, PlacesAutocompleteRef } from '../../components/PlacesAutocomplete';
import { FoodiePassport } from '../../components/FoodiePassport';
import { TopFourStoryCard, TopFourItem } from '../../components/TopFourStoryCard';
import { useWatchlist } from '../../contexts/WatchlistContext';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { Button } from '../../components/ui/Button';
import { BorderRadius, Colors, Fonts, FontSizes, Shadows, Spacing, ScrapbookColors, ScrapbookFonts } from '../../constants/Colors';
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
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const [editPseudo, setEditPseudo] = useState('');
  const [editCity, setEditCity] = useState('');
  const [isCitySelected, setIsCitySelected] = useState(true);
  const [editIsPublic, setEditIsPublic] = useState(true);
  const cityAutocompleteRef = useRef<PlacesAutocompleteRef>(null);
  const [avatarError, setAvatarError] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [showDeleteModal1, setShowDeleteModal1] = useState(false);
  const [showDeleteModal2, setShowDeleteModal2] = useState(false);
  const [deleteConfirmationText, setDeleteConfirmationText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSharingTopFour, setIsSharingTopFour] = useState(false);
  const topFourRef = useRef<React.ComponentRef<typeof View>>(null);
  const { items: watchlistItems } = useWatchlist();
  const { showAlert } = useAlert();

  const { data: passportData } = useQuery({
    queryKey: ['profile-passport', profile?.id],
    queryFn: async () => {
      if (!profile?.id) return { cityStamps: [], topFour: [] as TopFourItem[], totalVisits: 0, fiveStarCount: 0 };
      const { data: visits } = await supabase
        .from('visits')
        .select('id, rating, food_photo_url, restaurant:restaurants(id, name, city, photo_url)')
        .eq('user_id', profile.id)
        .eq('status', 'valide')
        .order('rating', { ascending: false });

      if (!visits || visits.length === 0) {
        return { cityStamps: [], topFour: [] as TopFourItem[], totalVisits: 0, fiveStarCount: 0 };
      }

      const cityMap = new Map<string, Set<string>>();
      const seenTopIds = new Set<string>();
      const topFour: TopFourItem[] = [];
      let fiveStarCount = 0;

      for (const v of visits as any[]) {
        const resto = Array.isArray(v.restaurant) ? v.restaurant[0] : v.restaurant;
        if (Number(v.rating) >= 5) fiveStarCount += 1;
        if (resto?.city && resto?.id) {
          if (!cityMap.has(resto.city)) cityMap.set(resto.city, new Set());
          cityMap.get(resto.city)!.add(resto.id);
        }
        if (resto?.id && !seenTopIds.has(resto.id) && topFour.length < 4) {
          seenTopIds.add(resto.id);
          topFour.push({
            id: v.id,
            name: resto.name,
            city: resto.city,
            rating: Number(v.rating),
            photoUrl: v.food_photo_url || resto.photo_url || null,
          });
        }
      }

      const cityStamps = Array.from(cityMap.entries())
        .map(([city, set]) => ({ city, count: set.size }))
        .sort((a, b) => b.count - a.count);

      return { cityStamps, topFour, totalVisits: visits.length, fiveStarCount };
    },
    enabled: !!profile?.id,
  });

  const handleShareTopFour = async () => {
    if (!passportData?.topFour?.length) {
      showAlert('Pas encore de Top 4', 'Ajoute et valide au moins un avis pour générer ta carte Top 4 !');
      return;
    }
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setIsSharingTopFour(true);
      await new Promise((r) => setTimeout(r, 150));
      if (topFourRef.current) {
        const uri = await captureRef(topFourRef, { format: 'png', quality: 1.0 });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, {
            mimeType: 'image/png',
            dialogTitle: 'Partager mon Top 4 Miamboxd',
            UTI: 'public.png',
          });
        }
      }
    } catch (err) {
      console.error('Error sharing Top 4:', err);
      showAlert('Erreur', 'Impossible de générer la carte Top 4.');
    } finally {
      setIsSharingTopFour(false);
    }
  };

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

  const promptChangeAvatar = () => {
    if (!profile) return;
    Alert.alert(
      'Photo de profil',
      'Comment souhaitez-vous ajouter votre photo de profil ?',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: '📸 Appareil photo', onPress: () => changeAvatar('camera') },
        { text: '🖼️ Choisir dans la galerie', onPress: () => changeAvatar('gallery') },
      ]
    );
  };

  const changeAvatar = async (source: 'camera' | 'gallery') => {
    if (!profile) return;
    try {
      let result;
      if (source === 'camera') {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          showAlert('Permission requise', 'L\'accès à l\'appareil photo est nécessaire.');
          return;
        }
        result = await ImagePicker.launchCameraAsync({
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.7,
          base64: true,
        });
      } else {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          showAlert('Permission requise', 'L\'accès à la galerie est nécessaire.');
          return;
        }
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.7,
          base64: true,
        });
      }

      if (result.canceled || !result.assets?.[0]) return;

      setIsUploadingAvatar(true);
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
    setNewPassword('');
    setShowPasswordModal(true);
  };

  const handleChangePassword = async () => {
    if (!newPassword || newPassword.length < 6) {
      showAlert('Erreur', 'Le mot de passe doit faire au moins 6 caractères.');
      return;
    }
    try {
      setIsChangingPassword(true);
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showAlert('Succès', 'Mot de passe modifié avec succès !');
      setShowPasswordModal(false);
      setNewPassword('');
    } catch (e: any) {
      showAlert('Erreur', e.message || 'Impossible de modifier le mot de passe.');
    } finally {
      setIsChangingPassword(false);
    }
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
    <SafeAreaView style={styles.device}>
      {/* Topbar */}
      <View style={styles.topbar}>
        <Text style={styles.wordmark}>Profil</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isLoading} onRefresh={() => { refetch(); }} tintColor={ScrapbookColors.ink} />}
      >
        {/* Avatar Zone */}
        <View style={styles.avatarzone}>
          <TouchableOpacity onPress={promptChangeAvatar} style={styles.avatarWrap} disabled={isUploadingAvatar} activeOpacity={0.85}>
            {profile.avatar_url && !avatarError ? (
              <Image
                source={{ uri: profile.avatar_url }}
                style={styles.avatar}
                contentFit="cover"
                transition={200}
                onError={() => setAvatarError(true)}
              />
            ) : (
              <View style={styles.avatar}>
                <Text style={styles.avatarInitial}>{profile.pseudo.charAt(0).toUpperCase()}</Text>
              </View>
            )}

            {isUploadingAvatar ? (
              <View style={[StyleSheet.absoluteFill, styles.avatarLoadingOverlay]}>
                <ActivityIndicator size="small" color="#FFF" />
              </View>
            ) : (
              <View style={styles.camBadge}>
                <MaterialIcons name="photo-camera" size={15} color="#FFF" />
              </View>
            )}
          </TouchableOpacity>

          <Text style={styles.pseudo}>{profile.pseudo}</Text>

          <TouchableOpacity
            style={styles.gradeBadge}
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setShowGradesModal(true); }}
            activeOpacity={0.8}
          >
            <MaterialIcons name="restaurant" size={16} color={ScrapbookColors.coral} />
            <Text style={styles.gradeName}>{currentGrade.title}</Text>
            <MaterialIcons name="info-outline" size={15} color={ScrapbookColors.ink} style={{ opacity: 0.5 }} />
          </TouchableOpacity>
        </View>

        {/* Progress Zone */}
        {nextGrade && (
          <View style={styles.progressZone}>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${Math.min(progress * 100, 100)}%` }]} />
            </View>
            <Text style={styles.progressCaption}>
              encore {nextGrade.min - visitCount} restos pour {nextGrade.title} !
            </Text>
          </View>
        )}

        {/* Location Badge */}
        {profile.main_city ? (
          <View style={styles.locchipCenter}>
            <View style={styles.locchip}>
              <MaterialIcons name="location-on" size={13} color={ScrapbookColors.coral} />
              <Text style={styles.locchipText}>{profile.main_city}</Text>
            </View>
          </View>
        ) : null}

        {/* Stats Row */}
        <View style={styles.statsrow}>
          <View style={[styles.statcard, { transform: [{ rotate: '-1.2deg' }] }]}>
            <Text style={styles.statNum}>{stats?.total_distinct_restaurants || 0}</Text>
            <Text style={styles.statLabel}>Restos{'\n'}différents</Text>
          </View>
          <View style={[styles.statcard, { transform: [{ rotate: '1deg' }] }]}>
            <Text style={styles.statNum}>{stats?.total_cities || 0}</Text>
            <Text style={styles.statLabel}>Villes{'\n'}explorées</Text>
          </View>
          <View style={[styles.statcard, { transform: [{ rotate: '-0.6deg' }] }]}>
            <Text style={styles.statNum}>{Number(stats?.avg_rating_given || 0).toFixed(1)}</Text>
            <Text style={styles.statLabel}>Note{'\n'}moyenne</Text>
          </View>
        </View>

        {/* Share Top 4 Story CTA */}
        {(passportData?.topFour?.length || 0) > 0 && (
          <TouchableOpacity
            style={styles.topFourBtn}
            onPress={handleShareTopFour}
            disabled={isSharingTopFour}
            activeOpacity={0.85}
          >
            {isSharingTopFour ? (
              <ActivityIndicator size="small" color="#FFF" />
            ) : (
              <>
                <MaterialIcons name="auto-awesome" size={18} color="#FFF" />
                <Text style={styles.topFourBtnText}>
                  Partager mon Top {passportData?.topFour.length} en Story
                </Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {/* Offscreen Top 4 Story Card for capture */}
        {passportData?.topFour && passportData.topFour.length > 0 && (
          <View style={{ position: 'absolute', left: -9999, top: -9999, opacity: 0, pointerEvents: 'none' }}>
            <TopFourStoryCard
              ref={topFourRef}
              pseudo={profile.pseudo}
              mainCity={profile.main_city}
              items={passportData.topFour}
            />
          </View>
        )}

        {/* Passeport Foodie & Badges */}
        <FoodiePassport
          cityStamps={passportData?.cityStamps || []}
          totalVisits={passportData?.totalVisits || 0}
          totalDistinctRestos={stats?.total_distinct_restaurants || 0}
          avgRating={Number(stats?.avg_rating_given || 0)}
          fiveStarCount={passportData?.fiveStarCount || 0}
          watchlistCount={watchlistItems.length}
        />

        {/* Section: Mon Compte */}
        <Text style={styles.sectionLabel}>Mon compte</Text>
        <View style={styles.listcard}>
          <TouchableOpacity 
            style={styles.listrow} 
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push('/search');
            }} 
            activeOpacity={0.7}
          >
            <View style={[styles.rowIcon, { backgroundColor: ScrapbookColors.cobalt }]}>
              <MaterialIcons name="person-search" size={16} color="#FFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Rechercher des amis</Text>
              <Text style={styles.rowSub}>Trouver et suivre d'autres gourmets</Text>
            </View>
            <MaterialIcons name="chevron-right" size={18} color={ScrapbookColors.ink} style={{ opacity: 0.4 }} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.listrow} onPress={openEditModal} activeOpacity={0.7}>
            <View style={[styles.rowIcon, { backgroundColor: ScrapbookColors.coral }]}>
              <MaterialIcons name="edit" size={16} color="#FFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Modifier mon profil</Text>
              <Text style={styles.rowSub}>Pseudo, ville, visibilité</Text>
            </View>
            <MaterialIcons name="chevron-right" size={18} color={ScrapbookColors.ink} style={{ opacity: 0.4 }} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.listrow} onPress={promptChangeAvatar} activeOpacity={0.7}>
            <View style={[styles.rowIcon, { backgroundColor: ScrapbookColors.teal }]}>
              <MaterialIcons name="photo-camera" size={16} color="#FFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Changer ma photo</Text>
            </View>
            <MaterialIcons name="chevron-right" size={18} color={ScrapbookColors.ink} style={{ opacity: 0.4 }} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.listrow} onPress={changePassword} activeOpacity={0.7}>
            <View style={[styles.rowIcon, { backgroundColor: ScrapbookColors.sunflower }]}>
              <MaterialIcons name="lock" size={16} color={ScrapbookColors.ink} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Changer mon mot de passe</Text>
            </View>
            <MaterialIcons name="chevron-right" size={18} color={ScrapbookColors.ink} style={{ opacity: 0.4 }} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.listrow} onPress={() => setShowDeleteModal1(true)} activeOpacity={0.7}>
            <View style={[styles.rowIcon, { backgroundColor: ScrapbookColors.card, borderColor: ScrapbookColors.coral }]}>
              <MaterialIcons name="delete-outline" size={16} color={ScrapbookColors.coral} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowTitle, { color: ScrapbookColors.coral }]}>Supprimer mon compte</Text>
            </View>
            <MaterialIcons name="chevron-right" size={18} color={ScrapbookColors.coral} style={{ opacity: 0.6 }} />
          </TouchableOpacity>
        </View>

        {/* Section: Administration (if admin) */}
        {profile.is_admin && (
          <>
            <Text style={styles.sectionLabel}>Administration</Text>
            <View style={styles.listcard}>
              <TouchableOpacity style={styles.listrow} onPress={() => router.push('/admin/moderation')} activeOpacity={0.7}>
                <View style={[styles.rowIcon, { backgroundColor: ScrapbookColors.cobalt }]}>
                  <MaterialIcons name="admin-panel-settings" size={16} color="#FFF" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>Panel Modération</Text>
                </View>
                <MaterialIcons name="chevron-right" size={18} color={ScrapbookColors.ink} style={{ opacity: 0.4 }} />
              </TouchableOpacity>
            </View>
          </>
        )}

        {/* Section: Autres */}
        <Text style={styles.sectionLabel}>Autres</Text>
        <View style={styles.listcard}>
          <TouchableOpacity 
            style={styles.listrow} 
            onPress={() => Linking.openURL('mailto:subtrack@outlook.fr?subject=Contact%20Miamboxd')} 
            activeOpacity={0.7}
          >
            <View style={[styles.rowIcon, { backgroundColor: ScrapbookColors.coral }]}>
              <MaterialIcons name="mail-outline" size={16} color="#FFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Nous contacter ?</Text>
              <Text style={styles.rowSub}>subtrack@outlook.fr</Text>
            </View>
            <MaterialIcons name="chevron-right" size={18} color={ScrapbookColors.ink} style={{ opacity: 0.4 }} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.listrow} onPress={() => setShowGradesModal(true)} activeOpacity={0.7}>
            <View style={[styles.rowIcon, { backgroundColor: ScrapbookColors.sunflower }]}>
              <MaterialIcons name="star" size={16} color={ScrapbookColors.ink} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Système de grades</Text>
            </View>
            <MaterialIcons name="chevron-right" size={18} color={ScrapbookColors.ink} style={{ opacity: 0.4 }} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.listrow} onPress={() => Linking.openURL('https://miamboxd.fr/cgu.html')} activeOpacity={0.7}>
            <View style={[styles.rowIcon, { backgroundColor: ScrapbookColors.card }]}>
              <MaterialIcons name="gavel" size={16} color={ScrapbookColors.ink} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Conditions d'utilisation</Text>
            </View>
            <MaterialIcons name="chevron-right" size={18} color={ScrapbookColors.ink} style={{ opacity: 0.4 }} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.listrow} onPress={() => Linking.openURL('https://miamboxd.fr/privacy.html')} activeOpacity={0.7}>
            <View style={[styles.rowIcon, { backgroundColor: ScrapbookColors.cobalt }]}>
              <MaterialIcons name="security" size={16} color="#FFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Politique de confidentialité</Text>
            </View>
            <MaterialIcons name="chevron-right" size={18} color={ScrapbookColors.ink} style={{ opacity: 0.4 }} />
          </TouchableOpacity>
        </View>

        {/* Logout Button */}
        <TouchableOpacity style={styles.logout} onPress={handleSignOut} activeOpacity={0.8}>
          <MaterialIcons name="logout" size={18} color={ScrapbookColors.coral} />
          <Text style={styles.logoutText}>Se déconnecter</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Modal: Grades */}
      <Modal visible={showGradesModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Système de Grades</Text>
              <TouchableOpacity onPress={() => setShowGradesModal(false)}>
                <MaterialIcons name="close" size={24} color={ScrapbookColors.ink} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.gradesList}>
              {GRADES.map((grade, index) => {
                const isActive = currentGrade.index >= index;
                return (
                  <View key={grade.title} style={[styles.gradeRow, isActive && { backgroundColor: grade.color + '18', borderColor: grade.color }]}>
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

      {/* Modal: Edit Profile */}
      <Modal visible={showEditModal} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Modifier mon profil</Text>
              <TouchableOpacity onPress={() => setShowEditModal(false)}>
                <MaterialIcons name="close" size={24} color={ScrapbookColors.ink} />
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
                  placeholderTextColor={ScrapbookColors.ink + '60'}
                />
              </View>

              <View style={[styles.formGroup, { zIndex: 1000 }]}>
                <Text style={styles.formLabel}>Ville principale</Text>
                <PlacesAutocomplete
                  ref={cityAutocompleteRef}
                  placeholder="Ex: Angers, Paris..."
                  onPress={(data) => {
                    setEditCity(data.description);
                    setIsCitySelected(true);
                  }}
                  includedPrimaryTypes={['(cities)']}
                  includedRegionCodes={['fr']}
                  textInputProps={{
                    onChangeText: (text) => {
                      setEditCity(text);
                      setIsCitySelected(false);
                    },
                    placeholderTextColor: ScrapbookColors.ink + '60',
                  }}
                  styles={{
                    textInput: [styles.formInput, { marginBottom: 0 }],
                    container: { flex: 0 },
                    listView: { position: 'absolute', top: 52, zIndex: 1000, width: '100%', backgroundColor: ScrapbookColors.card, elevation: 5, borderRadius: 12, borderWidth: 2, borderColor: ScrapbookColors.ink }
                  }}
                  fetchDetails={false}
                />
                {!isCitySelected && editCity.length > 0 && (
                  <Text style={{ color: ScrapbookColors.coral, fontSize: 12, marginTop: 4, fontFamily: ScrapbookFonts.workSansMedium }}>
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
                    <MaterialIcons name="public" size={18} color={editIsPublic ? '#FFF' : ScrapbookColors.ink} />
                    <Text style={[styles.visibilityText, editIsPublic && styles.visibilityTextActive]}>Public</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.visibilityOption, !editIsPublic && styles.visibilityOptionActive]}
                    onPress={() => setEditIsPublic(false)}
                  >
                    <MaterialIcons name="visibility-off" size={18} color={!editIsPublic ? '#FFF' : ScrapbookColors.ink} />
                    <Text style={[styles.visibilityText, !editIsPublic && styles.visibilityTextActive]}>Privé</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <Button title="Enregistrer" onPress={saveProfile} loading={isSaving} fullWidth style={{ marginTop: Spacing.md }} />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal: Password */}
      <Modal visible={showPasswordModal} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={[styles.modalContent, { height: 'auto', maxHeight: '80%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Changer mon mot de passe</Text>
              <TouchableOpacity onPress={() => { setShowPasswordModal(false); setNewPassword(''); }}>
                <MaterialIcons name="close" size={24} color={ScrapbookColors.ink} />
              </TouchableOpacity>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Nouveau mot de passe</Text>
                <TextInput
                  style={styles.formInput}
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder="Min. 6 caractères"
                  placeholderTextColor={ScrapbookColors.ink + '60'}
                  secureTextEntry
                />
              </View>

              <Button
                title="Modifier le mot de passe"
                onPress={handleChangePassword}
                loading={isChangingPassword}
                fullWidth
                style={{ marginTop: Spacing.sm }}
              />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Delete Modal 1 */}
      <Modal visible={showDeleteModal1} animationType="fade" transparent>
        <View style={styles.alertOverlay}>
          <View style={styles.alertBox}>
            <MaterialIcons name="warning" size={44} color={ScrapbookColors.coral} style={{ marginBottom: 12 }} />
            <Text style={styles.alertTitle}>Supprimer mon compte</Text>
            <Text style={styles.alertMessage}>Êtes-vous sûr de vouloir supprimer votre compte ? Cette action est irréversible et supprimera toutes vos données.</Text>
            <View style={styles.alertButtons}>
              <Button title="Annuler" variant="outline" onPress={() => setShowDeleteModal1(false)} style={{ flex: 1 }} />
              <Button title="Oui, supprimer" onPress={() => { setShowDeleteModal1(false); setShowDeleteModal2(true); }} style={{ flex: 1, backgroundColor: ScrapbookColors.coral }} />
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
                  style={{ flex: 1, backgroundColor: deleteConfirmationText === 'Confirmer' ? ScrapbookColors.coral : ScrapbookColors.ink + '40' }}
                />
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </SafeAreaView>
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
    fontSize: 24,
    color: ScrapbookColors.ink,
    textAlign: 'center',
  },
  scroll: {
    flex: 1,
    zIndex: 2,
  },
  scrollContent: {
    paddingBottom: 120,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ScrapbookColors.kraft,
    padding: Spacing.xl,
  },
  message: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 16,
    color: ScrapbookColors.ink,
    marginBottom: Spacing.lg,
  },

  avatarzone: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 6,
  },
  avatarWrap: {
    position: 'relative',
  },
  avatar: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: ScrapbookColors.cobalt,
    borderWidth: 3,
    borderColor: ScrapbookColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 0,
    elevation: 4,
    overflow: 'hidden',
  },
  avatarInitial: {
    color: '#FFF',
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 40,
  },
  avatarLoadingOverlay: {
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  camBadge: {
    position: 'absolute',
    bottom: -2,
    right: -4,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: ScrapbookColors.coral,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },

  pseudo: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 19,
    color: ScrapbookColors.ink,
    marginTop: 12,
  },

  gradeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 0,
    elevation: 3,
  },
  gradeName: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 13.5,
    color: ScrapbookColors.ink,
  },

  progressZone: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 4,
    alignItems: 'center',
  },
  progressTrack: {
    width: '100%',
    height: 10,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    borderRadius: 20,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: ScrapbookColors.coral,
  },
  progressCaption: {
    fontFamily: ScrapbookFonts.caveat,
    fontSize: 17,
    color: ScrapbookColors.ink,
    marginTop: 8,
  },

  locchipCenter: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 4,
  },
  locchip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  locchipText: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 11,
    color: ScrapbookColors.ink,
  },

  statsrow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 6,
  },
  statcard: {
    flex: 1,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 12,
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 4,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 0,
    elevation: 3,
  },
  statNum: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 22,
    color: ScrapbookColors.coral,
  },
  statLabel: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 10,
    color: ScrapbookColors.ink,
    opacity: 0.7,
    marginTop: 3,
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },

  sectionLabel: {
    fontFamily: ScrapbookFonts.caveat,
    fontSize: 21,
    color: ScrapbookColors.ink,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 8,
  },

  listcard: {
    marginHorizontal: 20,
    marginBottom: 12,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 0,
    elevation: 3,
  },
  listrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderBottomWidth: 1.5,
    borderBottomColor: 'rgba(36, 28, 20, 0.25)',
    borderStyle: 'dashed',
  },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
  },
  rowTitle: {
    fontFamily: ScrapbookFonts.workSansBold,
    fontSize: 14,
    color: ScrapbookColors.ink,
  },
  rowSub: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 11,
    color: ScrapbookColors.ink,
    opacity: 0.6,
    marginTop: 1,
  },

  logout: {
    marginHorizontal: 20,
    marginTop: 18,
    marginBottom: 10,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.coral,
    borderRadius: 20,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logoutText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 14,
    color: ScrapbookColors.coral,
  },

  // Modals
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: ScrapbookColors.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 3,
    borderColor: ScrapbookColors.ink,
    padding: Spacing.xl,
    height: '75%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  modalTitle: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 20,
    color: ScrapbookColors.ink,
  },

  gradesList: {
    flex: 1,
  },
  gradeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.sm,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    backgroundColor: ScrapbookColors.card,
  },
  gradeRowEmoji: {
    fontSize: 32,
    marginTop: 2,
  },
  gradeRowContent: {
    flex: 1,
  },
  gradeRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  gradeRowTitle: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 15,
    color: ScrapbookColors.ink,
  },
  gradeRowDesc: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 12.5,
    color: ScrapbookColors.ink,
    opacity: 0.8,
    marginTop: 4,
    lineHeight: 18,
  },
  gradeRowMin: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 11,
    color: ScrapbookColors.ink,
    opacity: 0.6,
    marginTop: 6,
  },
  currentBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
  },
  currentBadgeText: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 11,
    color: '#FFFFFF',
  },

  formGroup: {
    marginBottom: Spacing.lg,
  },
  formLabel: {
    fontFamily: ScrapbookFonts.workSansBold,
    fontSize: 14,
    color: ScrapbookColors.ink,
    marginBottom: Spacing.xs,
  },
  formInput: {
    backgroundColor: ScrapbookColors.card,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 14,
    color: ScrapbookColors.ink,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
  },
  visibilityRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  visibilityOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: BorderRadius.lg,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
  },
  visibilityOptionActive: {
    backgroundColor: ScrapbookColors.coral,
  },
  visibilityText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 14,
    color: ScrapbookColors.ink,
  },
  visibilityTextActive: {
    color: '#FFF',
  },

  alertOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  alertBox: {
    width: '100%',
    backgroundColor: ScrapbookColors.card,
    borderWidth: 3,
    borderColor: ScrapbookColors.ink,
    borderRadius: 20,
    padding: Spacing.xl,
    alignItems: 'center',
  },
  alertTitle: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 20,
    color: ScrapbookColors.ink,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  alertMessage: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 13,
    color: ScrapbookColors.ink,
    opacity: 0.8,
    textAlign: 'center',
    marginBottom: Spacing.xl,
    lineHeight: 18,
  },
  alertButtons: {
    flexDirection: 'row',
    gap: Spacing.md,
    width: '100%',
  },
  topFourBtn: {
    marginHorizontal: 20,
    marginTop: 16,
    marginBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: ScrapbookColors.coral,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    paddingVertical: 13,
    paddingHorizontal: 16,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.9,
    shadowRadius: 0,
    elevation: 4,
  },
  topFourBtnText: {
    fontFamily: ScrapbookFonts.bricolage,
    fontSize: 14,
    color: '#FFF',
  },
});
