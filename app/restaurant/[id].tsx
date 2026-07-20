import React from 'react';
import { View, Text, StyleSheet, ScrollView, Image, TouchableOpacity } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Colors, Fonts, FontSizes, BorderRadius, Spacing } from '../../constants/Colors';
import { MaterialIcons } from '@expo/vector-icons';
import { ReviewCard } from '../../components/ReviewCard';
import { Button } from '../../components/ui/Button';

// Mock data
const RESTO_MOCK = {
  id: '3',
  name: "Septième Sens",
  city: "Paris",
  address: "12 Rue de la Gastronomie",
  categories: ["Néo-Bistro"],
  averageRating: 4.8,
  reviewCount: 124,
  photoUrl: "https://lh3.googleusercontent.com/aida-public/AB6AXuCVNe58ZLuijyohRIie0Nx3TRCOJ8SuLHVejUkswwHa_pZ0-qklqIqbsl48zMayohISeQRwTQfvpQLY1Y8nTPTCAlK77dUCa_dnKPkRpeOps_0uvnhV1svhmEig6hCRs9k5jHgwZ7RwgQXsU8-GgUhRntbP5VbT02y605Hp6dSWFbFiH9rF48ywyKW-jAwrZ8CNFPVk_Pi2gg8jloqNPfcMqnTmIhV6c6TiQqWZEZtdBerxLd8Nf5YsuI_Fedu_z68X_8mFHIrSbxH9"
};

export default function RestaurantDetailScreen() {
  const { id } = useLocalSearchParams();
  
  // Real implementation will fetch the restaurant + reviews via TanStack Query

  return (
    <View style={styles.container}>
      {/* Header (Back button, Share) - transparent over hero */}
      <View style={styles.headerNav}>
        <TouchableOpacity style={styles.iconButton} onPress={() => router.back()}>
          <MaterialIcons name="arrow-back" size={24} color={Colors.primary} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.iconButton}>
          <MaterialIcons name="share" size={24} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} bounces={false}>
        {/* Hero Image */}
        <View style={styles.heroContainer}>
          <Image source={{ uri: RESTO_MOCK.photoUrl }} style={styles.heroImage} />
          <View style={styles.heroOverlay}>
            <View style={styles.categoryBadge}>
              <Text style={styles.categoryText}>{RESTO_MOCK.categories[0]}</Text>
            </View>
            <Text style={styles.heroTitle}>{RESTO_MOCK.name}</Text>
          </View>
        </View>

        <View style={styles.detailsContainer}>
          {/* Info Section */}
          <View style={styles.infoSection}>
            <View style={styles.addressRow}>
              <MaterialIcons name="location-on" size={16} color={Colors.onSurfaceVariant} />
              <Text style={styles.addressText}>{RESTO_MOCK.address}, {RESTO_MOCK.city}</Text>
            </View>
            
            <View style={styles.ratingRow}>
              <View style={styles.stars}>
                <MaterialIcons name="star" size={24} color={Colors.star} />
                <MaterialIcons name="star" size={24} color={Colors.star} />
                <MaterialIcons name="star" size={24} color={Colors.star} />
                <MaterialIcons name="star" size={24} color={Colors.star} />
                <MaterialIcons name="star-half" size={24} color={Colors.star} />
              </View>
              <Text style={styles.ratingNumber}>{RESTO_MOCK.averageRating}</Text>
              <Text style={styles.reviewCount}>({RESTO_MOCK.reviewCount} Avis)</Text>
            </View>
          </View>

          {/* Call to Action */}
          <Button 
            title="J'y étais aussi" 
            icon="edit-square" 
            onPress={() => router.push({ pathname: '/log-visit', params: { restaurantId: id } })}
            style={styles.logButton}
            fullWidth
          />

          <View style={styles.divider} />

          {/* Reviews Section */}
          <View style={styles.reviewsHeader}>
            <Text style={styles.sectionTitle}>Avis de la communauté</Text>
            
            <View style={styles.filterToggle}>
              <View style={[styles.filterBtn, styles.filterBtnActive]}>
                <Text style={[styles.filterBtnText, styles.filterBtnTextActive]}>Public</Text>
              </View>
              <View style={styles.filterBtn}>
                <Text style={styles.filterBtnText}>Anonyme</Text>
              </View>
            </View>
          </View>

          <View style={styles.reviewsList}>
            {/* We'll use the ReviewCard component here */}
            <Text style={{ fontFamily: Fonts.body, color: Colors.onSurfaceVariant, textAlign: 'center', marginTop: Spacing.xl }}>
              Les avis seront affichés ici.
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.surface,
  },
  headerNav: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 90, // safe area + header
    paddingTop: 45, // approx safe area
    paddingHorizontal: Spacing.containerMargin,
    flexDirection: 'row',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.full,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingBottom: Spacing.xl * 2,
  },
  heroContainer: {
    width: '100%',
    height: 350,
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 150,
    justifyContent: 'flex-end',
    padding: Spacing.containerMargin,
    backgroundColor: 'rgba(0,0,0,0.4)', // Simplified gradient
  },
  categoryBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    alignSelf: 'flex-start',
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  categoryText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.labelMd.fontSize,
    color: '#FFFFFF',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  heroTitle: {
    fontFamily: Fonts.heading,
    fontSize: FontSizes.headlineLgMobile.fontSize,
    color: '#FFFFFF',
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  detailsContainer: {
    padding: Spacing.containerMargin,
  },
  infoSection: {
    marginBottom: Spacing.lg,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  addressText: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.bodyMd.fontSize,
    color: Colors.onSurfaceVariant,
    marginLeft: 4,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stars: {
    flexDirection: 'row',
    marginRight: Spacing.sm,
  },
  ratingNumber: {
    fontFamily: Fonts.bodyBold,
    fontSize: FontSizes.titleLg.fontSize,
    color: Colors.onSurface,
    marginRight: Spacing.xs,
  },
  reviewCount: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.bodyMd.fontSize,
    color: Colors.onSurfaceVariant,
  },
  logButton: {
    marginBottom: Spacing.lg,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginBottom: Spacing.lg,
  },
  reviewsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: FontSizes.titleLg.fontSize,
    color: Colors.onSurface,
  },
  filterToggle: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceContainer,
    borderRadius: BorderRadius.full,
    padding: 2,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterBtn: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  filterBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  filterBtnText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.labelMd.fontSize,
    color: Colors.onSurfaceVariant,
  },
  filterBtnTextActive: {
    color: Colors.primary,
  },
  reviewsList: {
    gap: Spacing.md,
  },
});
