export interface OnPaceHabit {
  id: string;
  user_id: string;
  name: string;
  position: number;
  started_on: string;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface OnPaceHabitPeriod {
  id: string;
  user_id: string;
  habit_id: string;
  started_on: string;
  ended_on: string | null;
  created_at: string;
}

export interface OnPaceHabitLog {
  user_id: string;
  habit_id: string;
  log_date: string;
  created_at: string;
}

export interface OnPaceReflectionField {
  id: string;
  user_id: string;
  name: string;
  position: number;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface OnPaceReflectionEntry {
  user_id: string;
  field_id: string;
  entry_date: string;
  content: string;
  created_at: string;
  updated_at: string;
}

export interface OnPaceMonth {
  user_id: string;
  month_start: string;
  mantra: string;
  created_at: string;
  updated_at: string;
}

export interface OnPaceMonthlyGoal {
  id: string;
  user_id: string;
  month_start: string;
  title: string;
  target_count: number | null;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface OnPaceMonthlyGoalItem {
  id: string;
  user_id: string;
  goal_id: string;
  month_start: string;
  content: string;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface OnPaceHomeSummaryCounts {
  completed_today: number;
  active_habits_count: number;
}

export interface OnPaceMonthSnapshot {
  monthStart: string;
  monthEnd: string;
  isCurrentMonth: boolean;
  habits: OnPaceHabit[];
  allHabits: OnPaceHabit[];
  habitPeriods: OnPaceHabitPeriod[];
  logs: OnPaceHabitLog[];
  reflectionFields: OnPaceReflectionField[];
  allReflectionFields: OnPaceReflectionField[];
  reflectionEntries: OnPaceReflectionEntry[];
  mantra: string;
  goals: OnPaceMonthlyGoal[];
  goalItems: OnPaceMonthlyGoalItem[];
}
