import type { SQLiteDatabase } from 'expo-sqlite';
import type { ActivitySeries, ISODate } from '@/types/activity';
import { nowTimestamp } from '@/utils/date';

interface SeriesRow {
  activity_id: number;
  exercise_name: string | null;
  planned_repetitions: number | null;
  repetitions: number | null;
  load: number | null;
}

const SELECT_COLUMNS = 's.activity_id, s.exercise_name, s.planned_repetitions, s.repetitions, s.load';

const toSeries = (r: SeriesRow): ActivitySeries => ({
  label: r.exercise_name,
  plannedReps: r.planned_repetitions,
  reps: r.repetitions,
  load: r.load,
});

function groupByActivity(rows: SeriesRow[]): Map<number, ActivitySeries[]> {
  const map = new Map<number, ActivitySeries[]>();
  for (const r of rows) {
    const list = map.get(r.activity_id) ?? [];
    list.push(toSeries(r));
    map.set(r.activity_id, list);
  }
  return map;
}

export async function replaceSeries(
  db: SQLiteDatabase,
  activityId: number,
  series: ActivitySeries[],
): Promise<void> {
  await db.runAsync('DELETE FROM activity_series WHERE activity_id = ?', activityId);
  const now = nowTimestamp();
  for (let i = 0; i < series.length; i++) {
    const s = series[i];
    await db.runAsync(
      `INSERT INTO activity_series
         (activity_id, position, exercise_name, planned_repetitions, repetitions, load, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      activityId,
      i,
      s.label,
      s.plannedReps,
      s.reps,
      s.load,
      now,
    );
  }
}

export async function findSeriesByActivity(db: SQLiteDatabase, activityId: number): Promise<ActivitySeries[]> {
  const rows = await db.getAllAsync<SeriesRow>(
    `SELECT ${SELECT_COLUMNS} FROM activity_series s WHERE s.activity_id = ? ORDER BY s.position, s.id`,
    activityId,
  );
  return rows.map(toSeries);
}

export async function findSeriesBetween(
  db: SQLiteDatabase,
  start: ISODate,
  end: ISODate,
): Promise<Map<number, ActivitySeries[]>> {
  const rows = await db.getAllAsync<SeriesRow>(
    `SELECT ${SELECT_COLUMNS}
       FROM activity_series s JOIN activities a ON a.id = s.activity_id
      WHERE a.date BETWEEN ? AND ?
      ORDER BY s.activity_id, s.position, s.id`,
    start,
    end,
  );
  return groupByActivity(rows);
}
