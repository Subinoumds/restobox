import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, ScrollView, TouchableOpacity, Platform, Modal, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { PlacesAutocomplete } from '../components/PlacesAutocomplete';
import { getPlacePhotoUrl } from '../lib/googlePlaces';
import { router, useLocalSearchParams, Stack } from 'expo-router';
import { ScrapbookColors, ScrapbookFonts } from '../constants/Colors';
import { StarRating } from '../components/ui/StarRating';
import { MaterialIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { useAlert } from '../contexts/AlertContext';
import { useWatchlist } from '../contexts/WatchlistContext';
import { scanReceiptBase64, isReceiptScannerEnabled } from '../lib/receiptScanner';

export default function LogVisitScreen() {
  const params = useLocalSearchParams();
  const restaurantId = params.restaurantId as string;
  const restaurantName = params.restaurantName as string;
  const googlePlaceId = params.googlePlaceId as string;
  const paramCity = params.city as string;
  const paramAddress = params.address as string;
  const paramPhotoUrl = params.photoUrl as string;
  const paramPriceLevel = params.priceLevel ? parseInt(params.priceLevel as string, 10) : 2;

  const { profile, user } = useAuth();
  const { showAlert } = useAlert();
  const { removeItem: removeFromWatchlist } = useWatchlist();
  
  const [rating, setRating] = useState(0);
  const [review, setReview] = useState('');
  const [receiptPhoto, setReceiptPhoto] = useState<string | null>(null);
  const [foodPhotos, setFoodPhotos] = useState<string[]>([]);
  const [visibility, setVisibility] = useState<'public' | 'anonyme'>('public');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [selectedRestaurant, setSelectedRestaurant] = useState<{ id: string, name: string } | null>(null);
  const [isSearchModalVisible, setIsSearchModalVisible] = useState(false);
  const [isScanningReceipt, setIsScanningReceipt] = useState(false);
  const [scanFeedback, setScanFeedback] = useState<string | null>(null);

  const tryAutoScanReceipt = async (base64?: string | null) => {
    if (!base64 || selectedRestaurant || !isReceiptScannerEnabled()) return;
    setIsScanningReceipt(true);
    setScanFeedback(null);
    try {
      const scanned = await scanReceiptBase64(base64);
      if (scanned?.matchedPlace) {
        await handlePlaceSelect(
          { place_id: scanned.matchedPlace.place_id, description: scanned.matchedPlace.name },
          scanned.matchedPlace
        );
        setScanFeedback(`✨ Ticket lu : ${scanned.matchedPlace.name} détecté !`);
      } else if (scanned?.restaurantName) {
        setScanFeedback(`✨ Ticket lu : « ${scanned.restaurantName} » — sélectionne-le ci-dessus.`);
      }
    } finally {
      setIsScanningReceipt(false);
    }
  };

  // Pre-fill from params if navigating from a restaurant page
  useEffect(() => {
    if (restaurantId && restaurantName) {
      setSelectedRestaurant({ id: restaurantId, name: restaurantName });
    }
  }, [restaurantId, restaurantName]);

  const pickReceiptImage = () => {
    Alert.alert(
      'Ajouter le ticket de caisse',
      'Comment souhaitez-vous ajouter la photo ?',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: '📸 Appareil photo', onPress: () => takeReceiptPhotoCamera() },
        { text: '🖼️ Choisir dans la galerie', onPress: () => pickReceiptPhotoGallery() },
      ]
    );
  };

  const takeReceiptPhotoCamera = async () => {
    if (Platform.OS !== 'web') {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        showAlert('Permission requise', 'Accès à l\'appareil photo refusé.');
        return;
      }
    }
    const result = await ImagePicker.launchCameraAsync({
      quality: 0.8,
      base64: isReceiptScannerEnabled(),
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      setReceiptPhoto(result.assets[0].uri);
      tryAutoScanReceipt(result.assets[0].base64);
    }
  };

  const pickReceiptPhotoGallery = async () => {
    if (Platform.OS !== 'web') {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        showAlert('Permission requise', 'Accès à la galerie refusé.');
        return;
      }
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
      base64: isReceiptScannerEnabled(),
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      setReceiptPhoto(result.assets[0].uri);
      tryAutoScanReceipt(result.assets[0].base64);
    }
  };

  const pickFoodImages = () => {
    const remainingSlots = 5 - foodPhotos.length;
    if (remainingSlots <= 0) {
      showAlert('Limite atteinte', 'Vous pouvez ajouter maximum 5 photos.');
      return;
    }

    Alert.alert(
      'Ajouter une photo de plat',
      'Comment souhaitez-vous ajouter votre photo ?',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: '📸 Appareil photo', onPress: () => takeFoodPhotoCamera() },
        { text: '🖼️ Choisir dans la galerie', onPress: () => pickFoodPhotosGallery(remainingSlots) },
      ]
    );
  };

  const takeFoodPhotoCamera = async () => {
    if (Platform.OS !== 'web') {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        showAlert('Permission requise', 'Accès à l\'appareil photo refusé.');
        return;
      }
    }
    const result = await ImagePicker.launchCameraAsync({
      quality: 0.8,
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      setFoodPhotos(prev => [...prev, result.assets[0].uri].slice(0, 5));
    }
  };

  const pickFoodPhotosGallery = async (remainingSlots: number) => {
    if (Platform.OS !== 'web') {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        showAlert('Permission requise', 'Accès à la galerie refusé.');
        return;
      }
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      selectionLimit: remainingSlots,
      quality: 0.8,
    });
    if (!result.canceled && result.assets) {
      const newUris = result.assets.map(a => a.uri);
      setFoodPhotos(prev => [...prev, ...newUris].slice(0, 5));
    }
  };

  const removeFoodPhoto = (index: number) => {
    setFoodPhotos(prev => prev.filter((_, i) => i !== index));
  };

  const uploadPhoto = async (uri: string, bucket: string): Promise<string | null> => {
    if (!user) return null;
    
    try {
      const ext = uri.substring(uri.lastIndexOf('.') + 1) || 'jpg';
      const fileName = `${user.id}/${Date.now()}_${Math.random().toString(36).substring(7)}.${ext}`;
      
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Non authentifié');

      const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
      const uploadUrl = `${supabaseUrl}/storage/v1/object/${bucket}/${fileName}`;

      const publicUrl = await new Promise<string>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', uploadUrl);
        xhr.setRequestHeader('Authorization', `Bearer ${session.access_token}`);
        xhr.setRequestHeader('x-upsert', 'true');
        
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            const url = supabase.storage.from(bucket).getPublicUrl(fileName).data.publicUrl;
            resolve(url);
          } else {
            reject(new Error('Upload failed: ' + xhr.status + ' ' + xhr.responseText));
          }
        };
        xhr.onerror = () => reject(new Error('Upload network error'));

        const formData = new FormData();
        formData.append('', {
          uri: uri,
          name: fileName.split('/').pop(),
          type: `image/${ext === 'jpg' ? 'jpeg' : ext}`,
        } as any);
        xhr.send(formData);
      });

      return publicUrl;
    } catch (error) {
      console.error('Upload error:', error);
      return null;
    }
  };

  const handlePlaceSelect = async (data: any, details: any = null) => {
    if (!details) return;
    setIsSearchModalVisible(false);
    
    try {
      const placeId = details.place_id;
      const city = details.address_components?.find((c: any) => c.types.includes('locality'))?.long_name || '';
      
      const { data: existingResto } = await supabase
        .from('restaurants')
        .select('id')
        .eq('google_place_id', placeId)
        .maybeSingle();

      if (existingResto) {
        setSelectedRestaurant({ id: existingResto.id, name: details.name });
      } else {
        let photoUrl = null;
        if (details.photos && details.photos.length > 0) {
          photoUrl = getPlacePhotoUrl(details.photos[0].name || details.photos[0].photo_reference, 400);
        }

        const { data: newResto, error } = await supabase.from('restaurants').insert({
          name: details.name,
          address: details.formatted_address,
          city: city,
          google_place_id: placeId,
          price_level: details.price_level || 2,
          photo_url: photoUrl
        }).select('id').single();
        
        if (error) throw error;
        setSelectedRestaurant({ id: newResto.id, name: details.name });
      }
    } catch (error) {
      console.error('Error saving restaurant:', error);
      showAlert('Erreur', 'Impossible de sélectionner ce restaurant.');
    }
  };

  const handleSubmit = async () => {
    if (!selectedRestaurant) {
      showAlert('Erreur', 'Veuillez sélectionner un restaurant.');
      return;
    }
    if (rating === 0) {
      showAlert('Erreur', 'Veuillez donner une note au restaurant.');
      return;
    }
    if (!receiptPhoto) {
      showAlert('Erreur', 'La photo du ticket de caisse est obligatoire pour valider la visite.');
      return;
    }
    if (!user || !profile) {
      showAlert('Erreur', 'Vous devez être connecté.');
      return;
    }

    setIsSubmitting(true);
    
    try {
      const receiptUrl = await uploadPhoto(receiptPhoto, 'receipts');
      
      let uploadedFoodUrls: string[] = [];
      for (const uri of foodPhotos) {
        const url = await uploadPhoto(uri, 'food-photos');
        if (url) uploadedFoodUrls.push(url);
      }

      let finalRestoId = selectedRestaurant.id;
      const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(finalRestoId);
      
      if (!isUUID) {
        const { data: existingResto } = await supabase
          .from('restaurants')
          .select('id')
          .eq('google_place_id', finalRestoId)
          .maybeSingle();
          
        if (existingResto) {
          finalRestoId = existingResto.id;
        } else {
          const { data: newResto, error: insertError } = await supabase.from('restaurants').insert({
            name: selectedRestaurant.name,
            google_place_id: finalRestoId,
            city: paramCity || 'Inconnue',
            address: paramAddress || null,
            photo_url: paramPhotoUrl || null,
            price_level: paramPriceLevel || 2
          }).select('id').single();
          
          if (insertError) throw insertError;
          finalRestoId = newResto.id;
        }
      }

      const { error: visitError } = await supabase.from('visits').insert({
        user_id: user.id,
        restaurant_id: finalRestoId,
        rating,
        review_text: review.trim() || null,
        receipt_photo_url: receiptUrl,
        food_photo_url: uploadedFoodUrls.length > 0 ? uploadedFoodUrls[0] : null,
        food_photos: uploadedFoodUrls,
        visibility,
        is_anonymous: isAnonymous,
        status: 'en_attente',
      });
      
      if (visitError) throw visitError;

      // Auto-remove from "À tester" watchlist once visited
      await removeFromWatchlist(googlePlaceId || selectedRestaurant.id);
      await removeFromWatchlist(finalRestoId);

      showAlert(
        'Visite enregistrée !', 
        'Votre visite a été soumise avec succès. Elle apparaîtra dans les classements dès sa validation par un modérateur.',
        [{ text: 'OK', onPress: () => router.replace('/(tabs)') }]
      );
    } catch (error: any) {
      showAlert('Erreur', error.message || 'Impossible d\'enregistrer la visite');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Topbar */}
      <View style={styles.topbar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.8}>
          <MaterialIcons name="arrow-back" size={20} color={ScrapbookColors.ink} />
        </TouchableOpacity>
        <Text style={styles.wordmark}>Ajouter un avis</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {/* Restaurant Selection */}
        <View style={styles.section}>
          <Text style={styles.label}>RESTAURANT *</Text>
          <TouchableOpacity 
            style={styles.restaurantSelector}
            onPress={() => setIsSearchModalVisible(true)}
            activeOpacity={0.8}
          >
            <MaterialIcons name="restaurant" size={20} color={ScrapbookColors.coral} />
            <Text style={[styles.restaurantName, !selectedRestaurant && { opacity: 0.5 }]}>
              {selectedRestaurant ? selectedRestaurant.name : "Rechercher un restaurant..."}
            </Text>
            <MaterialIcons name="search" size={20} color={ScrapbookColors.ink} />
          </TouchableOpacity>
          {isScanningReceipt && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
              <ActivityIndicator size="small" color={ScrapbookColors.cobalt} />
              <Text style={{ fontFamily: ScrapbookFonts.workSansMedium, fontSize: 12, color: ScrapbookColors.ink }}>
                ✨ Analyse intelligente du ticket en cours...
              </Text>
            </View>
          )}
          {!!scanFeedback && !isScanningReceipt && (
            <Text style={{ fontFamily: ScrapbookFonts.workSansSemiBold, fontSize: 12, color: ScrapbookColors.teal, marginTop: 8 }}>
              {scanFeedback}
            </Text>
          )}
        </View>

        {/* Rating */}
        <View style={styles.section}>
          <Text style={styles.label}>VOTRE NOTE *</Text>
          <View style={styles.ratingCard}>
            <StarRating 
              rating={rating} 
              interactive 
              onRatingChange={setRating} 
              size={40} 
            />
            {rating > 0 && <Text style={styles.ratingNumber}>{rating.toFixed(1)}/5</Text>}
          </View>
        </View>

        {/* Review Text */}
        <View style={styles.section}>
          <Text style={styles.label}>VOTRE AVIS (OPTIONNEL)</Text>
          <TextInput
            style={styles.textInput}
            placeholder="Qu'avez-vous pensé de l'expérience ?"
            placeholderTextColor={ScrapbookColors.ink + '60'}
            multiline
            numberOfLines={4}
            value={review}
            onChangeText={setReview}
            textAlignVertical="top"
          />
        </View>

        {/* Photos Upload */}
        <View style={styles.section}>
          <Text style={styles.label}>PHOTOS</Text>
          
          {/* Receipt Photo */}
          <View style={styles.photoUploadCol}>
            <Text style={styles.photoSubLabel}>Ticket de caisse * (Obligatoire pour validation)</Text>
            <TouchableOpacity 
              style={[styles.photoUploadBox, receiptPhoto && styles.photoUploadBoxActive]} 
              onPress={pickReceiptImage}
              activeOpacity={0.8}
            >
              {receiptPhoto ? (
                <Image source={{ uri: receiptPhoto }} style={styles.uploadedPhoto} contentFit="cover" />
              ) : (
                <View style={{ alignItems: 'center' }}>
                  <MaterialIcons name="receipt" size={32} color={ScrapbookColors.ink} style={{ opacity: 0.6 }} />
                  <Text style={styles.uploadText}>Ajouter le ticket</Text>
                </View>
              )}
            </TouchableOpacity>
            <Text style={styles.photoHint}>Non public, utilisé uniquement par l'équipe de modération.</Text>
          </View>

          {/* Food Photos */}
          <View style={[styles.photoUploadCol, { marginTop: 16 }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.photoSubLabel}>Plats (jusqu'à 5)</Text>
              <Text style={styles.photoCounter}>{foodPhotos.length}/5</Text>
            </View>
            
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }} contentContainerStyle={{ gap: 10, paddingVertical: 4 }}>
              {foodPhotos.map((uri, index) => (
                <View key={index} style={[styles.foodPhotoWrapper, index % 2 === 0 ? { transform: [{ rotate: '-2deg' }] } : { transform: [{ rotate: '2deg' }] }]}>
                  <Image source={{ uri }} style={styles.foodPhoto} contentFit="cover" />
                  {index === 0 && (
                    <View style={styles.coverBadge}>
                      <Text style={styles.coverBadgeText}>À la une</Text>
                    </View>
                  )}
                  <TouchableOpacity style={styles.removePhotoBtn} onPress={() => removeFoodPhoto(index)} activeOpacity={0.8}>
                    <MaterialIcons name="close" size={14} color="#FFF" />
                  </TouchableOpacity>
                </View>
              ))}
              
              {foodPhotos.length < 5 && (
                <TouchableOpacity style={styles.addFoodBtn} onPress={pickFoodImages} activeOpacity={0.8}>
                  <MaterialIcons name="add-a-photo" size={24} color={ScrapbookColors.ink} style={{ opacity: 0.6 }} />
                  <Text style={styles.addFoodText}>Ajouter</Text>
                </TouchableOpacity>
              )}
            </ScrollView>
            
            <Text style={styles.photoHint}>
              La 1ère photo sera affichée publiquement avec votre avis.
            </Text>
          </View>
        </View>

        {/* Visibility */}
        <View style={styles.section}>
          <Text style={styles.label}>VISIBILITÉ DE L'AVIS</Text>
          <Text style={styles.visibilityDescription}>
            Voulez-vous afficher cet avis publiquement ou le garder pour votre journal personnel ?
          </Text>
          
          <View style={styles.visibilityOptions}>
            <TouchableOpacity 
              style={[styles.visibilityBtn, visibility === 'public' && styles.visibilityBtnActive]}
              onPress={() => setVisibility('public')}
              activeOpacity={0.8}
            >
              <MaterialIcons name="public" size={22} color={visibility === 'public' ? '#FFF' : ScrapbookColors.ink} />
              <Text style={[styles.visibilityBtnText, visibility === 'public' && styles.visibilityBtnTextActive]}>Public</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.visibilityBtn, visibility === 'anonyme' && styles.visibilityBtnActive]}
              onPress={() => {
                setVisibility('anonyme');
                setIsAnonymous(false);
              }}
              activeOpacity={0.8}
            >
              <MaterialIcons name="lock-outline" size={22} color={visibility === 'anonyme' ? '#FFF' : ScrapbookColors.ink} />
              <Text style={[styles.visibilityBtnText, visibility === 'anonyme' && styles.visibilityBtnTextActive]}>Journal Privé</Text>
            </TouchableOpacity>
          </View>

          {visibility === 'public' && (
            <View style={{ marginTop: 14 }}>
              <Text style={styles.label}>AFFICHAGE DU PSEUDO</Text>
              <View style={styles.visibilityOptions}>
                <TouchableOpacity 
                  style={[styles.visibilityBtn, !isAnonymous && styles.visibilityBtnActive]}
                  onPress={() => setIsAnonymous(false)}
                  activeOpacity={0.8}
                >
                  <MaterialIcons name="person" size={22} color={!isAnonymous ? '#FFF' : ScrapbookColors.ink} />
                  <Text style={[styles.visibilityBtnText, !isAnonymous && styles.visibilityBtnTextActive]}>En mon nom</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={[styles.visibilityBtn, isAnonymous && styles.visibilityBtnActive]}
                  onPress={() => setIsAnonymous(true)}
                  activeOpacity={0.8}
                >
                  <MaterialIcons name="visibility-off" size={22} color={isAnonymous ? '#FFF' : ScrapbookColors.ink} />
                  <Text style={[styles.visibilityBtnText, isAnonymous && styles.visibilityBtnTextActive]}>Anonyme</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        {/* Submit */}
        <TouchableOpacity 
          style={styles.submitBtn} 
          onPress={handleSubmit} 
          disabled={isSubmitting}
          activeOpacity={0.85}
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color="#FFF" />
          ) : (
            <Text style={styles.submitBtnText}>Soumettre pour validation</Text>
          )}
        </TouchableOpacity>

      </ScrollView>

      {/* Google Places Modal */}
      <Modal visible={isSearchModalVisible} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Rechercher un restaurant</Text>
            <TouchableOpacity onPress={() => setIsSearchModalVisible(false)} style={styles.closeButton}>
              <MaterialIcons name="close" size={24} color={ScrapbookColors.ink} />
            </TouchableOpacity>
          </View>
          <PlacesAutocomplete
            placeholder="Nom du restaurant, ville..."
            onPress={handlePlaceSelect}
            fetchDetails={true}
            includedPrimaryTypes={['restaurant', 'cafe', 'bakery']}
            includedRegionCodes={['fr']}
            textInputProps={{
              placeholderTextColor: ScrapbookColors.ink + '60',
              style: { color: ScrapbookColors.ink, flex: 1, fontFamily: ScrapbookFonts.workSansMedium, fontSize: 14 }
            }}
            styles={{
              container: { flex: 1, padding: 16, backgroundColor: ScrapbookColors.kraft },
              textInputContainer: {
                backgroundColor: ScrapbookColors.card,
                borderRadius: 14,
                borderWidth: 2.5,
                borderColor: ScrapbookColors.ink,
                paddingHorizontal: 8,
                marginBottom: 12,
              },
              textInput: {
                height: 48,
                color: ScrapbookColors.ink,
                fontFamily: ScrapbookFonts.workSansMedium,
                fontSize: 14,
                backgroundColor: 'transparent',
              },
              row: {
                padding: 14,
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: ScrapbookColors.card,
                borderBottomColor: ScrapbookColors.ink + '30',
                borderBottomWidth: 1,
              },
              description: {
                fontFamily: ScrapbookFonts.workSansMedium,
                color: ScrapbookColors.ink,
              }
            }}
          />
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ScrapbookColors.kraft,
  },
  topbar: {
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
  wordmark: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 22,
    color: ScrapbookColors.ink,
    textAlign: 'center',
  },
  modalContainer: { flex: 1, backgroundColor: ScrapbookColors.kraft },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 2, borderBottomColor: ScrapbookColors.ink },
  modalTitle: { fontFamily: ScrapbookFonts.bricolageExtraBold, fontSize: 18, color: ScrapbookColors.ink },
  closeButton: { padding: 4 },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 60 },
  section: { marginBottom: 20 },
  label: { fontFamily: ScrapbookFonts.monoBold, fontSize: 11, color: ScrapbookColors.ink, marginBottom: 6, letterSpacing: 0.5 },
  
  restaurantSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 16,
    padding: 14,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 0,
    elevation: 3,
  },
  restaurantName: { flex: 1, fontFamily: ScrapbookFonts.bricolageExtraBold, fontSize: 15, color: ScrapbookColors.ink, marginLeft: 10 },
  
  ratingCard: {
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 0,
    elevation: 3,
  },
  ratingNumber: { fontFamily: ScrapbookFonts.bricolageExtraBold, fontSize: 24, color: ScrapbookColors.coral },
  
  textInput: {
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 16,
    padding: 14,
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 14,
    color: ScrapbookColors.ink,
    minHeight: 100,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 0,
    elevation: 3,
  },
  
  photoUploadCol: { flex: 1 },
  photoSubLabel: { fontFamily: ScrapbookFonts.workSansBold, fontSize: 12.5, color: ScrapbookColors.ink, marginBottom: 6 },
  photoUploadBox: {
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderStyle: 'dashed',
    borderRadius: 16,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photoUploadBoxActive: { borderStyle: 'solid', borderWidth: 2.5 },
  uploadText: { fontFamily: ScrapbookFonts.workSansMedium, fontSize: 13, color: ScrapbookColors.ink, marginTop: 4 },
  uploadedPhoto: { width: '100%', height: '100%' },
  photoHint: { fontFamily: ScrapbookFonts.workSansMedium, fontSize: 11, color: ScrapbookColors.ink, opacity: 0.65, marginTop: 6, lineHeight: 15 },
  
  photoCounter: { fontFamily: ScrapbookFonts.monoBold, fontSize: 12, color: ScrapbookColors.ink },
  foodPhotoWrapper: { width: 90, height: 90, borderRadius: 12, borderWidth: 2, borderColor: ScrapbookColors.ink, overflow: 'hidden', position: 'relative' },
  foodPhoto: { width: '100%', height: '100%' },
  removePhotoBtn: { position: 'absolute', top: 4, right: 4, backgroundColor: 'rgba(0,0,0,0.6)', width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  coverBadge: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: ScrapbookColors.coral, paddingVertical: 2, alignItems: 'center' },
  coverBadgeText: { color: '#FFF', fontSize: 9.5, fontFamily: ScrapbookFonts.bricolageExtraBold },
  addFoodBtn: { width: 90, height: 90, borderRadius: 12, backgroundColor: ScrapbookColors.card, borderWidth: 2, borderColor: ScrapbookColors.ink, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  addFoodText: { fontFamily: ScrapbookFonts.workSansMedium, fontSize: 11, color: ScrapbookColors.ink, marginTop: 4 },

  visibilityDescription: { fontFamily: ScrapbookFonts.workSansMedium, fontSize: 12.5, color: ScrapbookColors.ink, opacity: 0.7, marginBottom: 10, lineHeight: 17 },
  visibilityOptions: { flexDirection: 'row', gap: 10 },
  visibilityBtn: {
    flex: 1,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
    gap: 6,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 0,
    elevation: 3,
  },
  visibilityBtnActive: { backgroundColor: ScrapbookColors.coral },
  visibilityBtnText: { fontFamily: ScrapbookFonts.bricolageExtraBold, fontSize: 13, color: ScrapbookColors.ink },
  visibilityBtnTextActive: { color: '#FFF' },

  submitBtn: {
    backgroundColor: ScrapbookColors.coral,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 20,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 0,
    elevation: 4,
  },
  submitBtnText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 16,
    color: '#FFF',
  },
});
