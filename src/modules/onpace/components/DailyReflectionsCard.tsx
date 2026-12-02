import { BookOpen } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { useDebouncedSave } from '@/modules/onpace/hooks/useDebouncedSave';
import { type OnPaceReflectionEntry, type OnPaceReflectionField } from '@/modules/onpace/types';
import { formatDayHeadingEs, getDayState } from '@/modules/onpace/utils/monthUtils';
import { AppText, SurfaceCard, TextField } from '@/shared/ui';

interface ReflectionFieldInputProps {
  field: OnPaceReflectionField;
  entryDate: string;
  serverContent: string;
  readOnly: boolean;
  onSave: (fieldId: string, entryDate: string, content: string) => Promise<void>;
}

function ReflectionFieldInput({
  field,
  entryDate,
  serverContent,
  readOnly,
  onSave,
}: ReflectionFieldInputProps) {
  const autosave = useDebouncedSave({
    entityKey: `reflection:${field.id}:${entryDate}`,
    serverValue: serverContent,
    disabled: readOnly,
    onSave: (content) => onSave(field.id, entryDate, content),
  });

  if (readOnly) {
    return (
      <View style={styles.readOnlyField}>
        <AppText variant="label" tone="secondary">
          {field.name}
        </AppText>
        <AppText variant="body-sm" tone={serverContent.trim() ? 'primary' : 'tertiary'}>
          {serverContent.trim() || 'Sin registro este día.'}
        </AppText>
      </View>
    );
  }

  return (
    <View style={styles.fieldBlock}>
      <View style={styles.fieldStatusRow}>
        <AppText variant="label">{field.name}</AppText>
        {autosave.status === 'saving' ? (
          <AppText variant="caption" tone="tertiary">
            Guardando…
          </AppText>
        ) : autosave.status === 'saved' ? (
          <AppText variant="caption" tone="success">
            Guardado
          </AppText>
        ) : autosave.status === 'error' ? (
          <AppText variant="caption" tone="error" onPress={autosave.retry}>
            Reintentar
          </AppText>
        ) : null}
      </View>
      <TextField
        label={field.name}
        hideLabel
        placeholder="Escribe libremente sobre tu día..."
        value={autosave.value}
        onChangeText={autosave.onChangeText}
        onBlur={autosave.onBlur}
        multiline
        numberOfLines={3}
      />
    </View>
  );
}

export interface DailyReflectionsCardProps {
  selectedDayIso: string;
  todayIso: string;
  fields: readonly OnPaceReflectionField[];
  entries: readonly OnPaceReflectionEntry[];
  onSave: (fieldId: string, entryDate: string, content: string) => Promise<void>;
}

/** Daily reflection inputs for the selected day with per-field debounced autosave. */
export function DailyReflectionsCard({
  selectedDayIso,
  todayIso,
  fields,
  entries,
  onSave,
}: DailyReflectionsCardProps) {
  const { colors } = useTheme();
  const dayState = getDayState(selectedDayIso, todayIso);
  const readOnly = dayState !== 'editable';

  const entryByField = new Map<string, string>();
  for (const entry of entries) {
    if (entry.entry_date === selectedDayIso) {
      entryByField.set(entry.field_id, entry.content);
    }
  }

  return (
    <SurfaceCard style={styles.card}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <BookOpen size={tokens.icon.size.sm} color={colors['brand-text']} />
          <AppText variant="title-3">
            Reflexión · {formatDayHeadingEs(selectedDayIso, todayIso)}
          </AppText>
        </View>
      </View>

      {fields.length === 0 ? (
        <AppText variant="body-sm" tone="tertiary">
          No hay campos de reflexión activos. Puedes crear uno en Hábitos y campos.
        </AppText>
      ) : (
        <View style={styles.fieldsList}>
          {fields.map((field) => (
            <ReflectionFieldInput
              key={`${field.id}:${selectedDayIso}`}
              field={field}
              entryDate={selectedDayIso}
              serverContent={entryByField.get(field.id) ?? ''}
              readOnly={readOnly}
              onSave={onSave}
            />
          ))}
        </View>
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
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
  },
  fieldsList: {
    gap: tokens.space['3'],
  },
  fieldBlock: {
    gap: tokens.space['1'],
  },
  fieldStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  readOnlyField: {
    gap: tokens.space['1'],
  },
});
