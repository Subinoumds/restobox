import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, ActivityIndicator, FlatList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, router } from 'expo-router';
import { ScrapbookColors, ScrapbookFonts } from '../constants/Colors';
import { MaterialIcons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { useQuery } from '@tanstack/react-query';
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
        .select('id, pseudo, avatar_url, main_city')
        .ilike('pseudo', `%${searchQuery}%`)
        .limit(20);
      
      if (error) {
        console.error('Search error:', error);
        return [];
      }
      return data.filter(p => p.id !== user?.id);
    },
    enabled: searchQuery.length >= 2,
  });

  const renderItem = ({ item }: { item: any }) => (
    <TouchableOpacity 
      style={styles.userRow}
      onPress={() => router.push(`/user/${item.id}`)}
      activeOpacity={0.8}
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
      <View style={{ flex: 1 }}>
        <Text style={styles.pseudo}>{item.pseudo}</Text>
        {item.main_city ? (
          <Text style={styles.cityText}>{item.main_city}</Text>
        ) : null}
      </View>
      <MaterialIcons name="chevron-right" size={20} color={ScrapbookColors.ink} />
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Topbar */}
      <View style={styles.topbar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.8}>
          <MaterialIcons name="arrow-back" size={20} color={ScrapbookColors.ink} />
        </TouchableOpacity>
        <Text style={styles.wordmark}>Rechercher un ami</Text>
        <View style={{ width: 36 }} />
      </View>

      {/* Search Input Box */}
      <View style={styles.searchContainer}>
        <MaterialIcons name="search" size={22} color={ScrapbookColors.ink} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Rechercher par pseudo..."
          placeholderTextColor={ScrapbookColors.ink + '60'}
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <MaterialIcons name="close" size={20} color={ScrapbookColors.ink} />
          </TouchableOpacity>
        )}
      </View>

      {isLoading ? (
        <ActivityIndicator size="large" color={ScrapbookColors.ink} style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={results || []}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={() => (
            searchQuery.length >= 2 ? (
              <View style={styles.emptyCard}>
                <MaterialIcons name="search-off" size={40} color={ScrapbookColors.ink} style={{ opacity: 0.6 }} />
                <Text style={styles.emptyText}>Aucun utilisateur trouvé pour "{searchQuery}"</Text>
              </View>
            ) : (
              <Text style={styles.hintText}>Tapez au moins 2 caractères pour lancer la recherche.</Text>
            )
          )}
        />
      )}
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
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ScrapbookColors.card,
    marginHorizontal: 20,
    marginVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 16,
    height: 48,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 0,
    elevation: 3,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 14,
    color: ScrapbookColors.ink,
    height: '100%',
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ScrapbookColors.card,
    padding: 12,
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 0,
    elevation: 3,
  },
  avatarContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: 12,
    backgroundColor: ScrapbookColors.cobalt,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    width: '100%',
    height: '100%',
  },
  avatarPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 20,
    color: '#FFF',
  },
  pseudo: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 15,
    color: ScrapbookColors.ink,
  },
  cityText: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 11,
    color: ScrapbookColors.ink,
    opacity: 0.65,
    marginTop: 2,
  },
  hintText: {
    fontFamily: ScrapbookFonts.caveat,
    fontSize: 20,
    color: ScrapbookColors.ink,
    textAlign: 'center',
    marginTop: 24,
  },
  emptyCard: {
    alignItems: 'center',
    padding: 24,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderStyle: 'dashed',
    borderRadius: 16,
    marginTop: 16,
  },
  emptyText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 15,
    color: ScrapbookColors.ink,
    marginTop: 8,
    textAlign: 'center',
  },
});