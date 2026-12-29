const GOOGLE_PLACES_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_PLACES_API_KEY || '';
const PLACES_API_BASE = 'https://places.googleapis.com/v1';

const PRICE_LEVEL_MAP: Record<string, number> = {
  PRICE_LEVEL_FREE: 0,
  PRICE_LEVEL_INEXPENSIVE: 1,
  PRICE_LEVEL_MODERATE: 2,
  PRICE_LEVEL_EXPENSIVE: 3,
  PRICE_LEVEL_VERY_EXPENSIVE: 4,
};

export function parsePriceLevel(priceLevel?: string | number | null): number {
  if (typeof priceLevel === 'number') return priceLevel;
  if (typeof priceLevel === 'string' && priceLevel in PRICE_LEVEL_MAP) {
    return PRICE_LEVEL_MAP[priceLevel];
  }
  return 2;
}

export function getPlacePhotoUrl(photoName?: string | null, maxWidth = 400): string | null {
  if (!photoName || !GOOGLE_PLACES_API_KEY) return null;
  if (photoName.startsWith('http://') || photoName.startsWith('https://')) {
    return photoName;
  }
  return `${PLACES_API_BASE}/${photoName}/media?maxWidthPx=${maxWidth}&key=${GOOGLE_PLACES_API_KEY}`;
}

export interface NearbyPlaceResult {
  place_id: string;
  name: string;
  rating: number;
  user_ratings_total: number;
  price_level: number;
  primaryType?: string;
  types: string[];
  photoName: string | null;
  photoUrl: string | null;
  lat: number;
  lng: number;
}

export interface NormalizedPlaceDetails {
  place_id: string;
  name: string;
  formatted_address: string;
  address_components: Array<{ long_name: string; short_name: string; types: string[] }>;
  geometry: {
    location: {
      lat: number;
      lng: number;
    };
  };
  rating?: number;
  user_ratings_total?: number;
  photos: Array<{ name: string; photo_reference: string }>;
  types: string[];
  opening_hours?: {
    open_now?: boolean;
    weekday_text?: string[];
  };
  formatted_phone_number?: string;
  website?: string;
  price_level: number;
}

export interface AutocompletePrediction {
  place_id: string;
  description: string;
  structured_formatting: {
    main_text: string;
    secondary_text: string;
  };
}

const FAST_FOOD_CHAIN_KEYWORDS = [
  'mcdonald',
  'mcdo',
  'burger king',
  'kfc',
  'quick',
  'subway',
  'domino\'s',
  'dominos',
  'pizza hut',
  'o\'tacos',
  'otacos',
  'o tacos',
  'five guys',
  'popeyes',
  'starbucks',
  'brioche dorée',
  'brioche doree',
  'la mie câline',
  'la mie caline',
  'flunch',
  'buffalo grill',
  'courtepaille',
  'hippopotamus',
  'del arte',
  'taco bell',
  'dunkin',
  'krispy kreme',
  'columbus café',
  'columbus cafe',
  'pret a manger',
  'class\'croute',
  'belchicken',
  'g la dalle',
  'chamas tacos',
  'pepe chicken',
  'french tacos',
  'leon de bruxelles',
  'léon de bruxelles',
  'au bureau',
  '3 brasseurs',
  'les 3 brasseurs',
  'pitaya',
  'pokawa',
  'big fernand',
];

export function isFastFoodChain(name?: string | null, primaryType?: string | null): boolean {
  const lower = (name || '').toLowerCase().trim();
  if (FAST_FOOD_CHAIN_KEYWORDS.some((kw) => lower.includes(kw))) {
    return true;
  }
  if (lower === 'paul' || lower.startsWith('paul ')) {
    return true;
  }
  if (primaryType === 'fast_food_restaurant' && FAST_FOOD_CHAIN_KEYWORDS.some((kw) => lower.includes(kw))) {
    return true;
  }
  return false;
}

const EXCLUDED_PRIMARY_TYPES = new Set([
  'movie_theater',
  'lodging',
  'hotel',
  'resort_hotel',
  'bed_and_breakfast',
  'guest_house',
  'extended_stay_hotel',
  'hostel',
  'motel',
  'campground',
  'rv_park',
  'shopping_mall',
  'supermarket',
  'grocery_store',
  'department_store',
  'convenience_store',
  'bowling_alley',
  'amusement_park',
  'stadium',
  'casino',
  'night_club',
  'gas_station',
  'train_station',
  'airport',
  'hospital',
  'museum',
  'park',
]);

const EXCLUDED_NAME_KEYWORDS = [
  'pathé',
  'pathe',
  'gaumont',
  'ugc',
  'cgr',
  'mk2',
  'cinéma',
  'cinema',
  'kinepolis',
  'mégarama',
  'megarama',
  'hotel',
  'hôtel',
  'resort',
  'hostel',
  'chambre d\'hôte',
  'chambres d\'hôtes',
  'gîte',
  'gite',
  'auberge de jeunesse',
];

export async function searchNearbyRestaurants(
  latitude: number,
  longitude: number,
  radiusMeters: number,
  maxResultCount = 20
): Promise<NearbyPlaceResult[]> {
  if (!GOOGLE_PLACES_API_KEY) return [];

  const response = await fetch(`${PLACES_API_BASE}/places:searchNearby`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': GOOGLE_PLACES_API_KEY,
      'X-Goog-FieldMask':
        'places.id,places.displayName,places.primaryType,places.rating,places.userRatingCount,places.priceLevel,places.photos,places.location,places.types',
    },
    body: JSON.stringify({
      includedPrimaryTypes: ['restaurant'],
      excludedPrimaryTypes: [
        'movie_theater',
        'lodging',
        'hotel',
        'resort_hotel',
        'bed_and_breakfast',
        'guest_house',
        'extended_stay_hotel',
        'hostel',
        'motel',
        'campground',
        'rv_park',
        'shopping_mall',
        'supermarket',
        'bowling_alley',
        'amusement_park',
        'stadium',
        'casino',
        'night_club',
        'gas_station',
      ],
      maxResultCount: Math.min(maxResultCount, 20),
      rankPreference: 'POPULARITY',
      languageCode: 'fr',
      locationRestriction: {
        circle: {
          center: { latitude, longitude },
          radius: Math.min(radiusMeters, 50000),
        },
      },
    }),
  });

  const data = await response.json();
  if (!response.ok || !Array.isArray(data.places)) {
    if (data?.error?.message) {
      console.error('[GooglePlaces] searchNearby error:', data.error.message);
    }
    return [];
  }

  return data.places
    .filter((p: any) => {
      const primary = (p.primaryType || '').toLowerCase();
      if (primary && EXCLUDED_PRIMARY_TYPES.has(primary)) return false;
      const nameLower = (p.displayName?.text || '').toLowerCase();
      if (EXCLUDED_NAME_KEYWORDS.some((kw) => nameLower.includes(kw))) return false;
      return true;
    })
    .map((p: any) => {
      const photoName = p.photos?.[0]?.name || null;
      return {
        place_id: p.id,
        name: p.displayName?.text || '',
        rating: p.rating || 0,
        user_ratings_total: p.userRatingCount || 0,
        price_level: parsePriceLevel(p.priceLevel),
        primaryType: p.primaryType,
        types: p.types || [],
        photoName,
        photoUrl: getPlacePhotoUrl(photoName, 400),
        lat: p.location?.latitude ?? latitude,
        lng: p.location?.longitude ?? longitude,
      };
    });
}

export async function getPlaceDetails(placeId: string): Promise<NormalizedPlaceDetails | null> {
  if (!GOOGLE_PLACES_API_KEY || !placeId) return null;

  const response = await fetch(
    `${PLACES_API_BASE}/places/${encodeURIComponent(placeId)}?languageCode=fr`,
    {
      method: 'GET',
      headers: {
        'X-Goog-Api-Key': GOOGLE_PLACES_API_KEY,
        'X-Goog-FieldMask':
          'id,displayName,formattedAddress,addressComponents,location,rating,userRatingCount,photos,types,regularOpeningHours,currentOpeningHours,nationalPhoneNumber,internationalPhoneNumber,websiteUri,priceLevel',
      },
    }
  );

  const p = await response.json();
  if (!response.ok || p?.error) {
    throw new Error(p?.error?.message || 'Failed to fetch place details');
  }

  const photos = (p.photos || []).map((photo: any) => ({
    name: photo.name,
    photo_reference: photo.name,
  }));

  const addressComponents = (p.addressComponents || []).map((c: any) => ({
    long_name: c.longText || '',
    short_name: c.shortText || '',
    types: c.types || [],
  }));

  return {
    place_id: p.id || placeId,
    name: p.displayName?.text || '',
    formatted_address: p.formattedAddress || '',
    address_components: addressComponents,
    geometry: {
      location: {
        lat: p.location?.latitude ?? 0,
        lng: p.location?.longitude ?? 0,
      },
    },
    rating: p.rating,
    user_ratings_total: p.userRatingCount,
    photos,
    types: p.types || [],
    opening_hours: p.currentOpeningHours || p.regularOpeningHours
      ? {
          open_now: p.currentOpeningHours?.openNow ?? p.regularOpeningHours?.openNow,
          weekday_text: p.regularOpeningHours?.weekdayDescriptions,
        }
      : undefined,
    formatted_phone_number: p.nationalPhoneNumber || p.internationalPhoneNumber,
    website: p.websiteUri,
    price_level: parsePriceLevel(p.priceLevel),
  };
}

export interface AutocompleteOptions {
  includedPrimaryTypes?: string[];
  includedRegionCodes?: string[];
  languageCode?: string;
}

export async function autocompletePlaces(
  input: string,
  options: AutocompleteOptions = {}
): Promise<AutocompletePrediction[]> {
  const trimmed = input.trim();
  if (!GOOGLE_PLACES_API_KEY || trimmed.length < 2) return [];

  const body: Record<string, any> = {
    input: trimmed,
    languageCode: options.languageCode || 'fr',
  };

  if (options.includedPrimaryTypes && options.includedPrimaryTypes.length > 0) {
    body.includedPrimaryTypes = options.includedPrimaryTypes;
  }
  if (options.includedRegionCodes && options.includedRegionCodes.length > 0) {
    body.includedRegionCodes = options.includedRegionCodes;
  }

  const response = await fetch(`${PLACES_API_BASE}/places:autocomplete`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': GOOGLE_PLACES_API_KEY,
    },
    body: JSON.stringify(body),
  });

  const data = await response.json();
  if (!response.ok || !Array.isArray(data.suggestions)) {
    if (data?.error?.message) {
      console.error('[GooglePlaces] autocomplete error:', data.error.message);
    }
    return [];
  }

  return data.suggestions
    .filter((s: any) => s.placePrediction)
    .map((s: any) => {
      const pred = s.placePrediction;
      const fullText = pred.text?.text || '';
      const mainText = pred.structuredFormat?.mainText?.text || fullText.split(',')[0] || fullText;
      const secondaryText = pred.structuredFormat?.secondaryText?.text || '';
      return {
        place_id: pred.placeId,
        description: fullText,
        structured_formatting: {
          main_text: mainText,
          secondary_text: secondaryText,
        },
      };
    });
}
