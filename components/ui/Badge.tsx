import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Fonts, FontSizes, BorderRadius, Spacing } from '../../constants/Colors';

type BadgeVariant = 'verified' | 'pending' | 'rejected' | 'rank' | 'category';

interface BadgeProps {
  variant: BadgeVariant;
  label: string;
  icon?: keyof typeof MaterialIcons.glyphMap;
  style?: any;
}

const BADGE_CONFIG: Record<BadgeVariant, { bg: string; text: string; icon?: keyof typeof MaterialIcons.glyphMap }> = {
  verified: { bg: Colors.surfaceContainerLow, text: Colors.validated, icon: 'verified' },
  pending: { bg: '#FFF3E0', text: Colors.pending, icon: 'schedule' },
  rejected: { bg: Colors.errorContainer, text: Colors.error, icon: 'cancel' },
  rank: { bg: Colors.star + '20', text: Colors.tertiary, icon: 'emoji-events' },
  category: { bg: Colors.surfaceContainerLow, text: Colors.onSurfaceVariant },
};

export function Badge({ variant, label, icon, style }: BadgeProps) {
  const config = BADGE_CONFIG[variant];

  return (
    <View style={[styles.badge, { backgroundColor: config.bg }, style]}>
      {(icon || config.icon) && (
        <MaterialIcons
          name={icon || config.icon!}
          size={14}
          color={config.text}
          style={styles.icon}
        />
      )}
      <Text style={[styles.label, { color: config.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.xs,
    paddingVertical: 4,
    borderRadius: BorderRadius.md,
  },
  icon: {
    marginRight: 4,
  },
  label: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: FontSizes.labelMd.fontSize,
    lineHeight: FontSizes.labelMd.lineHeight,
    fontWeight: '600',
  },
});
