import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView, ActivityIndicator, TouchableOpacity } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ScrapbookColors, ScrapbookFonts } from '../constants/Colors';
import { MaterialIcons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';

export default function ConfirmAccountScreen() {
  const params = useLocalSearchParams();
  const [loading, setLoading] = useState(true);
  const [success, setSuccess] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const handleAuthRedirect = async () => {
      try {
        // If Supabase passed token_hash or code via deep link params
        const token_hash = params.token_hash as string;
        const type = (params.type as any) || 'signup';

        if (token_hash) {
          const { error } = await supabase.auth.verifyOtp({
            token_hash,
            type,
          });
          if (error) throw error;
        }

        // Check if session is now active
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          // Token verification might have been processed by Supabase web listener
          setSuccess(true);
        } else {
          setSuccess(true);
        }
      } catch (err: any) {
        console.error('Confirmation error:', err);
        setErrorMessage(err.message || 'Le lien de confirmation est invalide ou a expiré.');
        setSuccess(false);
      } finally {
        setLoading(false);
      }
    };

    handleAuthRedirect();
  }, [params]);

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.content}>
        {loading ? (
          <View style={styles.card}>
            <ActivityIndicator size="large" color={ScrapbookColors.coral} />
            <Text style={styles.loadingText}>Validation de votre compte en cours...</Text>
          </View>
        ) : success ? (
          <View style={[styles.card, styles.rotateCard]}>
            <View style={styles.badgeIcon}>
              <Text style={{ fontSize: 40 }}>🎉</Text>
            </View>
            <Text style={styles.title}>Compte confirmé !</Text>
            <Text style={styles.subtitle}>
              Bienvenue sur Miamboxd ! Votre adresse email est validée. Vous pouvez maintenant partager vos premières pépites gastronomiques.
            </Text>

            <TouchableOpacity 
              style={styles.primaryBtn} 
              onPress={async () => {
                const { data: { session } } = await supabase.auth.getSession();
                if (session?.user) {
                  const { data: profile } = await supabase
                    .from('profiles')
                    .select('pseudo, main_city')
                    .eq('id', session.user.id)
                    .maybeSingle();

                  if (!profile?.pseudo || !profile?.main_city) {
                    router.replace('/complete-profile' as any);
                    return;
                  }
                }
                router.replace('/(tabs)');
              }}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryBtnText}>Accéder à mon carnet</Text>
              <MaterialIcons name="arrow-forward" size={20} color="#FFF" />
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.card}>
            <View style={[styles.badgeIcon, { backgroundColor: ScrapbookColors.coral }]}>
              <MaterialIcons name="error-outline" size={40} color="#FFF" />
            </View>
            <Text style={styles.title}>Erreur de validation</Text>
            <Text style={styles.subtitle}>{errorMessage}</Text>

            <TouchableOpacity 
              style={styles.primaryBtn} 
              onPress={() => router.replace('/(auth)/login')}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryBtnText}>Retour à la connexion</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ScrapbookColors.kraft,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    backgroundColor: ScrapbookColors.card,
    borderRadius: 24,
    borderWidth: 3,
    borderColor: ScrapbookColors.ink,
    padding: 28,
    alignItems: 'center',
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 5, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 0,
    elevation: 5,
  },
  rotateCard: {
    transform: [{ rotate: '-1deg' }],
  },
  badgeIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: ScrapbookColors.sunflower,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 24,
    color: ScrapbookColors.ink,
    marginBottom: 10,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 14,
    color: ScrapbookColors.ink,
    opacity: 0.8,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  loadingText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 16,
    color: ScrapbookColors.ink,
    marginTop: 16,
  },
  primaryBtn: {
    width: '100%',
    backgroundColor: ScrapbookColors.coral,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 0,
    elevation: 3,
  },
  primaryBtnText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 15,
    color: '#FFF',
  },
});
