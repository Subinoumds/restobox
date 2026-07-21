import React from 'react';
import { View, Text, Image, StyleSheet, ViewStyle, TouchableOpacity } from 'react-native';
import { Colors, Fonts, FontSizes, BorderRadius, Spacing } from '../constants/Colors';
import { MaterialIcons } from '@expo/vector-icons';

export interface RankingRowProps {
  rank: number;
  userName?: string;
  restaurantName?: string;
  avatarUrl?: string | null;
  score: string | number;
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
  subtext,
  isCurrentUser,
  style,
  onPress,
}: RankingRowProps) {
  const isPodium = rank <= 3;
  const displayName = userName || restaurantName || 'Anonyme';
  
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
      {userName !== undefined && (
        <View style={styles.avatarContainer}>
          {avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarInitial}>{displayName.charAt(0).toUpperCase()}</Text>
            </View>
          )}
        </View>
      )}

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
    fontSize: FontSizes.titleLg.fontSize,
    color: Colors.onSurface,
  },
});
