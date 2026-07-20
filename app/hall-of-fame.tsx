import React from 'react';
import { View, Text, StyleSheet, FlatList, Image } from 'react-native';
import { Colors, Fonts, FontSizes, BorderRadius, Spacing, Shadows } from '../constants/Colors';
import { MaterialIcons } from '@expo/vector-icons';

// Mock data
const WINNERS = [
  { id: '1', month: 'Juillet 2026', scope: 'Paris', pseudo: 'Marc D.', avatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAwwOF8efLj_22yRoJhAEe0px6cN94QdGOiJny4bvuBVSPhHeJiyD6mz5GGpRrx7zlpP29s-wUKpI7fSxkLqq8uz1QbSXwd5Yq21HK_NAQ5Cjbnt1VwGJ78vs56p8yxDgKEGCXE2MHZvIhfd0Pk6px_7kgNilH_cfvErY_byxDRb5zSDvymjEPqpCEUvjiW2a0Og9iskKnKJ0YcXgM3r8Lhen0d9cNfyBRtygHONYKVTleBmW5Z95uvEAKAE1514YXok7tla5L9U-C-', score: 18, reward: 'Menu Dégustation chez Septime' },
  { id: '2', month: 'Juin 2026', scope: 'National', pseudo: 'Sophie M.', avatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuA3hY3inN7dL7i3HH1SZZ_c_nMPkFw20Fu9LNR200BtBQzn5dl3EBKg0RdmNEioe2pUkWmnvwdxqpvN8BswyXMSvaNxIullNxcCUncPovwFyGsRTR-H9K95yU9u07Ab6JTpH96wo-RRqNhP2X1SpmzJcw1qy_YzBgFSd05BCz9wltBYcU8BdvBXTX4KlV-x63Dwk9WndKxaachzcZK5-8EWTIuI1aOz4b5u_2ycCgaLvVOkC435ZpkaBXiXy4G9MS1VcNsPemGVw07M', score: 32, reward: 'Repas offert à L\'Ambroisie' },
];

export default function HallOfFameScreen() {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <MaterialIcons name="emoji-events" size={48} color="#FFD700" style={styles.trophy} />
        <Text style={styles.title}>Les Champions</Text>
        <Text style={styles.subtitle}>Les plus grands explorateurs culinaires de la communauté, mois par mois.</Text>
      </View>

      <FlatList
        data={WINNERS}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContainer}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.monthText}>{item.month}</Text>
              <View style={styles.scopeBadge}>
                <Text style={styles.scopeText}>{item.scope}</Text>
              </View>
            </View>

            <View style={styles.winnerInfo}>
              <Image source={{ uri: item.avatar }} style={styles.avatar} />
              <View style={styles.winnerDetails}>
                <Text style={styles.pseudo}>{item.pseudo}</Text>
                <Text style={styles.scoreText}>{item.score} restos uniques validés</Text>
              </View>
            </View>

            <View style={styles.rewardBox}>
              <MaterialIcons name="card-giftcard" size={20} color={Colors.primary} />
              <Text style={styles.rewardText}>A remporté : {item.reward}</Text>
            </View>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.surfaceCream,
  },
  header: {
    alignItems: 'center',
    padding: Spacing.xl,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  trophy: {
    marginBottom: Spacing.sm,
    textShadowColor: 'rgba(255, 215, 0, 0.4)',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 8,
  },
  title: {
    fontFamily: Fonts.heading,
    fontSize: FontSizes.headlineLg.fontSize,
    color: Colors.onSurface,
    marginBottom: Spacing.xs,
  },
  subtitle: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.bodyLg.fontSize,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
  },
  listContainer: {
    padding: Spacing.containerMargin,
    gap: Spacing.md,
  },
  card: {
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: '#FFD700' + '40', // Golden border hint
    ...Shadows.elevated,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  monthText: {
    fontFamily: Fonts.heading,
    fontSize: FontSizes.titleLg.fontSize,
    color: Colors.onSurface,
  },
  scopeBadge: {
    backgroundColor: Colors.primaryContainer,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  scopeText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.labelMd.fontSize,
    color: Colors.onPrimaryContainer,
    textTransform: 'uppercase',
  },
  winnerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: BorderRadius.full,
    borderWidth: 2,
    borderColor: '#FFD700',
  },
  winnerDetails: {
    marginLeft: Spacing.md,
  },
  pseudo: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.headlineMd.fontSize,
    color: Colors.onSurface,
  },
  scoreText: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.bodyMd.fontSize,
    color: Colors.onSurfaceVariant,
  },
  rewardBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFD700' + '15',
    padding: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  rewardText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.bodyMd.fontSize,
    color: Colors.onSurface,
    marginLeft: Spacing.xs,
  },
});
