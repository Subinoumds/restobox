import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { ScrapbookColors, ScrapbookFonts } from '../constants/Colors';

export interface CityStamp {
  city: string;
  count: number;
}

interface FoodiePassportProps {
  cityStamps: CityStamp[];
  totalVisits: number;
  totalDistinctRestos: number;
  avgRating: number;
  fiveStarCount: number;
  watchlistCount: number;
}

interface BadgeDef {
  id: string;
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  title: string;
  hint: string;
  unlocked: boolean;
  color: string;
}

export function FoodiePassport({
  cityStamps,
  totalVisits,
  totalDistinctRestos,
  avgRating,
  fiveStarCount,
  watchlistCount,
}: FoodiePassportProps) {
  const badges: BadgeDef[] = [
    {
      id: 'first',
      icon: 'restaurant',
      title: '1re bouchée',
      hint: '1 avis validé',
      unlocked: totalVisits >= 1,
      color: ScrapbookColors.coral,
    },
    {
      id: 'explorer',
      icon: 'explore',
      title: 'Globe-croqueur',
      hint: '3 villes explorées',
      unlocked: cityStamps.length >= 3,
      color: ScrapbookColors.cobalt,
    },
    {
      id: 'five-star',
      icon: 'star',
      title: 'Pépite 5★',
      hint: '1 note 5.0',
      unlocked: fiveStarCount >= 1,
      color: ScrapbookColors.sunflower,
    },
    {
      id: 'gourmet',
      icon: 'workspace-premium',
      title: 'Fin gourmet',
      hint: '10 restos testés',
      unlocked: totalDistinctRestos >= 10,
      color: ScrapbookColors.teal,
    },
    {
      id: 'watchlist',
      icon: 'bookmark',
      title: 'Curieux',
      hint: '5 restos à tester',
      unlocked: watchlistCount >= 5,
      color: ScrapbookColors.coral,
    },
    {
      id: 'critic',
      icon: 'gavel',
      title: 'Palais exigeant',
      hint: 'Moy. ≤ 3.8 (3+ avis)',
      unlocked: totalVisits >= 3 && avgRating > 0 && avgRating <= 3.8,
      color: ScrapbookColors.ink,
    },
  ];

  const stampRotations = ['-3deg', '2.5deg', '-2deg', '3deg', '-1.5deg'];
  const stampColors = [
    ScrapbookColors.coral,
    ScrapbookColors.cobalt,
    ScrapbookColors.teal,
    ScrapbookColors.ink,
  ];

  return (
    <View style={styles.wrapper}>
      {/* City Stamps */}
      <Text style={styles.sectionTitle}>Passeport · Tampons de villes</Text>
      {cityStamps.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.stampsRow}
        >
          {cityStamps.map((stamp, idx) => {
            const color = stampColors[idx % stampColors.length];
            const rot = stampRotations[idx % stampRotations.length];
            return (
              <View
                key={stamp.city}
                style={[
                  styles.stamp,
                  { borderColor: color, transform: [{ rotate: rot }] },
                ]}
              >
                <View style={[styles.stampInner, { borderColor: color }]}>
                  <Text style={[styles.stampCity, { color }]} numberOfLines={1}>
                    {stamp.city.toUpperCase()}
                  </Text>
                  <Text style={[styles.stampCount, { color }]}>
                    {stamp.count} {stamp.count > 1 ? 'RESTOS' : 'RESTO'}
                  </Text>
                </View>
              </View>
            );
          })}
        </ScrollView>
      ) : (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>
            Valide ton premier ticket pour tamponner ta première ville !
          </Text>
        </View>
      )}

      {/* Badges */}
      <Text style={[styles.sectionTitle, { marginTop: 18 }]}>Badges débloqués</Text>
      <View style={styles.badgesGrid}>
        {badges.map((badge) => (
          <View
            key={badge.id}
            style={[
              styles.badgeCard,
              !badge.unlocked && styles.badgeCardLocked,
            ]}
          >
            <View
              style={[
                styles.badgeIconCircle,
                { backgroundColor: badge.unlocked ? badge.color : ScrapbookColors.kraft },
              ]}
            >
              <MaterialIcons
                name={badge.unlocked ? badge.icon : 'lock'}
                size={18}
                color={badge.unlocked ? (badge.color === ScrapbookColors.sunflower ? ScrapbookColors.ink : '#FFF') : ScrapbookColors.ink}
              />
            </View>
            <Text style={styles.badgeTitle} numberOfLines={1}>{badge.title}</Text>
            <Text style={styles.badgeHint} numberOfLines={1}>{badge.hint}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginTop: 18,
    marginBottom: 6,
  },
  sectionTitle: {
    fontFamily: ScrapbookFonts.caveat,
    fontSize: 22,
    color: ScrapbookColors.ink,
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  stampsRow: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    gap: 12,
  },
  stamp: {
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2,
    borderRadius: 12,
    padding: 4,
    minWidth: 112,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 0,
    elevation: 2,
  },
  stampInner: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  stampCity: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 11,
    letterSpacing: 0.8,
    maxWidth: 110,
  },
  stampCount: {
    fontFamily: ScrapbookFonts.mono,
    fontSize: 9.5,
    marginTop: 3,
    opacity: 0.85,
  },
  emptyCard: {
    marginHorizontal: 20,
    backgroundColor: ScrapbookColors.card,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    padding: 14,
  },
  emptyText: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 13,
    color: ScrapbookColors.ink,
    opacity: 0.7,
    textAlign: 'center',
  },
  badgesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    rowGap: 12,
  },
  badgeCard: {
    width: '31.2%',
    backgroundColor: ScrapbookColors.card,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 2.5, height: 2.5 },
    shadowOpacity: 0.8,
    shadowRadius: 0,
    elevation: 3,
  },
  badgeCardLocked: {
    opacity: 0.55,
    shadowOpacity: 0.2,
  },
  badgeIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: ScrapbookColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 7,
  },
  badgeTitle: {
    fontFamily: ScrapbookFonts.bricolage,
    fontSize: 11.5,
    color: ScrapbookColors.ink,
    textAlign: 'center',
  },
  badgeHint: {
    fontFamily: ScrapbookFonts.workSans,
    fontSize: 9.5,
    color: ScrapbookColors.ink,
    opacity: 0.65,
    textAlign: 'center',
    marginTop: 2,
  },
});
