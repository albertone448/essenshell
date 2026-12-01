import { useRouter } from 'expo-router';
import { AlertTriangle, LayoutGrid, MessageSquare } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { useModules } from '@/core/settings/ModulesProvider';
import { type ThemePreference, tokens, useTheme } from '@/core/theme';
import { AppText, Button, ScreenContainer, StatusBadge, SurfaceCard } from '@/shared/ui';

const APPEARANCE_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'Sistema' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
];

/** Shell settings screen grouping Telegram, module management, and appearance. */
export function SettingsScreen() {
  const router = useRouter();
  const { preference, setPreference, colors } = useTheme();
  const { activeModules } = useModules();

  const activeCountLabel =
    activeModules.length === 0
      ? 'Sin activos'
      : activeModules.length === 1
        ? '1 activo'
        : `${activeModules.length} activos`;

  return (
    <ScreenContainer edges={['top', 'left', 'right']}>
      <View style={styles.container}>
        <AppText variant="title-1">Ajustes</AppText>

        <SurfaceCard style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.titleRow}>
              <MessageSquare
                size={tokens.icon.size.md}
                strokeWidth={tokens.icon.strokeWidth}
                color={colors['brand-text']}
              />
              <AppText variant="title-3">Telegram</AppText>
            </View>
            <StatusBadge
              variant="warning"
              label="Sin vincular"
              icon={
                <AlertTriangle
                  size={tokens.icon.size.sm}
                  strokeWidth={tokens.icon.strokeWidth}
                  color={colors.warning}
                />
              }
            />
          </View>

          <AppText variant="body-sm" tone="secondary">
            Vincula tu chat para recibir avisos donde sí los vas a ver.
          </AppText>

          <View style={styles.cardAction}>
            <Button label="Vincular Telegram" variant="secondary" disabled />
            <AppText variant="caption" tone="tertiary">
              Disponible al conectar el servidor en la Fase 4.
            </AppText>
          </View>
        </SurfaceCard>

        <SurfaceCard style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.titleRow}>
              <LayoutGrid
                size={tokens.icon.size.md}
                strokeWidth={tokens.icon.strokeWidth}
                color={colors['brand-text']}
              />
              <AppText variant="title-3">Módulos</AppText>
            </View>
            <StatusBadge
              variant={activeModules.length > 0 ? 'info' : 'neutral'}
              label={activeCountLabel}
            />
          </View>

          <AppText variant="body-sm" tone="secondary">
            Elige qué módulos quieres ver y en qué orden aparecen en Inicio y la barra inferior.
          </AppText>

          <View style={styles.cardAction}>
            <Button
              label="Gestionar módulos"
              variant="secondary"
              onPress={() => router.push('/settings/modules')}
            />
          </View>
        </SurfaceCard>

        <SurfaceCard style={styles.card}>
          <AppText variant="title-3">Apariencia</AppText>
          <AppText variant="body-sm" tone="secondary">
            Sigue la preferencia del sistema por defecto o fija el tema manualmente.
          </AppText>

          <View style={styles.appearanceRow}>
            {APPEARANCE_OPTIONS.map((option) => (
              <Button
                key={option.value}
                label={option.label}
                variant={preference === option.value ? 'primary' : 'secondary'}
                onPress={() => setPreference(option.value)}
              />
            ))}
          </View>
        </SurfaceCard>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: tokens.space['5'],
  },
  card: {
    gap: tokens.space['3'],
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: tokens.space['2'],
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
  },
  cardAction: {
    gap: tokens.space['2'],
    paddingTop: tokens.space['1'],
  },
  appearanceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.space['2'],
  },
});
