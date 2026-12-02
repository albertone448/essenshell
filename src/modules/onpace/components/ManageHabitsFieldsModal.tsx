import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  X,
} from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { type OnPaceHabit, type OnPaceReflectionField } from '@/modules/onpace/types';
import { AppText, Button, SurfaceCard, TextField } from '@/shared/ui';

export interface ManageHabitsFieldsModalProps {
  visible: boolean;
  allHabits: readonly OnPaceHabit[];
  allFields: readonly OnPaceReflectionField[];
  onClose: () => void;
  onCreateHabit: (name: string) => Promise<void>;
  onRenameHabit: (id: string, name: string) => Promise<void>;
  onArchiveHabit: (id: string) => Promise<void>;
  onRestoreHabit: (id: string) => Promise<void>;
  onReorderHabits: (orderedIds: readonly string[]) => Promise<void>;
  onCreateField: (name: string) => Promise<void>;
  onRenameField: (id: string, name: string) => Promise<void>;
  onArchiveField: (id: string) => Promise<void>;
  onRestoreField: (id: string) => Promise<void>;
  onReorderFields: (orderedIds: readonly string[]) => Promise<void>;
}

/**
 * Management sheet/modal for continuous Daily Habits and Daily Reflection Fields:
 * create, rename, reorder, soft-archive, and restore without altering closed months.
 */
export function ManageHabitsFieldsModal({
  visible,
  allHabits,
  allFields,
  onClose,
  onCreateHabit,
  onRenameHabit,
  onArchiveHabit,
  onRestoreHabit,
  onReorderHabits,
  onCreateField,
  onRenameField,
  onArchiveField,
  onRestoreField,
  onReorderFields,
}: ManageHabitsFieldsModalProps) {
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const isDesktop = width >= tokens.breakpoint.medium;

  const [newHabitName, setNewHabitName] = useState('');
  const [newFieldName, setNewFieldName] = useState('');
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const [editingHabitName, setEditingHabitName] = useState('');
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [editingFieldName, setEditingFieldName] = useState('');
  const [archivedHabitsOpen, setArchivedHabitsOpen] = useState(false);
  const [archivedFieldsOpen, setArchivedFieldsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const activeHabits = allHabits
    .filter((h) => !h.archived_at)
    .sort((a, b) => a.position - b.position);
  const archivedHabits = allHabits.filter((h) => Boolean(h.archived_at));

  const activeFields = allFields
    .filter((f) => !f.archived_at)
    .sort((a, b) => a.position - b.position);
  const archivedFields = allFields.filter((f) => Boolean(f.archived_at));

  const runAction = async (fn: () => Promise<void>) => {
    setError(null);
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos guardar el cambio.');
    } finally {
      setBusy(false);
    }
  };

  const moveItem = (ids: string[], index: number, delta: -1 | 1): string[] => {
    const target = index + delta;
    if (target < 0 || target >= ids.length) return ids;
    const copy = [...ids];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    return copy;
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
            <AppText variant="title-2">Hábitos y campos</AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cerrar gestión"
              onPress={onClose}
              style={styles.closeBtn}
            >
              <X size={tokens.icon.size.md} color={colors['text-secondary']} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {error ? (
              <AppText variant="body-sm" tone="error">
                {error}
              </AppText>
            ) : null}

            {/* Section 1: Daily Habits */}
            <View style={styles.section}>
              <AppText variant="overline" tone="brand">
                HÁBITOS DIARIOS ({activeHabits.length})
              </AppText>

              <View style={styles.addRow}>
                <View style={styles.addInput}>
                  <TextField
                    label="Nuevo hábito"
                    placeholder="Ej. Ejercicio, Guitarra..."
                    value={newHabitName}
                    onChangeText={setNewHabitName}
                  />
                </View>
                <Button
                  label="Agregar"
                  variant="primary"
                  disabled={busy || !newHabitName.trim()}
                  icon={<Plus size={14} color={colors['text-on-brand']} />}
                  onPress={() =>
                    void runAction(async () => {
                      await onCreateHabit(newHabitName);
                      setNewHabitName('');
                    })
                  }
                />
              </View>

              {activeHabits.map((habit, index) => (
                <SurfaceCard key={habit.id} style={styles.itemCard}>
                  {editingHabitId === habit.id ? (
                    <View style={styles.renameBlock}>
                      <TextField
                        label="Nuevo nombre"
                        value={editingHabitName}
                        onChangeText={setEditingHabitName}
                      />
                      <View style={styles.rowActions}>
                        <Button
                          label="Guardar"
                          variant="primary"
                          disabled={busy || !editingHabitName.trim()}
                          onPress={() =>
                            void runAction(async () => {
                              await onRenameHabit(habit.id, editingHabitName);
                              setEditingHabitId(null);
                            })
                          }
                        />
                        <Button
                          label="Cancelar"
                          variant="secondary"
                          onPress={() => setEditingHabitId(null)}
                        />
                      </View>
                    </View>
                  ) : (
                    <View style={styles.itemRow}>
                      <AppText variant="body-strong" style={styles.itemName}>
                        {habit.name}
                      </AppText>
                      <View style={styles.rowActions}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Subir ${habit.name}`}
                          disabled={busy || index === 0}
                          onPress={() =>
                            void runAction(() =>
                              onReorderHabits(
                                moveItem(
                                  activeHabits.map((h) => h.id),
                                  index,
                                  -1,
                                ),
                              ),
                            )
                          }
                          style={styles.iconBtn}
                        >
                          <ArrowUp
                            size={16}
                            color={index === 0 ? colors['text-tertiary'] : colors['text-primary']}
                          />
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Bajar ${habit.name}`}
                          disabled={busy || index === activeHabits.length - 1}
                          onPress={() =>
                            void runAction(() =>
                              onReorderHabits(
                                moveItem(
                                  activeHabits.map((h) => h.id),
                                  index,
                                  1,
                                ),
                              ),
                            )
                          }
                          style={styles.iconBtn}
                        >
                          <ArrowDown
                            size={16}
                            color={
                              index === activeHabits.length - 1
                                ? colors['text-tertiary']
                                : colors['text-primary']
                            }
                          />
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Renombrar ${habit.name}`}
                          onPress={() => {
                            setEditingHabitId(habit.id);
                            setEditingHabitName(habit.name);
                          }}
                          style={styles.iconBtn}
                        >
                          <Pencil size={15} color={colors['text-secondary']} />
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Archivar ${habit.name}`}
                          onPress={() => void runAction(() => onArchiveHabit(habit.id))}
                          style={styles.iconBtn}
                        >
                          <EyeOff size={15} color={colors['text-secondary']} />
                        </Pressable>
                      </View>
                    </View>
                  )}
                </SurfaceCard>
              ))}

              {archivedHabits.length > 0 ? (
                <View style={styles.archivedWrap}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setArchivedHabitsOpen((p) => !p)}
                    style={styles.collapsibleHeader}
                  >
                    {archivedHabitsOpen ? (
                      <ChevronDown size={16} color={colors['text-tertiary']} />
                    ) : (
                      <ChevronRight size={16} color={colors['text-tertiary']} />
                    )}
                    <AppText variant="caption" tone="tertiary">
                      HÁBITOS ARCHIVADOS ({archivedHabits.length})
                    </AppText>
                  </Pressable>
                  {archivedHabitsOpen
                    ? archivedHabits.map((h) => (
                        <SurfaceCard key={h.id} style={styles.itemCard}>
                          <View style={styles.itemRow}>
                            <AppText variant="body-sm" tone="secondary" style={styles.itemName}>
                              {h.name}
                            </AppText>
                            <Button
                              label="Reactivar"
                              variant="secondary"
                              icon={<Eye size={14} color={colors['text-primary']} />}
                              onPress={() => void runAction(() => onRestoreHabit(h.id))}
                            />
                          </View>
                        </SurfaceCard>
                      ))
                    : null}
                </View>
              ) : null}
            </View>

            {/* Section 2: Daily Reflection Fields */}
            <View
              style={[
                styles.section,
                styles.dividerTop,
                { borderTopColor: colors['border-subtle'] },
              ]}
            >
              <AppText variant="overline" tone="brand">
                CAMPOS DE REFLEXIÓN DIARIA ({activeFields.length})
              </AppText>

              <View style={styles.addRow}>
                <View style={styles.addInput}>
                  <TextField
                    label="Nuevo campo"
                    placeholder="Ej. Lo mejor del día..."
                    value={newFieldName}
                    onChangeText={setNewFieldName}
                  />
                </View>
                <Button
                  label="Agregar"
                  variant="primary"
                  disabled={busy || !newFieldName.trim()}
                  icon={<Plus size={14} color={colors['text-on-brand']} />}
                  onPress={() =>
                    void runAction(async () => {
                      await onCreateField(newFieldName);
                      setNewFieldName('');
                    })
                  }
                />
              </View>

              {activeFields.map((field, index) => (
                <SurfaceCard key={field.id} style={styles.itemCard}>
                  {editingFieldId === field.id ? (
                    <View style={styles.renameBlock}>
                      <TextField
                        label="Nuevo nombre"
                        value={editingFieldName}
                        onChangeText={setEditingFieldName}
                      />
                      <View style={styles.rowActions}>
                        <Button
                          label="Guardar"
                          variant="primary"
                          disabled={busy || !editingFieldName.trim()}
                          onPress={() =>
                            void runAction(async () => {
                              await onRenameField(field.id, editingFieldName);
                              setEditingFieldId(null);
                            })
                          }
                        />
                        <Button
                          label="Cancelar"
                          variant="secondary"
                          onPress={() => setEditingFieldId(null)}
                        />
                      </View>
                    </View>
                  ) : (
                    <View style={styles.itemRow}>
                      <AppText variant="body-strong" style={styles.itemName}>
                        {field.name}
                      </AppText>
                      <View style={styles.rowActions}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Subir ${field.name}`}
                          disabled={busy || index === 0}
                          onPress={() =>
                            void runAction(() =>
                              onReorderFields(
                                moveItem(
                                  activeFields.map((f) => f.id),
                                  index,
                                  -1,
                                ),
                              ),
                            )
                          }
                          style={styles.iconBtn}
                        >
                          <ArrowUp
                            size={16}
                            color={index === 0 ? colors['text-tertiary'] : colors['text-primary']}
                          />
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Bajar ${field.name}`}
                          disabled={busy || index === activeFields.length - 1}
                          onPress={() =>
                            void runAction(() =>
                              onReorderFields(
                                moveItem(
                                  activeFields.map((f) => f.id),
                                  index,
                                  1,
                                ),
                              ),
                            )
                          }
                          style={styles.iconBtn}
                        >
                          <ArrowDown
                            size={16}
                            color={
                              index === activeFields.length - 1
                                ? colors['text-tertiary']
                                : colors['text-primary']
                            }
                          />
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Renombrar ${field.name}`}
                          onPress={() => {
                            setEditingFieldId(field.id);
                            setEditingFieldName(field.name);
                          }}
                          style={styles.iconBtn}
                        >
                          <Pencil size={15} color={colors['text-secondary']} />
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Archivar ${field.name}`}
                          onPress={() => void runAction(() => onArchiveField(field.id))}
                          style={styles.iconBtn}
                        >
                          <EyeOff size={15} color={colors['text-secondary']} />
                        </Pressable>
                      </View>
                    </View>
                  )}
                </SurfaceCard>
              ))}

              {archivedFields.length > 0 ? (
                <View style={styles.archivedWrap}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setArchivedFieldsOpen((p) => !p)}
                    style={styles.collapsibleHeader}
                  >
                    {archivedFieldsOpen ? (
                      <ChevronDown size={16} color={colors['text-tertiary']} />
                    ) : (
                      <ChevronRight size={16} color={colors['text-tertiary']} />
                    )}
                    <AppText variant="caption" tone="tertiary">
                      CAMPOS ARCHIVADOS ({archivedFields.length})
                    </AppText>
                  </Pressable>
                  {archivedFieldsOpen
                    ? archivedFields.map((f) => (
                        <SurfaceCard key={f.id} style={styles.itemCard}>
                          <View style={styles.itemRow}>
                            <AppText variant="body-sm" tone="secondary" style={styles.itemName}>
                              {f.name}
                            </AppText>
                            <Button
                              label="Reactivar"
                              variant="secondary"
                              icon={<Eye size={14} color={colors['text-primary']} />}
                              onPress={() => void runAction(() => onRestoreField(f.id))}
                            />
                          </View>
                        </SurfaceCard>
                      ))
                    : null}
                </View>
              ) : null}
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
    maxWidth: 620,
    borderRadius: tokens.radius.xl,
    padding: tokens.space['6'],
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: tokens.space['3'],
  },
  closeBtn: {
    width: tokens.layout.minTouchTarget,
    height: tokens.layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    gap: tokens.space['5'],
    paddingBottom: tokens.space['4'],
  },
  section: {
    gap: tokens.space['3'],
  },
  dividerTop: {
    borderTopWidth: tokens.border.hairline,
    paddingTop: tokens.space['4'],
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: tokens.space['2'],
  },
  addInput: {
    flex: 1,
  },
  itemCard: {
    padding: tokens.space['3'],
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space['2'],
  },
  itemName: {
    flex: 1,
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['1'],
  },
  iconBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  renameBlock: {
    gap: tokens.space['2'],
  },
  archivedWrap: {
    gap: tokens.space['2'],
  },
  collapsibleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['1'],
    minHeight: 32,
  },
});
