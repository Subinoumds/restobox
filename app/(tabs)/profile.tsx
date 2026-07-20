import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { Colors, Fonts, FontSizes, BorderRadius, Spacing } from '../../constants/Colors';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../../components/ui/Button';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';

export default function ProfileScreen() {
  const { profile, signOut } = useAuth();

  const { data: stats, isLoading } = useQuery({
    queryKey: ['user-stats', profile?.id],
    queryFn: async () => {
      if (!profile?.id) return null;
      
      const { data, error } = await supabase
        .from('v_cumulative_rankings')
        .select('*')
        .eq('user_id', profile.id)
        .single();
        
      if (error && error.code !== 'PGRST116') throw error; // Ignore not found (0 visits)
      
      return data || { total_distinct_restaurants: 0, total_cities: 0, avg_rating_given: 0 };
    },
    enabled: !!profile?.id,
  });

  const getTitleBadge = (visitCount: number) => {
    if (visitCount === 0) return { title: 'Foodie Novice', color: Colors.outlineVariant };
    if (visitCount < 5) return { title: 'Explorateur', color: Colors.secondary };
    if (visitCount < 20) return { title: 'Gourmet', color: Colors.primary };
    if (visitCount < 50) return { title: 'Gastronome', color: '#E11D48' };
    return { title: 'Critique Étoilé', color: '#F59E0B' };
  };

  const userBadge = getTitleBadge(stats?.total_distinct_restaurants || 0);

  const handleSignOut = () => {
    Alert.alert(
      'Déconnexion',
      'Voulez-vous vraiment vous déconnecter ?',
      [
        { text: 'Annuler', style: 'cancel' },
        { 
          text: 'Se déconnecter', 
          style: 'destructive',
          onPress: async () => {
            await signOut();
            router.replace('/(auth)/login');
          }
        },
      ]
    );
  };

  if (!profile) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.message}>Vous n'êtes pas connecté.</Text>
        <Button title="Se connecter" onPress={() => router.replace('/(auth)/login')} />
      </View>
    );
  }

  return (
    <ScrollView 
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} />}
    >
      {/* Header Info */}
      <View style={styles.header}>
        <View style={styles.avatarPlaceholder}>
          <Text style={styles.avatarInitial}>{profile.pseudo.charAt(0).toUpperCase()}</Text>
        </View>
        <Text style={styles.pseudo}>{profile.pseudo}</Text>
        
        <View style={[styles.badgeContainer, { backgroundColor: userBadge.color + '20' }]}>
          <Text style={[styles.badgeText, { color: userBadge.color }]}>{userBadge.title}</Text>
        </View>

        {profile.main_city && (
          <View style={styles.cityBadge}>
            <MaterialIcons name="location-on" size={14} color={Colors.onSurfaceVariant} />
            <Text style={styles.cityText}>{profile.main_city}</Text>
          </View>
        )}
      </View>

      {/* Stats Cards */}
      <View style={styles.statsContainer}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{stats?.total_distinct_restaurants || 0}</Text>
          <Text style={styles.statLabel}>Restos{'\n'}Différents</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{stats?.total_cities || 0}</Text>
          <Text style={styles.statLabel}>Villes{'\n'}Explorées</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{Number(stats?.avg_rating_given || 0).toFixed(1)}</Text>
          <Text style={styles.statLabel}>Note{'\n'}Moyenne</Text>
        </View>
      </View>

      {/* Admin Section */}
      {profile.is_admin && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Administration</Text>
          <TouchableOpacity 
            style={styles.menuItem}
            onPress={() => router.push('/admin/moderation')}
          >
            <View style={styles.menuItemLeft}>
              <View style={[styles.iconContainer, { backgroundColor: Colors.primaryContainer }]}>
                <MaterialIcons name="admin-panel-settings" size={20} color={Colors.onPrimaryContainer} />
              </View>
              <Text style={styles.menuItemText}>Panel Modération</Text>
            </View>
            <MaterialIcons name="chevron-right" size={24} color={Colors.outline} />
          </TouchableOpacity>
        </View>
      )}

      {/* Settings Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Paramètres</Text>
        
        <View style={styles.menuItem}>
          <View style={styles.menuItemLeft}>
            <View style={styles.iconContainer}>
              <MaterialIcons name="visibility" size={20} color={Colors.onSurfaceVariant} />
            </View>
            <View>
              <Text style={styles.menuItemText}>Visibilité par défaut</Text>
              <Text style={styles.menuItemSubtext}>
                {profile.default_visibility === 'public' ? 'Public (Classements)' : 'Anonyme (Privé)'}
              </Text>
            </View>
          </View>
          <MaterialIcons name="edit" size={20} color={Colors.outline} />
        </View>

        <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/hall-of-fame')}>
          <View style={styles.menuItemLeft}>
            <View style={[styles.iconContainer, { backgroundColor: '#FFD700' + '20' }]}>
              <MaterialIcons name="emoji-events" size={20} color="#B8860B" />
            </View>
            <Text style={styles.menuItemText}>Hall of Fame</Text>
          </View>
          <MaterialIcons name="chevron-right" size={24} color={Colors.outline} />
        </TouchableOpacity>
      </View>

      <View style={styles.footer}>
        <Button 
          title="Se déconnecter" 
          variant="outline" 
          onPress={handleSignOut} 
          icon="logout"
          fullWidth
        />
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
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceCream,
    padding: Spacing.xl,
  },
  message: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.bodyLg.fontSize,
    marginBottom: Spacing.lg,
  },
  header: {
    alignItems: 'center',
    padding: Spacing.xl,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  avatarPlaceholder: {
    width: 80,
    height: 80,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surfaceContainerHigh,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  avatarInitial: {
    color: Colors.primary,
    fontFamily: Fonts.heading,
    fontSize: 36,
  },
  pseudo: {
    fontFamily: Fonts.heading,
    fontSize: FontSizes.headlineMd.fontSize,
    color: Colors.onSurface,
    marginBottom: Spacing.xs,
  },
  badgeContainer: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    marginBottom: Spacing.sm,
  },
  badgeText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.labelMd.fontSize,
  },
  cityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceContainer,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  cityText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.labelMd.fontSize,
    color: Colors.onSurfaceVariant,
    marginLeft: 4,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: Spacing.containerMargin,
    gap: Spacing.sm,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.surfaceContainerLowest,
    padding: Spacing.md,
    borderRadius: BorderRadius.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statValue: {
    fontFamily: Fonts.heading,
    fontSize: FontSizes.headlineMd.fontSize,
    color: Colors.primary,
    marginBottom: 4,
  },
  statLabel: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.labelMd.fontSize,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
  },
  section: {
    marginTop: Spacing.md,
    paddingHorizontal: Spacing.containerMargin,
  },
  sectionTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.titleLg.fontSize,
    color: Colors.onSurface,
    marginBottom: Spacing.sm,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surfaceContainerLowest,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  menuItemText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.bodyLg.fontSize,
    color: Colors.onSurface,
  },
  menuItemSubtext: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.labelMd.fontSize,
    color: Colors.onSurfaceVariant,
  },
  footer: {
    padding: Spacing.containerMargin,
    marginTop: Spacing.xl,
    marginBottom: Spacing.xl * 2,
  },
});
