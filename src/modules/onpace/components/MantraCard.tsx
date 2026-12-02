import { Sparkles } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { useDebouncedSave } from '@/modules/onpace/hooks/useDebouncedSave';
import { AppText, SurfaceCard, TextField } from '@/shared/ui';

export interface MantraCardProps {
  monthStart: string;
  mantra: string;
  readOnly: boolean;
  onSave: (nextMantra: string) => Promise<void>;
}

/** Monthly mantra card with debounced autosave (read-only on closed past months). */
export function MantraCard({ monthStart, mantra, readOnly, onSave }: MantraCardProps) {
  const { colors } = useTheme();
  const field = useDebouncedSave({
    entityKey: `mantra:${monthStart}`,
    serverValue: mantra,
    disabled: readOnly,
    onSave,
  });

  return (
    <SurfaceCard style={styles.card}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Sparkles size={tokens.icon.size.sm} color={colors['brand-text']} />
          <AppText variant="title-3">Mantra del mes</AppText>
        </View>
        {field.status === 'saving' ? (
          <AppText variant="caption" tone="tertiary">
            Guardando…
          </AppText>
        ) : field.status === 'saved' ? (
          <AppText variant="caption" tone="success">
            Guardado
          </AppText>
        ) : field.status === 'error' ? (
          <AppText variant="caption" tone="error" onPress={field.retry}>
            Reintentar
          </AppText>
        ) : null}
      </View>

      {readOnly ? (
        <AppText variant="body" tone={mantra.trim() ? 'primary' : 'tertiary'}>
          {mantra.trim() || 'Sin mantra registrado en este mes.'}
        </AppText>
      ) : (
        <TextField
          label="Frase o intención del mes"
          placeholder="Ej. Constancia suave, sin prisas."
          value={field.value}
          onChangeText={field.onChangeText}
          onBlur={field.onBlur}
          multiline
          numberOfLines={2}
        />
      )}
    </SurfaceCard>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: tokens.space['3'],
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space['2'],
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
  },
});
