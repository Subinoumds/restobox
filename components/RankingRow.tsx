import React from 'react';
import { View, Text, Image, StyleSheet, ViewStyle, TouchableOpacity } from 'react-native';
import { Colors, Fonts, FontSizes, BorderRadius, Spacing, Shadows } from '../constants/Colors';
import { MaterialIcons } from '@expo/vector-icons';

export interface RankingRowProps {
  rank: number;
  userName?: string;
  restaurantName?: string;
  avatarUrl?: string | null;
  score: string | number;
  reviewCount?: number;
  subtext?: string;
  isCurrentUser?: boolean;
  style?: ViewStyle;
  onPress?: () => void;
}

export function RankingRow({
  rank,
  userName,
  restaurantName,
  avatarUrl,
  score,
  reviewCount,
  subtext,
  isCurrentUser,
  style,
  onPress,
}: RankingRowProps) {
  const isPodium = rank <= 3;
  const displayName = userName || restaurantName || 'Anonyme';
  const isRestaurantPodium = isPodium && restaurantName !== undefined;

  if (isRestaurantPodium) {
    // Top 3 Restaurant Card UI
    return (
      <TouchableOpacity 
        style={[styles.podiumCard, style]}
        activeOpacity={onPress ? 0.8 : 1}
        onPress={onPress}
      >
        <View style={[styles.podiumRankBar, (styles as any)[`podiumBarRank${rank}`]]}>
          <Text style={styles.podiumRankText}>{rank}</Text>
          {rank === 1 && <MaterialIcons name="emoji-events" size={16} color="#FFF" style={{marginTop: 4}} />}
        </View>
        
        <View style={styles.podiumContent}>
          <View style={styles.podiumTop}>
            {avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={styles.podiumImage} />
            ) : (
              <View style={styles.podiumImagePlaceholder}>
                <MaterialIcons name="restaurant" size={24} color={Colors.onSurfaceVariant} />
              </View>
            )}
            <View style={styles.podiumTopInfo}>
               <Text style={styles.podiumRestaurantName} numberOfLines={1}>{restaurantName}</Text>
               <View style={styles.podiumLocationRow}>
                 <MaterialIcons name="location-on" size={12} color={Colors.onSurfaceVariant} />
                 <Text style={styles.podiumLocationText}>{subtext} • $$$$</Text> 
               </View>
            </View>
          </View>
          
          <View style={styles.podiumBottom}>
             <View style={styles.podiumBottomCol}>
               <View style={styles.podiumScoreRow}>
                 <Text style={styles.podiumScoreValue}>{score}</Text>
                 <MaterialIcons name="star" size={16} color={Colors.star} style={{marginLeft: 4, marginTop: 2}} />
               </View>
               <Text style={styles.podiumBottomLabel}>Note Globale</Text>
             </View>
             <View style={styles.podiumDivider} />
             <View style={styles.podiumBottomCol}>
               <Text style={styles.podiumReviewCountValue}>{reviewCount || 0}</Text>
               <Text style={styles.podiumBottomLabel}>Avis vérifiés</Text>
             </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  // Regular List Row UI (Users or Non-Podium Restaurants)
  return (
    <TouchableOpacity 
      style={[
        styles.container, 
        isPodium && styles.podiumContainer,
        isCurrentUser && styles.currentUserContainer,
        style
      ]}
      activeOpacity={onPress ? 0.7 : 1}
      onPress={onPress}
    >
      {/* Rank Indicator */}
      <View style={styles.rankContainer}>
        {isPodium ? (
          <View style={[styles.rankBadge, (styles as any)[`rank${rank}`]]}>
            <Text style={[styles.rankText, { color: rank === 1 ? '#B8860B' : rank === 2 ? '#71706E' : '#A0522D' }]}>
              {rank}
            </Text>
          </View>
        ) : (
          <Text style={styles.regularRankText}>{rank}</Text>
        )}
      </View>

      {/* Avatar or Placeholder */}
      <View style={styles.avatarContainer}>
        {avatarUrl ? (
          <Image source={{ uri: avatarUrl }} style={styles.avatar} />
        ) : (
          <View style={styles.avatarPlaceholder}>
            {restaurantName ? (
              <MaterialIcons name="restaurant" size={20} color={Colors.onSurfaceVariant} />
            ) : (
              <Text style={styles.avatarInitial}>{displayName.charAt(0).toUpperCase()}</Text>
            )}
          </View>
        )}
      </View>

      {/* Main Info */}
      <View style={styles.infoContainer}>
        <Text style={[styles.nameText, isCurrentUser && styles.currentUserName]} numberOfLines={1}>
          {displayName}
        </Text>
        {subtext && (
          <Text style={styles.subtext} numberOfLines={1}>{subtext}</Text>
        )}
      </View>

      {/* Score */}
      <View style={styles.scoreContainer}>
        <Text style={styles.scoreText}>{score}</Text>
        {restaurantName !== undefined && (
          <MaterialIcons name="star" size={14} color={Colors.star} style={{ marginLeft: 4 }} />
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.surfaceContainerLowest,
    borderBottomWidth: 1,
    borderBottomColor: Colors.surfaceContainer,
  },
  podiumContainer: {
    backgroundColor: '#FAFAFA',
  },
  currentUserContainer: {
    backgroundColor: Colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: Colors.primary + '20',
    borderRadius: BorderRadius.md,
  },
  rankContainer: {
    width: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankBadge: {
    width: 28,
    height: 28,
    borderRadius: BorderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  rank1: { backgroundColor: '#FFD700' + '20', borderColor: '#FFD700' },
  rank2: { backgroundColor: '#C0C0C0' + '20', borderColor: '#C0C0C0' },
  rank3: { backgroundColor: '#CD7F32' + '20', borderColor: '#CD7F32' },
  rankText: {
    fontFamily: Fonts.bodyBold,
    fontSize: FontSizes.bodyMd.fontSize,
  },
  regularRankText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.bodyMd.fontSize,
    color: Colors.onSurfaceVariant,
  },
  avatarContainer: {
    marginHorizontal: Spacing.sm,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surfaceContainerHigh,
  },
  avatarPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surfaceContainerHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    color: Colors.primary,
    fontFamily: Fonts.bodyBold,
    fontSize: 16,
  },
  infoContainer: {
    flex: 1,
    paddingHorizontal: Spacing.xs,
  },
  nameText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.bodyLg.fontSize,
    color: Colors.onSurface,
  },
  currentUserName: {
    color: Colors.primary,
  },
  subtext: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.labelMd.fontSize,
    color: Colors.onSurfaceVariant,
    marginTop: 2,
  },
  scoreContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    minWidth: 40,
  },
  scoreText: {
    fontFamily: Fonts.heading,
    fontSize: 18,
    color: Colors.onSurface,
  },
  podiumCard: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceContainerLowest,
    marginHorizontal: Spacing.md,
    marginBottom: Spacing.md,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    ...Shadows.card,
  },
  podiumRankBar: {
    width: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
  },
  podiumBarRank1: { backgroundColor: '#F4B400' },
  podiumBarRank2: { backgroundColor: '#C0C0C0' },
  podiumBarRank3: { backgroundColor: '#B87333' },
  podiumRankText: {
    fontFamily: Fonts.heading,
    fontSize: 28,
    color: '#FFFFFF',
  },
  podiumContent: {
    flex: 1,
    padding: Spacing.sm,
    paddingLeft: Spacing.md,
  },
  podiumTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  podiumImage: {
    width: 64,
    height: 64,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surfaceContainerHigh,
  },
  podiumImagePlaceholder: {
    width: 64,
    height: 64,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surfaceContainerHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  podiumTopInfo: {
    flex: 1,
    marginLeft: Spacing.sm,
  },
  podiumRestaurantName: {
    fontFamily: Fonts.heading,
    fontSize: FontSizes.titleLg.fontSize,
    color: Colors.onSurface,
    marginBottom: 4,
  },
  podiumLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  podiumLocationText: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.bodyMd.fontSize,
    color: Colors.onSurfaceVariant,
    marginLeft: 4,
  },
  podiumBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.xs,
  },
  podiumBottomCol: {
    flex: 1,
  },
  podiumScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  podiumScoreValue: {
    fontFamily: Fonts.heading,
    fontSize: 22,
    color: Colors.star,
  },
  podiumReviewCountValue: {
    fontFamily: Fonts.heading,
    fontSize: 22,
    color: Colors.onSurface,
  },
  podiumBottomLabel: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.labelMd.fontSize,
    color: Colors.onSurfaceVariant,
    marginTop: 2,
  },
  podiumDivider: {
    width: 1,
    height: '80%',
    backgroundColor: Colors.outlineVariant,
    marginHorizontal: Spacing.md,
  },
});
