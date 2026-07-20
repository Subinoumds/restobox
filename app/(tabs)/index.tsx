import React from 'react';
import { View, Text, StyleSheet, FlatList, ScrollView, RefreshControl } from 'react-native';
import { Colors, Fonts, FontSizes, Spacing } from '../../constants/Colors';
import { RestaurantCard } from '../../components/RestaurantCard';
import { ReviewCard } from '../../components/ReviewCard';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { router } from 'expo-router';

// Mock data for initial MVP display until Supabase is populated
const MOCK_NEARBY = [
  { id: '1', name: "L'Ambroisie", rating: 4.9, priceLevel: 4, photoUrl: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAIXtGjgkCde44CW2aotx5E7s1hqseT7zhG8NMH6dUCRnuKmXohhljdNRIsYS92ccA_qcHI_sBLh7Xcv2_b-sxmrDPvO4UBVqFpuXioAJYI_zdvMZcpmFatbZo6xumu2eLSWp_gL1dyOzUgN1WXgHgxyguo_jplYD_jhYNNxjrGehKGlp-X56_fG8YUeqsEVsqZPQHDJzLgxEKnNvBbAfVE-QHoMVIZtqKrujXrhs-_TPNuXWa55M_eS5EdP_xIhBbijg5vGlHrHgT5' },
  { id: '2', name: "Le Relais", rating: 4.7, priceLevel: 2, photoUrl: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDay1dHulUmMDC8gcIFWzXvrHibzlyXFUI8s0_LnCSjTUxpay6iWetDpIbLP3q8IO4N8Eq6vF-Qv9aYiBBy_FzVYjITCVp4hFYNfFBXk9DcVWPTM7QZagmr6M13Xdwha48vRd48i9mignaKBVM6IwFml40rkF9lgqjNAD5F80qPOihJk31XR1LWk8tSGeP7dL_06AEa563RUSl0SneH1GZePNvTXI9MvYE2cuaRrLkD350-_5gpQnpAMnFPUH661tyVOQJN96-PPmvW' },
  { id: '3', name: "Septime", rating: 4.8, priceLevel: 3, photoUrl: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBtC8gjhZ4yaD5cgvrRBQxeeCd84TSbg78dEaAHVE8sM0j-8Uqhmu1okHGAuX_hTwBtiEHeKnoiOeyB2NWhs-6SizHprpYJT7l-Y_O_ce0NnUD38yu95wy4AUed2jD1pnqXWefZFIPGL4M88BcGZOhqxE9l7WL-APL-Hmtf2GskwUaMNfVegxyvhQ-HEIOLlhYaLdqxP_dGyTPKtOCRYIlRojYLla6rXoAO4_gAOL1BMxrO8P3u1mcbTEA3PpIpjLRsi9ppsyi3wkkg' },
];

const MOCK_REVIEWS = [
  { id: '1', userName: 'Sophie M.', userAvatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuA3hY3inN7dL7i3HH1SZZ_c_nMPkFw20Fu9LNR200BtBQzn5dl3EBKg0RdmNEioe2pUkWmnvwdxqpvN8BswyXMSvaNxIullNxcCUncPovwFyGsRTR-H9K95yU9u07Ab6JTpH96wo-RRqNhP2X1SpmzJcw1qy_YzBgFSd05BCz9wltBYcU8BdvBXTX4KlV-x63Dwk9WndKxaachzcZK5-8EWTIuI1aOz4b5u_2ycCgaLvVOkC435ZpkaBXiXy4G9MS1VcNsPemGVw07M', timeAgo: 'Il y a 2 heures', status: 'valide' as const, photoUrl: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBRUBtqVjmoAo0gY84CAi-ro8jxc5e9pdk9MCTW9mkAZd-N6AKO_6qSunQpf-l13pCqSmf0434y9ehGqk5y2cgnXR3Zkp4ms4WGhjZNObGMGwkeOl0rAj5k-nCCp7ShawzAcMepneumTXKG6VLebfSflZgipGNShMA6Hp-6Zk1SaZlXgTIib_o58QQOGWw7QnX7FfU-LdJxfUtOzq2Ao94UFcV0NpRXISjEwIq_GTQqOuZhnzvHuADCz6K9mGqcEgtZUl_a2QthI4pe', restaurantName: 'Le Chateaubriand', rating: 4.5, reviewText: 'Une révélation absolue. Le confit de canard était parfaitement croustillant à l\'extérieur et fondait en bouche. Une ambiance sans prétention mais incroyablement raffinée. Un must.' },
  { id: '2', userName: 'Marc D.', userAvatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAwwOF8efLj_22yRoJhAEe0px6cN94QdGOiJny4bvuBVSPhHeJiyD6mz5GGpRrx7zlpP29s-wUKpI7fSxkLqq8uz1QbSXwd5Yq21HK_NAQ5Cjbnt1VwGJ78vs56p8yxDgKEGCXE2MHZvIhfd0Pk6px_7kgNilH_cfvErY_byxDRb5zSDvymjEPqpCEUvjiW2a0Og9iskKnKJ0YcXgM3r8Lhen0d9cNfyBRtygHONYKVTleBmW5Z95uvEAKAE1514YXok7tla5L9U-C-', timeAgo: 'Il y a 5 heures', status: 'valide' as const, photoUrl: 'https://lh3.googleusercontent.com/aida-public/AB6AXuD30fAGXZa13qNDKk4wtNjHt6OaRSYisJUkJAMjMXZdcunEJIKULJS4Pk8MAo6xMpnorFYwVgI1u1s3VwIBLYP_CPLrEX4KQQ4APivEtZmKJ-LM8AiegDcgBH2XntScLfGx0TJOkNr4nGCmJ5znTbHJW-N87wpGB-l8vovnPhvw43udTW3jwGFfwOwZB1CymUM_NDBwoM25AjDwqAlncQKbysHPtzfICT6UR0gnJ_D-dSRPCRkdQgK5-IkxvMPcnaTP_6MTGqwccBMv', restaurantName: 'Du Pain et des Idées', rating: 5.0, reviewText: 'Tout simplement le meilleur escargot chocolat de Paris. Le feuilletage est parfait. Arrivez tôt pour les avoir chauds en sortant du four. Ça vaut la queue.' },
];

export default function FeedScreen() {
  // Query to get recent activity (visits)
  const { data: activity, isLoading, refetch } = useQuery({
    queryKey: ['recent-activity'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('visits')
        .select(`
          id, rating, review_text, food_photo_url, receipt_photo_url, created_at, status, visibility,
          restaurant:restaurants(id, name),
          profile:profiles(id, pseudo, avatar_url)
        `)
        .eq('status', 'valide')
        .eq('visibility', 'public')
        .order('created_at', { ascending: false })
        .limit(10);
        
      if (error) throw error;
      return data;
    },
  });

  // Query to get restaurants
  const { data: restaurants, isLoading: isLoadingRestos } = useQuery({
    queryKey: ['nearby-restaurants'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('restaurants')
        .select('*')
        .limit(10);
        
      if (error) throw error;
      return data;
    },
  });

  const isRefreshing = isLoading || isLoadingRestos;

  return (
    <ScrollView 
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={refetch} colors={[Colors.primary]} />}
    >
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Pépites à proximité</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalScroll}>
          {restaurants && restaurants.length > 0 ? (
            restaurants.map((resto) => (
              <RestaurantCard
                key={resto.id}
                name={resto.name}
                rating={resto.average_rating || 0}
                priceLevel={resto.price_level || 2}
                photoUrl={resto.photo_url}
                onPress={() => router.push(`/restaurant/${resto.id}`)}
                style={styles.restoCard}
              />
            ))
          ) : (
            MOCK_NEARBY.map((resto) => (
              <RestaurantCard
                key={resto.id}
                name={resto.name}
                rating={resto.rating}
                priceLevel={resto.priceLevel}
                photoUrl={resto.photoUrl}
                onPress={() => router.push(`/restaurant/${resto.id}`)}
                style={styles.restoCard}
              />
            ))
          )}
        </ScrollView>
      </View>

      <View style={[styles.section, styles.lastSection]}>
        <Text style={styles.sectionTitle}>Activité récente</Text>
        <View style={styles.activityFeed}>
          {/* Use real data if available, fallback to mock data */}
          {activity && activity.length > 0 ? (
            activity.map((item) => (
              <ReviewCard
                key={item.id}
                userName={(item.profile as any)?.pseudo || 'Anonyme'}
                userAvatar={(item.profile as any)?.avatar_url}
                timeAgo={new Date(item.created_at).toLocaleDateString()} // Simplification for MVP
                status={item.status as any}
                photoUrl={item.food_photo_url || item.receipt_photo_url} // Fallback to receipt if no food photo
                restaurantName={(item.restaurant as any)?.name || 'Restaurant'}
                rating={Number(item.rating)}
                reviewText={item.review_text}
                style={styles.reviewCard}
              />
            ))
          ) : (
            MOCK_REVIEWS.map((review) => (
              <ReviewCard
                key={review.id}
                userName={review.userName}
                userAvatar={review.userAvatar}
                timeAgo={review.timeAgo}
                status={review.status}
                photoUrl={review.photoUrl}
                restaurantName={review.restaurantName}
                rating={review.rating}
                reviewText={review.reviewText}
                style={styles.reviewCard}
              />
            ))
          )}
        </View>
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
  section: {
    marginTop: Spacing.xl,
  },
  lastSection: {
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    fontFamily: Fonts.heading,
    fontSize: FontSizes.titleLg.fontSize,
    color: Colors.onSurface,
    paddingHorizontal: Spacing.containerMargin,
    marginBottom: Spacing.sm,
  },
  horizontalScroll: {
    paddingHorizontal: Spacing.containerMargin,
    gap: Spacing.md,
  },
  restoCard: {
    marginRight: Spacing.md,
  },
  activityFeed: {
    paddingHorizontal: Spacing.containerMargin,
    gap: Spacing.lg,
  },
  reviewCard: {
    marginBottom: Spacing.md,
  },
});
