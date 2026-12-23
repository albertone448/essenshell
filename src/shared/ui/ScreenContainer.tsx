import { type PropsWithChildren, type ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { type Edge, SafeAreaView } from 'react-native-safe-area-context';

import { getResponsiveGutter, tokens, useTheme } from '@/core/theme';

export interface ScreenContainerProps extends PropsWithChildren {
  scroll?: boolean;
  edges?: Edge[];
  contentStyle?: ViewStyle;
  /** Optional viewport-pinned overlay (e.g. module quick-action FAB) rendered outside ScrollView. */
  overlay?: ReactNode;
}

/** Root screen wrapper enforcing background color, safe areas, responsive gutter, and max width. */
export function ScreenContainer({
  scroll = true,
  edges = ['top', 'bottom', 'left', 'right'],
  contentStyle,
  overlay,
  children,
}: ScreenContainerProps) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const gutter = getResponsiveGutter(width);

  const innerContent = (
    <View
      style={[
        styles.inner,
        {
          paddingHorizontal: gutter,
          paddingVertical: tokens.space['6'],
        },
        contentStyle,
      ]}
    >
      {children}
    </View>
  );

  return (
    <SafeAreaView edges={edges} style={[styles.safeArea, { backgroundColor: colors.bg }]}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {innerContent}
        </ScrollView>
      ) : (
        <View style={styles.flex}>{innerContent}</View>
      )}
      {overlay}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  inner: {
    width: '100%',
    maxWidth: tokens.layout.contentMaxWidth,
    alignSelf: 'center',
    flexGrow: 1,
  },
});
