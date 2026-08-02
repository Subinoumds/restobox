import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, router } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { ScrapbookColors, ScrapbookFonts } from '../../constants/Colors';
import { MaterialIcons } from '@expo/vector-icons';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const { signIn, signInWithGoogle } = useAuth();

  const handleLogin = async () => {
    if (!email || !password) {
      setError('Veuillez remplir tous les champs');
      return;
    }

    setLoading(true);
    setError('');
    
    const { error } = await signIn(email, password);
    
    if (error) {
      setError(error.message);
      setLoading(false);
    } else {
      router.replace('/(tabs)');
    }
  };

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    setError(null);
    const { error } = await signInWithGoogle();
    setGoogleLoading(false);
    if (error) {
      setError(error.message || 'Erreur de connexion Google.');
      return;
    }

    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('pseudo, main_city')
        .eq('id', session.user.id)
        .maybeSingle();

      if (!profile?.pseudo || !profile?.main_city) {
        router.replace('/complete-profile' as any);
      } else {
        router.replace('/(tabs)');
      }
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView 
        style={{ flex: 1 }} 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {/* Logo & Header */}
          <View style={styles.header}>
            <View style={styles.logoBadge}>
              <Text style={{ fontSize: 32 }}>🍽️</Text>
            </View>
            <Text style={styles.title}>Miamboxd</Text>
            <Text style={styles.subtitle}>Le carnet de bord de vos expériences culinaires.</Text>
          </View>

          {/* Form Card */}
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>Connexion</Text>

            {error ? (
              <View style={styles.errorBox}>
                <MaterialIcons name="error-outline" size={18} color={ScrapbookColors.coral} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {/* Google Sign-In */}
            <TouchableOpacity 
              style={styles.googleBtn}
              onPress={handleGoogleLogin}
              disabled={googleLoading || loading}
              activeOpacity={0.85}
            >
              {googleLoading ? (
                <ActivityIndicator size="small" color={ScrapbookColors.ink} />
              ) : (
                <View style={styles.googleBtnContent}>
                  <Text style={{ fontSize: 18, marginRight: 10 }}>🌐</Text>
                  <Text style={styles.googleBtnText}>Continuer avec Google</Text>
                </View>
              )}
            </TouchableOpacity>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>OU PAR EMAIL</Text>
              <View style={styles.dividerLine} />
            </View>
            
            <View style={styles.inputGroup}>
              <Text style={styles.label}>EMAIL</Text>
              <TextInput
                style={styles.input}
                placeholder="votre@email.com"
                placeholderTextColor={ScrapbookColors.ink + '60'}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
              />
            </View>

            <View style={styles.inputGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>MOT DE PASSE</Text>
                <TouchableOpacity 
                  onPress={() => router.push('/forgot-password' as any)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.forgotPasswordText}>Mot de passe oublié ?</Text>
                </TouchableOpacity>
              </View>
              <TextInput
                style={styles.input}
                placeholder="••••••••"
                placeholderTextColor={ScrapbookColors.ink + '60'}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
              />
            </View>

            <TouchableOpacity 
              style={styles.submitBtn}
              onPress={handleLogin} 
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Text style={styles.submitBtnText}>Se connecter</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Footer Card */}
          <View style={styles.footerCard}>
            <Text style={styles.footerText}>Pas encore de compte ?</Text>
            <Link href="/(auth)/register" asChild>
              <TouchableOpacity activeOpacity={0.7}>
                <Text style={styles.linkText}>Créer un compte</Text>
              </TouchableOpacity>
            </Link>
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
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingVertical: 30,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logoBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: ScrapbookColors.sunflower,
    borderWidth: 3,
    borderColor: ScrapbookColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 0,
    elevation: 4,
    marginBottom: 12,
    transform: [{ rotate: '-4deg' }],
  },
  title: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 40,
    color: ScrapbookColors.ink,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: ScrapbookFonts.caveat,
    fontSize: 20,
    color: ScrapbookColors.ink,
    textAlign: 'center',
    marginTop: 4,
  },
  formCard: {
    backgroundColor: ScrapbookColors.card,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: ScrapbookColors.ink,
    padding: 20,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 5, height: 5 },
    shadowOpacity: 0.25,
    shadowRadius: 0,
    elevation: 4,
  },
  formTitle: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 22,
    color: ScrapbookColors.ink,
    marginBottom: 16,
  },
  googleBtn: {
    backgroundColor: '#FFF',
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 0,
    elevation: 3,
  },
  googleBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleBtnText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 14.5,
    color: ScrapbookColors.ink,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  dividerLine: {
    flex: 1,
    height: 1.5,
    backgroundColor: ScrapbookColors.ink + '20',
  },
  dividerText: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 10.5,
    color: ScrapbookColors.ink + '60',
    paddingHorizontal: 10,
  },
  inputGroup: {
    marginBottom: 14,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  forgotPasswordText: {
    fontFamily: ScrapbookFonts.workSansSemiBold,
    fontSize: 12,
    color: ScrapbookColors.cobalt,
    marginBottom: 6,
  },
  label: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 11,
    color: ScrapbookColors.ink,
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  input: {
    backgroundColor: '#FFF',
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 14,
    color: ScrapbookColors.ink,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: ScrapbookColors.coral + '15',
    borderWidth: 2,
    borderColor: ScrapbookColors.coral,
    borderRadius: 10,
    padding: 10,
    marginBottom: 14,
  },
  errorText: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 12.5,
    color: ScrapbookColors.coral,
    flex: 1,
  },
  submitBtn: {
    backgroundColor: ScrapbookColors.coral,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 18,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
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
  footerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    padding: 14,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 16,
    gap: 6,
  },
  footerText: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 13,
    color: ScrapbookColors.ink,
  },
  linkText: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 13.5,
    color: ScrapbookColors.cobalt,
    textDecorationLine: 'underline',
  },
});
