import { ChevronDown, ChevronRight, Eye, EyeOff, Pencil, Plus, X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import {
  CATEGORY_COLOR_OPTIONS,
  resolveCategorySwatch,
} from '@/modules/ontrack/components/colorHelpers';
import { countActivePendingItemsForType } from '@/modules/ontrack/services/ontrackRepository';
import {
  type OnTrackAlertConfig,
  type OnTrackCategoryColor,
  type OnTrackType,
} from '@/modules/ontrack/types';
import { formatAlertConfigEs } from '@/modules/ontrack/utils/alertUtils';
import { formatTime12hEs, normalizeTimeHHMM } from '@/modules/ontrack/utils/dateUtils';
import {
  buildWeeklyRRule,
  extractWeeklyByDays,
  formatRRuleEs,
  isSimpleWeeklyRule,
  type RRuleWeekdayCode,
  sortWeekdayCodes,
  WEEKDAY_CHIP_OPTIONS,
} from '@/modules/ontrack/utils/rruleUtils';
import { AppText, Button, SurfaceCard, TextField, TimePickerField } from '@/shared/ui';

export interface TypesManagerModalProps {
  visible: boolean;
  userId: string | null;
  todayIso: string;
  defaultAlertTime: string;
  activeTypes: readonly OnTrackType[];
  archivedTypes: readonly OnTrackType[];
  onClose: () => void;
  onCreateType: (input: {
    name: string;
    color: OnTrackCategoryColor;
    defaultRRule: string | null;
    defaultTime: string | null;
    defaultAlerts: OnTrackAlertConfig[];
  }) => Promise<void>;
  onUpdateType: (
    input: {
      id: string;
      name: string;
      color: OnTrackCategoryColor;
      defaultRRule: string | null;
      defaultTime: string | null;
      defaultAlerts: OnTrackAlertConfig[];
    },
    propagateToPending: boolean,
  ) => Promise<void>;
  onArchiveType: (typeId: string) => Promise<void>;
  onRestoreType: (typeId: string) => Promise<void>;
}

const RRULE_OPTIONS: readonly { label: string; value: string | null }[] = [
  { label: 'Sin repetición', value: null },
  { label: 'Diaria', value: 'FREQ=DAILY' },
  { label: 'Semanal', value: 'FREQ=WEEKLY' },
  { label: 'Mensual', value: 'FREQ=MONTHLY' },
  { label: 'Anual', value: 'FREQ=YEARLY' },
];

const ALERT_OPTIONS: readonly { label: string; config: OnTrackAlertConfig }[] = [
  { label: 'El mismo día', config: { unit: 'days', value: 0, at_time: null } },
  { label: '1 día antes', config: { unit: 'days', value: 1, at_time: null } },
  { label: '3 días antes', config: { unit: 'days', value: 3, at_time: null } },
  { label: '7 días antes', config: { unit: 'days', value: 7, at_time: null } },
  { label: '1 hora antes', config: { unit: 'hours', value: 1, at_time: null } },
];

export function TypesManagerModal({
  visible,
  userId,
  todayIso,
  defaultAlertTime,
  activeTypes,
  archivedTypes,
  onClose,
  onCreateType,
  onUpdateType,
  onArchiveType,
  onRestoreType,
}: TypesManagerModalProps) {
  const { width } = useWindowDimensions();
  const { colors, colorScheme } = useTheme();
  const isDesktop = width >= tokens.breakpoint.medium;

  const [editing, setEditing] = useState<OnTrackType | 'new' | null>(null);
  const [name, setName] = useState('');
  const [color, setColor] = useState<OnTrackCategoryColor>('azul');
  const [defaultRRule, setDefaultRRule] = useState<string | null>(null);
  const [defaultTime, setDefaultTime] = useState('');
  const [defaultAlerts, setDefaultAlerts] = useState<OnTrackAlertConfig[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [propagatePromptCount, setPropagatePromptCount] = useState<number | null>(null);
  const [archivedOpen, setArchivedOpen] = useState(false);

  const openNew = () => {
    setEditing('new');
    setName('');
    setColor('verde');
    setDefaultRRule(null);
    setDefaultTime('');
    setDefaultAlerts([{ unit: 'days', value: 0, at_time: null }]);
    setFormError(null);
    setPropagatePromptCount(null);
  };

  const openEdit = (typeItem: OnTrackType) => {
    setEditing(typeItem);
    setName(typeItem.name);
    setColor(typeItem.color);
    setDefaultRRule(typeItem.default_rrule);
    setDefaultTime(normalizeTimeHHMM(typeItem.default_time) ?? '');
    setDefaultAlerts([...typeItem.default_alerts]);
    setFormError(null);
    setPropagatePromptCount(null);
  };

  const isDefaultWeekly = isSimpleWeeklyRule(defaultRRule);
  const defaultWeeklyDays = isDefaultWeekly ? extractWeeklyByDays(defaultRRule) : [];

  const handleToggleTypeWeeklyDay = (code: RRuleWeekdayCode) => {
    const exists = defaultWeeklyDays.includes(code);
    if (exists) {
      if (defaultWeeklyDays.length <= 1) {
        return;
      }
      setDefaultRRule(buildWeeklyRRule(defaultWeeklyDays.filter((d) => d !== code)));
      return;
    }
    setDefaultRRule(buildWeeklyRRule(sortWeekdayCodes([...defaultWeeklyDays, code])));
  };

  const toggleAlertOption = (config: OnTrackAlertConfig) => {
    const exists = defaultAlerts.some((a) => a.unit === config.unit && a.value === config.value);
    if (exists) {
      setDefaultAlerts((prev) =>
        prev.filter((a) => !(a.unit === config.unit && a.value === config.value)),
      );
    } else {
      setDefaultAlerts((prev) => [...prev, config]);
    }
  };

  const commitSave = async (propagateToPending: boolean) => {
    setSaving(true);
    setFormError(null);
    try {
      const normalizedTime = defaultTime.trim() ? normalizeTimeHHMM(defaultTime) : null;
      if (defaultTime.trim() && !normalizedTime) {
        setFormError('Usa formato 24h HH:mm para la hora (ej. 07:00).');
        return;
      }

      if (editing === 'new') {
        await onCreateType({
          name: name.trim(),
          color,
          defaultRRule,
          defaultTime: normalizedTime,
          defaultAlerts,
        });
      } else if (editing) {
        await onUpdateType(
          {
            id: editing.id,
            name: name.trim(),
            color,
            defaultRRule,
            defaultTime: normalizedTime,
            defaultAlerts,
          },
          propagateToPending,
        );
      }

      setEditing(null);
      setPropagatePromptCount(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No pudimos guardar el tipo.');
    } finally {
      setSaving(false);
    }
  };

  const handleRequestSave = async () => {
    setFormError(null);
    if (name.trim().length === 0) {
      setFormError('Escribe un nombre para el tipo.');
      return;
    }

    if (editing && editing !== 'new' && userId) {
      const templateChanged =
        (editing.default_rrule ?? null) !== (defaultRRule ?? null) ||
        (normalizeTimeHHMM(editing.default_time) ?? '') !==
          (normalizeTimeHHMM(defaultTime) ?? '') ||
        JSON.stringify(editing.default_alerts) !== JSON.stringify(defaultAlerts);

      if (templateChanged) {
        const pendingCount = await countActivePendingItemsForType(userId, editing.id, todayIso);
        if (pendingCount > 0) {
          setPropagatePromptCount(pendingCount);
          return;
        }
      }
    }

    await commitSave(false);
  };

  const summarizeTemplate = (typeItem: OnTrackType): string => {
    const parts: string[] = [];
    if (typeItem.default_rrule) {
      parts.push(formatRRuleEs(typeItem.default_rrule));
    }
    const t = formatTime12hEs(typeItem.default_time);
    if (t) {
      parts.push(t);
    }
    if (typeItem.default_alerts.length > 0) {
      parts.push(
        typeItem.default_alerts.map((a) => formatAlertConfigEs(a, defaultAlertTime)).join(', '),
      );
    }
    return parts.length > 0 ? parts.join(' · ') : 'Sin plantilla por defecto';
  };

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
            <AppText variant="title-2">Tipos</AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cerrar gestión de tipos"
              onPress={onClose}
              style={styles.closeButton}
            >
              <X size={tokens.icon.size.md} color={colors['text-secondary']} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {editing ? (
              <SurfaceCard style={styles.editorCard}>
                <AppText variant="title-3">
                  {editing === 'new' ? 'Nuevo tipo' : `Editar "${editing.name}"`}
                </AppText>

                <TextField
                  label="Nombre"
                  placeholder="Ej. Universidad, Salud..."
                  value={name}
                  onChangeText={setName}
                />

                <View style={styles.section}>
                  <AppText variant="label">Color</AppText>
                  <View style={styles.colorGrid}>
                    {CATEGORY_COLOR_OPTIONS.map((opt) => {
                      const swatch = resolveCategorySwatch(opt.id, colorScheme);
                      const selected = color === opt.id;
                      return (
                        <Pressable
                          key={opt.id}
                          accessibilityRole="button"
                          accessibilityLabel={opt.label}
                          onPress={() => setColor(opt.id)}
                          style={[
                            styles.colorChip,
                            {
                              borderColor: selected ? swatch.strong : colors['border-subtle'],
                              backgroundColor: selected ? swatch.tint : colors.surface,
                            },
                          ]}
                        >
                          <View style={[styles.dot, { backgroundColor: swatch.strong }]} />
                          <AppText variant="caption">{opt.label}</AppText>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.section}>
                  <AppText variant="label">Repetición por defecto</AppText>
                  <View style={styles.chipRow}>
                    {RRULE_OPTIONS.map((opt) => {
                      const active =
                        opt.value === 'FREQ=WEEKLY' ? isDefaultWeekly : defaultRRule === opt.value;
                      return (
                        <Button
                          key={opt.label}
                          label={opt.label}
                          variant={active ? 'primary' : 'secondary'}
                          onPress={() =>
                            setDefaultRRule(
                              opt.value === 'FREQ=WEEKLY'
                                ? buildWeeklyRRule(
                                    defaultWeeklyDays.length > 0 ? defaultWeeklyDays : ['MO'],
                                  )
                                : opt.value,
                            )
                          }
                        />
                      );
                    })}
                  </View>

                  {isDefaultWeekly ? (
                    <View style={styles.weekdaySection}>
                      <View style={styles.weekdayChipsRow}>
                        {WEEKDAY_CHIP_OPTIONS.map((day) => {
                          const selected = defaultWeeklyDays.includes(day.code);
                          return (
                            <Pressable
                              key={day.code}
                              accessibilityRole="checkbox"
                              accessibilityLabel={day.fullLabel}
                              accessibilityState={{ checked: selected }}
                              onPress={() => handleToggleTypeWeeklyDay(day.code)}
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
                        {formatRRuleEs(defaultRRule)}
                      </AppText>
                    </View>
                  ) : null}
                </View>

                <TimePickerField
                  label="Hora por defecto (opcional)"
                  helperText="Déjalo vacío para elementos de todo el día."
                  value={defaultTime || null}
                  allowClear
                  onChange={(nextTime) => setDefaultTime(nextTime ?? '')}
                />

                <View style={styles.section}>
                  <AppText variant="label">Avisos por defecto</AppText>
                  <View style={styles.chipRow}>
                    {ALERT_OPTIONS.map((opt) => {
                      const active = defaultAlerts.some(
                        (a) => a.unit === opt.config.unit && a.value === opt.config.value,
                      );
                      return (
                        <Button
                          key={opt.label}
                          label={opt.label}
                          variant={active ? 'primary' : 'secondary'}
                          onPress={() => toggleAlertOption(opt.config)}
                        />
                      );
                    })}
                  </View>
                </View>

                {propagatePromptCount !== null ? (
                  <View
                    style={[
                      styles.propagateBox,
                      {
                        backgroundColor: colors['info-subtle'],
                        borderColor: colors['border-subtle'],
                      },
                    ]}
                  >
                    <AppText variant="body-sm">
                      Tienes {propagatePromptCount} elementos pendientes con este tipo. ¿Quieres
                      aplicar la nueva plantilla también a ellos? (Los finalizados no se tocan.)
                    </AppText>
                    <View style={styles.chipRow}>
                      <Button
                        label="También a pendientes actuales"
                        variant="primary"
                        loading={saving}
                        onPress={() => void commitSave(true)}
                      />
                      <Button
                        label="Solo a nuevos"
                        variant="secondary"
                        disabled={saving}
                        onPress={() => void commitSave(false)}
                      />
                    </View>
                  </View>
                ) : (
                  <>
                    {formError ? (
                      <AppText variant="body-sm" tone="error">
                        {formError}
                      </AppText>
                    ) : null}

                    <View style={styles.chipRow}>
                      <Button
                        label="Guardar tipo"
                        variant="primary"
                        loading={saving}
                        onPress={() => void handleRequestSave()}
                      />
                      <Button
                        label="Cancelar"
                        variant="secondary"
                        disabled={saving}
                        onPress={() => setEditing(null)}
                      />
                    </View>
                  </>
                )}
              </SurfaceCard>
            ) : (
              <View style={styles.topAction}>
                <Button
                  label="Nuevo tipo"
                  variant="primary"
                  icon={<Plus size={tokens.icon.size.sm} color={colors['text-on-brand']} />}
                  onPress={openNew}
                />
              </View>
            )}

            <View style={styles.list}>
              {activeTypes.map((typeItem) => {
                const swatch = resolveCategorySwatch(typeItem.color, colorScheme);
                return (
                  <SurfaceCard key={typeItem.id} style={styles.typeRow}>
                    <View style={styles.typeInfo}>
                      <View style={styles.typeTitleRow}>
                        <View style={[styles.dot, { backgroundColor: swatch.strong }]} />
                        <AppText variant="body-strong">{typeItem.name}</AppText>
                      </View>
                      <AppText variant="caption" tone="secondary">
                        {summarizeTemplate(typeItem)}
                      </AppText>
                    </View>

                    <View style={styles.rowActions}>
                      <Button
                        label="Editar"
                        variant="secondary"
                        icon={<Pencil size={14} color={colors['text-primary']} />}
                        onPress={() => openEdit(typeItem)}
                      />
                      <Button
                        label="Ocultar"
                        variant="secondary"
                        icon={<EyeOff size={14} color={colors['text-primary']} />}
                        onPress={() => void onArchiveType(typeItem.id)}
                      />
                    </View>
                  </SurfaceCard>
                );
              })}
            </View>

            {archivedTypes.length > 0 ? (
              <View style={[styles.archivedSection, { borderTopColor: colors['border-subtle'] }]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: archivedOpen }}
                  onPress={() => setArchivedOpen((prev) => !prev)}
                  style={styles.collapsibleHeader}
                >
                  {archivedOpen ? (
                    <ChevronDown size={16} color={colors['text-tertiary']} />
                  ) : (
                    <ChevronRight size={16} color={colors['text-tertiary']} />
                  )}
                  <AppText variant="overline" tone="tertiary">
                    TIPOS OCULTOS ({archivedTypes.length})
                  </AppText>
                </Pressable>

                {archivedOpen ? (
                  <View style={styles.list}>
                    {archivedTypes.map((typeItem) => {
                      const swatch = resolveCategorySwatch(typeItem.color, colorScheme);
                      return (
                        <SurfaceCard key={typeItem.id} style={styles.typeRow}>
                          <View style={styles.typeInfo}>
                            <View style={styles.typeTitleRow}>
                              <View style={[styles.dot, { backgroundColor: swatch.muted }]} />
                              <AppText variant="body" tone="secondary">
                                {typeItem.name}
                              </AppText>
                            </View>
                          </View>
                          <Button
                            label="Reactivar"
                            variant="secondary"
                            icon={<Eye size={14} color={colors['text-primary']} />}
                            onPress={() => void onRestoreType(typeItem.id)}
                          />
                        </SurfaceCard>
                      );
                    })}
                  </View>
                ) : null}
              </View>
            ) : null}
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
    maxWidth: 600,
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
  topAction: {
    alignSelf: 'flex-start',
  },
  editorCard: {
    gap: tokens.space['3'],
  },
  section: {
    gap: tokens.space['2'],
  },
  colorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.space['2'],
  },
  colorChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['1'],
    paddingHorizontal: tokens.space['2'],
    minHeight: 36,
    borderRadius: tokens.radius.full,
    borderWidth: tokens.border.hairline,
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
  dot: {
    width: 10,
    height: 10,
    borderRadius: tokens.radius.full,
  },
  propagateBox: {
    borderWidth: tokens.border.hairline,
    borderRadius: tokens.radius.md,
    padding: tokens.space['3'],
    gap: tokens.space['3'],
  },
  list: {
    gap: tokens.space['2'],
  },
  typeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: tokens.space['3'],
  },
  typeInfo: {
    flex: 1,
    gap: tokens.space['0.5'],
    minWidth: 160,
  },
  typeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
  },
  rowActions: {
    flexDirection: 'row',
    gap: tokens.space['2'],
  },
  archivedSection: {
    borderTopWidth: tokens.border.hairline,
    paddingTop: tokens.space['3'],
    gap: tokens.space['2'],
  },
  collapsibleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['1'],
    minHeight: 36,
  },
});
