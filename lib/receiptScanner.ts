import { autocompletePlaces, getPlaceDetails, NormalizedPlaceDetails } from './googlePlaces';

const GEMINI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY || '';
const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

export interface ScannedReceiptResult {
  restaurantName: string | null;
  city: string | null;
  date: string | null;
  matchedPlace: NormalizedPlaceDetails | null;
}

export function isReceiptScannerEnabled(): boolean {
  return Boolean(GEMINI_API_KEY);
}

export async function scanReceiptBase64(
  base64Image: string,
  mimeType = 'image/jpeg'
): Promise<ScannedReceiptResult | null> {
  if (!GEMINI_API_KEY || !base64Image) return null;

  try {
    const response = await fetch(`${GEMINI_ENDPOINT}?key=${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: 'Analyse ce ticket de caisse de restaurant en France. Réponds UNIQUEMENT en JSON valide avec les clés {"restaurantName": string|null, "city": string|null, "date": "YYYY-MM-DD"|null}. Ne mets aucun texte autour.',
              },
              {
                inlineData: {
                  mimeType,
                  data: base64Image,
                },
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.1,
        },
      }),
    });

    if (!response.ok) return null;
    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;

    const parsed = JSON.parse(rawText);
    const restaurantName: string | null = parsed?.restaurantName || null;
    const city: string | null = parsed?.city || null;
    const date: string | null = parsed?.date || null;

    let matchedPlace: NormalizedPlaceDetails | null = null;
    if (restaurantName) {
      const searchQuery = city ? `${restaurantName} ${city}` : restaurantName;
      const predictions = await autocompletePlaces(searchQuery, {
        includedPrimaryTypes: ['restaurant', 'cafe', 'bakery'],
        includedRegionCodes: ['fr'],
      });
      if (predictions.length > 0) {
        matchedPlace = await getPlaceDetails(predictions[0].place_id);
      }
    }

    return {
      restaurantName,
      city,
      date,
      matchedPlace,
    };
  } catch (err) {
    console.warn('[ReceiptScanner] scan failed:', err);
    return null;
  }
}
