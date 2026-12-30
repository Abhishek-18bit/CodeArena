import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import { colors, radius, spacing } from '../../theme/tokens';

interface CardProps {
  children: ReactNode;
  style?: ViewStyle;
}

export function Card({ children, style }: CardProps) {
  return <View style={[styles.card, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Platform.OS === 'web' ? colors.surfaceMatte : colors.surface,
    borderColor: colors.border,
    borderTopColor: colors.rimTop,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
    ...(Platform.OS === 'web'
      ? ({
          boxShadow:
            '0 14px 34px rgba(0, 0, 0, 0.52), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
        } as object)
      : {}),
  },
});
