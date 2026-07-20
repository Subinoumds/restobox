import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors, Fonts, FontSizes, BorderRadius, Spacing } from '../constants/Colors';

type ErrorBoundaryProps = {
  error: Error;
  retry: () => void;
};

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Oups !</Text>
      <Text style={styles.message}>{error.message || 'Une erreur est survenue'}</Text>
      <Text style={styles.retry} onPress={retry}>
        Réessayer
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    backgroundColor: Colors.surface,
  },
  title: {
    fontFamily: Fonts.heading,
    fontSize: FontSizes.headlineLg.fontSize,
    color: Colors.error,
    marginBottom: Spacing.sm,
  },
  message: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.bodyLg.fontSize,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  retry: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.labelLg.fontSize,
    color: Colors.primary,
    padding: Spacing.md,
  },
});
