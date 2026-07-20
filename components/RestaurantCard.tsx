import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { Colors, Fonts, FontSizes, BorderRadius, Spacing, Shadows } from '../constants/Colors';
import { MaterialIcons } from '@expo/vector-icons';

export interface RestaurantCardProps {
  name: string;
  rating: number;
  priceLevel: number;
  photoUrl: string | null;
  onPress: () => void;
  style?: ViewStyle;
}

export function RestaurantCard({
  name,
  rating,
  priceLevel,
  photoUrl,
  onPress,
  style,
}: RestaurantCardProps) {
  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (onPress) onPress();
  };

  return (
    <TouchableOpacity 
      onPress={handlePress}
      activeOpacity={0.9}
      style={[styles.card, style]}
    >
      <View style={styles.imageContainer}>
        {photoUrl ? (
          <Image 
            source={{ uri: photoUrl }} 
            style={styles.image} 
            transition={300}
            contentFit="cover"
          />
        ) : (
          <View style={styles.imagePlaceholder}>
            <MaterialIcons name="restaurant" size={32} color={Colors.outlineVariant} />
          </View>
        )}
      </View>
      
      <Text style={styles.name} numberOfLines={1}>{name}</Text>
      
      <View style={styles.footer}>
        <View style={styles.ratingContainer}>
          <MaterialIcons name="star" size={14} color={Colors.star} />
          <Text style={styles.ratingText}>{rating.toFixed(1)}</Text>
        </View>
        <Text style={styles.priceText}>
          {'$'.repeat(priceLevel)}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 192, // 48 * 4 from tailwind
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: BorderRadius.xl,
    padding: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  imageContainer: {
    width: '100%',
    height: 96, // 24 * 4
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
    marginBottom: Spacing.sm,
    backgroundColor: Colors.surfaceContainer,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    fontFamily: Fonts.heading,
    fontSize: FontSizes.headlineMd.fontSize,
    color: Colors.onSurface,
    lineHeight: FontSizes.headlineMd.lineHeight,
    marginBottom: 4,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.labelMd.fontSize,
    color: Colors.onSurfaceVariant,
    marginLeft: 4,
  },
  priceText: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.labelMd.fontSize,
    color: Colors.onSurfaceVariant,
  },
});
