import { Layers } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { AppText, StatusBadge, SurfaceCard } from '@/shared/ui';

/** Minimal template screen for the primary example module. */
export function ExampleModuleScreen() {
  const { colors } = useTheme();

  return (
    <View style={styles.stack}>
      <SurfaceCard style={styles.card}>
        <View style={styles.headerRow}>
          <View style={[styles.iconBadge, { backgroundColor: colors['brand-subtle'] }]}>
            <Layers
              size={tokens.icon.size.md}
              strokeWidth={tokens.icon.strokeWidth}
              color={colors['brand-text']}
            />
          </View>
          <StatusBadge label="Plantilla" variant="info" />
        </View>

        <AppText variant="title-2">Módulo de ejemplo</AppText>
        <AppText variant="body" tone="secondary">
          Este módulo demuestra cómo vive cada sección independiente dentro de Essenshell, usando
          los mismos tokens y componentes del shell sin modificar el núcleo.
        </AppText>
      </SurfaceCard>

      <SurfaceCard variant="sunken" style={styles.card}>
        <AppText variant="title-3">Aislamiento modular</AppText>
        <AppText variant="body-sm" tone="secondary">
          Cuando desactivas este módulo en Ajustes, desaparece de Inicio y de la navegación, pero
          conserva su estructura y datos intactos.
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
