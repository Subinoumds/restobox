import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { ScrapbookColors, ScrapbookFonts } from '../constants/Colors';
import { MaterialIcons } from '@expo/vector-icons';

export interface ShareableStoryCardProps {
  userName: string;
  userAvatar: string | null;
  timeAgo: string;
  photoUrl?: string | null;
  restaurantName: string;
  rating: number;
  reviewText?: string | null;
  isAnonymous?: boolean;
}

export const ShareableStoryCard = React.forwardRef<React.ComponentRef<typeof View>, ShareableStoryCardProps>(({
  userName,
  userAvatar,
  timeAgo,
  photoUrl,
  restaurantName,
  rating,
  reviewText,
  isAnonymous,
}, ref) => {
  const displayUserName = isAnonymous ? 'Anonyme' : userName;
  const displayUserAvatar = isAnonymous ? null : userAvatar;

  return (
    <View ref={ref} collapsable={false} style={styles.cardCanvas}>
      {/* Top Bar Header */}
      <View style={styles.header}>
        <View style={styles.avatarContainer}>
          {displayUserAvatar ? (
            <Image
              source={{ uri: displayUserAvatar }}
              style={styles.avatarImage}
              contentFit="cover"
            />
          ) : (
            <Text style={styles.avatarInitial}>{displayUserName.charAt(0).toUpperCase()}</Text>
          )}
        </View>

        <View style={styles.headerTextCol}>
          <Text style={styles.userName}>{displayUserName}</Text>
          <Text style={styles.timeAgo}>{timeAgo}</Text>
        </View>

        <MaterialIcons name="more-horiz" size={24} color={ScrapbookColors.ink} />
      </View>

      {/* Center Polaroid Card */}
      <View style={styles.polaroidWrapper}>
        <View style={styles.polaroidCard}>
          {/* Tape strip */}
          <View style={styles.tape} />

          {/* Photo area */}
          {photoUrl ? (
            <View style={styles.photoContainer}>
              <Image
                source={{ uri: photoUrl }}
                style={styles.photoImg}
                contentFit="cover"
              />
            </View>
          ) : (
            <View style={styles.photoFallback}>
              <MaterialIcons name="restaurant" size={48} color={ScrapbookColors.ink} style={{ opacity: 0.4 }} />
              <Text style={styles.photoFallbackText}>Découverte culinaire</Text>
            </View>
          )}

          {/* Handwritten caption */}
          <View style={styles.captionContainer}>
            <Text style={styles.captionText} numberOfLines={3}>
              {reviewText ? reviewText : "Parfaitement bon !"}
            </Text>
          </View>
        </View>
      </View>

      {/* Bottom Resto Info & Rating */}
      <View style={styles.restoSection}>
        <View style={styles.tagHeader}>
          <MaterialIcons name="restaurant" size={13} color={ScrapbookColors.ink} style={{ opacity: 0.7 }} />
          <Text style={styles.tagText}>A MANGÉ CHEZ</Text>
        </View>

        <View style={styles.pillRow}>
          {/* Location Pill */}
          <View style={styles.locationPill}>
            <MaterialIcons name="place" size={18} color={ScrapbookColors.coral} />
            <Text style={styles.restoName} numberOfLines={1}>{restaurantName}</Text>
          </View>

          {/* Rating Pill */}
          <View style={styles.ratingPill}>
            <MaterialIcons name="star" size={15} color="#FFF" />
            <Text style={styles.ratingText}>★ {rating.toFixed(1)}/5</Text>
          </View>
        </View>
      </View>

      {/* Story Footer Watermark */}
      <View style={styles.watermarkContainer}>
        <Text style={styles.watermarkText}>🍽️ MIAMBOXD · CARNET GOURMET CERTIFIÉ 🧾</Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  cardCanvas: {
    width: 380,
    backgroundColor: '#D6AD7A',
    borderRadius: 24,
    paddingVertical: 24,
    paddingHorizontal: 20,
    borderWidth: 3,
    borderColor: ScrapbookColors.ink,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 4, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 0,
    elevation: 6,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  avatarContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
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
    fontSize: 18,
    color: '#FFF',
  },
  headerTextCol: {
    flex: 1,
    marginLeft: 12,
  },
  userName: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 17,
    color: ScrapbookColors.ink,
    lineHeight: 21,
  },
  timeAgo: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 12.5,
    color: ScrapbookColors.ink,
    opacity: 0.65,
    marginTop: 1,
  },
  polaroidWrapper: {
    alignItems: 'center',
    marginVertical: 4,
  },
  polaroidCard: {
    width: '100%',
    backgroundColor: '#FFFDF7',
    borderWidth: 3,
    borderColor: ScrapbookColors.ink,
    borderRadius: 16,
    padding: 14,
    transform: [{ rotate: '-1.5deg' }],
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 4, height: 5 },
    shadowOpacity: 0.25,
    shadowRadius: 0,
    elevation: 4,
    position: 'relative',
  },
  tape: {
    position: 'absolute',
    top: -10,
    alignSelf: 'center',
    width: 56,
    height: 20,
    backgroundColor: 'rgba(70, 130, 200, 0.65)',
    borderRadius: 3,
    transform: [{ rotate: '-3deg' }],
    zIndex: 10,
  },
  photoContainer: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    overflow: 'hidden',
    backgroundColor: '#EFE6D5',
  },
  photoImg: {
    width: '100%',
    height: '100%',
  },
  photoFallback: {
    width: '100%',
    aspectRatio: 1.2,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    backgroundColor: ScrapbookColors.card,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  photoFallbackText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 16,
    color: ScrapbookColors.ink,
    opacity: 0.7,
  },
  captionContainer: {
    paddingTop: 14,
    paddingHorizontal: 4,
    paddingBottom: 6,
  },
  captionText: {
    fontFamily: ScrapbookFonts.caveat,
    fontSize: 29,
    color: ScrapbookColors.ink,
    lineHeight: 32,
  },
  restoSection: {
    marginTop: 18,
  },
  tagHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
    paddingLeft: 2,
  },
  tagText: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 11,
    color: ScrapbookColors.ink,
    opacity: 0.75,
    letterSpacing: 0.8,
  },
  pillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  locationPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFDF7',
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
    fontSize: 15,
    color: ScrapbookColors.ink,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ScrapbookColors.coral,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 5,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 0,
    elevation: 3,
  },
  ratingText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 14.5,
    color: '#FFF',
  },
  watermarkContainer: {
    marginTop: 18,
    alignItems: 'center',
    paddingTop: 8,
  },
  watermarkText: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 10.5,
    color: ScrapbookColors.ink,
    opacity: 0.6,
    letterSpacing: 0.5,
  },
});
