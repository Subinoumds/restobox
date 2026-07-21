import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { Colors, Fonts, FontSizes, BorderRadius, Spacing, Shadows } from '../../constants/Colors';
import { RankingRow } from '../../components/RankingRow';
import { MaterialIcons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import * as Location from 'expo-location';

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

  // Query: Restos Rankings
  const { data: restosRanking, isLoading: loadingRestos, refetch: refetchRestos } = useQuery({
    queryKey: ['rankings', 'restos', activeScopeTab, currentCity],
    queryFn: async () => {
      if (activeScopeTab === 'city') {
        const { data, error } = await supabase
          .from('v_restaurant_rankings')
          .select('*')
          .eq('city', currentCity)
          .order('city_rank', { ascending: true });
        if (error) throw error;
        return data;
      } else {
        // National: all cities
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

  // Query: Mangeurs Rankings
  const { data: mangeursRanking, isLoading: loadingMangeurs, refetch: refetchMangeurs } = useQuery({
    queryKey: ['rankings', 'mangeurs', activeScopeTab, currentCity],
    queryFn: async () => {
      if (activeScopeTab === 'city') {
        const currentMonth = new Date().toISOString().substring(0, 7);
        const { data, error } = await supabase
          .from('v_monthly_rankings')
          .select('*')
          .eq('month', currentMonth)
          .eq('city', currentCity)
          .order('city_rank', { ascending: true });
        if (error) throw error;
        return data;
      } else {
        // National all-time
        const { data, error } = await supabase
          .from('v_cumulative_rankings')
          .select('*')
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

  return (
    <ScrollView 
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      refreshControl={<RefreshControl refreshing={isLoading} onRefresh={refetch} colors={[Colors.primary]} />}
    >
      {/* Tabs: Restos / Mangeurs */}
      <View style={styles.tabContainer}>
        <View style={styles.tabSegmentedControl}>
          <TouchableOpacity 
            style={[styles.tab, activeRankingTab === 'restos' && styles.activeTab]}
            onPress={() => setActiveRankingTab('restos')}
          >
            <MaterialIcons name="restaurant" size={16} color={activeRankingTab === 'restos' ? Colors.primary : Colors.onSurfaceVariant} />
            <Text style={[styles.tabText, activeRankingTab === 'restos' && styles.activeTabText]}>Restos</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.tab, activeRankingTab === 'mangeurs' && styles.activeTab]}
            onPress={() => setActiveRankingTab('mangeurs')}
          >
            <MaterialIcons name="people" size={16} color={activeRankingTab === 'mangeurs' ? Colors.primary : Colors.onSurfaceVariant} />
            <Text style={[styles.tabText, activeRankingTab === 'mangeurs' && styles.activeTabText]}>Mangeurs</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Scope: Ville / National */}
      <View style={styles.scopeContainer}>
        <TouchableOpacity
          style={[styles.scopeChip, activeScopeTab === 'city' && styles.scopeChipActive]}
          onPress={() => setActiveScopeTab('city')}
        >
          <MaterialIcons name="location-city" size={14} color={activeScopeTab === 'city' ? Colors.onPrimary : Colors.onSurfaceVariant} />
          <Text style={[styles.scopeText, activeScopeTab === 'city' && styles.scopeTextActive]}>{currentCity}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.scopeChip, activeScopeTab === 'national' && styles.scopeChipActive]}
          onPress={() => setActiveScopeTab('national')}
        >
          <MaterialIcons name="public" size={14} color={activeScopeTab === 'national' ? Colors.onPrimary : Colors.onSurfaceVariant} />
          <Text style={[styles.scopeText, activeScopeTab === 'national' && styles.scopeTextActive]}>National</Text>
        </TouchableOpacity>
      </View>

      {/* Reward Banner */}
      {activeRankingTab === 'mangeurs' && activeScopeTab === 'national' && (
        <View style={styles.rewardBanner}>
          <MaterialIcons name="emoji-events" size={24} color="#F59E0B" />
          <Text style={styles.rewardBannerText}>
            Le <Text style={{ fontFamily: Fonts.bodyBold }}>#1 National</Text> remporte <Text style={{ fontFamily: Fonts.bodyBold }}>100 €</Text> de bons chaque mois !
          </Text>
        </View>
      )}

      {/* Content */}
      <View style={styles.listContainer}>
        {isLoading ? (
          <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: Spacing.xl * 2 }} />
        ) : isEmpty ? (
          <View style={styles.emptyState}>
            <MaterialIcons 
              name={activeRankingTab === 'restos' ? 'restaurant' : 'emoji-people'} 
              size={56} 
              color={Colors.onSurfaceVariant} 
            />
            <Text style={styles.emptyTitle}>
              {activeRankingTab === 'restos' 
                ? 'Aucun restaurant classé' 
                : 'Pas de mangeurs pour le moment'}
            </Text>
            <Text style={styles.emptySubtext}>
              {activeRankingTab === 'restos'
                ? activeScopeTab === 'city'
                  ? `Aucune donnée disponible à ${currentCity}. Les restaurants ont besoin d'au moins 3 avis pour apparaître.`
                  : 'Le classement national est encore vide. Soyez le premier à noter vos restaurants favoris !'
                : activeScopeTab === 'city'
                  ? `Aucun mangeur classé à ${currentCity}. Laissez un avis pour prendre la première place !`
                  : 'Le classement national est encore vide. Soyez le premier à partager vos découvertes !'}
            </Text>
          </View>
        ) : activeRankingTab === 'restos' ? (
          restosRanking?.map((item: any, index: number) => (
            <RankingRow
              key={item.id}
              rank={index + 1}
              restaurantName={item.name}
              avatarUrl={item.photo_url}
              score={Number(item.avg_rating).toFixed(1)}
              reviewCount={item.review_count || item.validated_review_count}
              subtext={item.city}
              onPress={() => {
                if (item.google_place_id) {
                  router.push(`/restaurant/${item.google_place_id}`);
                }
              }}
            />
          ))
        ) : (
          mangeursRanking?.map((item: any, index: number) => {
            const score = activeScopeTab === 'national' 
              ? item.total_distinct_restaurants 
              : item.distinct_restaurants;
            
            return (
              <RankingRow
                key={(item.user_id || index) + '-' + index}
                rank={index + 1}
                userName={item.pseudo}
                avatarUrl={item.avatar_url}
                score={score}
                subtext="Restos uniques validés"
                onPress={() => {
                  if (item.user_id) {
                    router.push(`/user/${item.user_id}`);
                  }
                }}
              />
            );
          })
        )}
        <View style={{ height: Spacing.xl * 2 }} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.surfaceCream,
  },
  scrollContent: {
    paddingTop: 100,
    paddingBottom: 100,
  },
  tabContainer: {
    paddingHorizontal: Spacing.containerMargin,
    marginBottom: Spacing.md,
  },
  tabSegmentedControl: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceContainer,
    borderRadius: BorderRadius.full,
    padding: 4,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: BorderRadius.full,
  },
  activeTab: {
    backgroundColor: Colors.surfaceContainerLowest,
    ...Shadows.card,
  },
  tabText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.bodyMd.fontSize,
    color: Colors.onSurfaceVariant,
  },
  activeTabText: {
    color: Colors.primary,
  },
  scopeContainer: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.containerMargin,
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  scopeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  scopeChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  scopeText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.labelMd.fontSize,
    color: Colors.onSurfaceVariant,
  },
  scopeTextActive: {
    color: Colors.onPrimary,
  },
  rewardBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    marginHorizontal: Spacing.containerMargin,
    marginBottom: Spacing.lg,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: '#FEF3C7',
    gap: Spacing.sm,
  },
  rewardBannerText: {
    flex: 1,
    fontFamily: Fonts.body,
    fontSize: FontSizes.bodyMd.fontSize,
    color: '#B45309',
    lineHeight: 20,
  },
  listContainer: {
    paddingHorizontal: Spacing.containerMargin,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: Spacing.xl * 3,
    paddingHorizontal: Spacing.xl,
  },
  emptyTitle: {
    fontFamily: Fonts.heading,
    fontSize: FontSizes.titleLg.fontSize,
    color: Colors.onSurface,
    marginTop: Spacing.lg,
    textAlign: 'center',
  },
  emptySubtext: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.bodyMd.fontSize,
    color: Colors.onSurfaceVariant,
    marginTop: Spacing.sm,
    textAlign: 'center',
    lineHeight: 22,
  },
});
