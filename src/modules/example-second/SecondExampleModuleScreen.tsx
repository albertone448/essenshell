import { Compass } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { AppText, StatusBadge, SurfaceCard } from '@/shared/ui';

/** Second minimal example module used to verify ordering, favorites, and toggling. */
export function SecondExampleModuleScreen() {
  const { colors } = useTheme();

  return (
    <View style={styles.stack}>
      <SurfaceCard style={styles.card}>
        <View style={styles.headerRow}>
          <View style={[styles.iconBadge, { backgroundColor: colors['brand-subtle'] }]}>
            <Compass
              size={tokens.icon.size.md}
              strokeWidth={tokens.icon.strokeWidth}
              color={colors['brand-text']}
            />
          </View>
          <StatusBadge label="Ejemplo" variant="neutral" />
        </View>

        <AppText variant="title-2">Segundo ejemplo</AppText>
        <AppText variant="body" tone="secondary">
          Sirve para comprobar la activación, desactivación y el orden de aparición en Inicio y en
          la barra de navegación.
        </AppText>
      </SurfaceCard>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: tokens.space['4'],
  },
  card: {
    gap: tokens.space['3'],
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space['2'],
  },
  iconBadge: {
    width: tokens.layout.minTouchTarget,
    height: tokens.layout.minTouchTarget,
    borderRadius: tokens.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
