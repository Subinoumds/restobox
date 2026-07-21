// GastroLog Design Tokens — extracted from the HTML mockups
// Material Design 3 inspired color palette

export const Colors = {
  // Primary (Modern Coral/Sunset)
  primary: '#FF5A5F',
  primaryContainer: '#FFE5E5',
  onPrimary: '#ffffff',
  onPrimaryContainer: '#FF5A5F',

  // Secondary (Slate/Teal modern)
  secondary: '#0F766E',
  secondaryContainer: '#CCFBF1',
  onSecondary: '#ffffff',
  onSecondaryContainer: '#115E59',

  // Tertiary (Warm amber)
  tertiary: '#F59E0B',
  tertiaryContainer: '#FEF3C7',
  onTertiary: '#ffffff',

  // Surface
  surface: '#FFFFFF',
  surfaceCream: '#F9FAFB', // Light cool gray for main background
  surfaceContainer: '#F3F4F6',
  surfaceContainerLow: '#F9FAFB',
  surfaceContainerHigh: '#E5E7EB',
  surfaceContainerHighest: '#D1D5DB',
  surfaceContainerLowest: '#FFFFFF',
  surfaceVariant: '#F3F4F6',

  // On Surface
  onSurface: '#111827', // Almost black
  onSurfaceVariant: '#6B7280', // Subtext gray
  onBackground: '#111827',

  // Outline
  outline: '#9CA3AF',
  outlineVariant: '#E5E7EB',
  border: '#E5E7EB', // Soft borders

  // Error
  error: '#EF4444',
  errorContainer: '#FEE2E2',
  onError: '#ffffff',
  onErrorContainer: '#B91C1C',

  // Inverse
  inverseSurface: '#1F2937',
  inverseOnSurface: '#F9FAFB',
  inversePrimary: '#FFB3B3',

  // Special
  star: '#F59E0B',
  verified: '#10B981',
  shadow: 'rgba(0, 0, 0, 0.04)',
  shadowDark: 'rgba(0, 0, 0, 0.08)',

  // Status
  pending: '#F59E0B',
  validated: '#10B981',
  rejected: '#EF4444',
};

export const Fonts = {
  // Heading font
  heading: 'Outfit-Bold',
  // Body font
  body: 'Outfit',
  bodyMedium: 'Outfit-Medium',
  bodySemiBold: 'Outfit-SemiBold',
  bodyBold: 'Outfit-Bold',
};

export const FontSizes = {
  displayLg: { fontSize: 40, lineHeight: 48, letterSpacing: -0.8 },
  headlineLg: { fontSize: 32, lineHeight: 40 },
  headlineLgMobile: { fontSize: 28, lineHeight: 34 },
  headlineMd: { fontSize: 24, lineHeight: 32 },
  titleLg: { fontSize: 20, lineHeight: 28 },
  bodyLg: { fontSize: 16, lineHeight: 24 },
  bodyMd: { fontSize: 14, lineHeight: 20 },
  labelLg: { fontSize: 12, lineHeight: 16, letterSpacing: 0.6 },
  labelMd: { fontSize: 11, lineHeight: 14 },
};

export const Spacing = {
  base: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  containerMargin: 20,
  gutter: 16,
};

export const BorderRadius = {
  sm: 6,
  md: 10,
  lg: 16, // Modern rounded cards
  xl: 20,
  xxl: 28,
  full: 9999,
};

export const Shadows = {
  card: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.04,
    shadowRadius: 16,
    elevation: 3, // For Android
  },
  elevated: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  bottomNav: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.05,
    shadowRadius: 20,
    elevation: 8,
  },
};

// Cuisine categories
export const CUISINE_CATEGORIES = [
  'Français',
  'Italien',
  'Japonais',
  'Chinois',
  'Thaïlandais',
  'Indien',
  'Mexicain',
  'Libanais',
  'Coréen',
  'Vietnamien',
  'Méditerranéen',
  'Américain',
  'Africain',
  'Néo-Bistro',
  'Gastronomique',
  'Boulangerie',
  'Pizza',
  'Burger',
  'Sushi',
  'Street Food',
  'Végétarien',
  'Fruits de Mer',
  'Autre',
] as const;

// Price ranges
export const PRICE_RANGES = ['€', '€€', '€€€', '€€€€'] as const;

// Status labels
export const STATUS_LABELS = {
  en_attente: 'En attente',
  valide: 'Validé',
  rejete: 'Rejeté',
} as const;

// Minimum reviews for restaurant to appear in rankings
export const MIN_REVIEWS_FOR_RANKING = 3;
