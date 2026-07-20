import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, ScrollView, TouchableOpacity, Switch, Alert, Platform, Modal, SafeAreaView } from 'react-native';
import { Image } from 'expo-image';
import { GooglePlacesAutocomplete } from 'react-native-google-places-autocomplete';
import { router, useLocalSearchParams } from 'expo-router';
import { Colors, Fonts, FontSizes, BorderRadius, Spacing } from '../constants/Colors';
import { StarRating } from '../components/ui/StarRating';
import { Button } from '../components/ui/Button';
import { MaterialIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';

export default function LogVisitScreen() {
  const { restaurantId } = useLocalSearchParams();
  const { profile, user } = useAuth();
  
  const [rating, setRating] = useState(0);
  const [review, setReview] = useState('');
  const [receiptPhoto, setReceiptPhoto] = useState<string | null>(null);
  const [foodPhoto, setFoodPhoto] = useState<string | null>(null);
  const [isAnonymous, setIsAnonymous] = useState(profile?.default_visibility === 'anonyme');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [selectedRestaurant, setSelectedRestaurant] = useState<{ id: string, name: string } | null>(null);
  const [isSearchModalVisible, setIsSearchModalVisible] = useState(false);

  // If a restaurantId is passed via params, we should ideally fetch its name. 
  // For simplicity, we just use the selected state if available.

  const pickImage = async (setImage: (uri: string) => void) => {
    // Request permissions
    if (Platform.OS !== 'web') {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission requise', 'Nous avons besoin d\'accéder à vos photos pour uploader le ticket.');
        return;
      }
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.8,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      setImage(result.assets[0].uri);
    }
  };

  const uploadPhoto = async (uri: string, bucket: string): Promise<string | null> => {
    if (!user) return null;
    
    try {
      const ext = uri.substring(uri.lastIndexOf('.') + 1) || 'jpg';
      const fileName = `${user.id}/${Date.now()}.${ext}`;
      
      const response = await fetch(uri);
      const blob = await response.blob();
      const { data, error } = await supabase.storage.from(bucket).upload(fileName, blob, {
        contentType: `image/${ext}`
      });
      
      if (error) throw error;
      
      return supabase.storage.from(bucket).getPublicUrl(fileName).data.publicUrl;
    } catch (error) {
      console.error('Upload error:', error);
      return null;
    }
  };

  const handlePlaceSelect = async (data: any, details: any = null) => {
    if (!details) return;
    
    setIsSearchModalVisible(false);
    
    try {
      // 1. Check if restaurant already exists in Supabase by name and city (or we could use a place_id column in a real app)
      const city = details.address_components?.find((c: any) => c.types.includes('locality'))?.long_name || '';
      
      const { data: existingResto } = await supabase
        .from('restaurants')
        .select('id')
        .eq('name', details.name)
        .eq('city', city)
        .maybeSingle();

      if (existingResto) {
        setSelectedRestaurant({ id: existingResto.id, name: details.name });
      } else {
        // 2. Insert new restaurant
        let photoUrl = null;
        if (details.photos && details.photos.length > 0) {
          photoUrl = `https://maps.googleapis.com/maps/api/place/photo?maxwidth=400&photoreference=${details.photos[0].photo_reference}&key=${process.env.EXPO_PUBLIC_GOOGLE_PLACES_API_KEY}`;
        }

        const { data: newResto, error } = await supabase.from('restaurants').insert({
          name: details.name,
          address: details.formatted_address,
          city: city,
          lat: details.geometry?.location?.lat,
          lng: details.geometry?.location?.lng,
          price_level: details.price_level || 2,
          photo_url: photoUrl
        }).select('id').single();
        
        if (error) throw error;
        setSelectedRestaurant({ id: newResto.id, name: details.name });
      }
    } catch (error) {
      console.error('Error saving restaurant:', error);
      Alert.alert('Erreur', 'Impossible de sélectionner ce restaurant.');
    }
  };

  const handleSubmit = async () => {
    if (!selectedRestaurant && !restaurantId) {
      Alert.alert('Erreur', 'Veuillez sélectionner un restaurant.');
      return;
    }
    if (rating === 0) {
      Alert.alert('Erreur', 'Veuillez donner une note au restaurant.');
      return;
    }
    if (!receiptPhoto) {
      Alert.alert('Erreur', 'La photo du ticket de caisse est obligatoire pour valider la visite.');
      return;
    }
    if (!user || !profile) {
      Alert.alert('Erreur', 'Vous devez être connecté.');
      return;
    }

    setIsSubmitting(true);
    
    try {
      // 1. Upload photos (mocked for now)
      const receiptUrl = await uploadPhoto(receiptPhoto, 'receipts');
      let foodUrl = null;
      if (foodPhoto) {
        foodUrl = await uploadPhoto(foodPhoto, 'food-photos');
      }

      // 2. Insert visit
      const finalRestoId = selectedRestaurant?.id || restaurantId;
      const { error } = await supabase.from('visits').insert({
        user_id: user.id,
        restaurant_id: finalRestoId,
        rating,
        review_text: review || null,
        receipt_photo_url: receiptUrl,
        food_photo_url: foodUrl,
        visibility: isAnonymous ? 'anonyme' : 'public',
        status: 'en_attente'
      });
      
      if (error) throw error;
      
      Alert.alert(
        'Visite enregistrée !', 
        'Votre visite a été soumise avec succès. Elle apparaîtra dans les classements dès sa validation par un modérateur.',
        [{ text: 'OK', onPress: () => router.replace('/(tabs)') }]
      );
    } catch (error: any) {
      Alert.alert('Erreur', error.message || 'Impossible d\'enregistrer la visite');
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
              size={40} 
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
          <View style={styles.photosRow}>
            
            {/* Receipt Photo (Mandatory) */}
            <View style={styles.photoUploadCol}>
              <Text style={styles.photoLabel}>Ticket de caisse *</Text>
              <TouchableOpacity 
                style={[styles.photoUploadBox, receiptPhoto && styles.photoUploadBoxActive]} 
                onPress={() => pickImage(setReceiptPhoto)}
              >
                {receiptPhoto ? (
                  <Image source={{ uri: receiptPhoto }} style={styles.uploadedPhoto} />
                ) : (
                  <>
                    <MaterialIcons name="receipt" size={32} color={Colors.outline} />
                    <Text style={styles.uploadText}>Ajouter</Text>
                  </>
                )}
              </TouchableOpacity>
              <Text style={styles.photoHint}>Non public, vérif. modérateur</Text>
            </View>

            {/* Food Photo (Optional) */}
            <View style={styles.photoUploadCol}>
              <Text style={styles.photoLabel}>Plat (Optionnel)</Text>
              <TouchableOpacity 
                style={[styles.photoUploadBox, foodPhoto && styles.photoUploadBoxActive]} 
                onPress={() => pickImage(setFoodPhoto)}
              >
                {foodPhoto ? (
                  <Image source={{ uri: foodPhoto }} style={styles.uploadedPhoto} />
                ) : (
                  <>
                    <MaterialIcons name="add-a-photo" size={32} color={Colors.outline} />
                    <Text style={styles.uploadText}>Ajouter</Text>
                  </>
                )}
              </TouchableOpacity>
              <Text style={styles.photoHint}>Visible sur la fiche resto</Text>
            </View>

          </View>
        </View>

        {/* Visibility */}
        <View style={[styles.section, styles.visibilitySection]}>
          <View style={styles.visibilityTextContainer}>
            <Text style={styles.label}>Avis anonyme</Text>
            <Text style={styles.visibilityHint}>
              Votre note comptera, mais votre nom et avis texte ne seront pas publics.
            </Text>
          </View>
          <Switch
            value={isAnonymous}
            onValueChange={setIsAnonymous}
            trackColor={{ false: Colors.outlineVariant, true: Colors.primaryContainer }}
            thumbColor={isAnonymous ? Colors.primary : '#f4f3f4'}
          />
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
              components: 'country:fr', // Restrict to France for MVP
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
  container: {
    flex: 1,
    backgroundColor: Colors.surfaceCream,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: Colors.surfaceCream,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  modalTitle: {
    fontFamily: Fonts.heading,
    fontSize: FontSizes.titleLg.fontSize,
    color: Colors.onSurface,
  },
  closeButton: {
    padding: Spacing.sm,
  },
  content: {
    padding: Spacing.containerMargin,
    paddingBottom: Spacing.xl * 2,
  },
  section: {
    marginBottom: Spacing.xl,
  },
  label: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.bodyLg.fontSize,
    color: Colors.onSurface,
    marginBottom: Spacing.xs,
  },
  restaurantSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
  },
  restaurantName: {
    flex: 1,
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.bodyLg.fontSize,
    color: Colors.onSurface,
    marginLeft: Spacing.sm,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
  },
  ratingNumber: {
    fontFamily: Fonts.heading,
    fontSize: 32,
    color: Colors.star,
    marginLeft: Spacing.lg,
    width: 50,
  },
  textInput: {
    backgroundColor: Colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    fontFamily: Fonts.body,
    fontSize: FontSizes.bodyLg.fontSize,
    color: Colors.onSurface,
    minHeight: 100,
  },
  photosRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  photoUploadCol: {
    flex: 1,
  },
  photoLabel: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.bodyMd.fontSize,
    color: Colors.onSurface,
    marginBottom: Spacing.xs,
  },
  photoUploadBox: {
    backgroundColor: Colors.surfaceContainerLowest,
    borderWidth: 2,
    borderColor: Colors.border,
    borderStyle: 'dashed',
    borderRadius: BorderRadius.lg,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoUploadBoxActive: {
    borderStyle: 'solid',
    borderWidth: 1,
  },
  uploadText: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.bodyMd.fontSize,
    color: Colors.outline,
    marginTop: Spacing.xs,
  },
  uploadedPhoto: {
    width: '100%',
    height: '100%',
    borderRadius: BorderRadius.lg - 2,
  },
  photoHint: {
    fontFamily: Fonts.body,
    fontSize: 10,
    color: Colors.onSurfaceVariant,
    marginTop: 4,
    textAlign: 'center',
  },
  visibilitySection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surfaceContainerLow,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
  },
  visibilityTextContainer: {
    flex: 1,
    marginRight: Spacing.md,
  },
  visibilityHint: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.labelMd.fontSize,
    color: Colors.onSurfaceVariant,
    marginTop: 2,
  },
  submitButton: {
    marginTop: Spacing.md,
  },
});
