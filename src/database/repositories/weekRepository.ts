import type { SQLiteDatabase } from 'expo-sqlite';
import type { ISODate, Week, WeekOverview } from '@/types/activity';
import { addDays, nowTimestamp } from '@/utils/date';

interface WeekRow {
  id: number;
  start_date: string;
  end_date: string;
  created_at: string;
}

const toWeek = (r: WeekRow): Week => ({
  id: r.id,
  startDate: r.start_date,
  endDate: r.end_date,
  createdAt: r.created_at,
});

export async function findWeekByStart(db: SQLiteDatabase, startDate: ISODate): Promise<Week | null> {
  const row = await db.getFirstAsync<WeekRow>('SELECT * FROM weeks WHERE start_date = ?', startDate);
  return row ? toWeek(row) : null;
}

interface WeekOverviewRow {
  start_date: string;
  total: number;
  completed: number;
  partial: number;
  missed: number;
  planned_minutes: number;
  done_minutes: number;
}

export async function listWeekOverviews(db: SQLiteDatabase): Promise<WeekOverview[]> {
  const rows = await db.getAllAsync<WeekOverviewRow>(
    `SELECT w.start_date,
            COUNT(a.id)                                   AS total,
            SUM(a.status = 'completed')                   AS completed,
            SUM(a.status = 'partial')                     AS partial,
            SUM(a.status = 'missed')                      AS missed,
            COALESCE(SUM(a.planned_duration), 0)          AS planned_minutes,
            COALESCE(SUM(CASE WHEN a.status IN ('completed', 'partial')
                              THEN a.duration END), 0)    AS done_minutes
       FROM weeks w
       JOIN activities a ON a.week_id = w.id
      GROUP BY w.id
      ORDER BY w.start_date DESC`,
  );
  return rows.map((r) => ({
    startDate: r.start_date,
    total: r.total,
    completed: r.completed,
    partial: r.partial,
    missed: r.missed,
    plannedMinutes: r.planned_minutes,
    doneMinutes: r.done_minutes,
  }));
}

export async function getOrCreateWeek(db: SQLiteDatabase, startDate: ISODate): Promise<Week> {
  await db.runAsync(
    'INSERT OR IGNORE INTO weeks (start_date, end_date, created_at) VALUES (?, ?, ?)',
    startDate,
    addDays(startDate, 6),
    nowTimestamp(),
  );
  const week = await findWeekByStart(db, startDate);
  if (!week) throw new Error(`Falha ao criar a semana ${startDate}`);
  return week;
}
