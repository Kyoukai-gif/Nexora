export interface XpEvent {
  kind:
    | 'activity_completed'
    | 'concept_mastered'
    | 'spaced_review_done'
    | 'error_resolved'
    | 'path_validated'
    | 'mock_exam_passed';
  multiplier?: number;
}

export const XP_RULES: Record<XpEvent['kind'], number> = {
  activity_completed: 15,
  concept_mastered: 40,
  spaced_review_done: 10,
  error_resolved: 20,
  path_validated: 120,
  mock_exam_passed: 80,
};

export function computeXp(event: XpEvent): number {
const base = XP_RULES[event.kind];
  const m = event.multiplier ?? 1;
  return Math.round(base * Math.max(0, m));
}

export function levelFromXp(totalXp: number): { level: number; intoLevel: number; forNextLevel: number } {
  let level = 1;
  let remaining = Math.max(0, totalXp);
  let needed = 100;
  while (remaining >= needed && level < 60) {
    remaining -= needed;
    level += 1;
    needed = Math.round(100 * Math.pow(1.15, level - 1));
  }
  return { level, intoLevel: remaining, forNextLevel: needed };
}

export interface DailyGoalState {
  goalActivities: number;
  doneActivities: number;
  streak: number;
}

export function dailyGoalProgress(state: DailyGoalState): {
  ratio: number;
  complete: boolean;
  streakAtRisk: boolean;
} {
  const ratio = state.goalActivities <= 0 ? 1 : Math.min(1, state.doneActivities / state.goalActivities);
  const complete = ratio >= 1;
  return {
    ratio,
    complete,
    streakAtRisk: !complete,
  };
}
