import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { ScrapbookColors, ScrapbookFonts } from '../constants/Colors';
import { MaterialIcons } from '@expo/vector-icons';

export interface RestaurantCardProps {
  name: string;
  rating: number;
  priceLevel: number;
  photoUrl: string | null;
  onPress: () => void;
  style?: ViewStyle;
  index?: number;
}

export function RestaurantCard({
  name,
  rating,
  priceLevel, // Will not be displayed in polagem but keeping it in props
  photoUrl,
  onPress,
  style,
  index = 0,
}: RestaurantCardProps) {
  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (onPress) onPress();
  };

  const rotations = ['-3deg', '2deg', '-1.5deg', '3deg', '-2deg'];
  const rotation = rotations[index % rotations.length];

  return (
    <TouchableOpacity 
      onPress={handlePress}
      activeOpacity={0.9}
      style={[
        styles.polagem, 
        { transform: [{ rotate: rotation }] },
        style
      ]}
    >
      <View style={styles.gemPhotoContainer}>
        {photoUrl ? (
          <Image 
            source={{ uri: photoUrl }} 
            style={styles.gemPhoto} 
            transition={300}
            contentFit="cover"
          />
        ) : (
          <View style={styles.gemPhotoPlaceholder}>
            <MaterialIcons name="restaurant" size={24} color={ScrapbookColors.ink} style={{ opacity: 0.5 }} />
          </View>
        )}
      </View>
      
      <Text style={styles.gemName} numberOfLines={2}>{name}</Text>
      
      <View style={{ flexDirection: 'row' }}>
        <View style={styles.gemBadge}>
          <Text style={styles.gemBadgeText}>★ {rating.toFixed(1)}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  polagem: {
    width: 128,
    backgroundColor: ScrapbookColors.card,
    padding: 8,
    paddingBottom: 12,
    borderRadius: 3,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 0,
    elevation: 3, // For android
  },
  gemPhotoContainer: {
    width: '100%',
    height: 92,
    borderRadius: 1,
    overflow: 'hidden',
    backgroundColor: ScrapbookColors.coral, // Fallback if no photo
  },
  gemPhoto: {
    width: '100%',
    height: '100%',
  },
  gemPhotoPlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: ScrapbookColors.kraft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gemName: {
    fontFamily: ScrapbookFonts.bricolage,
    fontSize: 13,
    color: ScrapbookColors.ink,
    marginTop: 8,
    lineHeight: 15,
  },
  gemBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    backgroundColor: ScrapbookColors.sunflower,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: ScrapbookColors.ink,
  },
  gemBadgeText: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 10,
    color: ScrapbookColors.ink,
    lineHeight: 10,
  },
});
