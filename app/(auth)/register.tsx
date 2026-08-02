import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator, LogBox } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

LogBox.ignoreLogs(['VirtualizedLists should never be nested']);
import { Link, router } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { useAlert } from '../../contexts/AlertContext';
import { supabase } from '../../lib/supabase';
import { ScrapbookColors, ScrapbookFonts } from '../../constants/Colors';
import { MaterialIcons } from '@expo/vector-icons';
import { GooglePlacesAutocomplete } from 'react-native-google-places-autocomplete';

export default function RegisterScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pseudo, setPseudo] = useState('');
  const [mainCity, setMainCity] = useState('');
  const [isCitySelected, setIsCitySelected] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pseudoError, setPseudoError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  
  const { signUp, signInWithGoogle } = useAuth();
  const { showAlert } = useAlert();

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

  const handleRegister = async () => {
    setError(null);
    setPseudoError(null);
    setEmailError(null);

    if (!email || !password || !pseudo || !mainCity.trim() || !isCitySelected) {
      setError('Veuillez remplir tous les champs obligatoires (*) et sélectionner une ville valide.');
      return;
    }

    setLoading(true);

    // Vérification préalable du pseudo pour une erreur précise
    const { count } = await supabase
      .from('profiles')
      .select('*', { count: 'exact', head: true })
      .ilike('pseudo', pseudo);

    if (count && count > 0) {
      setPseudoError('Ce pseudo est déjà pris, veuillez en choisir un autre.');
      setLoading(false);
      return;
    }
    
    const { error } = await signUp(email, password, pseudo, mainCity || undefined);
    
    if (error) {
      const msg = typeof error === 'string' ? error : error.message || 'Erreur inconnue';
      if (msg.includes('User already registered') || msg.includes('already in use')) {
        setEmailError('Cet email est déjà utilisé par un autre compte.');
      } else if (msg.includes('unexpected_failure') || msg.includes('500')) {
        setError("Impossible d'envoyer le mail de confirmation. Le serveur SMTP e-mail (Gmail/Supabase) a rejeté la connexion. Vérifiez vos identifiants SMTP dans Supabase.");
      } else {
        setError('Erreur lors de l\'inscription : ' + msg);
      }
      setLoading(false);
    } else {
      setLoading(false);
      showAlert(
        'Vérifiez votre boîte mail 📬',
        `Un e-mail de confirmation vient d'être envoyé à ${email}.\n\nVeuillez cliquer sur le lien reçu pour valider votre compte avant de vous connecter.`,
        [
          { 
            text: 'J\'ai compris', 
            onPress: () => router.replace('/(auth)/login') 
          }
        ]
      );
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
              <Text style={{ fontSize: 32 }}>✍️</Text>
            </View>
            <Text style={styles.title}>Rejoindre Miamboxd</Text>
            <Text style={styles.subtitle}>Créez votre profil pour commencer à noter vos restaurants.</Text>
          </View>

          {/* Form Card */}
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>Inscription</Text>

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
              <Text style={styles.label}>PSEUDO *</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: Sophie M."
                placeholderTextColor={ScrapbookColors.ink + '60'}
                value={pseudo}
                onChangeText={setPseudo}
                autoCapitalize="words"
              />
              {pseudoError ? <Text style={styles.fieldErrorText}>{pseudoError}</Text> : null}
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>EMAIL *</Text>
              <TextInput
                style={styles.input}
                placeholder="votre@email.com"
                placeholderTextColor={ScrapbookColors.ink + '60'}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
              />
              {emailError ? <Text style={styles.fieldErrorText}>{emailError}</Text> : null}
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>MOT DE PASSE *</Text>
              <TextInput
                style={styles.input}
                placeholder="••••••••"
                placeholderTextColor={ScrapbookColors.ink + '60'}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
              />
            </View>

            <View style={[styles.inputGroup, { zIndex: 1000 }]}>
              <Text style={styles.label}>VILLE PRINCIPALE *</Text>
              <GooglePlacesAutocomplete
                placeholder="Ex: Paris, Lyon..."
                onPress={(data) => {
                  setMainCity(data.description);
                  setIsCitySelected(true);
                }}
                textInputProps={{
                  onChangeText: (text) => {
                    setMainCity(text);
                    setIsCitySelected(false);
                  },
                  placeholderTextColor: ScrapbookColors.ink + '60',
                }}
                query={{
                  key: process.env.EXPO_PUBLIC_GOOGLE_PLACES_API_KEY,
                  language: 'fr',
                  types: '(cities)',
                  components: 'country:fr',
                }}
                styles={{
                  textInput: [styles.input, { marginBottom: 0 }],
                  container: { flex: 0 },
                  listView: {
                    position: 'absolute',
                    top: 52,
                    zIndex: 1000,
                    width: '100%',
                    backgroundColor: ScrapbookColors.card,
                    borderRadius: 12,
                    borderWidth: 2.5,
                    borderColor: ScrapbookColors.ink,
                    shadowColor: ScrapbookColors.ink,
                    shadowOffset: { width: 3, height: 3 },
                    shadowOpacity: 0.3,
                    shadowRadius: 0,
                    elevation: 5,
                  }
                }}
                fetchDetails={false}
                enablePoweredByContainer={false}
                keyboardShouldPersistTaps="handled"
                keepResultsAfterBlur={true}
              />
            </View>

            <TouchableOpacity 
              style={styles.submitBtn}
              onPress={handleRegister} 
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Text style={styles.submitBtnText}>S'inscrire</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Footer Card */}
          <View style={styles.footerCard}>
            <Text style={styles.footerText}>Déjà un compte ?</Text>
            <Link href="/(auth)/login" asChild>
              <TouchableOpacity activeOpacity={0.7}>
                <Text style={styles.linkText}>Se connecter</Text>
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
    marginBottom: 20,
  },
  logoBadge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: ScrapbookColors.teal,
    borderWidth: 3,
    borderColor: ScrapbookColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 0,
    elevation: 4,
    marginBottom: 10,
    transform: [{ rotate: '3deg' }],
  },
  title: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 34,
    color: ScrapbookColors.ink,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: ScrapbookFonts.caveat,
    fontSize: 19,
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
  fieldErrorText: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 12,
    color: ScrapbookColors.coral,
    marginTop: 4,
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
