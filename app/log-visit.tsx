import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, ScrollView, TouchableOpacity, Alert, Platform, Modal, SafeAreaView } from 'react-native';
import { Image } from 'expo-image';
import { GooglePlacesAutocomplete } from 'react-native-google-places-autocomplete';
import { router, useLocalSearchParams } from 'expo-router';
import { Colors, Fonts, FontSizes, BorderRadius, Spacing } from '../constants/Colors';
import { StarRating } from '../components/ui/StarRating';
import { Button } from '../components/ui/Button';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { useAlert } from '../contexts/AlertContext';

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
  
  const [rating, setRating] = useState(0);
  const [review, setReview] = useState('');
  const [receiptPhoto, setReceiptPhoto] = useState<string | null>(null);
  const [foodPhotos, setFoodPhotos] = useState<string[]>([]);
  const [visibility, setVisibility] = useState<'public' | 'anonyme'>('public');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [selectedRestaurant, setSelectedRestaurant] = useState<{ id: string, name: string } | null>(null);
  const [isSearchModalVisible, setIsSearchModalVisible] = useState(false);

  // Pre-fill from params if navigating from a restaurant page
  useEffect(() => {
    if (restaurantId && restaurantName) {
      setSelectedRestaurant({ id: restaurantId, name: restaurantName });
    }
  }, [restaurantId, restaurantName]);

  const pickReceiptImage = async () => {
    if (Platform.OS !== 'web') {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        showAlert('Permission requise', 'Nous avons besoin d\'accéder à vos photos pour uploader le ticket.');
        return;
      }
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      setReceiptPhoto(result.assets[0].uri);
    }
  };

  const pickFoodImages = async () => {
    if (Platform.OS !== 'web') {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        showAlert('Permission requise', 'Nous avons besoin d\'accéder à vos photos.');
        return;
      }
    }

    const remainingSlots = 5 - foodPhotos.length;
    if (remainingSlots <= 0) {
      showAlert('Limite atteinte', 'Vous pouvez ajouter maximum 5 photos.');
      return;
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

      // XHR + FormData is the ONLY method that works reliably in React Native
      // fetch().blob() returns empty data for gallery URIs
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
          photoUrl = `https://maps.googleapis.com/maps/api/place/photo?maxwidth=400&photoreference=${details.photos[0].photo_reference}&key=${process.env.EXPO_PUBLIC_GOOGLE_PLACES_API_KEY}`;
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
        // It's a google_place_id from params, check if it's already in the DB
        const { data: existingResto } = await supabase
          .from('restaurants')
          .select('id')
          .eq('google_place_id', finalRestoId)
          .maybeSingle();
          
        if (existingResto) {
          finalRestoId = existingResto.id;
        } else {
          // Insert minimal restaurant data with params if available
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
    <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.content}>
        
        {/* Restaurant Selection */}
        <View style={styles.section}>
          <Text style={styles.label}>Restaurant</Text>
          <TouchableOpacity 
            style={styles.restaurantSelector}
            onPress={() => setIsSearchModalVisible(true)}
          >
            <MaterialIcons name="restaurant" size={24} color={Colors.primary} />
            <Text style={[styles.restaurantName, !selectedRestaurant && { color: Colors.onSurfaceVariant }]}>
              {selectedRestaurant ? selectedRestaurant.name : "Rechercher un restaurant..."}
            </Text>
            <MaterialIcons name="search" size={24} color={Colors.outline} />
          </TouchableOpacity>
        </View>

        {/* Rating */}
        <View style={styles.section}>
          <Text style={styles.label}>Votre note</Text>
          <View style={styles.ratingContainer}>
            <StarRating 
              rating={rating} 
              interactive 
              onRatingChange={setRating} 
              size={48} 
            />
            {rating > 0 && <Text style={styles.ratingNumber}>{rating}</Text>}
          </View>
        </View>

        {/* Review Text */}
        <View style={styles.section}>
          <Text style={styles.label}>Votre avis (optionnel)</Text>
          <TextInput
            style={styles.textInput}
            placeholder="Qu'avez-vous pensé de l'expérience ?"
            placeholderTextColor={Colors.onSurfaceVariant}
            multiline
            numberOfLines={4}
            value={review}
            onChangeText={setReview}
            textAlignVertical="top"
          />
        </View>

        {/* Photos Upload */}
        <View style={styles.section}>
          <Text style={styles.label}>Photos</Text>
          
          {/* Receipt Photo */}
          <View style={styles.photoUploadCol}>
            <Text style={styles.photoLabel}>Ticket de caisse *</Text>
            <TouchableOpacity 
              style={[styles.photoUploadBox, receiptPhoto && styles.photoUploadBoxActive]} 
              onPress={pickReceiptImage}
            >
              {receiptPhoto ? (
                <Image source={{ uri: receiptPhoto }} style={styles.uploadedPhoto} />
              ) : (
                <>
                  <MaterialIcons name="receipt" size={32} color={Colors.outline} />
                  <Text style={styles.uploadText}>Ajouter le ticket</Text>
                </>
              )}
            </TouchableOpacity>
            <Text style={styles.photoHint}>Non public, utilisé uniquement par les modérateurs.</Text>
          </View>

          {/* Food Photos */}
          <View style={[styles.photoUploadCol, { marginTop: Spacing.lg }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
              <Text style={styles.photoLabel}>Plats (jusqu'à 5)</Text>
              <Text style={styles.photoCounter}>{foodPhotos.length}/5</Text>
            </View>
            
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: Spacing.sm }}>
              {foodPhotos.map((uri, index) => (
                <View key={index} style={styles.foodPhotoWrapper}>
                  <Image source={{ uri }} style={styles.foodPhoto} />
                  {index === 0 && (
                    <View style={styles.coverBadge}>
                      <Text style={styles.coverBadgeText}>À la une</Text>
                    </View>
                  )}
                  <TouchableOpacity style={styles.removePhotoBtn} onPress={() => removeFoodPhoto(index)}>
                    <MaterialIcons name="close" size={16} color="#FFF" />
                  </TouchableOpacity>
                </View>
              ))}
              
              {foodPhotos.length < 5 && (
                <TouchableOpacity style={styles.addFoodBtn} onPress={pickFoodImages}>
                  <MaterialIcons name="add-a-photo" size={24} color={Colors.outline} />
                  <Text style={styles.addFoodText}>Ajouter</Text>
                </TouchableOpacity>
              )}
            </ScrollView>
            
            <Text style={styles.photoHint}>
              La 1ère photo sera affichée publiquement avec votre avis. Les autres seront uniquement dans votre journal privé.
            </Text>
          </View>
        </View>

        {/* Visibility */}
        <View style={styles.section}>
          <Text style={styles.label}>Visibilité de l'avis</Text>
          <Text style={styles.visibilityDescription}>
            Voulez-vous afficher cet avis publiquement ou le garder pour votre journal personnel ?
          </Text>
          
          <View style={styles.visibilityOptions}>
            <TouchableOpacity 
              style={[styles.visibilityBtn, visibility === 'public' && styles.visibilityBtnActive]}
              onPress={() => setVisibility('public')}
            >
              <MaterialIcons name="public" size={24} color={visibility === 'public' ? Colors.onPrimary : Colors.onSurfaceVariant} />
              <Text style={[styles.visibilityBtnText, visibility === 'public' && styles.visibilityBtnTextActive]}>Public</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.visibilityBtn, visibility === 'anonyme' && styles.visibilityBtnActive]}
              onPress={() => {
                setVisibility('anonyme');
                setIsAnonymous(false);
              }}
            >
              <MaterialIcons name="lock-outline" size={24} color={visibility === 'anonyme' ? Colors.onPrimary : Colors.onSurfaceVariant} />
              <Text style={[styles.visibilityBtnText, visibility === 'anonyme' && styles.visibilityBtnTextActive]}>Privé (Journal)</Text>
            </TouchableOpacity>
          </View>

          {visibility === 'public' && (
            <View style={{ marginTop: Spacing.lg }}>
              <Text style={styles.label}>Afficher mon identité ?</Text>
              <Text style={styles.visibilityDescription}>
                L'avis sera public, mais vous pouvez choisir de masquer votre nom et photo de profil.
              </Text>
              <View style={styles.visibilityOptions}>
                <TouchableOpacity 
                  style={[styles.visibilityBtn, !isAnonymous && styles.visibilityBtnActive]}
                  onPress={() => setIsAnonymous(false)}
                >
                  <MaterialIcons name="person" size={24} color={!isAnonymous ? Colors.onPrimary : Colors.onSurfaceVariant} />
                  <Text style={[styles.visibilityBtnText, !isAnonymous && styles.visibilityBtnTextActive]}>En mon nom</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={[styles.visibilityBtn, isAnonymous && styles.visibilityBtnActive]}
                  onPress={() => setIsAnonymous(true)}
                >
                  <MaterialIcons name="visibility-off" size={24} color={isAnonymous ? Colors.onPrimary : Colors.onSurfaceVariant} />
                  <Text style={[styles.visibilityBtnText, isAnonymous && styles.visibilityBtnTextActive]}>Anonymement</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        {/* Submit */}
        <Button 
          title="Soumettre pour validation" 
          onPress={handleSubmit} 
          loading={isSubmitting}
          fullWidth
          style={styles.submitButton}
        />

      </View>

      {/* Google Places Modal */}
      <Modal visible={isSearchModalVisible} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Rechercher</Text>
            <TouchableOpacity onPress={() => setIsSearchModalVisible(false)} style={styles.closeButton}>
              <MaterialIcons name="close" size={24} color={Colors.onSurface} />
            </TouchableOpacity>
          </View>
          <GooglePlacesAutocomplete
            placeholder="Nom du restaurant, ville..."
            onPress={handlePlaceSelect}
            fetchDetails={true}
            query={{
              key: process.env.EXPO_PUBLIC_GOOGLE_PLACES_API_KEY,
              language: 'fr',
              types: 'restaurant|cafe|bakery',
              components: 'country:fr',
            }}
            textInputProps={{
              placeholderTextColor: Colors.onSurfaceVariant,
              style: { color: Colors.onSurface, flex: 1, fontFamily: Fonts.body, fontSize: FontSizes.bodyLg.fontSize }
            }}
            styles={{
              container: { flex: 1, padding: Spacing.md },
              textInputContainer: {
                backgroundColor: Colors.surfaceContainerLowest,
                borderRadius: BorderRadius.lg,
                borderWidth: 1,
                borderColor: Colors.border,
                paddingHorizontal: 8,
                marginBottom: Spacing.md,
              },
              textInput: {
                height: 48,
                color: Colors.onSurface,
                fontFamily: Fonts.body,
                fontSize: FontSizes.bodyLg.fontSize,
                backgroundColor: 'transparent',
              },
              row: {
                padding: 13,
                height: 58,
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: Colors.surfaceCream,
                borderBottomColor: Colors.border,
                borderBottomWidth: 1,
              },
              description: {
                fontFamily: Fonts.body,
                color: Colors.onSurface,
              }
            }}
          />
        </SafeAreaView>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surfaceCream },
  modalContainer: { flex: 1, backgroundColor: Colors.surfaceCream },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.border },
  modalTitle: { fontFamily: Fonts.heading, fontSize: FontSizes.titleLg.fontSize, color: Colors.onSurface },
  closeButton: { padding: Spacing.sm },
  content: { padding: Spacing.containerMargin, paddingBottom: Spacing.xl * 2 },
  section: { marginBottom: Spacing.xl },
  label: { fontFamily: Fonts.bodySemiBold, fontSize: FontSizes.bodyLg.fontSize, color: Colors.onSurface, marginBottom: Spacing.xs },
  
  restaurantSelector: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surfaceContainerLowest, borderWidth: 1, borderColor: Colors.border, borderRadius: BorderRadius.lg, padding: Spacing.md },
  restaurantName: { flex: 1, fontFamily: Fonts.bodySemiBold, fontSize: FontSizes.bodyLg.fontSize, color: Colors.onSurface, marginLeft: Spacing.sm },
  
  ratingContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: Spacing.md },
  ratingNumber: { fontFamily: Fonts.heading, fontSize: 32, color: Colors.star, marginLeft: Spacing.lg, width: 50 },
  
  textInput: { backgroundColor: Colors.surfaceContainerLowest, borderWidth: 1, borderColor: Colors.border, borderRadius: BorderRadius.lg, padding: Spacing.md, fontFamily: Fonts.body, fontSize: FontSizes.bodyLg.fontSize, color: Colors.onSurface, minHeight: 100 },
  
  photoUploadCol: { flex: 1 },
  photoLabel: { fontFamily: Fonts.bodySemiBold, fontSize: FontSizes.bodyMd.fontSize, color: Colors.onSurface, marginBottom: Spacing.xs },
  photoUploadBox: { backgroundColor: Colors.surfaceContainerLowest, borderWidth: 2, borderColor: Colors.border, borderStyle: 'dashed', borderRadius: BorderRadius.lg, height: 120, alignItems: 'center', justifyContent: 'center' },
  photoUploadBoxActive: { borderStyle: 'solid', borderWidth: 1 },
  uploadText: { fontFamily: Fonts.body, fontSize: FontSizes.bodyMd.fontSize, color: Colors.outline, marginTop: Spacing.xs },
  uploadedPhoto: { width: '100%', height: '100%', borderRadius: BorderRadius.lg - 2 },
  photoHint: { fontFamily: Fonts.body, fontSize: 11, color: Colors.onSurfaceVariant, marginTop: 6, lineHeight: 16 },
  
  photoCounter: { fontFamily: Fonts.bodySemiBold, fontSize: 12, color: Colors.onSurfaceVariant },
  foodPhotoWrapper: { width: 100, height: 100, borderRadius: BorderRadius.lg, marginRight: Spacing.md, overflow: 'hidden', position: 'relative' },
  foodPhoto: { width: '100%', height: '100%' },
  removePhotoBtn: { position: 'absolute', top: 4, right: 4, backgroundColor: 'rgba(0,0,0,0.6)', width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  coverBadge: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: Colors.primary, paddingVertical: 2, alignItems: 'center' },
  coverBadgeText: { color: '#FFF', fontSize: 10, fontFamily: Fonts.bodySemiBold },
  addFoodBtn: { width: 100, height: 100, borderRadius: BorderRadius.lg, backgroundColor: Colors.surfaceContainerLowest, borderWidth: 2, borderColor: Colors.border, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  addFoodText: { fontFamily: Fonts.body, fontSize: 12, color: Colors.outline, marginTop: 4 },

  visibilityDescription: { fontFamily: Fonts.body, fontSize: FontSizes.bodyMd.fontSize, color: Colors.onSurfaceVariant, marginBottom: Spacing.md, lineHeight: 20 },
  visibilityOptions: { flexDirection: 'row', gap: Spacing.md },
  visibilityBtn: { flex: 1, backgroundColor: Colors.surfaceContainerLowest, borderWidth: 1, borderColor: Colors.border, borderRadius: BorderRadius.lg, padding: Spacing.md, alignItems: 'center', gap: Spacing.sm },
  visibilityBtnActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  visibilityBtnText: { fontFamily: Fonts.bodySemiBold, fontSize: FontSizes.bodyMd.fontSize, color: Colors.onSurface },
  visibilityBtnTextActive: { color: Colors.onPrimary },

  submitButton: { marginTop: Spacing.md },
});
