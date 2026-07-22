// GastroLog Design Tokens — extracted from the HTML mockups
// Material Design 3 inspired color palette

export const Colors = {
  // Primary
  primary: '#b7102a',
  primaryContainer: '#db313f',
  onPrimary: '#ffffff',
  onPrimaryContainer: '#fffbff',

  // Secondary (teal)
  secondary: '#006a60',
  secondaryContainer: '#8cf5e4',
  onSecondary: '#ffffff',
  onSecondaryContainer: '#007166',

  // Tertiary (amber/orange)
  tertiary: '#8b4c11',
  tertiaryContainer: '#a96428',
  onTertiary: '#ffffff',

  // Surface
  surface: '#f3faff',
  surfaceCream: '#FDFCF0',
  surfaceContainer: '#d8f2ff',
  surfaceContainerLow: '#e6f6ff',
  surfaceContainerHigh: '#ccedfe',
  surfaceContainerHighest: '#c6e8f8',
  surfaceContainerLowest: '#ffffff',
  surfaceVariant: '#c6e8f8',

  // On Surface
  onSurface: '#001f29',
  onSurfaceVariant: '#5b403f',
  onBackground: '#001f29',

  // Outline
  outline: '#8f6f6e',
  outlineVariant: '#e4bebc',
  border: '#E5E2C9',

  // Error
  error: '#ba1a1a',
  errorContainer: '#ffdad6',
  onError: '#ffffff',
  onErrorContainer: '#93000a',

  // Inverse
  inverseSurface: '#123441',
  inverseOnSurface: '#dff4ff',
  inversePrimary: '#ffb3b1',

  // Special
  star: '#F4A261',
  verified: '#006a60',
  shadow: 'rgba(0, 31, 41, 0.05)',
  shadowDark: 'rgba(0, 0, 0, 0.05)',

  // Status
  pending: '#F4A261',
  validated: '#006a60',
  rejected: '#ba1a1a',
};

export const ScrapbookColors = {
  kraft: '#C9A876',
  kraftDark: '#8C6A3E',
  ink: '#241C14',
  coral: '#D32F2F', // Darker red for better contrast on kraft
  cobalt: '#2452C7',
  sunflower: '#FFC93C',
  teal: '#3E9C8F',
  card: '#FBF3E1',
};

export const Fonts = {
  // Heading font
  heading: 'DMSerifDisplay',
  // Body font
  body: 'HankenGrotesk',
  bodyMedium: 'HankenGrotesk-Medium',
  bodySemiBold: 'HankenGrotesk-SemiBold',
  bodyBold: 'HankenGrotesk-Bold',
};

export const ScrapbookFonts = {
  bricolage: 'BricolageGrotesque_700Bold',
  bricolageMedium: 'BricolageGrotesque_500Medium',
  bricolageExtraBold: 'BricolageGrotesque_800ExtraBold',
  caveat: 'Caveat_700Bold',
  workSans: 'WorkSans_400Regular',
  workSansMedium: 'WorkSans_500Medium',
  workSansSemiBold: 'WorkSans_600SemiBold',
  workSansBold: 'WorkSans_700Bold',
  mono: 'IBMPlexMono_600SemiBold',
  monoBold: 'IBMPlexMono_700Bold',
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
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  xxl: 24,
  full: 9999,
};

export const Shadows = {
  card: {
    shadowColor: '#001f29',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 20,
    elevation: 2,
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
