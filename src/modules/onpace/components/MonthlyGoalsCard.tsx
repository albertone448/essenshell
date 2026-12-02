import { Check, Plus, Target, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { useDebouncedSave } from '@/modules/onpace/hooks/useDebouncedSave';
import { type OnPaceMonthlyGoal, type OnPaceMonthlyGoalItem } from '@/modules/onpace/types';
import { computeGoalProgress, isGoalItemCompleted } from '@/modules/onpace/utils/goalUtils';
import { AppText, Button, StatusBadge, SurfaceCard, TextField } from '@/shared/ui';

interface GoalItemRowProps {
  item: OnPaceMonthlyGoalItem;
  isNumeric: boolean;
  readOnly: boolean;
  canDelete: boolean;
  onSave: (itemId: string, content: string) => Promise<void>;
  onDelete: (itemId: string) => Promise<void>;
}

function GoalItemRow({ item, isNumeric, readOnly, canDelete, onSave, onDelete }: GoalItemRowProps) {
  const { colors } = useTheme();
  const autosave = useDebouncedSave({
    entityKey: `goal-item:${item.id}`,
    serverValue: item.content,
    disabled: readOnly,
    onSave: (val) => onSave(item.id, val),
  });

  const completed = isGoalItemCompleted(autosave.value);

  return (
    <View style={styles.itemRow}>
      {isNumeric ? (
        <View
          accessibilityLabel={completed ? 'Completado' : 'Pendiente'}
          style={[
            styles.autoCheck,
            {
              backgroundColor: completed ? colors.brand : 'transparent',
              borderColor: completed ? colors.brand : colors['border-strong'],
            },
          ]}
        >
          {completed ? <Check size={12} strokeWidth={2.5} color={colors['text-on-brand']} /> : null}
        </View>
      ) : (
        <View style={[styles.openBullet, { backgroundColor: colors['border-strong'] }]} />
      )}

      {readOnly ? (
        <AppText
          variant="body-sm"
          tone={completed ? 'primary' : 'tertiary'}
          style={styles.readOnlyInput}
        >
          {autosave.value.trim() || '—'}
        </AppText>
      ) : (
        <TextInput
          value={autosave.value}
          onChangeText={autosave.onChangeText}
          onBlur={autosave.onBlur}
          placeholder={isNumeric ? 'Escribe para completar...' : 'Escribe una entrada...'}
          placeholderTextColor={colors['text-tertiary']}
          style={[
            styles.inlineInput,
            {
              color: colors['text-primary'],
              borderBottomColor: colors['border-subtle'],
            },
          ]}
        />
      )}

      {!readOnly && canDelete ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Quitar entrada"
          onPress={() => void onDelete(item.id)}
          style={styles.iconBtn}
        >
          <Trash2 size={14} color={colors['text-tertiary']} />
        </Pressable>
      ) : null}
    </View>
  );
}

export interface MonthlyGoalsCardProps {
  goals: readonly OnPaceMonthlyGoal[];
  goalItems: readonly OnPaceMonthlyGoalItem[];
  readOnly: boolean;
  onCreateGoal: (title: string, targetCount: number | null) => Promise<void>;
  onDeleteGoal: (goalId: string) => Promise<void>;
  onAddGoalItem: (goalId: string) => Promise<void>;
  onSaveGoalItem: (itemId: string, content: string) => Promise<void>;
  onDeleteGoalItem: (itemId: string) => Promise<void>;
}

/**
 * Monthly goal blocks supporting numeric targets (check automatically tied to non-empty text)
 * and open goals (text-only entries without checkbox or denominator).
 */
export function MonthlyGoalsCard({
  goals,
  goalItems,
  readOnly,
  onCreateGoal,
  onDeleteGoal,
  onAddGoalItem,
  onSaveGoalItem,
  onDeleteGoalItem,
}: MonthlyGoalsCardProps) {
  const { colors } = useTheme();
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [isNumericMode, setIsNumericMode] = useState(true);
  const [targetInput, setTargetInput] = useState('3');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleCreate = async () => {
    setFormError(null);
    if (!newTitle.trim()) {
      setFormError('Escribe un título para la meta.');
      return;
    }

    let parsedTarget: number | null = null;
    if (isNumericMode) {
      const n = Number(targetInput);
      if (!Number.isInteger(n) || n < 1 || n > 100) {
        setFormError('Usa un número entero entre 1 y 100.');
        return;
      }
      parsedTarget = n;
    }

    setSaving(true);
    try {
      await onCreateGoal(newTitle.trim(), parsedTarget);
      setNewTitle('');
      setTargetInput('3');
      setCreating(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No pudimos crear la meta.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SurfaceCard style={styles.card}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Target size={tokens.icon.size.sm} color={colors['brand-text']} />
          <AppText variant="title-3">Metas del mes</AppText>
        </View>
        {!readOnly && !creating ? (
          <Button
            label="Nueva meta"
            variant="secondary"
            icon={<Plus size={14} color={colors['text-primary']} />}
            onPress={() => setCreating(true)}
          />
        ) : null}
      </View>

      {creating && !readOnly ? (
        <View
          style={[
            styles.creatorBox,
            { backgroundColor: colors['surface-sunken'], borderColor: colors['border-subtle'] },
          ]}
        >
          <TextField
            label="Nombre de la meta"
            placeholder="Ej. Álbumes, Lecturas, Proyectos..."
            value={newTitle}
            onChangeText={setNewTitle}
          />

          <View style={styles.modeRow}>
            <Button
              label="Con objetivo numérico"
              variant={isNumericMode ? 'primary' : 'secondary'}
              onPress={() => setIsNumericMode(true)}
            />
            <Button
              label="Abierta"
              variant={!isNumericMode ? 'primary' : 'secondary'}
              onPress={() => setIsNumericMode(false)}
            />
          </View>

          {isNumericMode ? (
            <TextField
              label="Cantidad objetivo"
              placeholder="3"
              keyboardType="number-pad"
              value={targetInput}
              onChangeText={setTargetInput}
            />
          ) : null}

          {formError ? (
            <AppText variant="caption" tone="error">
              {formError}
            </AppText>
          ) : null}

          <View style={styles.modeRow}>
            <Button
              label="Crear meta"
              variant="primary"
              loading={saving}
              onPress={() => void handleCreate()}
            />
            <Button
              label="Cancelar"
              variant="secondary"
              disabled={saving}
              onPress={() => {
                setCreating(false);
                setFormError(null);
              }}
            />
          </View>
        </View>
      ) : null}

      {goals.length === 0 ? (
        <View style={styles.emptyBox}>
          <AppText variant="body-sm" tone="tertiary">
            {readOnly
              ? 'No hubo metas registradas en este mes.'
              : 'Aún no has definido metas para este mes.'}
          </AppText>
        </View>
      ) : (
        <View style={styles.goalsList}>
          {goals.map((goal) => {
            const items = goalItems
              .filter((i) => i.goal_id === goal.id)
              .sort((a, b) => a.position - b.position);
            const progress = computeGoalProgress(goal, items);
            const isNumeric = goal.target_count !== null;

            return (
              <View
                key={goal.id}
                style={[styles.goalBlock, { borderColor: colors['border-subtle'] }]}
              >
                <View style={styles.goalHeader}>
                  <View style={styles.goalTitleGroup}>
                    <AppText variant="body-strong">{goal.title}</AppText>
                    <StatusBadge variant="neutral" label={progress.badgeLabel} />
                  </View>

                  {!readOnly ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Eliminar meta ${goal.title}`}
                      onPress={() => void onDeleteGoal(goal.id)}
                      style={styles.iconBtn}
                    >
                      <Trash2 size={15} color={colors['text-tertiary']} />
                    </Pressable>
                  ) : null}
                </View>

                <View style={styles.itemsList}>
                  {items.map((item, idx) => (
                    <GoalItemRow
                      key={item.id}
                      item={item}
                      isNumeric={isNumeric}
                      readOnly={readOnly}
                      canDelete={!isNumeric || idx >= (goal.target_count ?? 0)}
                      onSave={onSaveGoalItem}
                      onDelete={onDeleteGoalItem}
                    />
                  ))}
                </View>

                {!readOnly ? (
                  <View style={styles.addSlotAction}>
                    <Button
                      label="Agregar"
                      variant="secondary"
                      icon={<Plus size={14} color={colors['text-primary']} />}
                      onPress={() => void onAddGoalItem(goal.id)}
                    />
                  </View>
                ) : null}
              </View>
            );
          })}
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
    flexWrap: 'wrap',
    gap: tokens.space['2'],
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
  },
  creatorBox: {
    borderWidth: tokens.border.hairline,
    borderRadius: tokens.radius.md,
    padding: tokens.space['3'],
    gap: tokens.space['3'],
  },
  modeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.space['2'],
  },
  emptyBox: {
    paddingVertical: tokens.space['2'],
  },
  goalsList: {
    gap: tokens.space['3'],
  },
  goalBlock: {
    borderWidth: tokens.border.hairline,
    borderRadius: tokens.radius.md,
    padding: tokens.space['3'],
    gap: tokens.space['2'],
  },
  goalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space['2'],
  },
  goalTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
    flexWrap: 'wrap',
    flex: 1,
  },
  itemsList: {
    gap: tokens.space['2'],
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
  },
  autoCheck: {
    width: 18,
    height: 18,
    borderRadius: tokens.radius.xs,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  openBullet: {
    width: 6,
    height: 6,
    borderRadius: tokens.radius.full,
    marginHorizontal: 6,
  },
  inlineInput: {
    flex: 1,
    minHeight: 36,
    fontSize: 14,
    borderBottomWidth: tokens.border.hairline,
    paddingVertical: tokens.space['1'],
  },
  readOnlyInput: {
    flex: 1,
  },
  iconBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addSlotAction: {
    alignSelf: 'flex-start',
    paddingTop: tokens.space['1'],
  },
});
