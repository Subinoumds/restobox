import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Skeleton } from './ui/Skeleton';
import { Colors, Spacing, BorderRadius } from '../constants/Colors';

export function ReviewSkeleton() {
  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.userInfo}>
          <Skeleton width={40} height={40} borderRadius={20} />
          <View style={styles.userTextInfo}>
            <Skeleton width={120} height={16} borderRadius={4} />
            <View style={{ height: 4 }} />
            <Skeleton width={80} height={12} borderRadius={4} />
          </View>
        </View>
      </View>

      {/* Content */}
      <View style={styles.content}>
        <Skeleton width={180} height={20} borderRadius={4} />
        <View style={{ height: 8 }} />
        <Skeleton width={100} height={20} borderRadius={4} />
        <View style={{ height: 12 }} />
        
        {/* Review Text */}
        <Skeleton width="100%" height={14} borderRadius={4} />
        <View style={{ height: 6 }} />
        <Skeleton width="85%" height={14} borderRadius={4} />
        <View style={{ height: 6 }} />
        <Skeleton width="60%" height={14} borderRadius={4} />
      </View>

      {/* Image Container */}
      <View style={styles.imageContainer}>
        <Skeleton width="100%" height={200} borderRadius={BorderRadius.sm} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  userTextInfo: {
    marginLeft: Spacing.sm,
    justifyContent: 'center',
  },
  content: {
    marginBottom: Spacing.md,
  },
  imageContainer: {
    marginTop: Spacing.xs,
  },
});
