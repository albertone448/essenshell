import { type OnPaceMonthlyGoal, type OnPaceMonthlyGoalItem } from '@/modules/onpace/types';

/** Completion of a monthly goal item is strictly derived from non-empty trimmed text. */
export function isGoalItemCompleted(content: string): boolean {
  return content.trim().length > 0;
}

export interface GoalProgressSummary {
  completedCount: number;
  targetCount: number | null;
  extraCount: number;
  badgeLabel: string;
}

/** Computes progress for numeric (target_count >= 1) and open (target_count === null) goals. */
export function computeGoalProgress(
  goal: Pick<OnPaceMonthlyGoal, 'target_count'>,
  items: readonly Pick<OnPaceMonthlyGoalItem, 'content'>[],
): GoalProgressSummary {
  const completedCount = items.filter((item) => isGoalItemCompleted(item.content)).length;

  if (goal.target_count === null) {
    return {
      completedCount,
      targetCount: null,
      extraCount: 0,
      badgeLabel: completedCount === 1 ? '1 entrada' : `${completedCount} entradas`,
    };
  }

  const extraCount = Math.max(0, completedCount - goal.target_count);
  const badgeLabel =
    extraCount > 0
      ? `${completedCount}/${goal.target_count} (+${extraCount})`
      : `${completedCount}/${goal.target_count}`;

  return {
    completedCount,
    targetCount: goal.target_count,
    extraCount,
    badgeLabel,
  };
}
