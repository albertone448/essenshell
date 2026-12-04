import {
  AlertTriangle,
  CalendarSync,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react-native';
import { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  useWindowDimensions,
  View,
} from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { AlertsEditor } from '@/modules/ontrack/components/AlertsEditor';
import {
  type SyncSubscriptionResponse,
  type UpsertSubscriptionInput,
} from '@/modules/ontrack/services/ontrackRepository';
import {
  type OnTrackAlertConfig,
  type OnTrackCalendarSubscription,
  type OnTrackType,
} from '@/modules/ontrack/types';
import { normalizeAndValidateFeedUrl } from '@/modules/ontrack/utils/icsUtils';
import { AppText, Button, StatusBadge, TextField } from '@/shared/ui';

export interface SubscriptionsManagerModalProps {
  visible: boolean;
  subscriptions: readonly OnTrackCalendarSubscription[];
  activeTypes: readonly OnTrackType[];
  typesById: ReadonlyMap<string, OnTrackType>;
  defaultAlertTime: string;
  onClose: () => void;
  onSaveSubscription: (
    input: Omit<UpsertSubscriptionInput, 'userId'>,
  ) => Promise<SyncSubscriptionResponse | null>;
  onToggleSubscription: (subscriptionId: string, enabled: boolean) => Promise<void>;
  onSyncSubscription: (subscriptionId: string) => Promise<SyncSubscriptionResponse>;
  onDeleteSubscription: (subscriptionId: string) => Promise<void>;
}

function formatHostLabel(feedUrl: string): string {
  try {
    const u = new URL(feedUrl.replace(/^webcal:\/\//i, 'https://'));
    return u.hostname;
  } catch {
    return feedUrl.slice(0, 36);
  }
}

function formatRelativeSyncEs(iso: string | null): string {
  if (!iso) return 'Sin sincronizar';
  const diffMin = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60_000));
  if (diffMin < 1) return 'Hace instantes';
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Hace ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  return diffDays === 1 ? 'Hace 1 día' : `Hace ${diffDays} días`;
}

/**
 * Manager modal for external public calendar subscriptions (.ics / webcal://).
 * Supports CRUD, immediate manual sync, active/paused toggle, and safe deletion preserving past events.
 */
export function SubscriptionsManagerModal({
  visible,
  subscriptions,
  activeTypes,
  typesById,
  defaultAlertTime,
  onClose,
  onSaveSubscription,
  onToggleSubscription,
  onSyncSubscription,
  onDeleteSubscription,
}: SubscriptionsManagerModalProps) {
  const { width } = useWindowDimensions();
  const { colors, colorScheme } = useTheme();
  const isDesktop = width >= tokens.breakpoint.medium;

  const [mode, setMode] = useState<'list' | 'form'>('list');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [feedUrl, setFeedUrl] = useState('');
  const [typeId, setTypeId] = useState<string | null>(null);
  const [defaultAlerts, setDefaultAlerts] = useState<OnTrackAlertConfig[]>([
    { unit: 'minutes', value: 30, at_time: null },
  ]);

  const [saving, setSaving] = useState(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  );

  const openCreateForm = () => {
    setEditingId(null);
    setName('');
    setFeedUrl('');
    setTypeId(null);
    setDefaultAlerts([{ unit: 'minutes', value: 30, at_time: null }]);
    setFeedback(null);
    setMode('form');
  };

  const openEditForm = (sub: OnTrackCalendarSubscription) => {
    setEditingId(sub.id);
    setName(sub.name);
    setFeedUrl(sub.feed_url);
    setTypeId(sub.type_id);
    setDefaultAlerts(sub.default_alerts ?? []);
    setFeedback(null);
    setMode('form');
  };

  const handleSave = async () => {
    setFeedback(null);
    if (!name.trim()) {
      setFeedback({ tone: 'error', text: 'Escribe un nombre para identificar este calendario.' });
      return;
    }
    const validated = normalizeAndValidateFeedUrl(feedUrl);
    if (validated.error) {
      setFeedback({ tone: 'error', text: validated.error });
      return;
    }

    setSaving(true);
    try {
      const result = await onSaveSubscription({
        id: editingId ?? undefined,
        name: name.trim(),
        feedUrl: validated.url ?? feedUrl.trim(),
        typeId,
        defaultAlerts,
      });

      setMode('list');
      if (result?.ok) {
        setFeedback({
          tone: 'success',
          text: `Calendario sincronizado: ${result.totalUpcoming} eventos en los próximos 90 días (${result.created} nuevos, ${result.updated} actualizados).`,
        });
      } else if (result?.error) {
        setFeedback({
          tone: 'error',
          text: `Guardado, pero falló la sincronización: ${result.error}`,
        });
      }
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'No pudimos guardar el calendario.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleManualSync = async (subscriptionId: string) => {
    setFeedback(null);
    setSyncingId(subscriptionId);
    try {
      const result = await onSyncSubscription(subscriptionId);
      if (result.ok) {
        setFeedback({
          tone: 'success',
          text: `Sincronizado: ${result.totalUpcoming} próximos (${result.created} nuevos, ${result.updated} actualizados, ${result.deleted} cancelados).`,
        });
      } else {
        setFeedback({
          tone: 'error',
          text: result.error ?? 'No pudimos sincronizar este calendario.',
        });
      }
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Error al sincronizar el calendario.',
      });
    } finally {
      setSyncingId(null);
    }
  };

  const handleConfirmDelete = async (subscriptionId: string) => {
    setFeedback(null);
    setDeletingId(subscriptionId);
    try {
      await onDeleteSubscription(subscriptionId);
      setConfirmDeleteId(null);
      setFeedback({
        tone: 'success',
        text: 'Calendario eliminado. Se conservaron los eventos pasados.',
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'No pudimos eliminar el calendario.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, isDesktop ? styles.backdropCenter : styles.backdropBottom]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar calendarios"
          style={StyleSheet.absoluteFill}
          onPress={onClose}
        />
        <View
          style={[
            styles.sheet,
            isDesktop ? styles.sheetDesktop : styles.sheetMobile,
            { backgroundColor: colors['surface-raised'], borderColor: colors['border-subtle'] },
          ]}
        >
          <View style={styles.header}>
            <View style={styles.headerTitle}>
              <CalendarSync size={tokens.icon.size.md} color={colors['brand-text']} />
              <AppText variant="title-2">
                {mode === 'list'
                  ? 'Calendarios'
                  : editingId
                    ? 'Editar calendario'
                    : 'Nuevo calendario'}
              </AppText>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
              onPress={onClose}
              style={styles.closeBtn}
            >
              <X size={tokens.icon.size.md} color={colors['text-secondary']} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {feedback ? (
              <View
                style={[
                  styles.feedbackBox,
                  {
                    backgroundColor:
                      feedback.tone === 'error' ? colors['error-subtle'] : colors['success-subtle'],
                    borderColor: feedback.tone === 'error' ? colors.error : colors.success,
                  },
                ]}
              >
                <AppText variant="body-sm" tone={feedback.tone === 'error' ? 'error' : 'success'}>
                  {feedback.text}
                </AppText>
              </View>
            ) : null}

            {mode === 'list' ? (
              <>
                <View style={styles.listTopRow}>
                  <AppText variant="body-sm" tone="secondary" style={styles.subtitle}>
                    Suscribe enlaces públicos .ics o webcal:// (ej. FotMob o agendas académicas). Se
                    actualizan cada 12 h dentro de los próximos 90 días.
                  </AppText>
                  <Button
                    label="Añadir"
                    variant="primary"
                    icon={<Plus size={14} color={colors['text-on-brand']} />}
                    onPress={openCreateForm}
                  />
                </View>

                {subscriptions.length === 0 ? (
                  <View
                    style={[
                      styles.emptyBox,
                      {
                        backgroundColor: colors['surface-sunken'],
                        borderColor: colors['border-subtle'],
                      },
                    ]}
                  >
                    <AppText variant="body-sm" tone="tertiary">
                      Aún no tienes calendarios externos suscritos.
                    </AppText>
                  </View>
                ) : (
                  <View style={styles.cards}>
                    {subscriptions.map((sub) => {
                      const subType = sub.type_id ? typesById.get(sub.type_id) : undefined;
                      const dotColor = subType
                        ? tokens.color.category[subType.color][colorScheme].strong
                        : colors.brand;
                      const isSyncing = syncingId === sub.id;
                      const isConfirmingDelete = confirmDeleteId === sub.id;

                      return (
                        <View
                          key={sub.id}
                          style={[
                            styles.card,
                            {
                              backgroundColor: colors.surface,
                              borderColor: colors['border-subtle'],
                            },
                          ]}
                        >
                          <View style={styles.cardHeader}>
                            <View style={styles.cardTitleGroup}>
                              <View style={[styles.typeDot, { backgroundColor: dotColor }]} />
                              <View style={styles.cardMeta}>
                                <AppText variant="body-strong" numberOfLines={1}>
                                  {sub.name}
                                </AppText>
                                <AppText variant="caption" tone="tertiary" numberOfLines={1}>
                                  {formatHostLabel(sub.feed_url)}
                                  {subType ? ` · ${subType.name}` : ''}
                                </AppText>
                              </View>
                            </View>

                            <Switch
                              value={sub.enabled}
                              onValueChange={(val) => void onToggleSubscription(sub.id, val)}
                              trackColor={{ false: colors['border-subtle'], true: colors.brand }}
                              thumbColor={colors['surface-raised']}
                              accessibilityLabel={`Activar sincronización de ${sub.name}`}
                            />
                          </View>

                          <View style={styles.syncStatusRow}>
                            {sub.last_sync_status === 'error' ? (
                              <StatusBadge
                                variant="error"
                                label="Error al sincronizar"
                                icon={<AlertTriangle size={12} color={colors.error} />}
                              />
                            ) : (
                              <AppText variant="caption" tone="tertiary">
                                Última sincronización: {formatRelativeSyncEs(sub.last_synced_at)}
                              </AppText>
                            )}
                          </View>

                          {sub.last_sync_status === 'error' && sub.last_sync_error ? (
                            <AppText variant="caption" tone="error">
                              {sub.last_sync_error}
                            </AppText>
                          ) : null}

                          {isConfirmingDelete ? (
                            <View
                              style={[
                                styles.confirmDeleteBox,
                                {
                                  backgroundColor: colors['error-subtle'],
                                  borderColor: colors.error,
                                },
                              ]}
                            >
                              <AppText variant="body-sm" tone="error">
                                Se eliminarán los eventos futuros de este calendario y se conservará
                                el historial pasado. ¿Continuar?
                              </AppText>
                              <View style={styles.cardActions}>
                                <Button
                                  label="Cancelar"
                                  variant="secondary"
                                  onPress={() => setConfirmDeleteId(null)}
                                />
                                <Button
                                  label="Eliminar"
                                  variant="destructive"
                                  loading={deletingId === sub.id}
                                  onPress={() => void handleConfirmDelete(sub.id)}
                                />
                              </View>
                            </View>
                          ) : (
                            <View style={styles.cardActions}>
                              <Button
                                label="Sincronizar"
                                variant="secondary"
                                loading={isSyncing}
                                icon={<RefreshCw size={14} color={colors['text-primary']} />}
                                onPress={() => void handleManualSync(sub.id)}
                              />
                              <Button
                                label="Editar"
                                variant="secondary"
                                icon={<Pencil size={14} color={colors['text-primary']} />}
                                onPress={() => openEditForm(sub)}
                              />
                              <Button
                                label="Eliminar"
                                variant="secondary"
                                icon={<Trash2 size={14} color={colors.error} />}
                                onPress={() => setConfirmDeleteId(sub.id)}
                              />
                            </View>
                          )}
                        </View>
                      );
                    })}
                  </View>
                )}
              </>
            ) : (
              <View style={styles.form}>
                <TextField
                  label="Nombre"
                  placeholder="Ej. Partidos Barcelona, Calendario U"
                  value={name}
                  onChangeText={setName}
                  maxLength={80}
                />

                <TextField
                  label="Enlace del calendario (.ics o webcal://)"
                  placeholder="webcal://... o https://.../calendar.ics"
                  value={feedUrl}
                  onChangeText={setFeedUrl}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                />

                <View style={styles.typeSection}>
                  <AppText variant="label">Tipo (opcional)</AppText>
                  <View style={styles.typeChips}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setTypeId(null)}
                      style={[
                        styles.typeChip,
                        {
                          backgroundColor:
                            typeId === null ? colors['brand-subtle'] : colors.surface,
                          borderColor: typeId === null ? colors.brand : colors['border-subtle'],
                        },
                      ]}
                    >
                      <AppText variant="body-sm" tone={typeId === null ? 'brand' : 'secondary'}>
                        Sin tipo
                      </AppText>
                    </Pressable>
                    {activeTypes.map((t) => {
                      const selected = typeId === t.id;
                      const dot = tokens.color.category[t.color][colorScheme].strong;
                      return (
                        <Pressable
                          key={t.id}
                          accessibilityRole="button"
                          onPress={() => setTypeId(t.id)}
                          style={[
                            styles.typeChip,
                            {
                              backgroundColor: selected ? colors['brand-subtle'] : colors.surface,
                              borderColor: selected ? dot : colors['border-subtle'],
                            },
                          ]}
                        >
                          <View style={[styles.typeDot, { backgroundColor: dot }]} />
                          <AppText variant="body-sm" tone={selected ? 'brand' : 'primary'}>
                            {t.name}
                          </AppText>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.alertsWrapper}>
                  <AlertsEditor
                    label="Avisos por defecto"
                    alerts={defaultAlerts}
                    hasFixedTime
                    defaultAlertTime={defaultAlertTime}
                    onChange={setDefaultAlerts}
                  />
                  <AppText variant="caption" tone="tertiary">
                    Los avisos en minutos u horas aplican únicamente a eventos que traigan hora
                    fija.
                  </AppText>
                </View>

                <View style={styles.formActions}>
                  <Button
                    label="Cancelar"
                    variant="secondary"
                    disabled={saving}
                    onPress={() => {
                      setFeedback(null);
                      setMode('list');
                    }}
                  />
                  <Button
                    label={editingId ? 'Guardar y sincronizar' : 'Añadir y sincronizar'}
                    variant="primary"
                    loading={saving}
                    onPress={() => void handleSave()}
                  />
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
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
    maxHeight: '88%',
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
  headerTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
  },
  closeBtn: {
    width: tokens.layout.minTouchTarget,
    height: tokens.layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    gap: tokens.space['4'],
    paddingBottom: tokens.space['2'],
  },
  feedbackBox: {
    borderWidth: tokens.border.hairline,
    borderRadius: tokens.radius.md,
    padding: tokens.space['3'],
  },
  listTopRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space['3'],
  },
  subtitle: {
    flex: 1,
    minWidth: 200,
  },
  emptyBox: {
    borderWidth: tokens.border.hairline,
    borderRadius: tokens.radius.md,
    padding: tokens.space['4'],
    alignItems: 'center',
  },
  cards: {
    gap: tokens.space['3'],
  },
  card: {
    borderWidth: tokens.border.hairline,
    borderRadius: tokens.radius.md,
    padding: tokens.space['3'],
    gap: tokens.space['2'],
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space['2'],
  },
  cardTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
    flex: 1,
  },
  cardMeta: {
    flex: 1,
    gap: 2,
  },
  typeDot: {
    width: 10,
    height: 10,
    borderRadius: tokens.radius.full,
  },
  syncStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.space['2'],
    paddingTop: tokens.space['1'],
  },
  confirmDeleteBox: {
    borderWidth: tokens.border.hairline,
    borderRadius: tokens.radius.sm,
    padding: tokens.space['3'],
    gap: tokens.space['2'],
  },
  form: {
    gap: tokens.space['4'],
  },
  typeSection: {
    gap: tokens.space['2'],
  },
  typeChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.space['2'],
  },
  typeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
    minHeight: 36,
    paddingHorizontal: tokens.space['3'],
    borderWidth: tokens.border.hairline,
    borderRadius: tokens.radius.full,
  },
  alertsWrapper: {
    gap: tokens.space['1'],
  },
  formActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: tokens.space['2'],
  },
});
