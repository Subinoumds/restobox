import React, { useState } from 'react';
import { View, Text, StyleSheet, ViewStyle, TouchableOpacity, Modal, SafeAreaView, Share } from 'react-native';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withSequence, FadeInUp } from 'react-native-reanimated';
import { ScrapbookColors, ScrapbookFonts } from '../constants/Colors';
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
  index?: number;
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
  index = 0,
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

  // Rotation logic mimicking nth-child(odd/even)
  const isEven = index % 2 === 0;
  const polaroidRotation = isEven ? '1.5deg' : '-2deg';

  return (
    <Animated.View entering={FadeInUp.duration(500).springify()} style={[styles.feedItem, style]}>
      {/* Header */}
      <View style={styles.feedHeader}>
        <TouchableOpacity 
          style={styles.avatarContainer}
          activeOpacity={displayOnUserPress ? 0.7 : 1}
          onPress={displayOnUserPress ? () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); displayOnUserPress(); } : undefined}
        >
          {displayUserAvatar && !imageError ? (
            <Image 
              source={{ uri: displayUserAvatar }} 
              style={styles.avatarImage} 
              transition={200}
              contentFit="cover"
              onError={() => setImageError(true)}
            />
          ) : (
            <Text style={styles.avatarInitial}>{displayUserName.charAt(0).toUpperCase()}</Text>
          )}
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <TouchableOpacity 
            activeOpacity={displayOnUserPress ? 0.7 : 1}
            onPress={displayOnUserPress ? () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); displayOnUserPress(); } : undefined}
          >
            <Text style={styles.who}>{displayUserName}</Text>
          </TouchableOpacity>
          <Text style={styles.when}>{timeAgo}</Text>
        </View>

        {onOptionsPress && (
          <TouchableOpacity 
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onOptionsPress(); }} 
            style={{ padding: 4 }}
            hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
          >
            <MaterialIcons name="more-horiz" size={20} color={ScrapbookColors.ink} />
          </TouchableOpacity>
        )}
      </View>

      {/* Polaroid Content */}
      <TouchableOpacity 
        activeOpacity={0.95} 
        onPress={photoUrl ? handlePhotoPress : undefined}
        style={[styles.polaroid, { transform: [{ rotate: polaroidRotation }] }]}
      >
        {/* The tape piece at the top */}
        <View style={styles.polaroidTape} />

        <View style={styles.feedPhoto}>
          {photoUrl ? (
            <Image 
              source={{ uri: photoUrl }} 
              style={StyleSheet.absoluteFill} 
              transition={300}
              contentFit="cover"
            />
          ) : (
             <View style={styles.feedPhotoPlaceholder}>
               <MaterialIcons name="restaurant" size={48} color={ScrapbookColors.ink} style={{ opacity: 0.2 }} />
             </View>
          )}

          {/* Validation Sticker */}
          {status === 'valide' && (
            <View style={styles.sticker}>
              <Text style={styles.stickerText}>TICKET{'\n'}VALIDÉ ✓</Text>
            </View>
          )}
          {status === 'en_attente' && (
            <View style={[styles.sticker, { backgroundColor: ScrapbookColors.sunflower }]}>
              <Text style={[styles.stickerText, { color: ScrapbookColors.ink }]}>EN{'\n'}ATTENTE</Text>
            </View>
          )}
        </View>

        <Text style={styles.caption} numberOfLines={1}>
          {reviewText ? (reviewText.length > 25 ? reviewText.substring(0, 25) + '...' : reviewText) : "Miam !"}
        </Text>
      </TouchableOpacity>

      {/* Footer Info */}
      <View style={styles.restoRow}>
        <Text style={styles.restoName} numberOfLines={1}>{restaurantName}</Text>
        <View style={styles.score}>
          <Text style={styles.scoreText}>{rating.toFixed(1)}/5</Text>
        </View>
      </View>

      {reviewText && (
        <Text style={styles.review} numberOfLines={3}>{reviewText}</Text>
      )}

      {/* Interaction Bar */}
      <View style={styles.interactionBar}>
        <TouchableOpacity 
          style={styles.likeButton} 
          onPress={handleLikePress}
          activeOpacity={0.7}
        >
          <Animated.View style={heartStyle}>
            <MaterialIcons 
              name={isLikedByMe ? "favorite" : "favorite-border"} 
              size={26} 
              color={isLikedByMe ? ScrapbookColors.coral : ScrapbookColors.ink} 
            />
          </Animated.View>
          <Text style={[styles.likeCount, isLikedByMe && { color: ScrapbookColors.coral }]}>
            {likesCount}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.shareButton} 
          onPress={handleShare}
          activeOpacity={0.7}
        >
          <MaterialIcons name="ios-share" size={24} color={ScrapbookColors.ink} />
        </TouchableOpacity>
      </View>

      {/* Fullscreen Photo Modal */}
      {photoUrl && (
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
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  feedItem: {
    marginBottom: 30,
    marginTop: 14,
    marginHorizontal: 18,
    position: 'relative',
  },
  feedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  avatarContainer: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: ScrapbookColors.cobalt,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarInitial: {
    fontFamily: ScrapbookFonts.bricolage,
    fontSize: 15,
    color: '#fff',
  },
  who: {
    fontFamily: ScrapbookFonts.workSansBold,
    fontSize: 15,
    color: ScrapbookColors.ink,
    lineHeight: 20,
  },
  when: {
    fontFamily: ScrapbookFonts.workSans,
    fontSize: 12,
    color: ScrapbookColors.ink,
    opacity: 0.6,
    lineHeight: 16,
  },
  polaroid: {
    backgroundColor: ScrapbookColors.card,
    padding: 12,
    paddingBottom: 56, // Extra space for the polaroid look
    borderRadius: 2,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 5, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 0,
    elevation: 4,
  },
  polaroidTape: {
    position: 'absolute',
    top: -9,
    left: '50%',
    marginLeft: -26,
    width: 52,
    height: 18,
    backgroundColor: 'rgba(36,113,199,0.55)',
    transform: [{ rotate: '-4deg' }],
    borderRadius: 2,
    zIndex: 10,
  },
  feedPhoto: {
    width: '100%',
    aspectRatio: 1, // Perfectly square photo for true Polaroid vibe
    borderRadius: 1,
    overflow: 'hidden',
    backgroundColor: ScrapbookColors.kraftDark, // Placeholder gradient analog
    position: 'relative',
  },
  feedPhotoPlaceholder: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sticker: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: ScrapbookColors.coral,
    borderWidth: 3,
    borderColor: ScrapbookColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '9deg' }],
    shadowColor: '#000',
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 0,
    elevation: 5,
  },
  stickerText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 11,
    color: '#fff',
    textAlign: 'center',
    lineHeight: 13,
    textTransform: 'uppercase',
  },
  caption: {
    position: 'absolute',
    bottom: 16,
    left: 16,
    right: 16,
    fontFamily: ScrapbookFonts.caveat,
    fontSize: 24,
    color: ScrapbookColors.ink,
    lineHeight: 24,
  },
  restoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    paddingHorizontal: 4,
    gap: 10,
  },
  restoName: {
    flex: 1,
    fontFamily: ScrapbookFonts.bricolage,
    fontSize: 19,
    color: ScrapbookColors.ink,
    lineHeight: 22,
  },
  score: {
    backgroundColor: ScrapbookColors.ink,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
  },
  scoreText: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 13,
    color: '#fff',
    lineHeight: 13,
  },
  review: {
    fontFamily: ScrapbookFonts.workSans,
    fontSize: 15,
    lineHeight: 22,
    color: ScrapbookColors.ink,
    opacity: 0.85,
    marginTop: 8,
    paddingHorizontal: 4,
  },
  interactionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    paddingHorizontal: 4,
  },
  likeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 20,
  },
  likeCount: {
    fontFamily: ScrapbookFonts.workSansBold,
    fontSize: 15,
    color: ScrapbookColors.ink,
    marginLeft: 6,
  },
  likeCountActive: {
    color: ScrapbookColors.coral,
  },
  shareButton: {
    padding: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
  },
  modalSafeArea: {
    flex: 1,
  },
  closeModalButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    zIndex: 1,
    padding: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: 20,
  },
  fullScreenImage: {
    width: '100%',
    height: '100%',
  },
});
