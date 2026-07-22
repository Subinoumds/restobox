import React from 'react';
import { View, Text, StyleSheet, FlatList, Image, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrapbookColors, ScrapbookFonts } from '../constants/Colors';
import { MaterialIcons } from '@expo/vector-icons';
import { Stack, router } from 'expo-router';

// Mock data
const WINNERS = [
  { id: '1', month: 'Juillet 2026', scope: 'Paris', pseudo: 'Marc D.', avatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAwwOF8efLj_22yRoJhAEe0px6cN94QdGOiJny4bvuBVSPhHeJiyD6mz5GGpRrx7zlpP29s-wUKpI7fSxkLqq8uz1QbSXwd5Yq21HK_NAQ5Cjbnt1VwGJ78vs56p8yxDgKEGCXE2MHZvIhfd0Pk6px_7kgNilH_cfvErY_byxDRb5zSDvymjEPqpCEUvjiW2a0Og9iskKnKJ0YcXgM3r8Lhen0d9cNfyBRtygHONYKVTleBmW5Z95uvEAKAE1514YXok7tla5L9U-C-', score: 18, reward: 'Menu Dégustation chez Septime' },
  { id: '2', month: 'Juin 2026', scope: 'National', pseudo: 'Sophie M.', avatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuA3hY3inN7dL7i3HH1SZZ_c_nMPkFw20Fu9LNR200BtBQzn5dl3EBKg0RdmNEioe2pUkWmnvwdxqpvN8BswyXMSvaNxIullNxcCUncPovwFyGsRTR-H9K95yU9u07Ab6JTpH96wo-RRqNhP2X1SpmzJcw1qy_YzBgFSd05BCz9wltBYcU8BdvBXTX4KlV-x63Dwk9WndKxaachzcZK5-8EWTIuI1aOz4b5u_2ycCgaLvVOkC435ZpkaBXiXy4G9MS1VcNsPemGVw07M', score: 32, reward: 'Repas offert à L\'Ambroisie' },
];

export default function HallOfFameScreen() {
  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Topbar */}
      <View style={styles.topbar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.8}>
          <MaterialIcons name="arrow-back" size={20} color={ScrapbookColors.ink} />
        </TouchableOpacity>
        <Text style={styles.wordmark}>Hall of Fame</Text>
        <View style={{ width: 36 }} />
      </View>

      <FlatList
        data={WINNERS}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={() => (
          <View style={styles.header}>
            <View style={styles.trophyBadge}>
              <MaterialIcons name="emoji-events" size={44} color={ScrapbookColors.sunflower} />
            </View>
            <Text style={styles.title}>Les Champions</Text>
            <Text style={styles.subtitle}>Les plus grands explorateurs culinaires de la communauté, mois par mois.</Text>
          </View>
        )}
        renderItem={({ item, index }) => (
          <View style={[styles.card, index % 2 === 0 ? { transform: [{ rotate: '-1deg' }] } : { transform: [{ rotate: '1deg' }] }]}>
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
              <MaterialIcons name="card-giftcard" size={18} color={ScrapbookColors.coral} />
              <Text style={styles.rewardText}>A remporté : {item.reward}</Text>
            </View>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ScrapbookColors.kraft,
  },
  topbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 8,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmark: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 22,
    color: ScrapbookColors.ink,
    textAlign: 'center',
  },
  header: {
    alignItems: 'center',
    marginVertical: 16,
  },
  trophyBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 3,
    borderColor: ScrapbookColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 0,
    elevation: 4,
    marginBottom: 10,
  },
  title: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 28,
    color: ScrapbookColors.ink,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: ScrapbookFonts.caveat,
    fontSize: 19,
    color: ScrapbookColors.ink,
    textAlign: 'center',
    marginTop: 4,
    paddingHorizontal: 20,
  },
  listContainer: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: ScrapbookColors.card,
    borderRadius: 18,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    padding: 16,
    marginBottom: 14,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 0,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  monthText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 16,
    color: ScrapbookColors.ink,
  },
  scopeBadge: {
    backgroundColor: ScrapbookColors.sunflower,
    borderWidth: 1.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  scopeText: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 10.5,
    color: ScrapbookColors.ink,
  },
  winnerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
  },
  winnerDetails: {
    flex: 1,
  },
  pseudo: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 17,
    color: ScrapbookColors.ink,
  },
  scoreText: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 12,
    color: ScrapbookColors.ink,
    opacity: 0.7,
    marginTop: 2,
  },
  rewardBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFF',
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    borderRadius: 12,
    padding: 10,
  },
  rewardText: {
    fontFamily: ScrapbookFonts.workSansBold,
    fontSize: 12.5,
    color: ScrapbookColors.ink,
    flex: 1,
  },
});
