import React from 'react';
import { View, StyleSheet, FlatList, ActivityIndicator, Text, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import { Colors, Spacing, Fonts, FontSizes } from '../../constants/Colors';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { ReviewCard } from '../../components/ReviewCard';
import { useAuth } from '../../contexts/AuthContext';
import { MaterialIcons } from '@expo/vector-icons';

export default function DiaryScreen() {
  const { user, profile } = useAuth();

  const { data: visits, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['my-visits', user?.id],
    queryFn: async () => {
      if (!user) return [];
      
      const { data, error } = await supabase
        .from('visits')
        .select(`
          id,
          rating,
          review_text,
          food_photo_url,
          created_at,
          status,
          visibility,
          restaurants (
            id,
            name,
            photo_url
          )
        `)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (!visits || visits.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <MaterialIcons name="menu-book" size={64} color={Colors.outlineVariant} />
        <Text style={styles.emptyTitle}>Votre Journal est vide</Text>
        <Text style={styles.emptySubtitle}>Commencez à noter des restaurants pour remplir votre carnet personnel.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={visits}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContainer}
        refreshing={isRefetching}
        onRefresh={refetch}
        renderItem={({ item }) => {
          // Access foreign key relations dynamically
          const restaurantData = Array.isArray(item.restaurants) ? item.restaurants[0] : item.restaurants;
          const restaurantName = restaurantData?.name || 'Restaurant Inconnu';
          // Use restaurant photo if no food photo
          const photoUrl = item.food_photo_url || restaurantData?.photo_url;
          
          return (
            <View style={styles.visitContainer}>
              <View style={styles.visitHeader}>
                <Text style={styles.restaurantName}>{restaurantName}</Text>
                {item.visibility === 'anonyme' && (
                  <View style={styles.anonymousBadge}>
                    <MaterialIcons name="visibility-off" size={12} color={Colors.onSurfaceVariant} />
                    <Text style={styles.anonymousText}>Anonyme</Text>
                  </View>
                )}
              </View>
              <ReviewCard
                userName={profile?.pseudo || 'Moi'}
                userAvatar={profile?.avatar_url || null}
                timeAgo={new Date(item.created_at).toLocaleDateString()}
                status={item.status as any}
                restaurantName={restaurantName}
                rating={item.rating}
                reviewText={item.review_text}
                photoUrl={photoUrl}
                style={styles.reviewCard}
              />
              <Text style={styles.dateText}>
                {new Date(item.created_at).toLocaleDateString('fr-FR', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric'
                })}
              </Text>
            </View>
          );
        }}
      />

      <TouchableOpacity 
        style={styles.fab}
        onPress={() => router.push('/log-visit')}
      >
        <MaterialIcons name="add" size={32} color="#FFFFFF" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.surfaceCream,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.surfaceCream,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.surfaceCream,
    padding: Spacing.xl,
  },
  emptyTitle: {
    fontFamily: Fonts.heading,
    fontSize: FontSizes.titleLg.fontSize,
    color: Colors.onSurface,
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  },
  emptySubtitle: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.bodyLg.fontSize,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
  },
  listContainer: {
    padding: Spacing.md,
    paddingTop: 100,
    paddingBottom: 100,
  },
  visitContainer: {
    marginBottom: Spacing.xl,
  },
  visitHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
    paddingHorizontal: Spacing.xs,
  },
  restaurantName: {
    fontFamily: Fonts.heading,
    fontSize: FontSizes.titleLg.fontSize,
    color: Colors.onSurface,
    flex: 1,
  },
  anonymousBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceContainerHigh,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginLeft: Spacing.sm,
  },
  anonymousText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    color: Colors.onSurfaceVariant,
    marginLeft: 4,
  },
  reviewCard: {
    marginBottom: Spacing.xs,
  },
  dateText: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.labelMd.fontSize,
    color: Colors.onSurfaceVariant,
    paddingHorizontal: Spacing.xs,
  },
  fab: {
    position: 'absolute',
    bottom: 30, // Above tab bar
    right: Spacing.xl,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
});
