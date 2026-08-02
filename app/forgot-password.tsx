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
import * as Linking from 'expo-linking';
import { makeRedirectUri } from 'expo-auth-session';
import { supabase } from '../lib/supabase';
import { useAlert } from '../contexts/AlertContext';
import { ScrapbookColors, ScrapbookFonts } from '../constants/Colors';
import { MaterialIcons } from '@expo/vector-icons';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { showAlert } = useAlert();

  const handleResetPassword = async () => {
    if (loading || sent) return;
    setError(null);
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      setError('Veuillez entrer votre adresse email.');
      return;
    }

    setLoading(true);

    try {
      const redirectUrl = makeRedirectUri({
        scheme: 'miamboxd',
        path: 'reset-password',
      });
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo: redirectUrl,
      });

      if (resetError) throw resetError;

      setSent(true);
      showAlert(
        'E-mail envoyé ! 📬',
        `Un lien de réinitialisation de mot de passe a été envoyé à ${trimmedEmail}.\n\nVeuillez vérifier vos e-mails.`,
      );
    } catch (err: any) {
      console.error('Reset password error:', err);
      setError(err.message || 'Impossible d\'envoyer le lien de réinitialisation.');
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
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => router.back()}
              activeOpacity={0.7}
            >
              <MaterialIcons name="arrow-back" size={24} color={ScrapbookColors.ink} />
            </TouchableOpacity>

            <View style={styles.logoBadge}>
              <Text style={{ fontSize: 32 }}>🔐</Text>
            </View>
            <Text style={styles.title}>Mot de passe oublié ?</Text>
            <Text style={styles.subtitle}>
              Entrez l'adresse e-mail associée à votre compte Miamboxd. Nous vous enverrons un lien pour créer un nouveau mot de passe.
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

            {sent ? (
              <View style={styles.successBox}>
                <MaterialIcons name="check-circle-outline" size={24} color={ScrapbookColors.teal} />
                <Text style={styles.successText}>
                  Un e-mail de réinitialisation a été envoyé à <Text style={{ fontFamily: ScrapbookFonts.workSansBold }}>{email}</Text>. Cliquez sur le lien reçu pour modifier votre mot de passe.
                </Text>
              </View>
            ) : (
              <>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>ADRESSE EMAIL</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="votre@email.com"
                    placeholderTextColor={ScrapbookColors.ink + '60'}
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    autoCorrect={false}
                  />
                </View>

                <TouchableOpacity
                  style={[styles.submitBtn, loading && { opacity: 0.7 }]}
                  onPress={handleResetPassword}
                  disabled={loading}
                  activeOpacity={0.85}
                >
                  {loading ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <Text style={styles.submitBtnText}>Envoyer le lien de réinitialisation</Text>
                  )}
                </TouchableOpacity>
              </>
            )}

            <TouchableOpacity
              style={styles.backLinkBtn}
              onPress={() => router.replace('/(auth)/login')}
              activeOpacity={0.7}
            >
              <Text style={styles.backLinkText}>Retour à la connexion</Text>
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
    paddingTop: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 28,
  },
  backBtn: {
    alignSelf: 'flex-start',
    padding: 8,
    borderRadius: 12,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    marginBottom: 16,
  },
  logoBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: ScrapbookColors.sunflower,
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
  successBox: {
    alignItems: 'center',
    backgroundColor: ScrapbookColors.teal + '15',
    borderWidth: 2,
    borderColor: ScrapbookColors.teal,
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
    gap: 10,
  },
  successText: {
    fontFamily: ScrapbookFonts.workSans,
    fontSize: 14,
    color: ScrapbookColors.ink,
    textAlign: 'center',
    lineHeight: 20,
  },
  inputGroup: {
    marginBottom: 20,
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
    marginTop: 4,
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
  backLinkBtn: {
    alignItems: 'center',
    marginTop: 18,
  },
  backLinkText: {
    fontFamily: ScrapbookFonts.workSansBold,
    fontSize: 14,
    color: ScrapbookColors.cobalt,
  },
});
