import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, ActivityIndicator, TouchableOpacity, Text, Platform, ScrollView, Animated } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Marker, Region, PROVIDER_GOOGLE } from 'react-native-maps';
import { Colors, ScrapbookColors, ScrapbookFonts, Spacing, BorderRadius, Shadows } from '../../constants/Colors';
import { ScrapbookMapStyle } from '../../constants/MapStyle';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import { useAuth } from '../../contexts/AuthContext';
import { PlacesAutocomplete, PlacesAutocompleteRef } from '../../components/PlacesAutocomplete';
import { MaterialIcons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { RestaurantCard } from '../../components/RestaurantCard';
import { RouletteModal } from '../../components/RouletteModal';
import { searchNearbyRestaurants, getPlacePhotoUrl, isFastFoodChain } from '../../lib/googlePlaces';

const INITIAL_REGION = {
  latitude: 48.8566,
  longitude: 2.3522,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

const CHIPS = [
  { id: 'around', label: 'Autour de moi' },
  { id: 'rating', label: 'Bien noté ★4+' },
  { id: 'price1', label: '$' },
  { id: 'price2', label: '$$' },
  { id: 'open', label: 'Ouvert maintenant' },
];

export default function ExploreScreen() {
  const { profile } = useAuth();
  const mapRef = useRef<MapView>(null);
  const searchRef = useRef<PlacesAutocompleteRef>(null);
  const sheetScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const isMarkerPress = useRef(false);
  const [mapRegion, setMapRegion] = useState<Region>(INITIAL_REGION);
  const [isLocating, setIsLocating] = useState(true);
  const [activeChip, setActiveChip] = useState('around');
  const [localGemsOnly, setLocalGemsOnly] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [searchedResto, setSearchedResto] = useState<any | null>(null);
  const [showRoulette, setShowRoulette] = useState(false);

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
            latitudeDelta: 0.03,
            longitudeDelta: 0.03,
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

  // Fetch nearby restaurants
  const { data: nearbyRestos, isLoading: loadingNearby } = useQuery({
    queryKey: ['explore-nearby', mapRegion.latitude, mapRegion.longitude],
    queryFn: async () => {
      const places = await searchNearbyRestaurants(mapRegion.latitude, mapRegion.longitude, 3000, 20);
      if (!places.length) return [];

      const EXCLUDED_KEYWORDS = [
        'hotel',
        'hôtel',
        'resort',
        'hostel',
        'chambre d\'hôte',
        'chambres d\'hôtes',
        'gîte',
        'gite',
        'auberge',
      ];

      const sorted = places
        .filter((r) => {
          const hasRating = r.rating && r.user_ratings_total >= 5;
          const nameLower = (r.name || '').toLowerCase();
          const hasExcludedKeyword = EXCLUDED_KEYWORDS.some((kw) => nameLower.includes(kw));
          return hasRating && !hasExcludedKeyword;
        })
        .sort((a, b) => b.rating - a.rating)
        .slice(0, 15); // Show up to 15 nearby places

      return sorted.map((r) => ({
        place_id: r.place_id,
        name: r.name,
        primaryType: r.primaryType,
        rating: r.rating,
        priceLevel: r.price_level || 2,
        photoUrl: r.photoUrl,
        lat: r.lat,
        lng: r.lng,
      }));
    },
    enabled: !isLocating,
    staleTime: 60000, // cache for 1 minute
  });

  const recenterOnUser = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      let location = await Location.getCurrentPositionAsync({});
      const region = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        latitudeDelta: 0.03,
        longitudeDelta: 0.03,
      };
      setMapRegion(region);
      mapRef.current?.animateToRegion(region, 500);
      setActiveChip('around');
    } catch (e) {
      console.error(e);
    }
  };

  const handleMarkerPress = (placeId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedPlaceId(placeId);
  };

  if (isLocating) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={ScrapbookColors.coral} />
      </View>
    );
  }

  let baseRestos = nearbyRestos || [];
  if (searchedResto && !baseRestos.some((r: any) => r.place_id === searchedResto.place_id)) {
    baseRestos = [searchedResto, ...baseRestos];
  }

  let displayedRestos = baseRestos;
  if (localGemsOnly) {
    displayedRestos = displayedRestos.filter(
      (r: any) =>
        (searchedResto && r.place_id === searchedResto.place_id) ||
        !isFastFoodChain(r.name, r.primaryType)
    );
  }
  if (activeChip === 'rating') {
    displayedRestos = displayedRestos.filter((r: any) => r.rating >= 4.0);
  } else if (activeChip === 'price1') {
    displayedRestos = displayedRestos.filter((r: any) => r.priceLevel === 1);
  } else if (activeChip === 'price2') {
    displayedRestos = displayedRestos.filter((r: any) => r.priceLevel === 2);
  }

  const sheetRestos = selectedPlaceId 
    ? displayedRestos.filter((r: any) => r.place_id === selectedPlaceId)
    : displayedRestos;

  return (
    <View style={styles.container}>
      <MapView 
        ref={mapRef}
        provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
        style={styles.map} 
        initialRegion={mapRegion}
        showsUserLocation={true}
        showsMyLocationButton={false}
        showsCompass={false}
        customMapStyle={ScrapbookMapStyle}
        onPress={() => {
          if (!isMarkerPress.current) {
            setSelectedPlaceId(null);
          }
        }}
        onRegionChangeComplete={(region) => {
          // Only update if moved significantly to avoid too many fetches
          if (
            Math.abs(region.latitude - mapRegion.latitude) > 0.01 ||
            Math.abs(region.longitude - mapRegion.longitude) > 0.01
          ) {
            setMapRegion(region);
          }
        }}
        mapPadding={{ top: 120, right: 0, bottom: 250, left: 0 }}
      >
        {displayedRestos.map((place: any) => {
          const isSelected = place.place_id === selectedPlaceId;
          return (
            <Marker
              key={`${isSelected ? 'sel' : 'unsel'}-${place.place_id}`}
              coordinate={{ latitude: place.lat, longitude: place.lng }}
              tracksViewChanges={false}
              zIndex={isSelected ? 999 : 1}
              onPress={() => {
                isMarkerPress.current = true;
                handleMarkerPress(place.place_id);
                setTimeout(() => { isMarkerPress.current = false; }, 500);
              }}
            >
              <View style={[styles.pin, isSelected && styles.pinSelected]}>
                <Text style={[styles.pinText, isSelected && styles.pinTextSelected]}>
                  {place.rating?.toFixed(1) || '4.0'}
                </Text>
              </View>
            </Marker>
          );
        })}
      </MapView>

      <SafeAreaView style={styles.topOverlay} edges={['top']} pointerEvents="box-none">
        <View style={styles.topbar}>
          <View style={styles.wordmarkContainer}>
            <Text style={styles.wordmarkText}>Carte</Text>
          </View>
        </View>

        <View style={styles.searchwrap}>
          <View style={styles.searchbar}>
            <MaterialIcons name="search" size={20} color={ScrapbookColors.ink} />
            <View style={{ flex: 1, zIndex: 999 }}>
              <PlacesAutocomplete
                ref={searchRef}
                placeholder="Un resto, une ville..."
                fetchDetails={true}
                includedRegionCodes={['fr']}
                onPress={(data, details) => {
                  if (details) {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    const name = details.name || data.description;
                    setSearchText(name);

                    const lat = details.geometry?.location?.lat;
                    const lng = details.geometry?.location?.lng;

                    if (lat && lng) {
                      const types = details.types || [];
                      const isFoodPlace = types.some((t) =>
                        t.includes('restaurant') ||
                        ['cafe', 'bakery', 'bar', 'meal_takeaway', 'meal_delivery', 'food', 'bistro', 'dessert_shop', 'ice_cream_shop', 'sandwich_shop', 'coffee_shop'].includes(t)
                      );
                      const isGeoArea =
                        !isFoodPlace &&
                        types.some((t) =>
                          ['locality', 'administrative_area_level_1', 'administrative_area_level_2', 'postal_code', 'country', 'sublocality'].includes(t)
                        );

                      if (isGeoArea) {
                        setSearchedResto(null);
                        setSelectedPlaceId(null);
                        const region = {
                          latitude: lat,
                          longitude: lng,
                          latitudeDelta: 0.05,
                          longitudeDelta: 0.05,
                        };
                        setMapRegion(region);
                        mapRef.current?.animateToRegion(region, 500);
                        return;
                      }

                      const newResto = {
                        place_id: details.place_id,
                        name: name,
                        rating: details.rating || 4.5,
                        priceLevel: details.price_level || 2,
                        photoUrl: details.photos?.[0]?.name
                          ? getPlacePhotoUrl(details.photos[0].name, 400)
                          : null,
                        lat: lat,
                        lng: lng,
                      };

                      setSearchedResto(newResto);
                      setSelectedPlaceId(details.place_id);

                      const region = {
                        latitude: lat,
                        longitude: lng,
                        latitudeDelta: 0.006,
                        longitudeDelta: 0.006,
                      };
                      setMapRegion(region);
                      mapRef.current?.animateToRegion(region, 500);
                    }
                  }
                }}
                styles={{
                  container: { flex: 1 },
                  textInputContainer: { backgroundColor: 'transparent' },
                  textInput: {
                    height: 38,
                    color: ScrapbookColors.ink,
                    fontFamily: ScrapbookFonts.workSansMedium,
                    fontSize: 14,
                    backgroundColor: 'transparent',
                    paddingLeft: 0,
                    margin: 0,
                  },
                  listView: {
                    position: 'absolute',
                    top: 48,
                    left: -32,
                    right: -58,
                    backgroundColor: ScrapbookColors.card,
                    borderRadius: 14,
                    borderWidth: 2,
                    borderColor: ScrapbookColors.ink,
                    shadowColor: ScrapbookColors.ink,
                    shadowOffset: { width: 3, height: 3 },
                    shadowOpacity: 0.3,
                    shadowRadius: 0,
                    elevation: 25,
                    zIndex: 10000,
                  },
                  row: {
                    paddingVertical: 12,
                    paddingHorizontal: 16,
                    backgroundColor: 'transparent',
                  },
                  description: {
                    fontFamily: ScrapbookFonts.workSans,
                    fontSize: 14,
                    color: ScrapbookColors.ink,
                  },
                }}
                textInputProps={{
                  placeholderTextColor: 'rgba(36,28,20,0.5)',
                  onChangeText: (text: string) => setSearchText(text),
                }}
              />
            </View>
            {searchText.length > 0 && (
              <TouchableOpacity
                style={{ padding: 4 }}
                onPress={() => {
                  searchRef.current?.clear();
                  setSearchText('');
                  setSearchedResto(null);
                  setSelectedPlaceId(null);
                }}
              >
                <MaterialIcons name="close" size={18} color={ScrapbookColors.ink} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        <View style={{ zIndex: 1 }}>
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
          >
            <TouchableOpacity
              style={[
                styles.chip,
                localGemsOnly && { backgroundColor: ScrapbookColors.ink },
              ]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setLocalGemsOnly((prev) => !prev);
                setSelectedPlaceId(null);
              }}
            >
              <Text style={[styles.chipText, localGemsOnly && { color: '#FFF' }]}>
                ✨ Pépites locales
              </Text>
            </TouchableOpacity>
            {CHIPS.map(chip => (
              <TouchableOpacity 
                key={chip.id}
                style={[styles.chip, activeChip === chip.id && styles.chipActive]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setActiveChip(chip.id);
                  setSelectedPlaceId(null);
                }}
              >
                <Text style={styles.chipText}>{chip.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </SafeAreaView>

      {/* Roulette button — next to compass */}
      {displayedRestos.length >= 2 && (
        <TouchableOpacity
          style={styles.rouletteFab}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            setShowRoulette(true);
          }}
          activeOpacity={0.85}
        >
          <MaterialIcons name="casino" size={20} color="#FFF" />
        </TouchableOpacity>
      )}

      {/* Recenter button — above the bottom sheet */}
      <TouchableOpacity style={styles.compass} onPress={recenterOnUser}>
        <MaterialIcons name="my-location" size={20} color={ScrapbookColors.ink} />
      </TouchableOpacity>

      <RouletteModal
        visible={showRoulette}
        onClose={() => setShowRoulette(false)}
        candidates={displayedRestos}
        title="On mange où ce soir ? 🎲"
      />

      {/* Bottom Sheet */}
      <View style={styles.sheet}>
        <View style={styles.sheetHeader}>
          <Text style={[styles.sheetTitle, { flex: 1, paddingRight: 8 }]} numberOfLines={2}>
            {loadingNearby ? "Recherche en cours..." : (sheetRestos.length ? `${sheetRestos.length} restos autour de toi` : "Aucun resto trouvé")}
          </Text>
          {loadingNearby && <ActivityIndicator size="small" color={ScrapbookColors.coral} />}
        </View>
        <ScrollView 
          ref={sheetScrollRef}
          horizontal 
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.sheetList}
        >
          {sheetRestos.map((resto: any, index: number) => (
            <RestaurantCard
              key={resto.place_id}
              placeId={resto.place_id}
              name={resto.name}
              rating={resto.rating}
              priceLevel={resto.priceLevel}
              photoUrl={resto.photoUrl}
              onPress={() => router.push(`/restaurant/${resto.place_id}`)}
              index={index}
              style={{ marginRight: 16 }}
            />
          ))}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: ScrapbookColors.kraft },
  loadingContainer: {
    flex: 1, justifyContent: 'center', alignItems: 'center',
    backgroundColor: ScrapbookColors.kraft,
  },
  map: { width: '100%', height: '100%' },
  topOverlay: {
    position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10,
  },
  topbar: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 12,
    zIndex: 5,
  },
  wordmarkContainer: {
    alignItems: 'center',
    paddingTop: Platform.OS === 'android' ? 30 : 0,
  },
  wordmarkText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 24,
    color: ScrapbookColors.ink,
    letterSpacing: -0.5,
  },
  searchwrap: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 20,
    paddingBottom: 12,
    zIndex: 5,
  },
  searchbar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 6,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 0,
    elevation: 5,
  },
  filterbtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: ScrapbookColors.coral,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 0,
    elevation: 5,
  },
  chips: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    gap: 8,
  },
  chip: {
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  chipActive: {
    backgroundColor: ScrapbookColors.sunflower,
  },
  chipText: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 11,
    color: ScrapbookColors.ink,
  },
  compass: {
    position: 'absolute',
    bottom: 390,
    right: 16,
    zIndex: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  rouletteFab: {
    position: 'absolute',
    bottom: 390,
    right: 68,
    zIndex: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: ScrapbookColors.coral,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 0,
    elevation: 6,
  },
  // Custom Map Markers
  pin: {
    width: 40,
    height: 40,
    backgroundColor: ScrapbookColors.coral,
    borderWidth: 2.5,
    borderColor: '#FFF',
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 5,
  },
  pinText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 13,
    color: '#FFF',
  },
  pinSelected: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: ScrapbookColors.cobalt,
  },
  pinTextSelected: {
    fontSize: 15,
  },
  // Bottom Sheet
  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: ScrapbookColors.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 15,
    zIndex: 8,
    paddingBottom: 90, // Tab bar height accommodation
  },
  handle: {
    width: 38,
    height: 5,
    backgroundColor: ScrapbookColors.ink,
    opacity: 0.25,
    borderRadius: 4,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 4,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 12,
  },
  sheetTitle: {
    fontFamily: ScrapbookFonts.caveat,
    fontSize: 24,
    lineHeight: 30,
    color: ScrapbookColors.ink,
  },
  sheetList: {
    paddingHorizontal: 18,
    paddingBottom: 18,
  },
});
