import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors } from '../../constants/Colors';

interface StarRatingProps {
  rating: number;
  maxStars?: number;
  size?: number;
  interactive?: boolean;
  onRatingChange?: (rating: number) => void;
  style?: any;
}

export function StarRating({
  rating,
  maxStars = 5,
  size = 20,
  interactive = false,
  onRatingChange,
  style,
}: StarRatingProps) {
  const handlePress = (starIndex: number, isHalf: boolean) => {
    if (!interactive || !onRatingChange) return;
    const newRating = isHalf ? starIndex + 0.5 : starIndex + 1;
    onRatingChange(newRating);
  };

  const renderStar = (index: number) => {
    const filled = rating >= index + 1;
    const halfFilled = !filled && rating >= index + 0.5;

    if (interactive) {
      return (
        <View key={index} style={{ flexDirection: 'row' }}>
          <TouchableOpacity
            onPress={() => handlePress(index, true)}
            hitSlop={{ top: 8, bottom: 8, left: 4, right: 0 }}
          >
            <View style={{ width: size / 2, overflow: 'hidden' }}>
              <MaterialIcons
                name={filled || halfFilled ? 'star' : 'star-outline'}
                size={size}
                color={filled || halfFilled ? Colors.star : Colors.border}
              />
            </View>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => handlePress(index, false)}
            hitSlop={{ top: 8, bottom: 8, left: 0, right: 4 }}
          >
            <View style={{ width: size / 2, overflow: 'hidden', marginLeft: -(size / 2) }}>
              <View style={{ marginLeft: -(size / 2) }}>
                <MaterialIcons
                  name={filled ? 'star' : 'star-outline'}
                  size={size}
                  color={filled ? Colors.star : Colors.border}
                />
              </View>
            </View>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <MaterialIcons
        key={index}
        name={filled ? 'star' : halfFilled ? 'star-half' : 'star-outline'}
        size={size}
        color={filled || halfFilled ? Colors.star : Colors.border}
      />
    );
  };

  return (
    <View style={[styles.container, style]}>
      {Array.from({ length: maxStars }, (_, i) => renderStar(i))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
