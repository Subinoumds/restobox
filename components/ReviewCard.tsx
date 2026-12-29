import { MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import * as Sharing from 'expo-sharing';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Modal, SafeAreaView, Share, StyleSheet, Text, TouchableOpacity, View, ViewStyle } from 'react-native';
import Animated, { FadeInUp, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { captureRef } from 'react-native-view-shot';
import { ScrapbookColors, ScrapbookFonts } from '../constants/Colors';
import { ShareableStoryCard } from './ShareableStoryCard';

export interface ReviewCardProps {
  userName: string;
  userAvatar: string | null;
  timeAgo: string;
  status: 'valide' | 'en_attente' | 'rejete';
  photoUrl?: string | null;
  restaurantName: string;
  rating: number;
  reviewText?: string | null;
  isAnonymous?: boolean;
  likesCount?: number;
  isLikedByMe?: boolean;
  style?: ViewStyle;
  index?: number;
  onPress?: () => void;
  onRestoPress?: () => void;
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
  onRestoPress,
  onUserPress,
  onLikePress,
  onOptionsPress,
}: ReviewCardProps) {
  const [isPhotoModalVisible, setIsPhotoModalVisible] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const shareCardRef = useRef<React.ComponentRef<typeof View>>(null);

  const displayUserName = isAnonymous ? 'Anonyme' : userName;
  const displayUserAvatar = isAnonymous ? null : userAvatar;
  const displayOnUserPress = isAnonymous ? undefined : onUserPress;
  const handleRestoClick = onRestoPress || onPress;

  const handlePhotoPress = () => {
    if (!photoUrl) return;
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
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setIsSharing(true);

      // Brief pause to ensure rendering
      await new Promise((resolve) => setTimeout(resolve, 150));

      if (shareCardRef.current) {
        const uri = await captureRef(shareCardRef, {
          format: 'png',
          quality: 1.0,
        });

        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, {
            mimeType: 'image/png',
            dialogTitle: `Partager l'avis sur ${restaurantName}`,
            UTI: 'public.png',
          });
        } else {
          const message = isAnonymous
            ? `Découvre un avis sur ${restaurantName} (Note : ${rating.toFixed(1)}/5) sur Miamboxd !`
            : `Découvre l'avis de ${userName} sur ${restaurantName} (Note : ${rating.toFixed(1)}/5) sur Miamboxd !`;
          await Share.share({ message, title: `Avis sur ${restaurantName}` });
        }
      }
    } catch (error) {
      console.error('Share story error:', error);
      const message = `Avis sur ${restaurantName} (Note : ${rating.toFixed(1)}/5) sur Miamboxd !`;
      await Share.share({ message, title: `Avis sur ${restaurantName}` });
    } finally {
      setIsSharing(false);
    }
  };

  // Rotation logic mimicking nth-child(odd/even)
  const isEven = index % 2 === 0;
  const polaroidRotation = isEven ? '1.5deg' : '-2deg';

  return (
    <>
      {/* Hidden Offscreen ViewShot Container for Story Image Generation */}
      <View
        style={{
          position: 'absolute',
          left: -9999,
          top: -9999,
          opacity: 0,
          pointerEvents: 'none',
        }}
      >
        <ShareableStoryCard
          ref={shareCardRef}
          userName={displayUserName}
          userAvatar={displayUserAvatar}
          timeAgo={timeAgo}
          photoUrl={photoUrl}
          restaurantName={restaurantName}
          rating={rating}
          reviewText={reviewText}
          isAnonymous={isAnonymous}
        />
      </View>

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

        {/* Content: Photo Polaroid OR Text-Only Card */}
        {photoUrl ? (
          <TouchableOpacity
            activeOpacity={0.95}
            onPress={handlePhotoPress}
            style={[styles.polaroid, { transform: [{ rotate: polaroidRotation }] }]}
          >
            {/* Tape piece at top */}
            <View style={styles.polaroidTape} />

            <View style={styles.feedPhoto}>
              <Image
                source={{ uri: photoUrl }}
                style={StyleSheet.absoluteFill}
                transition={300}
                contentFit="cover"
              />
            </View>

            {/* Dynamically expanding bottom caption area */}
            <View style={styles.captionContainer}>
              <Text style={styles.captionText}>
                {reviewText ? reviewText : "Miam !"}
              </Text>
            </View>
          </TouchableOpacity>
        ) : (
          <View style={[styles.textOnlyCard, { transform: [{ rotate: polaroidRotation }] }]}>
            <View style={styles.polaroidTape} />
            <Text style={styles.textOnlyCardContent}>
              {reviewText ? reviewText : "Miam !"}
            </Text>
          </View>
        )}

        {/* Restaurant Info Card */}
        <View style={styles.restoContainer}>
          <View style={styles.restoHeaderRow}>
            <View style={styles.restoHeaderTag}>
              <MaterialIcons name="restaurant" size={13} color={ScrapbookColors.ink} style={{ opacity: 0.7 }} />
              <Text style={styles.restoTagText}>A MANGÉ CHEZ</Text>
            </View>
            {(!status || status === 'valide') && (
              <View style={styles.verifiedBadge}>
                <MaterialIcons name="verified" size={12} color={ScrapbookColors.teal} />
                <Text style={styles.verifiedBadgeText}>Vérifié · Ticket</Text>
              </View>
            )}
          </View>
          <View style={styles.restoRow}>
            <TouchableOpacity
              style={styles.restoBadge}
              activeOpacity={handleRestoClick ? 0.75 : 1}
              onPress={handleRestoClick ? () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); handleRestoClick(); } : undefined}
            >
              <MaterialIcons name="place" size={18} color={ScrapbookColors.coral} />
              <Text style={styles.restoName} numberOfLines={1}>{restaurantName}</Text>
              {handleRestoClick && (
                <MaterialIcons name="chevron-right" size={18} color={ScrapbookColors.ink} style={{ opacity: 0.6 }} />
              )}
            </TouchableOpacity>
            <View style={styles.score}>
              <MaterialIcons name="star" size={15} color="#FFF" />
              <Text style={styles.scoreText}>{rating.toFixed(1)}/5</Text>
            </View>
          </View>
        </View>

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
            disabled={isSharing}
          >
            {isSharing ? (
              <ActivityIndicator size="small" color={ScrapbookColors.coral} />
            ) : (
              <MaterialIcons name="ios-share" size={24} color={ScrapbookColors.ink} />
            )}
          </TouchableOpacity>
        </View>

        {/* Fullscreen Photo Modal */}
        {photoUrl && (
          <Modal
            visible={isPhotoModalVisible}
            transparent={true}
            animationType="fade"
            statusBarTranslucent
            onRequestClose={() => setIsPhotoModalVisible(false)}
          >
            <View style={styles.modalOverlay}>
              <SafeAreaView style={styles.modalSafeArea}>
                {/* Modal Top Bar */}
                <View style={styles.modalHeader}>
                  <TouchableOpacity
                    style={styles.closeModalButton}
                    activeOpacity={0.8}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setIsPhotoModalVisible(false);
                    }}
                    hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
                  >
                    <MaterialIcons name="close" size={18} color={ScrapbookColors.ink} />
                    <Text style={styles.closeModalText}>Fermer</Text>
                  </TouchableOpacity>
                </View>

                {/* Photo View Container */}
                <TouchableOpacity
                  style={styles.modalImageContainer}
                  activeOpacity={1}
                  onPress={() => setIsPhotoModalVisible(false)}
                >
                  <Image
                    source={{ uri: photoUrl }}
                    style={styles.fullScreenImage}
                    contentFit="contain"
                  />
                </TouchableOpacity>
              </SafeAreaView>
            </View>
          </Modal>
        )}
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  feedItem: {
    marginBottom: 28,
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
    fontFamily: ScrapbookFonts.bricolageExtraBold,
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
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 12,
    color: ScrapbookColors.ink,
    opacity: 0.6,
    lineHeight: 16,
  },
  polaroid: {
    backgroundColor: ScrapbookColors.card,
    padding: 12,
    borderRadius: 8,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 4, height: 5 },
    shadowOpacity: 0.25,
    shadowRadius: 0,
    elevation: 4,
    position: 'relative',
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
    aspectRatio: 1,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
    overflow: 'hidden',
    backgroundColor: ScrapbookColors.kraftDark,
    position: 'relative',
  },
  captionContainer: {
    paddingTop: 14,
    paddingHorizontal: 6,
    paddingBottom: 8,
  },
  captionText: {
    fontFamily: ScrapbookFonts.caveat,
    fontSize: 26,
    color: ScrapbookColors.ink,
    lineHeight: 28,
  },
  textOnlyCard: {
    backgroundColor: ScrapbookColors.card,
    padding: 20,
    paddingTop: 24,
    borderRadius: 16,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 4, height: 5 },
    shadowOpacity: 0.25,
    shadowRadius: 0,
    elevation: 4,
    position: 'relative',
  },
  textOnlyCardContent: {
    fontFamily: ScrapbookFonts.caveat,
    fontSize: 26,
    color: ScrapbookColors.ink,
    lineHeight: 30,
  },
  restoContainer: {
    marginTop: 14,
    paddingHorizontal: 2,
  },
  restoHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    gap: 8,
  },
  restoHeaderTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingLeft: 2,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EBF5EC',
    borderWidth: 1,
    borderColor: ScrapbookColors.teal,
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  verifiedBadgeText: {
    fontFamily: ScrapbookFonts.workSansSemiBold,
    fontSize: 10,
    color: ScrapbookColors.ink,
  },
  restoTagText: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 10.5,
    color: ScrapbookColors.ink,
    opacity: 0.75,
    letterSpacing: 0.6,
  },
  restoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  restoBadge: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 8,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 0,
    elevation: 3,
  },
  restoName: {
    flex: 1,
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 16,
    color: ScrapbookColors.ink,
    lineHeight: 20,
  },
  score: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ScrapbookColors.coral,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 4,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 0,
    elevation: 3,
  },
  scoreText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 14.5,
    color: '#FFF',
    lineHeight: 18,
  },
  interactionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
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
  shareButton: {
    padding: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(18, 14, 10, 0.94)',
  },
  modalSafeArea: {
    flex: 1,
    justifyContent: 'space-between',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
    zIndex: 10,
  },
  closeModalButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 14,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 2.5, height: 2.5 },
    shadowOpacity: 0.3,
    shadowRadius: 0,
    elevation: 4,
  },
  closeModalText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 13.5,
    color: ScrapbookColors.ink,
  },
  modalImageContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  fullScreenImage: {
    width: '100%',
    height: '100%',
  },
});
