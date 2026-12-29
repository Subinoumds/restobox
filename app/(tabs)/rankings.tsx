import { MaterialIcons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrapbookColors, ScrapbookFonts } from '../../constants/Colors';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';

type RankingTab = 'restos' | 'mangeurs';
type ScopeTab = 'city' | 'national';

export default function RankingsScreen() {
  const { profile } = useAuth();
  const router = useRouter();
  const [activeRankingTab, setActiveRankingTab] = useState<RankingTab>('restos');
  const [activeScopeTab, setActiveScopeTab] = useState<ScopeTab>('city');
  const [currentCity, setCurrentCity] = useState<string>(profile?.main_city || 'Paris');

  // Detect city from location or profile
  useEffect(() => {
    (async () => {
      if (profile?.main_city) {
        setCurrentCity(profile.main_city);
        return;
      }
      try {
        let { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          let location = await Location.getCurrentPositionAsync({});
          let geocode = await Location.reverseGeocodeAsync({
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
          });
          if (geocode?.[0]?.city) {
            setCurrentCity(geocode[0].city);
          }
        }
      } catch (e) {
        console.error('Ranking location error:', e);
      }
    })();
  }, [profile?.main_city]);

  // Query: Restos Rankings (Monthly with all-time fallback)
  const { data: restosRanking, isLoading: loadingRestos, refetch: refetchRestos } = useQuery({
    queryKey: ['rankings', 'restos', activeScopeTab, currentCity],
    queryFn: async () => {
      const currentMonth = new Date().toISOString().substring(0, 7);
      if (activeScopeTab === 'city') {
        // Try monthly ranking first
        const { data: monthlyData } = await supabase
          .from('v_monthly_restaurant_rankings')
          .select('*')
          .eq('month', currentMonth)
          .eq('city', currentCity)
          .order('city_rank', { ascending: true });
        
        if (monthlyData && monthlyData.length >= 3) {
          return monthlyData;
        }
        // Fallback to all-time if not enough reviews this month
        const { data, error } = await supabase
          .from('v_restaurant_rankings')
          .select('*')
          .eq('city', currentCity)
          .order('city_rank', { ascending: true });
        if (error) throw error;
        return data;
      } else {
        // National monthly with fallback
        const { data: monthlyData } = await supabase
          .from('v_monthly_restaurant_rankings')
          .select('*')
          .eq('month', currentMonth)
          .order('national_rank', { ascending: true })
          .limit(50);
        
        if (monthlyData && monthlyData.length >= 3) {
          return monthlyData;
        }
        // Fallback to all-time
        const { data, error } = await supabase
          .from('v_restaurant_rankings')
          .select('*')
          .order('city_rank', { ascending: true })
          .limit(50);
        if (error) throw error;
        return data;
      }
    },
    enabled: activeRankingTab === 'restos',
  });

  // Query: Mangeurs Rankings (Monthly for both City and National)
  const { data: mangeursRanking, isLoading: loadingMangeurs, refetch: refetchMangeurs } = useQuery({
    queryKey: ['rankings', 'mangeurs', activeScopeTab, currentCity],
    queryFn: async () => {
      const currentMonth = new Date().toISOString().substring(0, 7);
      if (activeScopeTab === 'city') {
        const { data, error } = await supabase
          .from('v_monthly_rankings')
          .select('*')
          .eq('month', currentMonth)
          .eq('city', currentCity)
          .order('city_rank', { ascending: true });
        if (error) throw error;
        return data;
      } else {
        // National monthly competition
        const { data, error } = await supabase
          .from('v_monthly_rankings')
          .select('*')
          .eq('month', currentMonth)
          .order('national_rank', { ascending: true })
          .limit(50);
        if (error) throw error;
        return data;
      }
    },
    enabled: activeRankingTab === 'mangeurs',
  });

  const isLoading = activeRankingTab === 'restos' ? loadingRestos : loadingMangeurs;
  const refetch = activeRankingTab === 'restos' ? refetchRestos : refetchMangeurs;
  const currentData = activeRankingTab === 'restos' ? restosRanking : mangeursRanking;
  const isEmpty = !isLoading && (!currentData || currentData.length === 0);

  // Helper for rendering top podium item
  const renderPodiumStep = (item: any, rank: number, photoHeight: number) => {
    if (!item) return <View style={styles.step} />;

    const name = activeRankingTab === 'restos' ? (item.name || 'Restaurant') : (item.pseudo || 'Mangeur');
    const photoUrl = activeRankingTab === 'restos' ? item.photo_url : item.avatar_url;

    let medalBg = '#FFD700'; // Gold
    let medalBorder = '#B8860B';
    let medalTextColor = '#2E1E00';
    let label = '🥇 #1';

    if (rank === 1) {
      medalBg = '#FFD700';
      medalBorder = '#B8860B';
      medalTextColor = '#2E1E00';
      label = '🥇 #1';
    } else if (rank === 2) {
      medalBg = '#D1D5DB';
      medalBorder = '#8A95A5';
      medalTextColor = '#1F2937';
      label = '🥈 #2';
    } else if (rank === 3) {
      medalBg = '#E09F67';
      medalBorder = '#B86B35';
      medalTextColor = '#3B1800';
      label = '🥉 #3';
    }

    const handlePress = () => {
      if (activeRankingTab === 'restos' && item.google_place_id) {
        router.push(`/restaurant/${item.google_place_id}`);
      } else if (activeRankingTab === 'mangeurs' && item.user_id) {
        router.push(`/user/${item.user_id}`);
      }
    };

    return (
      <TouchableOpacity style={styles.step} activeOpacity={0.8} onPress={handlePress}>
        <View style={[styles.stepPhoto, { height: photoHeight, borderColor: medalBorder, borderWidth: 3 }]}>
          {photoUrl ? (
            <Image source={{ uri: photoUrl }} style={styles.stepPhotoImg} contentFit="cover" />
          ) : (
            <View style={[styles.stepPhotoFallback, { backgroundColor: medalBg }]}>
              <Text style={[styles.stepPhotoFallbackText, { color: medalTextColor }]}>{name.charAt(0).toUpperCase()}</Text>
            </View>
          )}
        </View>
        <View style={[styles.stepBase, { borderColor: medalBorder, borderWidth: 3 }]}>
          <View style={[styles.medalBadge, { backgroundColor: medalBg, borderColor: medalBorder }]}>
            <Text style={[styles.medalBadgeText, { color: medalTextColor }]}>{label}</Text>
          </View>
          <Text style={styles.stepName} numberOfLines={2}>{name}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.device}>
      {/* Topbar */}
      <View style={styles.topbar}>
        <Text style={styles.wordmark}>Classement Mensuel</Text>
      </View>

      {/* Segment: Restos / Mangeurs */}
      <View style={styles.segment}>
        <TouchableOpacity
          style={[styles.segBtn, activeRankingTab === 'restos' && styles.segBtnActive]}
          onPress={() => setActiveRankingTab('restos')}
          activeOpacity={0.8}
        >
          <MaterialIcons
            name="restaurant"
            size={16}
            color={activeRankingTab === 'restos' ? '#FFF' : ScrapbookColors.ink}
          />
          <Text style={[styles.segBtnText, activeRankingTab === 'restos' && styles.segBtnTextActive]}>Restos du mois</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segBtn, activeRankingTab === 'mangeurs' && styles.segBtnActive]}
          onPress={() => setActiveRankingTab('mangeurs')}
          activeOpacity={0.8}
        >
          <MaterialIcons
            name="group"
            size={16}
            color={activeRankingTab === 'mangeurs' ? '#FFF' : ScrapbookColors.ink}
          />
          <Text style={[styles.segBtnText, activeRankingTab === 'mangeurs' && styles.segBtnTextActive]}>Plus gros mangeurs</Text>
        </TouchableOpacity>
      </View>

      {/* Chips row: Scope Local / National */}
      <View style={styles.chipsrow}>
        <TouchableOpacity
          style={[styles.locchip, activeScopeTab === 'city' && styles.locchipActive]}
          onPress={() => setActiveScopeTab('city')}
          activeOpacity={0.8}
        >
          <MaterialIcons name="location-city" size={14} color={ScrapbookColors.ink} />
          <Text style={styles.locchipText}>{currentCity}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.locchip, activeScopeTab === 'national' && styles.locchipActive]}
          onPress={() => setActiveScopeTab('national')}
          activeOpacity={0.8}
        >
          <MaterialIcons name="public" size={14} color={ScrapbookColors.ink} />
          <Text style={styles.locchipText}>National</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isLoading} onRefresh={() => { refetch(); }} tintColor={ScrapbookColors.ink} />}
      >
        {isLoading ? (
          <ActivityIndicator size="large" color={ScrapbookColors.ink} style={{ marginTop: 40 }} />
        ) : isEmpty ? (
          <View style={styles.empty}>
            <MaterialIcons
              name={activeRankingTab === 'restos' ? 'restaurant' : 'group'}
              size={44}
              color={ScrapbookColors.ink}
              style={{ opacity: 0.6 }}
            />
            <Text style={styles.emptyTitle}>
              {activeRankingTab === 'restos' ? 'Aucun resto classé' : 'Pas de mangeurs pour le moment'}
            </Text>
            <Text style={styles.emptySub}>
              {activeRankingTab === 'restos'
                ? activeScopeTab === 'city'
                  ? `Pas encore assez d'avis validés ce mois-ci à ${currentCity}.\nSoyez le premier à valider un repas !`
                  : 'Le classement national du mois est encore vide.\nSoyez le premier à noter vos restaurants favoris !'
                : activeScopeTab === 'city'
                  ? `Aucune donnée disponible à ${currentCity}.\nSois la première à valider une visite ici !`
                  : 'Le classement national du mois est encore vide.\nSoyez le premier à partager vos découvertes !'}
            </Text>
          </View>
        ) : (
          <>
            {/* Monthly Reset Info Banner */}
            <View style={styles.resetBanner}>
              <MaterialIcons name="autorenew" size={18} color={ScrapbookColors.coral} />
              <Text style={styles.resetBannerText}>
                {activeRankingTab === 'restos' ? (
                  <>
                    <Text style={styles.resetBannerBold}>Top Restos du Mois :</Text> Classement calculé sur les notes et visites certifiées reçues ce mois-ci ! Chaque nouveau mois remet les compteurs à zéro.
                  </>
                ) : (
                  <>
                    <Text style={styles.resetBannerBold}>Remise à zéro le 1er de chaque mois !</Text> Vos visites passées sont conservées dans votre profil. Chaque nouveau mois, retourner dans un resto déjà fait vous rapporte +1 point !
                  </>
                )}
              </Text>
            </View>

            {/* Voucher for Mangeurs + National */}
            {activeRankingTab === 'mangeurs' && activeScopeTab === 'national' && (
              <View style={styles.voucher}>
                <Text style={styles.voucherLabel}>Billet gagnant · {new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</Text>
                <Text style={styles.voucherTitle}>
                  {currentData && currentData.length > 0
                    ? `${currentData[0]?.pseudo || 'Le #1'} : ${currentData[0]?.total_distinct_restaurants || 0} restos ce mois-ci`
                    : '100 € de bons repas chaque mois !'}
                </Text>
                <Text style={styles.voucherSub}>Remporte un repas offert</Text>
                <View style={styles.voucherTag}>
                  <Text style={styles.voucherTagText}>N° 000214</Text>
                  <Text style={styles.voucherTagText}>Valable 30 jours</Text>
                </View>
              </View>
            )}

            {/* Section label */}
            <Text style={styles.sectionLabel}>
              {activeRankingTab === 'restos'
                ? `Top restos : ${activeScopeTab === 'city' ? currentCity : 'National'}`
                : `Plus gros mangeurs : ${activeScopeTab === 'city' ? currentCity : 'National'}`}
            </Text>

            {/* Podium for Top 3 */}
            {currentData && currentData.length > 0 && (
              <View style={styles.podium}>
                {renderPodiumStep(currentData[1], 2, 60)}
                {renderPodiumStep(currentData[0], 1, 82)}
                {renderPodiumStep(currentData[2], 3, 46)}
              </View>
            )}

            {/* Remaining Rankings List (#4+) */}
            {currentData && currentData.length > 3 && (
              <View style={styles.listSection}>
                {currentData.slice(3).map((item: any, idx: number) => {
                  const rank = idx + 4;
                  const name = activeRankingTab === 'restos' ? item.name : item.pseudo;
                  const photoUrl = activeRankingTab === 'restos' ? item.photo_url : item.avatar_url;
                  const score = activeRankingTab === 'restos'
                    ? Number(item.avg_rating).toFixed(1)
                    : (activeScopeTab === 'national' ? item.total_distinct_restaurants : item.distinct_restaurants);

                  const handlePress = () => {
                    if (activeRankingTab === 'restos' && item.google_place_id) {
                      router.push(`/restaurant/${item.google_place_id}`);
                    } else if (activeRankingTab === 'mangeurs' && item.user_id) {
                      router.push(`/user/${item.user_id}`);
                    }
                  };

                  return (
                    <TouchableOpacity
                      key={item.id || item.user_id || idx}
                      style={styles.leadRow}
                      onPress={handlePress}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.leadRank}>{rank}</Text>
                      <View style={styles.leadAvatar}>
                        {photoUrl ? (
                          <Image source={{ uri: photoUrl }} style={styles.leadAvatarImg} contentFit="cover" />
                        ) : (
                          <Text style={styles.leadAvatarInitial}>{(name || '?').charAt(0).toUpperCase()}</Text>
                        )}
                      </View>
                      <Text style={styles.leadName} numberOfLines={1}>{name}</Text>
                      <View style={styles.leadCount}>
                        <Text style={styles.leadCountText}>{score}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  device: {
    flex: 1,
    backgroundColor: ScrapbookColors.kraft,
  },
  topbar: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 8,
    position: 'relative',
    zIndex: 2,
  },
  wordmark: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 24,
    color: ScrapbookColors.ink,
    textAlign: 'center',
  },
  segment: {
    marginHorizontal: 20,
    marginTop: 14,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 16,
    padding: 4,
    flexDirection: 'row',
    gap: 4,
    zIndex: 2,
  },
  segBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 12,
  },
  segBtnActive: {
    backgroundColor: ScrapbookColors.coral,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 0,
    elevation: 3,
  },
  segBtnText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 14,
    color: ScrapbookColors.ink,
    opacity: 0.55,
  },
  segBtnTextActive: {
    color: '#FFF',
    opacity: 1,
  },
  chipsrow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 6,
    zIndex: 2,
  },
  locchip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  locchipActive: {
    backgroundColor: ScrapbookColors.sunflower,
  },
  locchipText: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 11.5,
    color: ScrapbookColors.ink,
  },
  scroll: {
    flex: 1,
    zIndex: 2,
  },
  scrollContent: {
    paddingTop: 6,
    paddingBottom: 120,
  },
  voucher: {
    marginHorizontal: 20,
    marginTop: 14,
    marginBottom: 6,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.coral,
    borderStyle: 'dashed',
    borderRadius: 14,
    paddingTop: 14,
    paddingHorizontal: 16,
    paddingBottom: 12,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 0,
    elevation: 4,
  },
  voucherLabel: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 10,
    letterSpacing: 1,
    color: ScrapbookColors.coral,
    textTransform: 'uppercase',
  },
  voucherTitle: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 16,
    color: ScrapbookColors.ink,
    marginTop: 5,
    marginBottom: 2,
  },
  voucherSub: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 12,
    color: ScrapbookColors.ink,
    opacity: 0.7,
  },
  voucherTag: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 9,
    marginTop: 9,
    borderTopWidth: 1.5,
    borderTopColor: ScrapbookColors.coral,
    borderStyle: 'dashed',
  },
  voucherTagText: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 10,
    color: ScrapbookColors.ink,
    opacity: 0.6,
  },
  sectionLabel: {
    fontFamily: ScrapbookFonts.caveat,
    fontSize: 20,
    color: ScrapbookColors.ink,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  podium: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  step: {
    flex: 1,
    alignItems: 'stretch',
  },
  stepPhoto: {
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    backgroundColor: ScrapbookColors.coral,
    overflow: 'hidden',
  },
  stepPhotoImg: {
    width: '100%',
    height: '100%',
  },
  stepPhotoFallback: {
    width: '100%',
    height: '100%',
    backgroundColor: ScrapbookColors.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepPhotoFallbackText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 18,
    color: '#FFF',
  },
  stepBase: {
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderTopWidth: 0,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 4,
    alignItems: 'center',
  },
  medalBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 10,
    borderWidth: 1.5,
    marginBottom: 2,
  },
  medalBadgeText: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 10.5,
  },
  stepRank: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 12,
    color: ScrapbookColors.coral,
  },
  stepName: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 11.5,
    color: ScrapbookColors.ink,
    textAlign: 'center',
    marginTop: 1,
  },
  listSection: {
    marginTop: 6,
  },
  leadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 20,
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderBottomWidth: 1.5,
    borderBottomColor: 'rgba(36, 28, 20, 0.25)',
    borderStyle: 'dashed',
  },
  leadRank: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 14,
    color: ScrapbookColors.ink,
    width: 22,
    opacity: 0.6,
  },
  leadAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: ScrapbookColors.cobalt,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  leadAvatarImg: {
    width: '100%',
    height: '100%',
  },
  leadAvatarInitial: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 12,
    color: '#FFF',
  },
  leadName: {
    flex: 1,
    fontFamily: ScrapbookFonts.workSansBold,
    fontSize: 13.5,
    color: ScrapbookColors.ink,
  },
  leadCount: {
    backgroundColor: ScrapbookColors.ink,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 20,
  },
  leadCountText: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 12,
    color: '#FFF',
  },
  empty: {
    marginHorizontal: 20,
    marginTop: 40,
    padding: 30,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderStyle: 'dashed',
    borderRadius: 16,
    alignItems: 'center',
  },
  emptyTitle: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 18,
    color: ScrapbookColors.ink,
    marginTop: 10,
    textAlign: 'center',
  },
  emptySub: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 12.5,
    color: ScrapbookColors.ink,
    opacity: 0.65,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 18,
  },
  resetBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginHorizontal: 20,
    marginTop: 12,
    marginBottom: 4,
    backgroundColor: '#FFF8F0',
    borderWidth: 2,
    borderColor: ScrapbookColors.coral,
    borderRadius: 14,
    padding: 12,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 0,
    elevation: 2,
  },
  resetBannerText: {
    flex: 1,
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 12,
    color: ScrapbookColors.ink,
    lineHeight: 17,
  },
  resetBannerBold: {
    fontFamily: ScrapbookFonts.workSansBold,
    color: ScrapbookColors.coral,
  },
});
