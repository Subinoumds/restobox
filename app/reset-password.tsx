import React, { useEffect, useState } from 'react';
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
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as Linking from 'expo-linking';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useAlert } from '../contexts/AlertContext';
import { ScrapbookColors, ScrapbookFonts } from '../constants/Colors';
import { MaterialIcons } from '@expo/vector-icons';

export default function ResetPasswordScreen() {
  const params = useLocalSearchParams();
  const { refreshProfile } = useAuth();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [validatingSession, setValidatingSession] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { showAlert } = useAlert();

  const establishSession = async () => {
    try {
      // 1. Check existing active session
      const { data: { session: existingSession } } = await supabase.auth.getSession();
      if (existingSession) return existingSession;

      // 2. Check params from Expo Router useLocalSearchParams()
      const accessToken = params.access_token as string;
      const refreshToken = params.refresh_token as string;
      const code = params.code as string;
      const tokenHash = (params.token_hash || params.token) as string;
      const type = (params.type as any) || 'recovery';

      if (accessToken && refreshToken) {
        const { data } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (data.session) return data.session;
      } else if (code) {
        const { data } = await supabase.auth.exchangeCodeForSession(code);
        if (data.session) return data.session;
      } else if (tokenHash) {
        const { data } = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type,
        });
        if (data.session) return data.session;
      }

      // 3. Fallback: Check raw Linking URL
      const initialUrl = await Linking.getInitialURL();
      if (initialUrl) {
        const urlParts = initialUrl.split('#');
        const queryParts = initialUrl.split('?');
        const paramsString = urlParts[1] || queryParts[1] || '';
        const searchParams = new URLSearchParams(paramsString);

        const urlAccess = searchParams.get('access_token');
        const urlRefresh = searchParams.get('refresh_token');
        const urlCode = searchParams.get('code');
        const urlTokenHash = searchParams.get('token_hash') || searchParams.get('token');

        if (urlAccess && urlRefresh) {
          const { data } = await supabase.auth.setSession({
            access_token: urlAccess,
            refresh_token: urlRefresh,
          });
          if (data.session) return data.session;
        } else if (urlCode) {
          const { data } = await supabase.auth.exchangeCodeForSession(urlCode);
          if (data.session) return data.session;
        } else if (urlTokenHash) {
          const { data } = await supabase.auth.verifyOtp({
            token_hash: urlTokenHash,
            type: 'recovery',
          });
          if (data.session) return data.session;
        }
      }
    } catch (e) {
      console.error('[ResetPassword] Session establish error:', e);
    }

    const { data: { session: finalCheck } } = await supabase.auth.getSession();
    return finalCheck;
  };

  useEffect(() => {
    let isMounted = true;

    const initSession = async () => {
      setValidatingSession(true);
      await establishSession();
      if (isMounted) setValidatingSession(false);
    };

    initSession();

    // Safety timeout: Never stay stuck loading for more than 2 seconds!
    const timer = setTimeout(() => {
      if (isMounted) setValidatingSession(false);
    }, 2000);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [params]);

  const handleUpdatePassword = async () => {
    setError(null);

    if (!newPassword || newPassword.length < 6) {
      setError('Le mot de passe doit comporter au moins 6 caractères.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }

    setLoading(true);

    try {
      // Ensure session is established before updating password
      await establishSession();

      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) throw updateError;

      await refreshProfile();

      const { data: { session: updatedSession } } = await supabase.auth.getSession();
      if (updatedSession?.user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('pseudo, main_city')
          .eq('id', updatedSession.user.id)
          .maybeSingle();

        if (!profile?.pseudo || !profile?.main_city) {
          showAlert(
            'Mot de passe mis à jour ! 🔐',
            'Votre mot de passe a été modifié. Veuillez compléter votre profil.',
            [
              {
                text: 'Continuer',
                onPress: () => router.replace('/complete-profile' as any),
              },
            ]
          );
        } else {
          showAlert(
            'Mot de passe mis à jour ! 🎉',
            'Votre mot de passe a été modifié avec succès. Bienvenue !',
            [
              {
                text: 'Accéder à mon carnet',
                onPress: () => router.replace('/(tabs)'),
              },
            ]
          );
        }
      } else {
        router.replace('/(tabs)');
      }
    } catch (err: any) {
      console.error('Update password error:', err);
      setError(err.message || 'Impossible de réinitialiser le mot de passe.');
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
              <Text style={{ fontSize: 32 }}>🔑</Text>
            </View>
            <Text style={styles.title}>Nouveau mot de passe</Text>
            <Text style={styles.subtitle}>
              Saisissez votre nouveau mot de passe ci-dessous pour sécuriser votre compte Miamboxd.
            </Text>
          </View>

          {/* Form Card */}
          <View style={styles.formCard}>
            {validatingSession ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator size="small" color={ScrapbookColors.coral} />
                <Text style={styles.loadingText}>Vérification du lien sécurisé...</Text>
              </View>
            ) : null}

            {error ? (
              <View style={styles.errorBox}>
                <MaterialIcons name="error-outline" size={18} color={ScrapbookColors.coral} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {/* New Password */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>NOUVEAU MOT DE PASSE *</Text>
              <TextInput
                style={styles.input}
                placeholder="••••••••"
                placeholderTextColor={ScrapbookColors.ink + '60'}
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry
              />
            </View>

            {/* Confirm Password */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>CONFIRMER LE MOT DE PASSE *</Text>
              <TextInput
                style={styles.input}
                placeholder="••••••••"
                placeholderTextColor={ScrapbookColors.ink + '60'}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
              />
            </View>

            {/* Submit Button */}
            <TouchableOpacity
              style={[styles.submitBtn, (loading || validatingSession) && { opacity: 0.7 }]}
              onPress={handleUpdatePassword}
              disabled={loading || validatingSession}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Text style={styles.submitBtnText}>Enregistrer le mot de passe</Text>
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
    marginBottom: 28,
  },
  logoBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: ScrapbookColors.teal,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 0,
    elevation: 3,
  },
  title: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 26,
    color: ScrapbookColors.ink,
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontFamily: ScrapbookFonts.workSans,
    fontSize: 14,
    color: ScrapbookColors.ink + '90',
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 10,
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
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: ScrapbookColors.card,
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
  },
  loadingText: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 13,
    color: ScrapbookColors.ink,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ScrapbookColors.coral + '15',
    borderWidth: 2,
    borderColor: ScrapbookColors.coral,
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
    marginBottom: 18,
  },
  label: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 11,
    color: ScrapbookColors.ink + '80',
    letterSpacing: 1,
    marginBottom: 6,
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
  submitBtn: {
    backgroundColor: ScrapbookColors.coral,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 0,
    elevation: 3,
  },
  submitBtnText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 15,
    color: '#FFF',
  },
});
