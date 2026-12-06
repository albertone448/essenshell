import { isSupabaseConfigured, supabase } from '@/core/supabase';
import {
  type OnPaceHabit,
  type OnPaceHabitLog,
  type OnPaceHabitPeriod,
  type OnPaceMonth,
  type OnPaceMonthlyGoal,
  type OnPaceMonthlyGoalItem,
  type OnPaceMonthSnapshot,
  type OnPaceReflectionEntry,
  type OnPaceReflectionField,
} from '@/modules/onpace/types';
import {
  filterHabitsForMonth,
  groupPeriodsByHabit,
  toMonthEndIso,
  toMonthStartIso,
} from '@/modules/onpace/utils/monthUtils';

export async function ensureSeededOnPaceDefaults(): Promise<void> {
  if (!isSupabaseConfigured) {
    return;
  }
  await supabase.rpc('onpace_seed_defaults');
}

export async function fetchOnPaceMonthSnapshot(params: {
  userId: string;
  monthStartIso: string;
  todayIso: string;
}): Promise<OnPaceMonthSnapshot> {
  const monthStart = toMonthStartIso(params.monthStartIso);
  const monthEnd = toMonthEndIso(monthStart);
  const isCurrentMonth = monthStart === toMonthStartIso(params.todayIso);

  if (!isSupabaseConfigured) {
    return {
      monthStart,
      monthEnd,
      isCurrentMonth,
      habits: [],
      allHabits: [],
      habitPeriods: [],
      logs: [],
      reflectionFields: [],
      allReflectionFields: [],
      reflectionEntries: [],
      mantra: '',
      goals: [],
      goalItems: [],
    };
  }

  await ensureSeededOnPaceDefaults();

  const [habitsRes, periodsRes, logsRes, fieldsRes, entriesRes, monthRes, goalsRes, goalItemsRes] =
    await Promise.all([
      supabase
        .from('onpace_habits')
        .select('*')
        .eq('user_id', params.userId)
        .order('position', { ascending: true })
        .order('created_at', { ascending: true }),
      supabase
        .from('onpace_habit_periods')
        .select('*')
        .eq('user_id', params.userId)
        .order('started_on', { ascending: true }),
      supabase
        .from('onpace_habit_logs')
        .select('*')
        .eq('user_id', params.userId)
        .gte('log_date', monthStart)
        .lte('log_date', monthEnd),
      supabase
        .from('onpace_reflection_fields')
        .select('*')
        .eq('user_id', params.userId)
        .order('position', { ascending: true })
        .order('created_at', { ascending: true }),
      supabase
        .from('onpace_reflection_entries')
        .select('*')
        .eq('user_id', params.userId)
        .gte('entry_date', monthStart)
        .lte('entry_date', monthEnd),
      supabase
        .from('onpace_months')
        .select('*')
        .eq('user_id', params.userId)
        .eq('month_start', monthStart)
        .maybeSingle(),
      supabase
        .from('onpace_monthly_goals')
        .select('*')
        .eq('user_id', params.userId)
        .eq('month_start', monthStart)
        .order('position', { ascending: true })
        .order('created_at', { ascending: true }),
      supabase
        .from('onpace_monthly_goal_items')
        .select('*')
        .eq('user_id', params.userId)
        .eq('month_start', monthStart)
        .order('position', { ascending: true })
        .order('created_at', { ascending: true }),
    ]);

  if (habitsRes.error || periodsRes.error || logsRes.error) {
    throw new Error('No pudimos cargar tus hábitos de este mes.');
  }
  if (fieldsRes.error || entriesRes.error) {
    throw new Error('No pudimos cargar tus reflexiones diarias.');
  }
  if (monthRes.error || goalsRes.error || goalItemsRes.error) {
    throw new Error('No pudimos cargar el mantra y las metas del mes.');
  }

  const allHabits = (habitsRes.data ?? []) as OnPaceHabit[];
  const habitPeriods = (periodsRes.data ?? []) as OnPaceHabitPeriod[];
  const logs = (logsRes.data ?? []) as OnPaceHabitLog[];
  const allReflectionFields = (fieldsRes.data ?? []) as OnPaceReflectionField[];
  const reflectionEntries = (entriesRes.data ?? []) as OnPaceReflectionEntry[];

  const periodsByHabit = groupPeriodsByHabit(habitPeriods);
  const visibleHabits = filterHabitsForMonth(allHabits, periodsByHabit, logs, monthStart);

  // In closed months, show fields that are active OR already have entries in that month
  const entryFieldIds = new Set(reflectionEntries.map((e) => e.field_id));
  const visibleFields = isCurrentMonth
    ? allReflectionFields.filter((f) => f.archived_at === null)
    : allReflectionFields.filter((f) => f.archived_at === null || entryFieldIds.has(f.id));

  return {
    monthStart,
    monthEnd,
    isCurrentMonth,
    habits: visibleHabits,
    allHabits,
    habitPeriods,
    logs,
    reflectionFields: visibleFields,
    allReflectionFields,
    reflectionEntries,
    mantra: (monthRes.data as OnPaceMonth | null)?.mantra ?? '',
    goals: (goalsRes.data ?? []) as OnPaceMonthlyGoal[],
    goalItems: (goalItemsRes.data ?? []) as OnPaceMonthlyGoalItem[],
  };
}

export async function toggleHabitLog(params: {
  userId: string;
  habitId: string;
  logDate: string;
  nextChecked: boolean;
}): Promise<void> {
  if (params.nextChecked) {
    const { error } = await supabase.from('onpace_habit_logs').upsert(
      {
        user_id: params.userId,
        habit_id: params.habitId,
        log_date: params.logDate,
      },
      { onConflict: 'habit_id,log_date', ignoreDuplicates: true },
    );
    if (error) {
      throw new Error('No pudimos guardar el registro del hábito.');
    }
    return;
  }

  const { error } = await supabase
    .from('onpace_habit_logs')
    .delete()
    .eq('user_id', params.userId)
    .eq('habit_id', params.habitId)
    .eq('log_date', params.logDate);

  if (error) {
    throw new Error('No pudimos desmarcar el registro del hábito.');
  }
}

export async function saveReflectionEntry(params: {
  userId: string;
  fieldId: string;
  entryDate: string;
  content: string;
}): Promise<void> {
  const { error } = await supabase.from('onpace_reflection_entries').upsert(
    {
      user_id: params.userId,
      field_id: params.fieldId,
      entry_date: params.entryDate,
      content: params.content,
    },
    { onConflict: 'field_id,entry_date' },
  );
  if (error) {
    throw new Error('No pudimos guardar tu reflexión.');
  }
}

export async function saveMonthlyMantra(params: {
  userId: string;
  monthStart: string;
  mantra: string;
}): Promise<void> {
  const { error } = await supabase.from('onpace_months').upsert(
    {
      user_id: params.userId,
      month_start: params.monthStart,
      mantra: params.mantra,
    },
    { onConflict: 'user_id,month_start' },
  );
  if (error) {
    throw new Error('No pudimos guardar el mantra del mes.');
  }
}

export async function createMonthlyGoal(params: {
  userId: string;
  monthStart: string;
  title: string;
  targetCount: number | null;
  position: number;
}): Promise<void> {
  const { data: goal, error } = await supabase
    .from('onpace_monthly_goals')
    .insert({
      user_id: params.userId,
      month_start: params.monthStart,
      title: params.title.trim(),
      target_count: params.targetCount,
      position: params.position,
    })
    .select('id')
    .single();

  if (error || !goal) {
    throw new Error('No pudimos crear la meta mensual.');
  }

  // Preload N empty slots for numeric goals, or 1 initial open slot for open goals
  const initialSlots = params.targetCount && params.targetCount > 0 ? params.targetCount : 1;
  const rows = Array.from({ length: initialSlots }, (_, index) => ({
    user_id: params.userId,
    goal_id: (goal as { id: string }).id,
    month_start: params.monthStart,
    content: '',
    position: index,
  }));

  await supabase.from('onpace_monthly_goal_items').insert(rows);
}

export async function deleteMonthlyGoal(goalId: string): Promise<void> {
  const { error } = await supabase.from('onpace_monthly_goals').delete().eq('id', goalId);
  if (error) {
    throw new Error('No pudimos eliminar la meta mensual.');
  }
}

export async function addMonthlyGoalItem(params: {
  userId: string;
  goalId: string;
  monthStart: string;
  position: number;
}): Promise<OnPaceMonthlyGoalItem> {
  const { data, error } = await supabase
    .from('onpace_monthly_goal_items')
    .insert({
      user_id: params.userId,
      goal_id: params.goalId,
      month_start: params.monthStart,
      content: '',
      position: params.position,
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error('No pudimos agregar el espacio a la meta.');
  }

  return data as OnPaceMonthlyGoalItem;
}

export async function saveMonthlyGoalItemContent(itemId: string, content: string): Promise<void> {
  const { error } = await supabase
    .from('onpace_monthly_goal_items')
    .update({ content })
    .eq('id', itemId);

  if (error) {
    throw new Error('No pudimos guardar el avance de la meta.');
  }
}

export async function deleteMonthlyGoalItem(itemId: string): Promise<void> {
  const { error } = await supabase.from('onpace_monthly_goal_items').delete().eq('id', itemId);
  if (error) {
    throw new Error('No pudimos quitar la entrada.');
  }
}

// --- Habits & Reflection Fields management (soft-archive only) ---

export async function createHabit(params: {
  userId: string;
  name: string;
  startedOn: string;
  position: number;
}): Promise<void> {
  const { error } = await supabase.from('onpace_habits').insert({
    user_id: params.userId,
    name: params.name.trim(),
    started_on: params.startedOn,
    position: params.position,
  });
  if (error) {
    throw new Error(
      error.code === '23505'
        ? 'Ya tienes un hábito activo con ese nombre.'
        : 'No pudimos crear el hábito.',
    );
  }
}

export async function renameHabit(habitId: string, name: string): Promise<void> {
  const { error } = await supabase
    .from('onpace_habits')
    .update({ name: name.trim() })
    .eq('id', habitId);
  if (error) {
    throw new Error(
      error.code === '23505'
        ? 'Ya existe otro hábito activo con ese nombre.'
        : 'No pudimos renombrar el hábito.',
    );
  }
}

export async function archiveHabit(habitId: string): Promise<void> {
  const { error } = await supabase
    .from('onpace_habits')
    .update({ archived_at: new Date().toISOString() })
    .eq('id', habitId);
  if (error) {
    throw new Error('No pudimos archivar el hábito.');
  }
}

export async function restoreHabit(habitId: string): Promise<void> {
  const { error } = await supabase
    .from('onpace_habits')
    .update({ archived_at: null })
    .eq('id', habitId);
  if (error) {
    throw new Error(
      error.code === '23505'
        ? 'Ya existe un hábito activo con ese nombre.'
        : 'No pudimos reactivar el hábito.',
    );
  }
}

export async function reorderHabits(orderedIds: readonly string[]): Promise<void> {
  await Promise.all(
    orderedIds.map((id, position) =>
      supabase.from('onpace_habits').update({ position }).eq('id', id),
    ),
  );
}

export async function createReflectionField(params: {
  userId: string;
  name: string;
  position: number;
}): Promise<void> {
  const { error } = await supabase.from('onpace_reflection_fields').insert({
    user_id: params.userId,
    name: params.name.trim(),
    position: params.position,
  });
  if (error) {
    throw new Error(
      error.code === '23505'
        ? 'Ya tienes un campo activo con ese nombre.'
        : 'No pudimos crear el campo de reflexión.',
    );
  }
}

export async function renameReflectionField(fieldId: string, name: string): Promise<void> {
  const { error } = await supabase
    .from('onpace_reflection_fields')
    .update({ name: name.trim() })
    .eq('id', fieldId);
  if (error) {
    throw new Error(
      error.code === '23505'
        ? 'Ya existe otro campo activo con ese nombre.'
        : 'No pudimos renombrar el campo.',
    );
  }
}

export async function archiveReflectionField(fieldId: string): Promise<void> {
  const { error } = await supabase
    .from('onpace_reflection_fields')
    .update({ archived_at: new Date().toISOString() })
    .eq('id', fieldId);
  if (error) {
    throw new Error('No pudimos archivar el campo.');
  }
}

export async function restoreReflectionField(fieldId: string): Promise<void> {
  const { error } = await supabase
    .from('onpace_reflection_fields')
    .update({ archived_at: null })
    .eq('id', fieldId);
  if (error) {
    throw new Error(
      error.code === '23505'
        ? 'Ya existe un campo activo con ese nombre.'
        : 'No pudimos reactivar el campo.',
    );
  }
}

export async function reorderReflectionFields(orderedIds: readonly string[]): Promise<void> {
  await Promise.all(
    orderedIds.map((id, position) =>
      supabase.from('onpace_reflection_fields').update({ position }).eq('id', id),
    ),
  );
}
