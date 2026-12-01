import { Check, Moon, Sun, Monitor } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { type ThemePreference, tokens, useTheme } from '@/core/theme';
import { AppText, Button, ScreenContainer, StatusBadge, SurfaceCard, TextField } from '@/shared/ui';

const PREFERENCE_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'Sistema' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
];

export default function IndexScreen() {
  const { preference, setPreference, colorScheme, colors, reduceMotion } = useTheme();
  const [sampleValue, setSampleValue] = useState('');

  const themeIcon =
    preference === 'dark' ? (
      <Moon size={tokens.icon.size.sm} strokeWidth={tokens.icon.strokeWidth} color={colors.info} />
    ) : preference === 'light' ? (
      <Sun size={tokens.icon.size.sm} strokeWidth={tokens.icon.strokeWidth} color={colors.info} />
    ) : (
      <Monitor
        size={tokens.icon.size.sm}
        strokeWidth={tokens.icon.strokeWidth}
        color={colors.info}
      />
    );

  return (
    <ScreenContainer>
      <View style={styles.stack}>
        <SurfaceCard style={styles.section}>
          <View style={styles.headerRow}>
            <AppText variant="overline" tone="brand">
              ESSENSHELL · TEMA Y UI BASE
            </AppText>
            <StatusBadge
              variant="info"
              label={colorScheme === 'dark' ? 'Tema oscuro' : 'Tema claro'}
              icon={themeIcon}
            />
          </View>

          <AppText variant="title-1">Sistema visual listo</AppText>
          <AppText variant="body" tone="secondary">
            Tipografía Manrope cargada desde tokens, preferencia de apariencia guardada en el
            dispositivo y componentes accesibles.
          </AppText>

          <StatusBadge
            variant="success"
            label={reduceMotion ? 'Reducir movimiento: activo' : 'Movimiento estándar'}
            icon={
              <Check
                size={tokens.icon.size.sm}
                strokeWidth={tokens.icon.strokeWidth}
                color={colors.success}
              />
            }
          />
        </SurfaceCard>

        <SurfaceCard style={styles.section}>
          <AppText variant="title-3">Apariencia</AppText>
          <AppText variant="body-sm" tone="secondary">
            Elige cómo se ve la app. La preferencia se conserva al recargar.
          </AppText>

          <View style={styles.actionsRow}>
            {PREFERENCE_OPTIONS.map((option) => (
              <Button
                key={option.value}
                label={option.label}
                variant={preference === option.value ? 'primary' : 'secondary'}
                onPress={() => setPreference(option.value)}
              />
            ))}
          </View>
        </SurfaceCard>

        <SurfaceCard style={styles.section}>
          <AppText variant="title-3">Componentes de entrada</AppText>
          <TextField
            label="Campo de prueba"
            placeholder="Escribe aquí para probar foco y contraste"
            helperText="Etiqueta visible y altura mínima de 48 dp."
            value={sampleValue}
            onChangeText={setSampleValue}
          />
        </SurfaceCard>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: tokens.space['5'],
  },
  section: {
    gap: tokens.space['3'],
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: tokens.space['2'],
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.space['2'],
  },
});
