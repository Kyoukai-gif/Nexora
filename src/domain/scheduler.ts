import type {
  PlannedBlock,
  ScheduleResult,
  SchedulableConcept,
  TimeBudget,
  ActivityKind,
} from './types';

const DAY_MS = 86_400_000;

function isoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function workDaysBetween(budget: TimeBudget): string[] {
  const start = new Date(budget.startDate + 'T00:00:00');
  const end = new Date(budget.assessmentDate + 'T00:00:00');
  const days: string[] = [];
  for (let t = start.getTime(); t <= end.getTime(); t += DAY_MS) {
    const d = new Date(t);
    const iso = isoDate(d);
    if (budget.restDays.includes(iso)) continue;
    if (!budget.availableDays.includes(d.getDay().toString())) continue;
    days.push(iso);
  }
  return days;
}

export function estimateWorkload(concepts: SchedulableConcept[]): number {
  const fresh = concepts.filter((c) => c.masteryScore < 65);
  const reviewOnly = concepts.filter((c) => c.masteryScore >= 65);
  const freshMinutes = fresh.reduce(
    (acc, c) => acc + c.estimatedMinutes * (1 + c.difficulty / 10) * (1 - c.masteryScore / 200),
    0,
  );
  const reviewMinutes = reviewOnly.reduce((acc, c) => acc + Math.min(c.estimatedMinutes, 8), 0);
  return Math.ceil(freshMinutes + reviewMinutes);
}

export function prioritize(concepts: SchedulableConcept[]): SchedulableConcept[] {
  const byId = new Map(concepts.map((c) => [c.conceptId, c]));
  const visited = new Set<string>();
  const order: SchedulableConcept[] = [];
  const visiting = new Set<string>();

  const visit = (id: string) => {
    if (visited.has(id) || visiting.has(id)) return;
    visiting.add(id);
    for (const dep of byId.get(id)?.prerequisites ?? []) {
      if (byId.has(dep)) visit(dep);
    }
    visiting.delete(id);
    visited.add(id);
    const c = byId.get(id);
    if (c) order.push(c);
  };

  const sortedByUrgency = [...concepts].sort((a, b) => {
    const ua = a.weight * 2 - a.masteryScore / 50 + a.difficulty / 10;
    const ub = b.weight * 2 - b.masteryScore / 50 + b.difficulty / 10;
    return ub - ua;
  });
  for (const c of sortedByUrgency) visit(c.conceptId);
  return order;
}

function phaseForIndex(dayIndex: number, totalDays: number, kind: ActivityKind): ActivityKind {
  if (kind === 'targeted_review' || kind === 'delayed_recall') return kind;
  const ratio = totalDays <= 1 ? 1 : dayIndex / (totalDays - 1);
  if (ratio < 0.25) return 'guided_reading';
  if (ratio < 0.55) return 'memorization';
  if (ratio < 0.8) return 'application_exercise';
  return 'targeted_review';
}

export function buildSchedule(concepts: SchedulableConcept[], budget: TimeBudget): ScheduleResult {
  const days = workDaysBetween(budget);
  if (days.length === 0 || concepts.length === 0) {
    return {
      blocks: [],
      coverage: 0,
      uncovered: concepts.map((c) => c.conceptId),
      warning: days.length === 0 ? 'Aucun jour de travail disponible avant la date du contrôle.' : null,
    };
  }

  const ordered = prioritize(concepts);
  const dailyCapacity = budget.sessionMinutes > 0 ? budget.sessionMinutes : budget.dailyMinutes;
  const blocks: PlannedBlock[] = [];

  let dayIndex = 0;
  let remainingToday = dailyCapacity;
  let batch: string[] = [];
  let batchMinutes = 0;
  let order = 1;

  const flush = (kind: ActivityKind) => {
    if (batch.length === 0) return;
    const date = days[Math.min(dayIndex, days.length - 1)];
    if (!date) return;
    blocks.push({ date, order: order++, conceptIds: [...batch], kind, estimatedMinutes: batchMinutes });
    batch = [];
    batchMinutes = 0;
  };

  for (const concept of ordered) {
    if (dayIndex >= days.length) break;
    const need = Math.max(5, Math.min(concept.estimatedMinutes, dailyCapacity));
    const left = remainingToday - need;
    if (left < 0 && batch.length > 0) {
      flush(phaseForIndex(dayIndex, days.length, 'guided_reading'));
      dayIndex += 1;
      if (dayIndex >= days.length) break;
      remainingToday = dailyCapacity;
    }
    batch.push(concept.conceptId);
    batchMinutes += need;
    remainingToday -= need;
    if (remainingToday <= 0) {
      flush(phaseForIndex(dayIndex, days.length, 'guided_reading'));
      dayIndex += 1;
      if (dayIndex >= days.length) break;
      remainingToday = dailyCapacity;
    }
  }
  if (dayIndex < days.length) {
    flush(phaseForIndex(Math.min(dayIndex, days.length - 1), days.length, 'targeted_review'));
  }

  const scheduled = new Set(blocks.flatMap((b) => b.conceptIds));
  const uncovered = ordered.filter((c) => !scheduled.has(c.conceptId)).map((c) => c.conceptId);
  const coverage = concepts.length === 0 ? 0 : (concepts.length - uncovered.length) / concepts.length;

  return {
    blocks,
    coverage,
    uncovered,
    warning:
      uncovered.length > 0
        ? `Temps insuffisant : ${uncovered.length} notion(s) ne pourront pas être couvertes. Priorisation appliquée sur les notions les plus importantes.`
        : null,
  };
}
