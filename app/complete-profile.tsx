import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, Stack } from 'expo-router';
import { useAuth } from '../contexts/AuthContext';
import { useAlert } from '../contexts/AlertContext';
import { supabase } from '../lib/supabase';
import { ScrapbookColors, ScrapbookFonts } from '../constants/Colors';
import { MaterialIcons } from '@expo/vector-icons';
import { GooglePlacesAutocomplete } from 'react-native-google-places-autocomplete';
import * as Location from 'expo-location';

const GOOGLE_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_PLACES_API_KEY || 'AIzaSyCp14n1a141-fallback-key';

export default function CompleteProfileScreen() {
  const { user, profile, refreshProfile } = useAuth();
  const { showAlert } = useAlert();

  const [pseudo, setPseudo] = useState(profile?.pseudo || '');
  const [mainCity, setMainCity] = useState(profile?.main_city || '');
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const detectLocation = async () => {
    try {
      setLocating(true);
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        showAlert('Permission refusée', 'Activez la géolocalisation pour détecter votre ville automatiquement.');
        return;
      }

      let location = await Location.getCurrentPositionAsync({});
      let geocode = await Location.reverseGeocodeAsync({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });

      if (geocode?.[0]?.city) {
        setMainCity(geocode[0].city);
      }
    } catch (e) {
      console.error('Location detection error:', e);
    } finally {
      setLocating(false);
    }
  };

  const handleSubmit = async () => {
    setError(null);

    const trimmedPseudo = pseudo.trim();
    const trimmedCity = mainCity.trim();

    if (!trimmedPseudo) {
      setError('Veuillez entrer un pseudo.');
      return;
    }

    if (!trimmedCity) {
      setError('Veuillez renseigner votre ville principale.');
      return;
    }

    setLoading(true);

    try {
      // Check if pseudo is available (unless it's already the user's current pseudo)
      if (trimmedPseudo !== profile?.pseudo) {
        const { count } = await supabase
          .from('profiles')
          .select('*', { count: 'exact', head: true })
          .ilike('pseudo', trimmedPseudo);

        if (count && count > 0) {
          setError('Ce pseudo est déjà utilisé. Veuillez en choisir un autre.');
          setLoading(false);
          return;
        }
      }

      const userId = user?.id || profile?.id;
      if (!userId) throw new Error('Utilisateur non connecté');

      const { error: updateError } = await supabase
        .from('profiles')
        .upsert({
          id: userId,
          pseudo: trimmedPseudo,
          main_city: trimmedCity,
          updated_at: new Date().toISOString(),
        });

      if (updateError) throw updateError;

      await refreshProfile();
      router.replace('/(tabs)');
    } catch (err: any) {
      console.error('Profile completion error:', err);
      setError(err.message || 'Impossible de mettre à jour le profil.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.logoBadge}>
              <Text style={{ fontSize: 36 }}>✨</Text>
            </View>
            <Text style={styles.title}>Presque prêt !</Text>
            <Text style={styles.subtitle}>
              Personnalisez votre profil en choisissant votre pseudo et votre ville pour votre carnet de bord.
            </Text>
          </View>

          {/* Form Card */}
          <View style={styles.formCard}>
            {error ? (
              <View style={styles.errorBox}>
                <MaterialIcons name="error-outline" size={18} color={ScrapbookColors.coral} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {/* Pseudo Field */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>VOTRE PSEUDO *</Text>
              <TextInput
                style={styles.input}
                placeholder="ex: AlexGourmand"
                placeholderTextColor={ScrapbookColors.ink + '60'}
                value={pseudo}
                onChangeText={setPseudo}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            {/* Main City Field */}
            <View style={styles.inputGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>VILLE PRINCIPALE *</Text>
                <TouchableOpacity onPress={detectLocation} style={styles.detectBtn} disabled={locating}>
                  {locating ? (
                    <ActivityIndicator size="small" color={ScrapbookColors.coral} />
                  ) : (
                    <>
                      <MaterialIcons name="my-location" size={14} color={ScrapbookColors.coral} />
                      <Text style={styles.detectText}>Ma position</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>

              <GooglePlacesAutocomplete
                placeholder="Rechercher une ville (ex: Paris, Lyon...)"
                onPress={(data) => {
                  const cityName = data.structured_formatting?.main_text || data.description.split(',')[0];
                  setMainCity(cityName);
                }}
                query={{
                  key: GOOGLE_API_KEY,
                  language: 'fr',
                  types: '(cities)',
                }}
                textInputProps={{
                  value: mainCity,
                  onChangeText: (text) => {
                    setMainCity(text);
                  },
                  style: styles.input,
                  placeholderTextColor: ScrapbookColors.ink + '60',
                }}
                styles={{
                  container: { flex: 0 },
                  listView: styles.autocompleteListView,
                  row: styles.autocompleteRow,
                }}
                enablePoweredByContainer={false}
                keyboardShouldPersistTaps="handled"
              />
            </View>

            {/* Submit Button */}
            <TouchableOpacity
              style={[styles.submitBtn, loading && { opacity: 0.7 }]}
              onPress={handleSubmit}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Text style={styles.submitBtnText}>Valider mon profil 🚀</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ScrapbookColors.kraft,
  },
  scrollContent: {
    padding: 24,
    paddingTop: 40,
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logoBadge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: ScrapbookColors.sunflower,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  title: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 30,
    color: ScrapbookColors.ink,
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontFamily: ScrapbookFonts.workSans,
    fontSize: 15,
    color: ScrapbookColors.ink + '90',
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: 12,
  },
  formCard: {
    backgroundColor: ScrapbookColors.card,
    borderRadius: 20,
    padding: 24,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 0,
    elevation: 4,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ScrapbookColors.coral + '15',
    padding: 12,
    borderRadius: 10,
    marginBottom: 20,
    gap: 8,
  },
  errorText: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 13,
    color: ScrapbookColors.coral,
    flex: 1,
  },
  inputGroup: {
    marginBottom: 20,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  label: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 11,
    color: ScrapbookColors.ink + '80',
    letterSpacing: 1,
    marginBottom: 6,
  },
  detectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  detectText: {
    fontFamily: ScrapbookFonts.workSansSemiBold,
    fontSize: 12,
    color: ScrapbookColors.coral,
  },
  input: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 15,
    color: ScrapbookColors.ink,
    backgroundColor: '#FFF',
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  autocompleteListView: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    marginTop: 4,
    elevation: 5,
    zIndex: 9999,
  },
  autocompleteRow: {
    padding: 12,
  },
  submitBtn: {
    backgroundColor: ScrapbookColors.coral,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 0,
    elevation: 4,
  },
  submitBtnText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 16,
    color: '#FFF',
  },
});
