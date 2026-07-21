import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Stack, router } from 'expo-router';
import { Colors, Fonts, FontSizes, BorderRadius, Spacing } from '../constants/Colors';
import { MaterialIcons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { useQuery } from '@tanstack/react-query';
import { FlashList } from '@shopify/flash-list';
import { Image } from 'expo-image';
import { useAuth } from '../contexts/AuthContext';

export default function SearchScreen() {
  const [searchQuery, setSearchQuery] = useState('');
  const { user } = useAuth();

  const { data: results, isLoading } = useQuery({
    queryKey: ['search-users', searchQuery],
    queryFn: async () => {
      if (!searchQuery || searchQuery.length < 2) return [];
      const { data, error } = await supabase
        .from('profiles')
        .select('id, pseudo, avatar_url')
        .ilike('pseudo', `%${searchQuery}%`)
        .limit(20);
      
      if (error) {
        console.error('Search error:', error);
        return [];
      }
      return data.filter(p => p.id !== user?.id); // Don't show ourselves
    },
    enabled: searchQuery.length >= 2,
  });

  const renderItem = ({ item }: { item: any }) => (
    <TouchableOpacity 
      style={styles.userRow}
      onPress={() => router.push(`/user/${item.id}`)}
    >
      <View style={styles.avatarContainer}>
        {item.avatar_url ? (
          <Image source={{ uri: item.avatar_url }} style={styles.avatar} contentFit="cover" />
        ) : (
          <View style={styles.avatarPlaceholder}>
            <Text style={styles.avatarInitial}>{item.pseudo.charAt(0).toUpperCase()}</Text>
          </View>
        )}
      </View>
      <Text style={styles.pseudo}>{item.pseudo}</Text>
      <MaterialIcons name="chevron-right" size={24} color={Colors.outline} />
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <Stack.Screen 
        options={{
          title: "Rechercher un ami",
          headerStyle: { backgroundColor: Colors.surface },
          headerTitleStyle: { fontFamily: Fonts.heading, color: Colors.primary },
          headerShadowVisible: false,
        }} 
      />
      
      <View style={styles.searchContainer}>
        <MaterialIcons name="search" size={24} color={Colors.outline} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Rechercher par pseudo..."
          placeholderTextColor={Colors.onSurfaceVariant}
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <MaterialIcons name="close" size={20} color={Colors.outline} />
          </TouchableOpacity>
        )}
      </View>

      {isLoading ? (
        <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: Spacing.xl }} />
      ) : (
        <FlashList
          data={results || []}
          renderItem={renderItem}
          estimatedItemSize={60}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={() => (
            searchQuery.length >= 2 ? (
              <Text style={styles.emptyText}>Aucun utilisateur trouvé pour "{searchQuery}"</Text>
            ) : null
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.surfaceCream,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceContainerHigh,
    margin: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.full,
    height: 48,
  },
  searchIcon: {
    marginRight: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontFamily: Fonts.body,
    fontSize: FontSizes.bodyLg.fontSize,
    color: Colors.onSurface,
    height: '100%',
  },
  listContent: {
    padding: Spacing.md,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  avatarContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: Spacing.md,
    backgroundColor: Colors.surfaceContainerHigh,
    overflow: 'hidden',
  },
  avatar: {
    width: '100%',
    height: '100%',
  },
  avatarPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontFamily: Fonts.heading,
    fontSize: 20,
    color: Colors.primary,
  },
  pseudo: {
    flex: 1,
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.bodyLg.fontSize,
    color: Colors.onSurface,
  },
  emptyText: {
    fontFamily: Fonts.body,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
    marginTop: Spacing.xl,
  }
});