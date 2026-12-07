import type { SQLiteDatabase } from 'expo-sqlite';
import { EXECUTED_STATUSES } from '@/constants/activity';
import { findActivitiesBetween } from '@/database/repositories/activityRepository';
import { listWeekOverviews } from '@/database/repositories/weekRepository';
import type { Activity, ActivityDetails, ActivityStatus, ISODate, WeekOverview } from '@/types/activity';
import { AppError } from '@/types/errors';
import { addDays, formatMinutes, startOfWeek, weekDays, weekdayIndex } from '@/utils/date';
import { formatNumber } from '@/utils/number';

const isExecuted = (s: ActivityStatus) => EXECUTED_STATUSES.includes(s);

const average = (values: (number | null)[]): number | null => {
  const nums = values.filter((v): v is number => v != null);
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
};

const sum = (values: (number | null)[]) => values.reduce<number>((a, v) => a + (v ?? 0), 0);

export interface PlannedVsDone {
  planned: number;
  done: number;
}

export interface DaySummary {
  date: ISODate;
  statuses: ActivityStatus[];
}

export interface WeekSummary {
  weekStart: ISODate;
  total: number;
  completed: number;
  partial: number;
  missed: number;
  pending: number;
  overdue: number;
  evaluated: number;
  completionRate: number | null;
  progress: number;
  plannedMinutes: number;
  doneMinutes: number;
  comparableMinutes: PlannedVsDone | null;
  avgPlannedIntensity: number | null;
  avgIntensity: number | null;
  avgPerformance: number | null;
  comparableReps: PlannedVsDone | null;
  days: DaySummary[];
}

export function computeWeekSummary(
  weekStart: ISODate,
  activities: (Activity & { series?: ActivityDetails['series'] })[],
  today: ISODate,
): WeekSummary {
  const count = (s: ActivityStatus) => activities.filter((a) => a.status === s).length;
  const completed = count('completed');
  const partial = count('partial');
  const missed = count('missed');
  const pending = count('planned');
  const evaluated = completed + partial + missed;
  const executed = activities.filter((a) => isExecuted(a.status));

  const withBothDurations = executed.filter((a) => a.plannedDuration != null && a.duration != null);
  const comparableSeries = executed
    .flatMap((a) => a.series ?? [])
    .filter((s) => s.plannedReps != null && s.reps != null);

  return {
    weekStart,
    total: activities.length,
    completed,
    partial,
    missed,
    pending,
    overdue: activities.filter((a) => a.status === 'planned' && a.date < today).length,
    evaluated,
    completionRate: evaluated ? completed / evaluated : null,
    progress: activities.length ? evaluated / activities.length : 0,
    plannedMinutes: sum(activities.map((a) => a.plannedDuration)),
    doneMinutes: sum(executed.map((a) => a.duration)),
    comparableMinutes: withBothDurations.length
      ? {
          planned: sum(withBothDurations.map((a) => a.plannedDuration)),
          done: sum(withBothDurations.map((a) => a.duration)),
        }
      : null,
    avgPlannedIntensity: average(activities.map((a) => a.plannedIntensity)),
    avgIntensity: average(executed.map((a) => a.intensity)),
    avgPerformance: average(executed.map((a) => a.performance)),
    comparableReps: comparableSeries.length
      ? { planned: sum(comparableSeries.map((s) => s.plannedReps)), done: sum(comparableSeries.map((s) => s.reps)) }
      : null,
    days: weekDays(weekStart).map((date) => ({
      date,
      statuses: activities.filter((a) => a.date === date).map((a) => a.status),
    })),
  };
}

export type InsightTone = 'positive' | 'attention';
export interface Insight {
  tone: InsightTone;
  text: string;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const percent = (ratio: number) => `${Math.round(ratio * 100)}%`;

export function buildInsights(s: WeekSummary): Insight[] {
  const out: Insight[] = [];
  if (s.total === 0) return out;

  if (s.evaluated > 0 && s.completed === s.evaluated) {
    out.push({ tone: 'positive', text: 'Todas as atividades registradas foram concluídas.' });
  }
  if (s.missed > 0) {
    out.push({ tone: 'attention', text: `${plural(s.missed, 'atividade não realizada', 'atividades não realizadas')}.` });
  }
  if (s.partial > 0) {
    out.push({ tone: 'attention', text: `${plural(s.partial, 'atividade feita parcialmente', 'atividades feitas parcialmente')}.` });
  }
  if (s.overdue > 0) {
    out.push({
      tone: 'attention',
      text: `${plural(s.overdue, 'atividade de dias anteriores ainda sem registro', 'atividades de dias anteriores ainda sem registro')}.`,
    });
  }
  if (s.comparableMinutes && s.comparableMinutes.planned > 0) {
    const ratio = s.comparableMinutes.done / s.comparableMinutes.planned;
    if (ratio >= 1) out.push({ tone: 'positive', text: `Tempo realizado atingiu ${percent(ratio)} do planejado.` });
    else if (ratio < 0.8)
      out.push({ tone: 'attention', text: `Tempo realizado ficou em ${percent(ratio)} do planejado.` });
  }
  if (s.comparableReps && s.comparableReps.planned > 0) {
    const { planned, done } = s.comparableReps;
    if (done >= planned) out.push({ tone: 'positive', text: `Repetições no alvo: ${done} de ${planned} planejadas.` });
    else out.push({ tone: 'attention', text: `Repetições abaixo do planejado: ${done} de ${planned}.` });
  }
  if (s.avgIntensity != null && s.avgPlannedIntensity != null && s.avgIntensity < s.avgPlannedIntensity - 0.5) {
    out.push({
      tone: 'attention',
      text: `Intensidade média (${formatNumber(s.avgIntensity)}) abaixo da planejada (${formatNumber(s.avgPlannedIntensity)}).`,
    });
  }
  if (s.avgPerformance != null && s.avgPerformance <= 2) {
    out.push({ tone: 'attention', text: `Desempenho médio baixo (${formatNumber(s.avgPerformance)}/5).` });
  }
  return out;
}

export interface ComparisonLine {
  label: string;
  planned: string | null;
  done: string | null;
}

export function buildComparison(a: ActivityDetails): ComparisonLine[] {
  const lines: ComparisonLine[] = [];
  const executed = isExecuted(a.status);
  const shown = (v: string | null) => (executed ? v : null);

  if (a.plannedDuration != null || a.duration != null) {
    lines.push({
      label: 'Duração',
      planned: a.plannedDuration != null ? formatMinutes(a.plannedDuration) : null,
      done: shown(a.duration != null ? formatMinutes(a.duration) : null),
    });
  }
  if (a.plannedIntensity != null || a.intensity != null) {
    lines.push({
      label: 'Intensidade',
      planned: a.plannedIntensity != null ? `${a.plannedIntensity}/5` : null,
      done: shown(a.intensity != null ? `${a.intensity}/5` : null),
    });
  }
  a.series.forEach((s, i) => {
    const load = s.load != null ? ` · ${formatNumber(s.load)} kg` : '';
    lines.push({
      label: s.label ?? `Série ${i + 1}`,
      planned: s.plannedReps != null ? `${s.plannedReps} reps` : null,
      done: shown(s.reps != null ? `${s.reps} reps${load}` : null),
    });
  });
  for (const f of a.customFields) {
    const unit = f.unit ? ` ${f.unit}` : '';
    lines.push({
      label: f.name,
      planned: f.plannedValue != null ? `${formatNumber(f.plannedValue)}${unit}` : null,
      done: shown(f.actualValue != null ? `${formatNumber(f.actualValue)}${unit}` : null),
    });
  }
  return lines;
}

export interface StatusCounts {
  total: number;
  completed: number;
  partial: number;
  missed: number;
  pending: number;
  completionRate: number | null;
  doneMinutes: number;
}

export interface WeekBucket extends StatusCounts {
  weekStart: ISODate;
}

export interface MonthBucket extends StatusCounts {
  month: string;
}

export interface Regularity {
  weeks: number;
  activeWeeks: number;
  activeWeekRate: number | null;
  currentStreak: number;
  bestStreak: number;
  activeDays: number;
  avgActiveDaysPerWeek: number | null;
  byWeekday: number[];
}

export interface PeriodStats extends StatusCounts {
  evaluated: number;
  avgDuration: number | null;
  weeks: WeekBucket[];
  months: MonthBucket[];
  regularity: Regularity;
}

function countStatuses(list: Activity[]): StatusCounts {
  const by = (s: ActivityStatus) => list.filter((a) => a.status === s).length;
  const completed = by('completed');
  const partial = by('partial');
  const missed = by('missed');
  const evaluated = completed + partial + missed;
  return {
    total: list.length,
    completed,
    partial,
    missed,
    pending: by('planned'),
    completionRate: evaluated ? completed / evaluated : null,
    doneMinutes: sum(list.filter((a) => isExecuted(a.status)).map((a) => a.duration)),
  };
}

function monthsBetween(from: ISODate, to: ISODate): string[] {
  const out: string[] = [];
  let y = Number(from.slice(0, 4));
  let m = Number(from.slice(5, 7));
  const endKey = to.slice(0, 7);
  for (;;) {
    const key = `${y}-${String(m).padStart(2, '0')}`;
    out.push(key);
    if (key >= endKey) return out;
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
}

export function computePeriodStats(activities: Activity[], from: ISODate | null, to: ISODate): PeriodStats {
  const totals = countStatuses(activities);
  const executed = activities.filter((a) => isExecuted(a.status));
  const withDuration = executed.filter((a) => a.duration != null);

  const weekStarts: ISODate[] = [];
  if (from) for (let w = startOfWeek(from); w <= to; w = addDays(w, 7)) weekStarts.push(w);
  const weeks: WeekBucket[] = weekStarts.map((weekStart) => {
    const end = addDays(weekStart, 6);
    return { weekStart, ...countStatuses(activities.filter((a) => a.date >= weekStart && a.date <= end)) };
  });

  const months: MonthBucket[] = from
    ? monthsBetween(from, to).map((month) => ({
        month,
        ...countStatuses(activities.filter((a) => a.date.startsWith(month))),
      }))
    : [];

  const activeFlags = weeks.map((w) => w.completed + w.partial > 0);
  let best = 0;
  let run = 0;
  for (const active of activeFlags) {
    run = active ? run + 1 : 0;
    best = Math.max(best, run);
  }
  let i = activeFlags.length - 1;
  if (i >= 0 && !activeFlags[i] && weekStarts[i] === startOfWeek(to)) i -= 1;
  let current = 0;
  while (i >= 0 && activeFlags[i]) {
    current += 1;
    i -= 1;
  }
  const activeDays = new Set(executed.map((a) => a.date)).size;
  const byWeekday = [0, 0, 0, 0, 0, 0, 0];
  for (const a of executed) byWeekday[weekdayIndex(a.date)] += 1;
  const activeWeeks = activeFlags.filter(Boolean).length;

  return {
    ...totals,
    evaluated: totals.completed + totals.partial + totals.missed,
    avgDuration: withDuration.length ? sum(withDuration.map((a) => a.duration)) / withDuration.length : null,
    weeks,
    months,
    regularity: {
      weeks: weeks.length,
      activeWeeks,
      activeWeekRate: weeks.length ? activeWeeks / weeks.length : null,
      currentStreak: current,
      bestStreak: best,
      activeDays,
      avgActiveDaysPerWeek: weeks.length ? activeDays / weeks.length : null,
      byWeekday,
    },
  };
}

export async function getPeriodStats(
  db: SQLiteDatabase,
  range: { from: ISODate | null; to: ISODate },
  name: string | null,
): Promise<PeriodStats> {
  try {
    const activities = range.from
      ? (await findActivitiesBetween(db, range.from, range.to)).filter(
          (a) => !name || a.name.toLocaleLowerCase('pt-BR') === name.toLocaleLowerCase('pt-BR'),
        )
      : [];
    return computePeriodStats(activities, range.from, range.to);
  } catch (error) {
    console.error('[statisticsService] getPeriodStats', error);
    throw new AppError('Não foi possível calcular as estatísticas.', error);
  }
}

export async function getWeekOverviews(db: SQLiteDatabase, today: ISODate): Promise<WeekOverview[]> {
  try {
    const weeks = await listWeekOverviews(db);
    const current = startOfWeek(today);
    if (!weeks.some((w) => w.startDate === current)) {
      weeks.push({ startDate: current, total: 0, completed: 0, partial: 0, missed: 0, plannedMinutes: 0, doneMinutes: 0 });
      weeks.sort((a, b) => b.startDate.localeCompare(a.startDate));
    }
    return weeks;
  } catch (error) {
    console.error('[statisticsService] getWeekOverviews', error);
    throw new AppError('Não foi possível carregar as semanas.', error);
  }
}
