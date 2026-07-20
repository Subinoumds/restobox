import React from 'react';
import { View, Text, StyleSheet, ViewStyle, TouchableOpacity } from 'react-native';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { Colors, Fonts, FontSizes, BorderRadius, Spacing, Shadows } from '../constants/Colors';
import { StarRating } from './ui/StarRating';
import { Badge } from './ui/Badge';
import { MaterialIcons } from '@expo/vector-icons';

export interface ReviewCardProps {
  userName: string;
  userAvatar: string | null;
  timeAgo: string;
  status: 'valide' | 'en_attente' | 'rejete';
  photoUrl: string;
  restaurantName: string;
  rating: number;
  reviewText?: string | null;
  style?: ViewStyle;
  onPress?: () => void;
}

export function ReviewCard({
  userName,
  userAvatar,
  timeAgo,
  status,
  photoUrl,
  restaurantName,
  rating,
  reviewText,
  style,
  onPress,
}: ReviewCardProps) {
  const handlePress = () => {
    if (onPress) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      onPress();
    }
  };

  return (
    <TouchableOpacity 
      style={[styles.card, style]} 
      activeOpacity={onPress ? 0.8 : 1}
      onPress={onPress ? handlePress : undefined}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.userInfo}>
          {userAvatar ? (
            <Image 
              source={{ uri: userAvatar }} 
              style={styles.avatar} 
              transition={200}
              contentFit="cover"
            />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarInitial}>{userName.charAt(0).toUpperCase()}</Text>
            </View>
          )}
          <View>
            <Text style={styles.userName}>{userName}</Text>
            <Text style={styles.timeAgo}>{timeAgo}</Text>
          </View>
        </View>
        
        {status === 'valide' && (
          <Badge variant="verified" label="Ticket validé" />
        )}
        {status === 'en_attente' && (
          <Badge variant="pending" label="En attente" />
        )}
      </View>

      {/* Photo */}
      <View style={styles.imageContainer}>
        {photoUrl && (
          <Image 
            source={{ uri: photoUrl }} 
            style={styles.image} 
            transition={300}
            contentFit="cover"
          />
        )}
      </View>

      {/* Content */}
      <View style={styles.content}>
        <Text style={styles.restaurantName} numberOfLines={1}>{restaurantName}</Text>
        
        <View style={styles.ratingContainer}>
          <StarRating rating={rating} size={20} />
          <Text style={styles.ratingText}>{rating.toFixed(1)}</Text>
        </View>

        {reviewText && (
          <Text style={styles.reviewText} numberOfLines={3}>
            {reviewText}
          </Text>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.card,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
    paddingBottom: Spacing.xs,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surfaceContainerHigh,
  },
  avatarPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surfaceContainerHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    color: Colors.primary,
    fontFamily: Fonts.bodyBold,
    fontSize: 18,
  },
  userName: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.labelLg.fontSize,
    color: Colors.onSurface,
  },
  timeAgo: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.labelMd.fontSize,
    color: Colors.onSurfaceVariant,
  },
  imageContainer: {
    paddingHorizontal: Spacing.md,
  },
  image: {
    width: '100%',
    aspectRatio: 4/5,
    borderRadius: BorderRadius.md,
    marginTop: Spacing.xs,
    backgroundColor: Colors.surfaceContainer,
  },
  content: {
    padding: Spacing.md,
  },
  restaurantName: {
    fontFamily: Fonts.heading,
    fontSize: FontSizes.headlineMd.fontSize,
    color: Colors.onSurface,
    marginBottom: 4,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  ratingText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.labelLg.fontSize,
    color: Colors.onSurfaceVariant,
    marginLeft: Spacing.xs,
  },
  reviewText: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.bodyMd.fontSize,
    lineHeight: FontSizes.bodyMd.lineHeight,
    color: Colors.onSurfaceVariant,
  },
});
