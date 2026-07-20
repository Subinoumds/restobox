import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Fonts, FontSizes, BorderRadius, Spacing, Shadows } from '../../constants/Colors';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: keyof typeof MaterialIcons.glyphMap;
  iconPosition?: 'left' | 'right';
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  iconPosition = 'left',
  loading = false,
  disabled = false,
  fullWidth = false,
  style,
  textStyle,
}: ButtonProps) {
  const buttonStyles = getButtonStyles(variant, size, disabled);
  const textColor = getTextColor(variant, disabled);
  const iconSize = size === 'sm' ? 16 : size === 'lg' ? 22 : 18;

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.85}
      style={[
        styles.base,
        buttonStyles,
        fullWidth && styles.fullWidth,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} size="small" />
      ) : (
        <>
          {icon && iconPosition === 'left' && (
            <MaterialIcons name={icon} size={iconSize} color={textColor} style={styles.iconLeft} />
          )}
          <Text style={[styles.text, { color: textColor, fontSize: FontSizes.labelLg.fontSize }, textStyle]}>
            {title}
          </Text>
          {icon && iconPosition === 'right' && (
            <MaterialIcons name={icon} size={iconSize} color={textColor} style={styles.iconRight} />
          )}
        </>
      )}
    </TouchableOpacity>
  );
}

function getButtonStyles(variant: ButtonVariant, size: ButtonSize, disabled: boolean): ViewStyle {
  const sizeStyles: Record<ButtonSize, ViewStyle> = {
    sm: { paddingHorizontal: Spacing.sm, paddingVertical: 6 },
    md: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
    lg: { paddingHorizontal: Spacing.xl, paddingVertical: 14 },
  };

  const variantStyles: Record<ButtonVariant, ViewStyle> = {
    primary: {
      backgroundColor: disabled ? Colors.outline : Colors.primary,
      ...Shadows.elevated,
    },
    secondary: {
      backgroundColor: disabled ? Colors.surfaceContainerHigh : Colors.secondary,
    },
    outline: {
      backgroundColor: 'transparent',
      borderWidth: 1.5,
      borderColor: disabled ? Colors.outlineVariant : Colors.primary,
    },
    ghost: {
      backgroundColor: 'transparent',
    },
    danger: {
      backgroundColor: disabled ? Colors.outline : Colors.error,
    },
  };

  return { ...sizeStyles[size], ...variantStyles[variant] };
}

function getTextColor(variant: ButtonVariant, disabled: boolean): string {
  if (disabled) {
    return variant === 'outline' || variant === 'ghost' ? Colors.outline : Colors.surfaceContainerHighest;
  }
  switch (variant) {
    case 'primary':
    case 'secondary':
    case 'danger':
      return Colors.onPrimary;
    case 'outline':
      return Colors.primary;
    case 'ghost':
      return Colors.primary;
  }
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BorderRadius.full,
  },
  fullWidth: {
    width: '100%',
  },
  text: {
    fontFamily: Fonts.bodySemiBold,
    fontWeight: '600',
    letterSpacing: 0.6,
  },
  iconLeft: {
    marginRight: Spacing.xs,
  },
  iconRight: {
    marginLeft: Spacing.xs,
  },
});
