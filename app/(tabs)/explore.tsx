import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, ActivityIndicator, TouchableOpacity, Text, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Marker, Region } from 'react-native-maps';
import { Image } from 'expo-image';
import { Colors, Spacing, Fonts, FontSizes, BorderRadius, Shadows } from '../../constants/Colors';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import { useAuth } from '../../contexts/AuthContext';
import { GooglePlacesAutocomplete } from 'react-native-google-places-autocomplete';
import { MaterialIcons } from '@expo/vector-icons';

const INITIAL_REGION = {
  latitude: 48.8566,
  longitude: 2.3522,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

export default function ExploreScreen() {
  const { profile } = useAuth();
  const mapRef = useRef<MapView>(null);
  const searchRef = useRef<any>(null);
  const [mapRegion, setMapRegion] = useState<Region>(INITIAL_REGION);
  const [isLocating, setIsLocating] = useState(true);
  const [selectedPlace, setSelectedPlace] = useState<any>(null);
  const [searchText, setSearchText] = useState('');

  // Initialize Location
  useEffect(() => {
    (async () => {
      try {
        let { status } = await Location.requestForegroundPermissionsAsync();
        
        if (status === 'granted') {
          let location = await Location.getCurrentPositionAsync({});
          const region = {
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
            latitudeDelta: 0.02,
            longitudeDelta: 0.02,
          };
          setMapRegion(region);
        } else if (profile?.main_city) {
          const geocode = await Location.geocodeAsync(profile.main_city);
          if (geocode && geocode.length > 0) {
            setMapRegion({
              latitude: geocode[0].latitude,
              longitude: geocode[0].longitude,
              latitudeDelta: 0.05,
              longitudeDelta: 0.05,
            });
          }
        }
      } catch (error) {
        console.error('Location error:', error);
      } finally {
        setIsLocating(false);
      }
    })();
  }, [profile?.main_city]);

  const recenterOnUser = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      let location = await Location.getCurrentPositionAsync({});
      const region = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      };
      setMapRegion(region);
      mapRef.current?.animateToRegion(region, 500);
    } catch (e) {
      console.error(e);
    }
  };

  if (isLocating) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Localisation en cours...</Text>
      </View>
    );
  }

  const photoUrl = selectedPlace?.photos?.[0]?.photo_reference
    ? `https://maps.googleapis.com/maps/api/place/photo?maxwidth=400&photoreference=${selectedPlace.photos[0].photo_reference}&key=${process.env.EXPO_PUBLIC_GOOGLE_PLACES_API_KEY}`
    : null;

  return (
    <View style={styles.container}>
      <MapView 
        ref={mapRef}
        style={styles.map} 
        region={mapRegion}
        showsUserLocation={true}
        showsMyLocationButton={false}
        showsCompass={false}
        mapPadding={{ top: 120, right: 0, bottom: 220, left: 0 }}
      >
        {selectedPlace && (
          <Marker
            coordinate={{
              latitude: selectedPlace.geometry.location.lat,
              longitude: selectedPlace.geometry.location.lng,
            }}
            pinColor={Colors.primary}
          />
        )}
      </MapView>

      {/* Search Bar Overlay */}
      <SafeAreaView style={styles.searchOverlay} edges={['top']} pointerEvents="box-none">
        <View style={styles.searchBarWrapper}>
          <View style={styles.searchIcon}>
            <MaterialIcons name="search" size={22} color={Colors.onSurfaceVariant} />
          </View>
          <GooglePlacesAutocomplete
            ref={searchRef}
            placeholder="Rechercher un restaurant..."
            fetchDetails={true}
            onPress={(data, details = null) => {
              if (details) {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                setSelectedPlace(details);
                setSearchText(details.name || data.description);
                const region = {
                  latitude: details.geometry.location.lat,
                  longitude: details.geometry.location.lng,
                  latitudeDelta: 0.01,
                  longitudeDelta: 0.01,
                };
                setMapRegion(region);
                mapRef.current?.animateToRegion(region, 500);
              }
            }}
            query={{
              key: process.env.EXPO_PUBLIC_GOOGLE_PLACES_API_KEY,
              language: 'fr',
              components: 'country:fr',
              types: 'establishment',
              location: `${mapRegion.latitude},${mapRegion.longitude}`,
              radius: '20000',
            }}
            styles={{
              container: { flex: 1 },
              textInputContainer: { backgroundColor: 'transparent' },
              textInput: {
                height: 48,
                color: Colors.onSurface,
                fontFamily: Fonts.body,
                fontSize: FontSizes.bodyMd.fontSize,
                backgroundColor: 'transparent',
                paddingLeft: 0,
              },
              listView: {
                position: 'absolute',
                top: 56,
                left: -44,
                right: -16,
                backgroundColor: Colors.surfaceContainerLowest,
                borderRadius: BorderRadius.lg,
                borderWidth: 1,
                borderColor: Colors.border,
                ...Shadows.card,
                zIndex: 100,
              },
              row: {
                paddingVertical: 12,
                paddingHorizontal: Spacing.md,
              },
              description: {
                fontFamily: Fonts.body,
                fontSize: FontSizes.bodyMd.fontSize,
                color: Colors.onSurface,
              },
              separator: {
                backgroundColor: Colors.border,
              },
            }}
            textInputProps={{
              placeholderTextColor: Colors.onSurfaceVariant,
              onChangeText: (text: string) => setSearchText(text),
            }}
            enablePoweredByContainer={false}
          />
          {searchText.length > 0 && (
            <TouchableOpacity
              style={styles.clearButton}
              onPress={() => {
                searchRef.current?.clear();
                setSearchText('');
                setSelectedPlace(null);
              }}
            >
              <MaterialIcons name="close" size={18} color={Colors.onSurfaceVariant} />
            </TouchableOpacity>
          )}
        </View>
      </SafeAreaView>

      {/* Recenter Button */}
      <TouchableOpacity style={styles.recenterButton} onPress={recenterOnUser}>
        <MaterialIcons name="my-location" size={22} color={Colors.primary} />
      </TouchableOpacity>

      {/* Selected Place Card */}
      {selectedPlace && (
        <View style={styles.placeCardContainer}>
          <TouchableOpacity
            style={styles.placeCard}
            activeOpacity={0.9}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push(`/restaurant/${selectedPlace.place_id}`);
            }}
          >
            {photoUrl && (
              <Image
                source={{ uri: photoUrl }}
                style={styles.placeCardImage}
                contentFit="cover"
                transition={200}
              />
            )}
            <View style={styles.placeCardContent}>
              <Text style={styles.placeCardName} numberOfLines={1}>{selectedPlace.name}</Text>
              <View style={styles.placeCardMeta}>
                {selectedPlace.rating && (
                  <View style={styles.placeCardRating}>
                    <MaterialIcons name="star" size={16} color={Colors.star} />
                    <Text style={styles.placeCardRatingText}>{selectedPlace.rating}</Text>
                  </View>
                )}
                {selectedPlace.price_level && (
                  <Text style={styles.placeCardPrice}>{'€'.repeat(selectedPlace.price_level)}</Text>
                )}
              </View>
              <Text style={styles.placeCardAddress} numberOfLines={2}>{selectedPlace.formatted_address || selectedPlace.vicinity}</Text>
              <View style={styles.placeCardCta}>
                <Text style={styles.placeCardCtaText}>Voir la fiche</Text>
                <MaterialIcons name="chevron-right" size={18} color={Colors.primary} />
              </View>
            </View>
          </TouchableOpacity>

          {/* Dismiss button */}
          <TouchableOpacity style={styles.dismissButton} onPress={() => setSelectedPlace(null)}>
            <MaterialIcons name="close" size={18} color={Colors.onSurfaceVariant} />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loadingContainer: {
    flex: 1, justifyContent: 'center', alignItems: 'center',
    backgroundColor: Colors.surfaceCream,
  },
  loadingText: {
    fontFamily: Fonts.body, fontSize: FontSizes.bodyMd.fontSize,
    color: Colors.onSurfaceVariant, marginTop: Spacing.md,
  },
  map: { width: '100%', height: '100%' },

  // Search
  searchOverlay: {
    position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10,
  },
  searchBarWrapper: {
    flexDirection: 'row', alignItems: 'center',
    marginHorizontal: Spacing.containerMargin,
    marginTop: Spacing.sm,
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.card,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
  },
  searchIcon: {
    marginRight: Spacing.xs,
  },
  clearButton: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: Colors.surfaceContainer,
    alignItems: 'center', justifyContent: 'center',
    marginLeft: Spacing.xs,
  },

  // Recenter
  recenterButton: {
    position: 'absolute',
    bottom: 240,
    right: Spacing.containerMargin,
    width: 48, height: 48,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surfaceContainerLowest,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: Colors.border,
    ...Shadows.card,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 6,
  },

  // Place Card
  placeCardContainer: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 110 : 90,
    left: Spacing.containerMargin,
    right: Spacing.containerMargin,
    zIndex: 5,
  },
  placeCard: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    ...Shadows.card,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 10,
  },
  placeCardImage: {
    width: 110,
    backgroundColor: Colors.surfaceContainer,
  },
  placeCardContent: {
    flex: 1,
    padding: Spacing.md,
  },
  placeCardName: {
    fontFamily: Fonts.heading,
    fontSize: FontSizes.titleLg.fontSize,
    color: Colors.onSurface,
    marginBottom: 4,
  },
  placeCardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: 4,
  },
  placeCardRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  placeCardRatingText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.labelLg.fontSize,
    color: Colors.onSurface,
  },
  placeCardPrice: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.labelMd.fontSize,
    color: Colors.onSurfaceVariant,
  },
  placeCardAddress: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.labelMd.fontSize,
    color: Colors.onSurfaceVariant,
    lineHeight: 18,
    marginBottom: Spacing.xs,
  },
  placeCardCta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  placeCardCtaText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.labelLg.fontSize,
    color: Colors.primary,
  },
  dismissButton: {
    position: 'absolute',
    top: -10,
    right: -6,
    width: 28, height: 28,
    borderRadius: 14,
    backgroundColor: Colors.surfaceContainerLowest,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: Colors.border,
    ...Shadows.card,
  },
});
