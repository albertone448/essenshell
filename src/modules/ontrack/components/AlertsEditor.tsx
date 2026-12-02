import { Clock, Plus, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { type OnTrackAlertConfig } from '@/modules/ontrack/types';
import { DEFAULT_ALERT_TIME, formatAlertConfigEs } from '@/modules/ontrack/utils/alertUtils';
import { formatTime12hEs } from '@/modules/ontrack/utils/dateUtils';
import { AppText, Button, TimePickerField } from '@/shared/ui';

const DAY_ALERT_PRESETS: readonly { label: string; config: OnTrackAlertConfig }[] = [
  { label: 'El mismo día', config: { unit: 'days', value: 0, at_time: null } },
  { label: '1 día antes', config: { unit: 'days', value: 1, at_time: null } },
  { label: '3 días antes', config: { unit: 'days', value: 3, at_time: null } },
  { label: '7 días antes', config: { unit: 'days', value: 7, at_time: null } },
];

const TIME_ALERT_PRESETS: readonly { label: string; config: OnTrackAlertConfig }[] = [
  { label: '1 hora antes', config: { unit: 'hours', value: 1, at_time: null } },
  { label: '30 min antes', config: { unit: 'minutes', value: 30, at_time: null } },
  { label: '15 min antes', config: { unit: 'minutes', value: 15, at_time: null } },
];

export interface AlertsEditorProps {
  label?: string;
  alerts: readonly OnTrackAlertConfig[];
  hasFixedTime: boolean;
  defaultAlertTime: string;
  onChange: (nextAlerts: OnTrackAlertConfig[]) => void;
}

function getDayOffsetLabel(value: number): string {
  if (value === 0) return 'El mismo día';
  if (value === 1) return '1 día antes';
  return `${value} días antes`;
}

/**
 * Shared editor for relative Telegram alerts:
 * - Restricts hour/minute presets to items/types that have a fixed due_time.
 * - Allows optional per-alert time override (at_time) on day-based alerts while defaulting to standard time.
 */
export function AlertsEditor({
  label = 'Avisos por Telegram',
  alerts,
  hasFixedTime,
  defaultAlertTime,
  onChange,
}: AlertsEditorProps) {
  const { colors } = useTheme();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [editingTimeIndex, setEditingTimeIndex] = useState<number | null>(null);

  const availablePresets = hasFixedTime
    ? [...DAY_ALERT_PRESETS, ...TIME_ALERT_PRESETS]
    : DAY_ALERT_PRESETS;

  const standardTimeLabel = formatTime12hEs(defaultAlertTime || DEFAULT_ALERT_TIME) ?? '7:00 a. m.';

  const handleAdd = (config: OnTrackAlertConfig) => {
    const duplicate = alerts.some(
      (a) => a.unit === config.unit && a.value === config.value && a.at_time === config.at_time,
    );
    if (!duplicate) {
      onChange([...alerts, config]);
    }
    setPickerOpen(false);
  };

  const handleRemove = (index: number) => {
    if (editingTimeIndex === index) {
      setEditingTimeIndex(null);
    } else if (editingTimeIndex !== null && editingTimeIndex > index) {
      setEditingTimeIndex(editingTimeIndex - 1);
    }
    onChange(alerts.filter((_, i) => i !== index));
  };

  const handleUpdateAlertTime = (index: number, nextTime: string | null) => {
    onChange(alerts.map((alert, i) => (i === index ? { ...alert, at_time: nextTime } : alert)));
  };

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <AppText variant="label">{label}</AppText>
        <Button
          label="Aviso"
          variant="secondary"
          icon={<Plus size={14} color={colors['text-primary']} />}
          onPress={() => setPickerOpen((prev) => !prev)}
        />
      </View>

      {alerts.length === 0 ? (
        <AppText variant="body-sm" tone="tertiary">
          Sin avisos programados.
        </AppText>
      ) : (
        <View style={styles.alertList}>
          {alerts.map((alert, index) => {
            const isDayAlert = alert.unit === 'days';
            const isEditingTime = editingTimeIndex === index;
            const effectiveTimeLabel = formatTime12hEs(
              alert.at_time ?? defaultAlertTime ?? DEFAULT_ALERT_TIME,
            );

            return (
              <View
                key={`${alert.unit}-${alert.value}-${index}`}
                style={[
                  styles.alertCard,
                  {
                    backgroundColor: colors['surface-sunken'],
                    borderColor: isEditingTime ? colors.brand : colors['border-subtle'],
                  },
                ]}
              >
                <View style={styles.alertRow}>
                  <AppText variant="body-sm" style={styles.alertTitle}>
                    {isDayAlert
                      ? getDayOffsetLabel(alert.value)
                      : formatAlertConfigEs(alert, defaultAlertTime)}
                  </AppText>

                  <View style={styles.alertActions}>
                    {isDayAlert ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Cambiar hora del aviso ${getDayOffsetLabel(alert.value)}`}
                        onPress={() =>
                          setEditingTimeIndex((curr) => (curr === index ? null : index))
                        }
                        style={[
                          styles.timePill,
                          {
                            backgroundColor: alert.at_time
                              ? colors['brand-subtle']
                              : colors.surface,
                            borderColor: alert.at_time ? colors.brand : colors['border-subtle'],
                          },
                        ]}
                      >
                        <Clock
                          size={12}
                          color={alert.at_time ? colors['brand-text'] : colors['text-secondary']}
                        />
                        <AppText variant="caption" tone={alert.at_time ? 'brand' : 'secondary'}>
                          {alert.at_time ? effectiveTimeLabel : `${effectiveTimeLabel} · Estándar`}
                        </AppText>
                      </Pressable>
                    ) : null}

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Quitar aviso ${formatAlertConfigEs(alert, defaultAlertTime)}`}
                      onPress={() => handleRemove(index)}
                      style={styles.removeBtn}
                    >
                      <X size={16} color={colors['text-secondary']} />
                    </Pressable>
                  </View>
                </View>

                {isDayAlert && isEditingTime ? (
                  <View
                    style={[styles.inlineTimeEditor, { borderTopColor: colors['border-subtle'] }]}
                  >
                    <TimePickerField
                      label="Hora específica para este aviso"
                      helperText={`Si la quitas, volverá a tu hora estándar (${standardTimeLabel}).`}
                      value={alert.at_time}
                      allowClear
                      onChange={(nextTime) => handleUpdateAlertTime(index, nextTime)}
                    />
                    <View style={styles.inlineEditorActions}>
                      {alert.at_time ? (
                        <Button
                          label="Usar hora estándar"
                          variant="secondary"
                          onPress={() => {
                            handleUpdateAlertTime(index, null);
                            setEditingTimeIndex(null);
                          }}
                        />
                      ) : null}
                      <Button
                        label="Listo"
                        variant="secondary"
                        onPress={() => setEditingTimeIndex(null)}
                      />
                    </View>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      )}

      {pickerOpen ? (
        <View style={styles.presetRow}>
          {availablePresets.map((preset) => (
            <Button
              key={preset.label}
              label={preset.label}
              variant="secondary"
              onPress={() => handleAdd(preset.config)}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: tokens.space['2'],
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space['2'],
  },
  alertList: {
    gap: tokens.space['2'],
  },
  alertCard: {
    borderWidth: tokens.border.hairline,
    borderRadius: tokens.radius.md,
    paddingHorizontal: tokens.space['3'],
    paddingVertical: tokens.space['2'],
    gap: tokens.space['2'],
  },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space['2'],
  },
  alertTitle: {
    flexShrink: 1,
  },
  alertActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
  },
  timePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['1'],
    paddingHorizontal: tokens.space['2'],
    minHeight: 32,
    borderRadius: tokens.radius.full,
    borderWidth: tokens.border.hairline,
  },
  removeBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineTimeEditor: {
    borderTopWidth: tokens.border.hairline,
    paddingTop: tokens.space['2'],
    gap: tokens.space['2'],
  },
  inlineEditorActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: tokens.space['2'],
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.space['2'],
  },
});
