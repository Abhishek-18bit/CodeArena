import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing } from '../../theme/tokens';
import { SculpturalBackdrop } from './SculpturalBackdrop';

interface ScreenProps {
  children: ReactNode;
  scroll?: boolean;
  maxWidth?: number | 'full';
}

export function Screen({ children, scroll = false, maxWidth = 1440 }: ScreenProps) {
  const innerConstraint =
    maxWidth === 'full' ? styles.fullWidth : [styles.constrained, { maxWidth }];

  return (
    <SafeAreaView style={styles.safe}>
      <SculpturalBackdrop intensity={maxWidth === 'full' ? 'subtle' : 'normal'} />
      {scroll ? (
        <ScrollView
          style={styles.foreground}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={innerConstraint}>{children}</View>
        </ScrollView>
      ) : (
        <View style={[styles.content, styles.foreground]}>
          <View style={[innerConstraint, { flex: 1 }]}>{children}</View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
    position: 'relative',
  },
  foreground: {
    position: 'relative',
    zIndex: 1,
    backgroundColor: 'transparent',
  },
  content: {
    flex: 1,
    padding: spacing.lg,
  },
  scrollContent: {
    flexGrow: 1,
    padding: spacing.lg,
  },
  constrained: {
    width: '100%',
    alignSelf: 'center',
    gap: spacing.md,
  },
  fullWidth: {
    width: '100%',
    gap: spacing.md,
  },
});
