import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Colors, Fonts, FontSizes, BorderRadius, Spacing } from '../../constants/Colors';
import { RankingRow } from '../../components/RankingRow';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';

type RankingTab = 'restos' | 'mangeurs';
type TimeTab = 'month' | 'alltime';
type ScopeTab = 'city' | 'national';

export default function RankingsScreen() {
  const [activeRankingTab, setActiveRankingTab] = useState<RankingTab>('restos');
  const [activeTimeTab, setActiveTimeTab] = useState<TimeTab>('month');
  const [activeScopeTab, setActiveScopeTab] = useState<ScopeTab>('city');
  const currentCity = 'Paris'; // Hardcoded for MVP

  // Query: Restos Rankings
  const { data: restosRanking, isLoading: loadingRestos, refetch: refetchRestos } = useQuery({
    queryKey: ['rankings', 'restos', currentCity],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('v_restaurant_rankings')
        .select('*')
        .eq('city', currentCity)
        .order('city_rank', { ascending: true });
      if (error) throw error;
      return data;
    },
    enabled: activeRankingTab === 'restos',
  });

  // Query: Mangeurs Rankings (Monthly vs All-time, City vs National)
  const { data: mangeursRanking, isLoading: loadingMangeurs, refetch: refetchMangeurs } = useQuery({
    queryKey: ['rankings', 'mangeurs', activeTimeTab, activeScopeTab, currentCity],
    queryFn: async () => {
      let query;
      if (activeTimeTab === 'month') {
        const currentMonth = new Date().toISOString().substring(0, 7); // YYYY-MM
        query = supabase.from('v_monthly_rankings').select('*').eq('month', currentMonth);
        
        if (activeScopeTab === 'city') {
          query = query.eq('city', currentCity).order('city_rank', { ascending: true });
        } else {
          query = query.order('national_rank', { ascending: true });
        }
      } else {
        // all-time
        query = supabase.from('v_cumulative_rankings').select('*');
        // Note: The v_cumulative_rankings view in schema currently only has national_rank
        // For MVP, we'll just show the national all-time ranking
        query = query.order('national_rank', { ascending: true });
      }
      
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: activeRankingTab === 'mangeurs',
  });

  const isLoading = activeRankingTab === 'restos' ? loadingRestos : loadingMangeurs;
  const refetch = activeRankingTab === 'restos' ? refetchRestos : refetchMangeurs;

  return (
    <ScrollView 
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      refreshControl={<RefreshControl refreshing={isLoading} onRefresh={refetch} colors={[Colors.primary]} />}
    >
      <View style={styles.header}>
        {/* Primary Tabs */}
        <View style={styles.tabContainer}>
          <View style={styles.tabSegmentedControl}>
            <TouchableOpacity 
              style={[styles.tab, activeRankingTab === 'restos' && styles.activeTab]}
              onPress={() => setActiveRankingTab('restos')}
            >
              <Text style={[styles.tabText, activeRankingTab === 'restos' && styles.activeTabText]}>Restos</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.tab, activeRankingTab === 'mangeurs' && styles.activeTab]}
              onPress={() => setActiveRankingTab('mangeurs')}
            >
              <Text style={[styles.tabText, activeRankingTab === 'mangeurs' && styles.activeTabText]}>Mangeurs</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Secondary Filters (only for Mangeurs) */}
        {activeRankingTab === 'mangeurs' && (
          <View style={styles.filtersContainer}>
            <View style={styles.filterGroup}>
              <TouchableOpacity 
                style={[styles.filterChip, activeTimeTab === 'month' && styles.activeFilterChip]}
                onPress={() => setActiveTimeTab('month')}
              >
                <Text style={[styles.filterText, activeTimeTab === 'month' && styles.activeFilterText]}>Ce mois</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.filterChip, activeTimeTab === 'alltime' && styles.activeFilterChip]}
                onPress={() => setActiveTimeTab('alltime')}
              >
                <Text style={[styles.filterText, activeTimeTab === 'alltime' && styles.activeFilterText]}>All-time</Text>
              </TouchableOpacity>
            </View>
            
            <View style={styles.filterGroup}>
              <TouchableOpacity 
                style={[styles.filterChip, activeScopeTab === 'city' && styles.activeFilterChip]}
                onPress={() => setActiveScopeTab('city')}
              >
                <Text style={[styles.filterText, activeScopeTab === 'city' && styles.activeFilterText]}>{currentCity}</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.filterChip, activeScopeTab === 'national' && styles.activeFilterChip]}
                onPress={() => setActiveScopeTab('national')}
              >
                <Text style={[styles.filterText, activeScopeTab === 'national' && styles.activeFilterText]}>National</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>

      {/* Ranking List */}
      <View style={styles.listContainer}>
        {isLoading ? (
          <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: Spacing.xl }} />
        ) : activeRankingTab === 'restos' ? (
          restosRanking?.map((item: any) => (
            <RankingRow
              key={item.id}
              rank={item.city_rank}
              restaurantName={item.name}
              score={Number(item.average_rating).toFixed(1)}
              subtext={`${item.validated_review_count} avis • ${item.categories?.[0] || 'Restaurant'}`}
            />
          ))
        ) : (
          mangeursRanking?.map((item: any, index: number) => {
            const rank = activeTimeTab === 'month' && activeScopeTab === 'city' ? item.city_rank : item.national_rank;
            const score = activeTimeTab === 'alltime' ? item.total_distinct_restaurants : item.distinct_restaurants;
            
            return (
              <RankingRow
                key={item.user_id + index}
                rank={rank}
                userName={item.pseudo}
                avatarUrl={item.avatar_url}
                score={score}
                subtext={`Restos uniques validés`}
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
    paddingTop: 0,
    paddingBottom: 100,
  },
  header: {
    // header styles
  },
  tabContainer: {
    paddingHorizontal: Spacing.containerMargin,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  tabSegmentedControl: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceContainer,
    borderRadius: BorderRadius.full,
    padding: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: BorderRadius.full,
  },
  activeTab: {
    backgroundColor: Colors.surfaceContainerLowest,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  tabText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.bodyMd.fontSize,
    color: Colors.onSurfaceVariant,
  },
  activeTabText: {
    color: Colors.primary,
  },
  filtersContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.containerMargin,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  filterGroup: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceContainer,
    borderRadius: BorderRadius.full,
    padding: 2,
  },
  filterChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
  },
  activeFilterChip: {
    backgroundColor: Colors.surfaceContainerLowest,
  },
  filterText: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.labelMd.fontSize,
    color: Colors.onSurfaceVariant,
  },
  activeFilterText: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.primary,
  },
  listContainer: {
    flex: 1,
  },
});
