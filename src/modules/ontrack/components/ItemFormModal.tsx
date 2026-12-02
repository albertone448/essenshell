import { Plus, X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { resolveCategorySwatch } from '@/modules/ontrack/components/colorHelpers';
import {
  type OnTrackAlertConfig,
  type OnTrackItem,
  type OnTrackItemKind,
  type OnTrackSeries,
  type OnTrackType,
} from '@/modules/ontrack/types';
import { formatAlertConfigEs } from '@/modules/ontrack/utils/alertUtils';
import { normalizeTimeHHMM } from '@/modules/ontrack/utils/dateUtils';
import {
  buildWeeklyRRule,
  classifyCadence,
  extractWeeklyByDays,
  formatRRuleEs,
  getWeekdayCodeFromIsoDate,
  isSimpleWeeklyRule,
  type RRuleWeekdayCode,
  sortWeekdayCodes,
  WEEKDAY_CHIP_OPTIONS,
} from '@/modules/ontrack/utils/rruleUtils';
import {
  AppText,
  Button,
  DatePickerField,
  StatusBadge,
  TextField,
  TimePickerField,
} from '@/shared/ui';

export interface ItemFormValues {
  kind: OnTrackItemKind;
  title: string;
  dueDate: string | null;
  dueTime: string | null;
  typeId: string | null;
  rrule: string | null;
  alertsConfig: OnTrackAlertConfig[];
  notes: string | null;
}

export interface ItemFormModalProps {
  visible: boolean;
  mode: 'create' | 'edit-item' | 'edit-series';
  initialKind: OnTrackItemKind;
  initialItem?: OnTrackItem | null;
  initialSeries?: OnTrackSeries | null;
  initialDate?: string | null;
  activeTypes: readonly OnTrackType[];
  todayIso: string;
  defaultAlertTime: string;
  onClose: () => void;
  onSubmit: (values: ItemFormValues) => Promise<void>;
}

const RRULE_PRESETS: readonly { label: string; value: string | null }[] = [
  { label: 'Sin repetición', value: null },
  { label: 'Diaria', value: 'FREQ=DAILY' },
  { label: 'Semanal', value: 'FREQ=WEEKLY' },
  { label: 'Mensual', value: 'FREQ=MONTHLY' },
  { label: 'Último día c/3m', value: 'FREQ=MONTHLY;INTERVAL=3;BYMONTHDAY=-1' },
  { label: 'Anual', value: 'FREQ=YEARLY' },
];

const ALERT_PRESETS: readonly { label: string; config: OnTrackAlertConfig }[] = [
  { label: 'El mismo día', config: { unit: 'days', value: 0, at_time: null } },
  { label: '1 día antes', config: { unit: 'days', value: 1, at_time: null } },
  { label: '3 días antes', config: { unit: 'days', value: 3, at_time: null } },
  { label: '7 días antes', config: { unit: 'days', value: 7, at_time: null } },
  { label: '1 hora antes', config: { unit: 'hours', value: 1, at_time: null } },
  { label: '30 min antes', config: { unit: 'minutes', value: 30, at_time: null } },
  { label: '15 min antes', config: { unit: 'minutes', value: 15, at_time: null } },
];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Compact single-view form (bottom sheet on mobile, centered modal on desktop)
 * for creating or editing a Task, Event, or Recurring Series.
 */
export function ItemFormModal({
  visible,
  mode,
  initialKind,
  initialItem,
  initialSeries,
  initialDate,
  activeTypes,
  todayIso,
  defaultAlertTime,
  onClose,
  onSubmit,
}: ItemFormModalProps) {
  const { width } = useWindowDimensions();
  const { colors, colorScheme } = useTheme();
  const isDesktop = width >= tokens.breakpoint.medium;

  const kind: OnTrackItemKind =
    mode === 'edit-item' && initialItem
      ? initialItem.kind
      : mode === 'edit-series' && initialSeries
        ? initialSeries.kind
        : initialKind;

  const [title, setTitle] = useState(
    mode === 'edit-item'
      ? (initialItem?.title ?? '')
      : mode === 'edit-series'
        ? (initialSeries?.title ?? '')
        : '',
  );
  const initialSeriesRRule = mode === 'edit-series' ? (initialSeries?.rrule ?? null) : null;
  const initialStartDate =
    mode === 'edit-item'
      ? (initialItem?.due_date ?? null)
      : mode === 'edit-series'
        ? (initialSeries?.dtstart ?? todayIso)
        : (initialDate ?? todayIso);

  const initialWeeklyDays = (() => {
    if (initialSeriesRRule && isSimpleWeeklyRule(initialSeriesRRule)) {
      const extracted = extractWeeklyByDays(initialSeriesRRule);
      if (extracted.length > 0) {
        return extracted;
      }
      return [getWeekdayCodeFromIsoDate(initialStartDate ?? todayIso)];
    }
    return [getWeekdayCodeFromIsoDate(initialStartDate ?? todayIso)];
  })();

  const [dueDate, setDueDate] = useState<string | null>(initialStartDate);
  const [dueTime, setDueTime] = useState(
    mode === 'edit-item'
      ? (normalizeTimeHHMM(initialItem?.due_time) ?? '')
      : mode === 'edit-series'
        ? (normalizeTimeHHMM(initialSeries?.due_time) ?? '')
        : '',
  );
  const [typeId, setTypeId] = useState<string | null>(
    mode === 'edit-item'
      ? (initialItem?.type_id ?? null)
      : mode === 'edit-series'
        ? (initialSeries?.type_id ?? null)
        : null,
  );
  const [rrule, setRrule] = useState<string | null>(
    initialSeriesRRule && isSimpleWeeklyRule(initialSeriesRRule)
      ? buildWeeklyRRule(initialWeeklyDays)
      : initialSeriesRRule,
  );
  const [weeklyDays, setWeeklyDays] = useState<RRuleWeekdayCode[]>(initialWeeklyDays);
  const [weeklyDaysTouched, setWeeklyDaysTouched] = useState(
    Boolean(initialSeriesRRule && extractWeeklyByDays(initialSeriesRRule).length > 0),
  );
  const [customRRuleOpen, setCustomRRuleOpen] = useState(
    Boolean(
      initialSeriesRRule &&
      !isSimpleWeeklyRule(initialSeriesRRule) &&
      !RRULE_PRESETS.some((p) => p.value === initialSeriesRRule),
    ),
  );
  const [alertsConfig, setAlertsConfig] = useState<OnTrackAlertConfig[]>(
    mode === 'edit-item'
      ? [...(initialItem?.alerts_config ?? [])]
      : mode === 'edit-series'
        ? [...(initialSeries?.alerts_config ?? [])]
        : [],
  );
  const [alertPickerOpen, setAlertPickerOpen] = useState(false);
  const [notes, setNotes] = useState(
    mode === 'edit-item'
      ? (initialItem?.notes ?? '')
      : mode === 'edit-series'
        ? (initialSeries?.notes ?? '')
        : '',
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const hasRecurrence = mode !== 'edit-item' && Boolean(rrule);
  const isWeeklyPresetActive = !customRRuleOpen && isSimpleWeeklyRule(rrule);
  const cadence = classifyCadence(mode === 'edit-item' ? null : rrule);

  const handleToggleWeeklyDay = (code: RRuleWeekdayCode) => {
    setWeeklyDaysTouched(true);
    setWeeklyDays((prev) => {
      const exists = prev.includes(code);
      if (exists) {
        if (prev.length <= 1) {
          return prev; // Minimum 1 active weekday required
        }
        const next = sortWeekdayCodes(prev.filter((d) => d !== code));
        setRrule(buildWeeklyRRule(next));
        return next;
      }
      const next = sortWeekdayCodes([...prev, code]);
      setRrule(buildWeeklyRRule(next));
      return next;
    });
  };

  const handleSelectRecurrencePreset = (presetValue: string | null) => {
    setCustomRRuleOpen(false);
    if (presetValue === null) {
      setRrule(null);
      setWeeklyDaysTouched(false);
      return;
    }

    const effectiveDate = dueDate ?? todayIso;
    if (!dueDate) {
      setDueDate(effectiveDate);
    }

    if (presetValue === 'FREQ=WEEKLY') {
      const derivedDay = getWeekdayCodeFromIsoDate(effectiveDate);
      setWeeklyDays([derivedDay]);
      setWeeklyDaysTouched(false);
      setRrule(buildWeeklyRRule([derivedDay]));
      return;
    }

    setRrule(presetValue);
  };

  const handleSelectType = (selected: OnTrackType | null) => {
    setTypeId(selected?.id ?? null);
    if (mode === 'create' && selected) {
      // Preload template defaults without imposing Task/Event class
      if (selected.default_rrule) {
        const effectiveDate = dueDate ?? todayIso;
        if (!dueDate) {
          setDueDate(effectiveDate);
        }
        if (isSimpleWeeklyRule(selected.default_rrule)) {
          const typeDays = extractWeeklyByDays(selected.default_rrule);
          const resolvedDays =
            typeDays.length > 0 ? typeDays : [getWeekdayCodeFromIsoDate(effectiveDate)];
          setWeeklyDays(resolvedDays);
          setWeeklyDaysTouched(typeDays.length > 0);
          setCustomRRuleOpen(false);
          setRrule(buildWeeklyRRule(resolvedDays));
        } else {
          setCustomRRuleOpen(!RRULE_PRESETS.some((p) => p.value === selected.default_rrule));
          setRrule(selected.default_rrule);
        }
      }
      if (selected.default_time) {
        setDueTime(normalizeTimeHHMM(selected.default_time) ?? '');
      }
      if (selected.default_alerts.length > 0) {
        setAlertsConfig([...selected.default_alerts]);
      }
    }
  };

  const handleAddAlert = (config: OnTrackAlertConfig) => {
    const duplicate = alertsConfig.some(
      (a) => a.unit === config.unit && a.value === config.value && a.at_time === config.at_time,
    );
    if (!duplicate) {
      setAlertsConfig((prev) => [...prev, config]);
    }
    setAlertPickerOpen(false);
  };

  const handleSave = async () => {
    setFormError(null);
    if (title.trim().length === 0) {
      setFormError('Escribe un título.');
      return;
    }

    if (kind === 'event' && (!dueDate || !ISO_DATE_RE.test(dueDate))) {
      setFormError('Los eventos siempre requieren una fecha válida (AAAA-MM-DD).');
      return;
    }

    if (dueDate && !ISO_DATE_RE.test(dueDate)) {
      setFormError('Usa el formato de fecha AAAA-MM-DD.');
      return;
    }

    let normalizedTime: string | null = null;
    if (dueTime.trim().length > 0) {
      if (!dueDate) {
        setFormError('Para asignar una hora debes elegir una fecha primero.');
        return;
      }
      normalizedTime = normalizeTimeHHMM(dueTime);
      if (!normalizedTime) {
        setFormError('Usa formato 24h HH:mm para la hora (ej. 14:30).');
        return;
      }
    }

    if (mode === 'edit-series' && (!rrule || rrule.trim().length === 0)) {
      setFormError('Una serie recurrente necesita una regla de repetición.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        kind,
        title: title.trim(),
        dueDate: dueDate || null,
        dueTime: normalizedTime,
        typeId,
        rrule: dueDate ? rrule : null,
        alertsConfig: dueDate ? alertsConfig : [],
        notes: notes.trim().length > 0 ? notes.trim() : null,
      });
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No pudimos guardar los cambios.');
    } finally {
      setSubmitting(false);
    }
  };

  const modalTitle =
    mode === 'create'
      ? kind === 'task'
        ? 'Nueva tarea'
        : 'Nuevo evento'
      : mode === 'edit-series'
        ? 'Editar serie recurrente'
        : kind === 'task'
          ? 'Editar tarea'
          : 'Editar evento';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={[styles.backdrop, isDesktop ? styles.backdropCenter : styles.backdropBottom]}
        onPress={onClose}
      >
        <Pressable
          style={[
            styles.sheet,
            isDesktop ? styles.sheetDesktop : styles.sheetMobile,
            { backgroundColor: colors['surface-raised'], borderColor: colors['border-subtle'] },
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.header}>
            <AppText variant="title-2">{modalTitle}</AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cerrar formulario"
              onPress={onClose}
              style={styles.closeButton}
            >
              <X size={tokens.icon.size.md} color={colors['text-secondary']} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {/* 1. Título */}
            <TextField
              label="Título"
              placeholder={kind === 'task' ? 'Ej. Pagar internet' : 'Ej. Cumpleaños de mamá'}
              value={title}
              onChangeText={setTitle}
              autoFocus={mode === 'create'}
            />

            {/* 2. Fecha / A partir de */}
            <DatePickerField
              label={hasRecurrence || mode === 'edit-series' ? 'A partir de' : 'Fecha'}
              value={dueDate}
              todayIso={todayIso}
              allowNoDate={kind === 'task' && !hasRecurrence && mode !== 'edit-series'}
              onChange={(nextDate) => {
                setDueDate(nextDate);
                if (!nextDate) {
                  setDueTime('');
                  setRrule(null);
                  setWeeklyDaysTouched(false);
                  return;
                }
                // Sync auto-selected single weekday chip when user changes "A partir de" before touching chips
                if (isWeeklyPresetActive && !weeklyDaysTouched) {
                  const syncedDay = getWeekdayCodeFromIsoDate(nextDate);
                  setWeeklyDays([syncedDay]);
                  setRrule(buildWeeklyRRule([syncedDay]));
                }
              }}
            />

            {/* 3. Tipo opcional */}
            <View style={styles.section}>
              <AppText variant="label">Tipo (opcional)</AppText>
              <View style={styles.chipRow}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => handleSelectType(null)}
                  style={[
                    styles.typeChip,
                    {
                      borderColor: typeId === null ? colors.brand : colors['border-subtle'],
                      backgroundColor: typeId === null ? colors['brand-subtle'] : colors.surface,
                    },
                  ]}
                >
                  <AppText variant="body-sm" tone={typeId === null ? 'brand' : 'secondary'}>
                    Sin tipo
                  </AppText>
                </Pressable>

                {activeTypes.map((typeItem) => {
                  const swatch = resolveCategorySwatch(typeItem.color, colorScheme);
                  const selected = typeId === typeItem.id;
                  return (
                    <Pressable
                      key={typeItem.id}
                      accessibilityRole="button"
                      onPress={() => handleSelectType(typeItem)}
                      style={[
                        styles.typeChip,
                        {
                          borderColor: selected ? swatch.strong : colors['border-subtle'],
                          backgroundColor: selected ? swatch.tint : colors.surface,
                        },
                      ]}
                    >
                      <View style={[styles.dot, { backgroundColor: swatch.strong }]} />
                      <AppText variant="body-sm">{typeItem.name}</AppText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* 4. Hora + Repetición + Avisos + Notas */}
            {dueDate ? (
              <TimePickerField
                label="Hora (opcional)"
                value={dueTime || null}
                allowClear
                onChange={(nextTime) => setDueTime(nextTime ?? '')}
              />
            ) : null}

            {mode !== 'edit-item' && (dueDate || mode === 'create') ? (
              <View style={styles.section}>
                <View style={styles.labelWithBadge}>
                  <AppText variant="label">Repetición</AppText>
                  <StatusBadge
                    variant="neutral"
                    label={cadence === 'routine' ? 'Rutina' : 'Puntual'}
                  />
                </View>

                <View style={styles.chipRow}>
                  {RRULE_PRESETS.filter((p) => mode !== 'edit-series' || p.value !== null).map(
                    (preset) => {
                      const active =
                        !customRRuleOpen &&
                        (preset.value === 'FREQ=WEEKLY'
                          ? isWeeklyPresetActive
                          : rrule === preset.value);
                      return (
                        <Button
                          key={preset.label}
                          label={preset.label}
                          variant={active ? 'primary' : 'secondary'}
                          onPress={() => handleSelectRecurrencePreset(preset.value)}
                        />
                      );
                    },
                  )}
                  <Button
                    label="Personalizada"
                    variant={customRRuleOpen ? 'primary' : 'secondary'}
                    onPress={() => {
                      if (!dueDate) {
                        setDueDate(todayIso);
                      }
                      setCustomRRuleOpen(true);
                    }}
                  />
                </View>

                {isWeeklyPresetActive ? (
                  <View style={styles.weekdaySection}>
                    <View style={styles.weekdayChipsRow}>
                      {WEEKDAY_CHIP_OPTIONS.map((day) => {
                        const selected = weeklyDays.includes(day.code);
                        return (
                          <Pressable
                            key={day.code}
                            accessibilityRole="checkbox"
                            accessibilityLabel={day.fullLabel}
                            accessibilityState={{ checked: selected }}
                            onPress={() => handleToggleWeeklyDay(day.code)}
                            style={[
                              styles.weekdayChip,
                              {
                                backgroundColor: selected ? colors.brand : colors.surface,
                                borderColor: selected ? colors.brand : colors['border-subtle'],
                              },
                            ]}
                          >
                            <AppText
                              variant={selected ? 'label' : 'body-sm'}
                              tone={selected ? 'onBrand' : 'primary'}
                            >
                              {day.shortLabel}
                            </AppText>
                          </Pressable>
                        );
                      })}
                    </View>
                    <AppText variant="caption" tone="tertiary">
                      {formatRRuleEs(rrule)}
                    </AppText>
                  </View>
                ) : null}

                {customRRuleOpen ? (
                  <TextField
                    label="Regla RRULE (RFC 5545)"
                    placeholder="FREQ=WEEKLY;BYDAY=MO,WE,FR"
                    autoCapitalize="characters"
                    autoCorrect={false}
                    value={rrule ?? ''}
                    onChangeText={(val) => setRrule(val)}
                    helperText={rrule ? formatRRuleEs(rrule) : 'Ejemplo: FREQ=MONTHLY;INTERVAL=2'}
                  />
                ) : null}
              </View>
            ) : null}

            {dueDate ? (
              <View style={styles.section}>
                <View style={styles.labelWithBadge}>
                  <AppText variant="label">Avisos por Telegram</AppText>
                  <Button
                    label="Aviso"
                    variant="secondary"
                    icon={<Plus size={14} color={colors['text-primary']} />}
                    onPress={() => setAlertPickerOpen((prev) => !prev)}
                  />
                </View>

                {alertsConfig.length === 0 ? (
                  <AppText variant="body-sm" tone="tertiary">
                    Sin avisos programados.
                  </AppText>
                ) : (
                  <View style={styles.chipRow}>
                    {alertsConfig.map((alert, index) => (
                      <Pressable
                        key={`${alert.unit}-${alert.value}-${index}`}
                        accessibilityRole="button"
                        accessibilityLabel={`Quitar aviso ${formatAlertConfigEs(alert, defaultAlertTime)}`}
                        onPress={() =>
                          setAlertsConfig((prev) => prev.filter((_, i) => i !== index))
                        }
                        style={[
                          styles.alertChip,
                          {
                            backgroundColor: colors['surface-sunken'],
                            borderColor: colors['border-subtle'],
                          },
                        ]}
                      >
                        <AppText variant="caption">
                          {formatAlertConfigEs(alert, defaultAlertTime)}
                        </AppText>
                        <X size={12} color={colors['text-secondary']} />
                      </Pressable>
                    ))}
                  </View>
                )}

                {alertPickerOpen ? (
                  <View style={styles.chipRow}>
                    {ALERT_PRESETS.map((preset) => (
                      <Button
                        key={preset.label}
                        label={preset.label}
                        variant="secondary"
                        onPress={() => handleAddAlert(preset.config)}
                      />
                    ))}
                  </View>
                ) : null}
              </View>
            ) : null}

            <TextField
              label="Notas (opcional)"
              placeholder="Detalles adicionales en texto plano..."
              value={notes}
              onChangeText={setNotes}
              multiline
              numberOfLines={3}
            />

            {formError ? (
              <AppText variant="body-sm" tone="error" accessibilityLiveRegion="polite">
                {formError}
              </AppText>
            ) : null}

            <View style={styles.footerActions}>
              <Button
                label="Guardar"
                variant="primary"
                loading={submitting}
                onPress={() => void handleSave()}
              />
              <Button
                label="Cancelar"
                variant="secondary"
                disabled={submitting}
                onPress={onClose}
              />
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(14, 28, 21, 0.45)',
  },
  backdropBottom: {
    justifyContent: 'flex-end',
  },
  backdropCenter: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: tokens.space['4'],
  },
  sheet: {
    borderWidth: tokens.border.hairline,
    maxHeight: '90%',
  },
  sheetMobile: {
    borderTopLeftRadius: tokens.radius.xl,
    borderTopRightRadius: tokens.radius.xl,
    padding: tokens.space['5'],
  },
  sheetDesktop: {
    width: '100%',
    maxWidth: 560,
    borderRadius: tokens.radius.xl,
    padding: tokens.space['6'],
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: tokens.space['3'],
  },
  closeButton: {
    width: tokens.layout.minTouchTarget,
    height: tokens.layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    gap: tokens.space['4'],
    paddingBottom: tokens.space['4'],
  },
  section: {
    gap: tokens.space['2'],
  },
  labelWithBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space['2'],
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.space['2'],
  },
  weekdaySection: {
    gap: tokens.space['1'],
    paddingTop: tokens.space['1'],
  },
  weekdayChipsRow: {
    flexDirection: 'row',
    gap: tokens.space['1'],
  },
  weekdayChip: {
    flex: 1,
    minHeight: tokens.layout.minTouchTarget,
    borderRadius: tokens.radius.md,
    borderWidth: tokens.border.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
    paddingHorizontal: tokens.space['3'],
    minHeight: 40,
    borderRadius: tokens.radius.full,
    borderWidth: tokens.border.hairline,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: tokens.radius.full,
  },
  alertChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['1'],
    paddingHorizontal: tokens.space['3'],
    paddingVertical: tokens.space['1'],
    borderRadius: tokens.radius.full,
    borderWidth: tokens.border.hairline,
    minHeight: 36,
  },
  footerActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.space['2'],
    paddingTop: tokens.space['2'],
  },
});
