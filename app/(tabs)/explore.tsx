import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ActivityIndicator, SafeAreaView, TouchableOpacity, Text } from 'react-native';
import MapView, { Marker, Callout, Region } from 'react-native-maps';
import { Colors, Spacing, Fonts, FontSizes, BorderRadius } from '../../constants/Colors';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import { useAuth } from '../../contexts/AuthContext';
import { GooglePlacesAutocomplete } from 'react-native-google-places-autocomplete';
import { MaterialIcons } from '@expo/vector-icons';

// Default to center of Paris
const INITIAL_REGION = {
  latitude: 48.8566,
  longitude: 2.3522,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

export default function ExploreScreen() {
  const { profile } = useAuth();
  const [mapRegion, setMapRegion] = useState<Region>(INITIAL_REGION);
  const [isLocating, setIsLocating] = useState(true);
  const [selectedPlace, setSelectedPlace] = useState<any>(null);

  // Initialize Location
  useEffect(() => {
    (async () => {
      try {
        let { status } = await Location.requestForegroundPermissionsAsync();
        
        if (status === 'granted') {
          let location = await Location.getCurrentPositionAsync({});
          setMapRegion({
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
            latitudeDelta: 0.05,
            longitudeDelta: 0.05,
          });
        } else if (profile?.main_city) {
          // Fallback to city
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

  if (isLocating) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <MapView 
        style={styles.map} 
        region={mapRegion}
        showsUserLocation={true}
        showsMyLocationButton={false} // We have a custom UI over it
      >
        {selectedPlace && (
          <Marker
            coordinate={{
              latitude: selectedPlace.geometry.location.lat,
              longitude: selectedPlace.geometry.location.lng,
            }}
            pinColor={Colors.primary}
            title={selectedPlace.name}
            description={selectedPlace.formatted_address || "Cliquez pour voir"}
            onCalloutPress={() => {
              router.push(`/restaurant/${selectedPlace.place_id}`);
            }}
          />
        )}
      </MapView>

      {/* Search Bar Overlay */}
      <SafeAreaView style={styles.searchContainer} pointerEvents="box-none">
        <GooglePlacesAutocomplete
          placeholder="Rechercher un lieu..."
          fetchDetails={true}
          onPress={(data, details = null) => {
            if (details) {
              setSelectedPlace(details);
              setMapRegion({
                latitude: details.geometry.location.lat,
                longitude: details.geometry.location.lng,
                latitudeDelta: 0.05,
                longitudeDelta: 0.05,
              });
            }
          }}
          query={{
            key: process.env.EXPO_PUBLIC_GOOGLE_PLACES_API_KEY,
            language: 'fr',
            components: 'country:fr',
            types: 'establishment',
          }}
          styles={{
            container: { flex: 0, paddingHorizontal: Spacing.containerMargin, paddingTop: Spacing.xl },
            textInputContainer: {
              backgroundColor: Colors.surfaceContainerLowest,
              borderRadius: BorderRadius.full,
              paddingHorizontal: 8,
              borderWidth: 1,
              borderColor: Colors.border,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.1,
              shadowRadius: 10,
              elevation: 4,
            },
            textInput: {
              height: 50,
              color: Colors.onSurface,
              fontFamily: Fonts.body,
              fontSize: FontSizes.bodyLg.fontSize,
              backgroundColor: 'transparent',
            },
            listView: {
              marginHorizontal: Spacing.containerMargin,
              backgroundColor: Colors.surfaceContainerLowest,
              borderRadius: BorderRadius.lg,
              marginTop: Spacing.xs,
              elevation: 4,
            },
          }}
        />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.surfaceCream,
  },
  map: {
    width: '100%',
    height: '100%',
  },
  calloutContainer: {
    width: 250,
    backgroundColor: 'transparent',
    paddingBottom: Spacing.sm,
  },
  calloutCard: {
    width: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 8,
  },
});
