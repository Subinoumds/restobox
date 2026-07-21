import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView, LogBox } from 'react-native';

LogBox.ignoreLogs(['VirtualizedLists should never be nested']);
import { Link, router } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { Colors, Fonts, FontSizes, BorderRadius, Spacing } from '../../constants/Colors';
import { Button } from '../../components/ui/Button';
import { GooglePlacesAutocomplete } from 'react-native-google-places-autocomplete';

export default function RegisterScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pseudo, setPseudo] = useState('');
  const [mainCity, setMainCity] = useState('');
  const [isCitySelected, setIsCitySelected] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pseudoError, setPseudoError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [focusedInput, setFocusedInput] = useState<string | null>(null);
  
  const { signUp } = useAuth();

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
    const { count, error: pseudoCheckError } = await supabase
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
      if (error.message.includes('User already registered') || error.message.includes('already in use')) {
        setEmailError('Cet email est déjà utilisé par un autre compte.');
      } else {
        setError('Erreur lors de l\'inscription : ' + error.message);
      }
      setLoading(false);
    } else {
      router.replace('/(tabs)');
    }
  };

  return (
    <KeyboardAvoidingView 
      style={styles.container} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text style={styles.title}>Rejoindre GastroLog</Text>
          <Text style={styles.subtitle}>Créez votre profil pour commencer à noter vos restaurants.</Text>
        </View>

        <View style={styles.form}>
          {error ? <Text style={styles.errorText}>{error}</Text> : null}
          
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Pseudo *</Text>
            <TextInput
              style={styles.input}
              placeholder={focusedInput === 'pseudo' ? '' : 'Ex: Sophie M.'}
              placeholderTextColor={Colors.onSurfaceVariant}
              value={pseudo}
              onChangeText={setPseudo}
              onFocus={() => setFocusedInput('pseudo')}
              onBlur={() => setFocusedInput(null)}
              autoCapitalize="words"
            />
            {pseudoError ? <Text style={styles.fieldErrorText}>{pseudoError}</Text> : null}
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Email *</Text>
            <TextInput
              style={styles.input}
              placeholder={focusedInput === 'email' ? '' : 'votre@email.com'}
              placeholderTextColor={Colors.onSurfaceVariant}
              value={email}
              onChangeText={setEmail}
              onFocus={() => setFocusedInput('email')}
              onBlur={() => setFocusedInput(null)}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            {emailError ? <Text style={styles.fieldErrorText}>{emailError}</Text> : null}
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Mot de passe *</Text>
            <TextInput
              style={styles.input}
              placeholder={focusedInput === 'password' ? '' : '••••••••'}
              placeholderTextColor={Colors.onSurfaceVariant}
              value={password}
              onChangeText={setPassword}
              onFocus={() => setFocusedInput('password')}
              onBlur={() => setFocusedInput(null)}
              secureTextEntry
            />
          </View>

          <View style={[styles.inputGroup, { zIndex: 1000 }]}>
            <Text style={styles.label}>Ville principale *</Text>
            <GooglePlacesAutocomplete
              placeholder={focusedInput === 'city' ? '' : 'Ex: Paris, Lyon...'}
              onPress={(data) => {
                setMainCity(data.description);
                setIsCitySelected(true);
              }}
              textInputProps={{
                onChangeText: (text) => {
                  setMainCity(text);
                  setIsCitySelected(false);
                },
                placeholderTextColor: Colors.onSurfaceVariant,
                onFocus: () => setFocusedInput('city'),
                onBlur: () => setFocusedInput(null),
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
                listView: { position: 'absolute', top: 52, zIndex: 1000, width: '100%', backgroundColor: Colors.surfaceContainerLowest, elevation: 5, borderRadius: BorderRadius.md, borderWidth: 1, borderColor: Colors.border }
              }}
              fetchDetails={false}
              enablePoweredByContainer={false}
              keyboardShouldPersistTaps="handled"
              keepResultsAfterBlur={true}
            />
          </View>

          <Button 
            title="S'inscrire" 
            onPress={handleRegister} 
            loading={loading}
            fullWidth
            style={styles.submitButton}
          />
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Déjà un compte ?</Text>
          <Link href="/(auth)/login" asChild>
            <TouchableOpacity>
              <Text style={styles.linkText}>Se connecter</Text>
            </TouchableOpacity>
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.surfaceCream,
  },
  scrollContent: {
    flexGrow: 1,
    padding: Spacing.xl,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  title: {
    fontFamily: Fonts.heading,
    fontSize: FontSizes.headlineLg.fontSize,
    color: Colors.primary,
    marginBottom: Spacing.xs,
  },
  subtitle: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.bodyLg.fontSize,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
  },
  form: {
    width: '100%',
  },
  inputGroup: {
    marginBottom: Spacing.md,
  },
  label: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.bodyMd.fontSize,
    color: Colors.onSurface,
    marginBottom: Spacing.xs,
  },
  input: {
    backgroundColor: Colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    fontFamily: Fonts.body,
    fontSize: FontSizes.bodyLg.fontSize,
    color: Colors.onSurface,
  },
  errorText: {
    fontFamily: Fonts.body,
    color: Colors.error,
    marginBottom: Spacing.md,
    textAlign: 'center',
  },
  fieldErrorText: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.labelLg.fontSize,
    color: Colors.error,
    marginTop: Spacing.xs,
  },
  submitButton: {
    marginTop: Spacing.md,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: Spacing.xl,
    gap: Spacing.xs,
  },
  footerText: {
    fontFamily: Fonts.body,
    color: Colors.onSurfaceVariant,
  },
  linkText: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.primary,
  },
});
