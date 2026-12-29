import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { MaterialIcons } from '@expo/vector-icons';
import { ScrapbookColors, ScrapbookFonts } from '../constants/Colors';

export interface TopFourItem {
  id: string;
  name: string;
  city?: string | null;
  rating: number;
  photoUrl?: string | null;
}

export interface TopFourStoryCardProps {
  pseudo: string;
  mainCity?: string | null;
  items: TopFourItem[];
}

export const TopFourStoryCard = React.forwardRef<React.ComponentRef<typeof View>, TopFourStoryCardProps>(
  ({ pseudo, mainCity, items }, ref) => {
    const rotations = ['-2deg', '1.8deg', '1.5deg', '-1.8deg'];

    return (
      <View ref={ref} collapsable={false} style={styles.canvas}>
        {/* Top Tag */}
        <View style={styles.topTag}>
          <MaterialIcons name="verified" size={14} color={ScrapbookColors.teal} />
          <Text style={styles.topTagText}>100 % VÉRIFIÉ PAR TICKET</Text>
        </View>

        {/* Title */}
        <Text style={styles.heading}>Mon Top {items.length}</Text>
        <Text style={styles.subheading}>
          @{pseudo}{mainCity ? ` · ${mainCity}` : ''}
        </Text>

        {/* 2x2 Polaroid Grid */}
        <View style={styles.grid}>
          {items.slice(0, 4).map((item, idx) => (
            <View
              key={item.id}
              style={[
                styles.polaroid,
                { transform: [{ rotate: rotations[idx % rotations.length] }] },
              ]}
            >
              <View style={styles.rankBadge}>
                <Text style={styles.rankText}>#{idx + 1}</Text>
              </View>
              {item.photoUrl ? (
                <Image source={{ uri: item.photoUrl }} style={styles.photo} contentFit="cover" />
              ) : (
                <View style={[styles.photo, styles.photoFallback]}>
                  <MaterialIcons name="restaurant" size={28} color={ScrapbookColors.ink} style={{ opacity: 0.4 }} />
                </View>
              )}
              <Text style={styles.restoName} numberOfLines={1}>{item.name}</Text>
              <View style={styles.cardBottom}>
                <Text style={styles.cityText} numberOfLines={1}>{item.city || ''}</Text>
                <View style={styles.ratingPill}>
                  <Text style={styles.ratingText}>★ {Number(item.rating).toFixed(1)}</Text>
                </View>
              </View>
            </View>
          ))}
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.brand}>Miamboxd</Text>
          <Text style={styles.tagline}>Le Letterboxd des restos</Text>
        </View>
      </View>
    );
  }
);

TopFourStoryCard.displayName = 'TopFourStoryCard';

const styles = StyleSheet.create({
  canvas: {
    width: 380,
    backgroundColor: ScrapbookColors.kraft,
    padding: 24,
    paddingTop: 32,
    paddingBottom: 28,
    alignItems: 'center',
    borderWidth: 3,
    borderColor: ScrapbookColors.ink,
  },
  topTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 1.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginBottom: 12,
  },
  topTagText: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 10,
    color: ScrapbookColors.ink,
    letterSpacing: 0.8,
  },
  heading: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 32,
    color: ScrapbookColors.ink,
    letterSpacing: -0.8,
  },
  subheading: {
    fontFamily: ScrapbookFonts.caveat,
    fontSize: 22,
    color: ScrapbookColors.coral,
    marginBottom: 20,
  },
  grid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 16,
  },
  polaroid: {
    width: '47.5%',
    backgroundColor: ScrapbookColors.card,
    padding: 7,
    paddingBottom: 10,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.9,
    shadowRadius: 0,
  },
  rankBadge: {
    position: 'absolute',
    top: -9,
    left: -7,
    zIndex: 2,
    backgroundColor: ScrapbookColors.coral,
    borderWidth: 1.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 99,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  rankText: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 10,
    color: '#FFF',
  },
  photo: {
    width: '100%',
    height: 112,
    borderRadius: 2,
    backgroundColor: ScrapbookColors.kraftDark,
  },
  photoFallback: {
    backgroundColor: ScrapbookColors.kraft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restoName: {
    fontFamily: ScrapbookFonts.bricolage,
    fontSize: 13,
    color: ScrapbookColors.ink,
    marginTop: 7,
  },
  cardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    gap: 4,
  },
  cityText: {
    flex: 1,
    fontFamily: ScrapbookFonts.workSans,
    fontSize: 10,
    color: ScrapbookColors.ink,
    opacity: 0.65,
  },
  ratingPill: {
    backgroundColor: ScrapbookColors.sunflower,
    borderWidth: 1,
    borderColor: ScrapbookColors.ink,
    borderRadius: 99,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  ratingText: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 9.5,
    color: ScrapbookColors.ink,
  },
  footer: {
    marginTop: 22,
    alignItems: 'center',
  },
  brand: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 20,
    color: ScrapbookColors.ink,
    letterSpacing: -0.5,
  },
  tagline: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 11,
    color: ScrapbookColors.ink,
    opacity: 0.65,
  },
});
