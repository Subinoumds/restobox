import React, { useState } from 'react';
import { View, Text, StyleSheet, ViewStyle, TouchableOpacity, Modal, SafeAreaView, Share } from 'react-native';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withSequence, FadeInUp } from 'react-native-reanimated';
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
  isAnonymous?: boolean;
  likesCount?: number;
  isLikedByMe?: boolean;
  style?: ViewStyle;
  onPress?: () => void;
  onUserPress?: () => void;
  onLikePress?: () => void;
  onOptionsPress?: () => void;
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
  isAnonymous,
  likesCount = 0,
  isLikedByMe = false,
  style,
  onPress,
  onUserPress,
  onLikePress,
  onOptionsPress,
}: ReviewCardProps) {
  const [isPhotoModalVisible, setIsPhotoModalVisible] = useState(false);
  const [imageError, setImageError] = useState(false);

  const displayUserName = isAnonymous ? 'Anonyme' : userName;
  const displayUserAvatar = isAnonymous ? null : userAvatar;
  const displayOnUserPress = isAnonymous ? undefined : onUserPress;

  const handlePress = () => {
    if (onPress) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      onPress();
    }
  };

  const handlePhotoPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIsPhotoModalVisible(true);
  };

  const scale = useSharedValue(1);
  const heartStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handleLikePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    scale.value = withSequence(
      withTiming(1.2, { duration: 20 }),
      withTiming(1, { duration: 20 })
    );
    if (onLikePress) onLikePress();
  };

  const handleShare = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const message = isAnonymous 
        ? `Découvre un avis sur ${restaurantName} (Note : ${rating.toFixed(1)}/5) sur Miamboxd !`
        : `Découvre l'avis de ${userName} sur ${restaurantName} (Note : ${rating.toFixed(1)}/5) sur Miamboxd !`;
      
      await Share.share({
        message,
        title: `Avis sur ${restaurantName}`,
      });
    } catch (error) {
      console.error('Share error:', error);
    }
  };

  return (
    <Animated.View entering={FadeInUp.duration(500).springify()}>
      <TouchableOpacity 
        style={[styles.card, style]} 
        activeOpacity={onPress ? 0.8 : 1}
        onPress={onPress ? handlePress : undefined}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.userInfo}>
            <TouchableOpacity 
              activeOpacity={displayOnUserPress ? 0.7 : 1}
              onPress={displayOnUserPress ? () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); displayOnUserPress(); } : undefined}
            >
              {displayUserAvatar && !imageError ? (
                <Image 
                  source={{ uri: displayUserAvatar }} 
                  style={styles.avatar} 
                  transition={200}
                  contentFit="cover"
                  onError={() => setImageError(true)}
                />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Text style={styles.avatarInitial}>{displayUserName.charAt(0).toUpperCase()}</Text>
                </View>
              )}
            </TouchableOpacity>
            <View>
              <TouchableOpacity 
                activeOpacity={displayOnUserPress ? 0.7 : 1}
                onPress={displayOnUserPress ? () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); displayOnUserPress(); } : undefined}
              >
                <Text style={styles.userName}>{displayUserName}</Text>
              </TouchableOpacity>
              <Text style={styles.timeAgo}>{timeAgo}</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm }}>
            {status === 'valide' && (
              <Badge variant="verified" label="Ticket validé" />
            )}
            {status === 'en_attente' && (
              <Badge variant="pending" label="En attente" />
            )}
            {onOptionsPress && (
              <TouchableOpacity 
                onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onOptionsPress(); }} 
                style={{ padding: 4 }}
                hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
              >
                <MaterialIcons name="more-horiz" size={20} color={Colors.onSurfaceVariant} />
              </TouchableOpacity>
            )}
          </View>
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

        {/* Photo Small below review text */}
        {photoUrl && (
          <View style={styles.imageContainer}>
            <TouchableOpacity onPress={handlePhotoPress} activeOpacity={0.8}>
              <Image 
                source={{ uri: photoUrl }} 
                style={styles.smallImage} 
                transition={300}
                contentFit="cover"
              />
            </TouchableOpacity>
          </View>
        )}

        {/* Interaction Bar */}
        {(likesCount !== undefined || onLikePress) && (
          <View style={styles.interactionBar}>
            <TouchableOpacity 
              style={styles.likeButton} 
              onPress={handleLikePress}
              activeOpacity={0.7}
            >
              <Animated.View style={heartStyle}>
                <MaterialIcons 
                  name={isLikedByMe ? "favorite" : "favorite-border"} 
                  size={24} 
                  color={isLikedByMe ? Colors.error : Colors.onSurfaceVariant} 
                />
              </Animated.View>
              <Text style={[styles.likeCount, isLikedByMe && styles.likeCountActive]}>
                {likesCount}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.shareButton} 
              onPress={handleShare}
              activeOpacity={0.7}
            >
              <MaterialIcons name="ios-share" size={22} color={Colors.onSurfaceVariant} />
            </TouchableOpacity>
          </View>
        )}
      </TouchableOpacity>

      {/* Fullscreen Photo Modal */}
      <Modal
        visible={isPhotoModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsPhotoModalVisible(false)}
      >
        <TouchableOpacity 
          style={styles.modalOverlay} 
          activeOpacity={1} 
          onPress={() => setIsPhotoModalVisible(false)}
        >
          <SafeAreaView style={styles.modalSafeArea}>
            <TouchableOpacity 
              style={styles.closeModalButton} 
              onPress={() => setIsPhotoModalVisible(false)}
            >
              <MaterialIcons name="close" size={28} color="#FFF" />
            </TouchableOpacity>
            <Image 
              source={{ uri: photoUrl }} 
              style={styles.fullScreenImage} 
              contentFit="contain"
            />
          </SafeAreaView>
        </TouchableOpacity>
      </Modal>
    </Animated.View>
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
  content: {
    padding: Spacing.md,
    paddingTop: Spacing.xs,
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
  imageContainer: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
  },
  smallImage: {
    width: 100,
    height: 100,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surfaceContainer,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalSafeArea: {
    flex: 1,
    width: '100%',
  },
  closeModalButton: {
    position: 'absolute',
    top: 40,
    right: 20,
    zIndex: 10,
    padding: Spacing.sm,
  },
  fullScreenImage: {
    width: '100%',
    height: '100%',
  },
  interactionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  likeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  likeCount: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.bodyMd.fontSize,
    color: Colors.onSurfaceVariant,
  },
  likeCountActive: {
    color: Colors.error,
  },
  shareButton: {
    padding: Spacing.xs,
  },
});
