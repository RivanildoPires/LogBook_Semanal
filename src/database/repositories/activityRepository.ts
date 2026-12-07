import type { SQLiteDatabase } from 'expo-sqlite';
import type { Activity, ActivityInput, ActivityStatus, ISODate } from '@/types/activity';
import type { ActivityNameCount, HistoryFilters } from '@/types/history';
import { nowTimestamp } from '@/utils/date';

interface ActivityRow {
  id: number;
  week_id: number;
  name: string;
  date: string;
  status: ActivityStatus;
  scheduled_time: string | null;
  reminder_minutes: number | null;
  planned_duration: number | null;
  planned_intensity: number | null;
  duration: number | null;
  intensity: number | null;
  performance: number | null;
  difficulties: string | null;
  observations: string | null;
  created_at: string;
  updated_at: string;
}

const toActivity = (r: ActivityRow): Activity => ({
  id: r.id,
  weekId: r.week_id,
  name: r.name,
  date: r.date,
  status: r.status,
  scheduledTime: r.scheduled_time,
  reminderMinutes: r.reminder_minutes,
  plannedDuration: r.planned_duration,
  plannedIntensity: r.planned_intensity,
  duration: r.duration,
  intensity: r.intensity,
  performance: r.performance,
  difficulties: r.difficulties,
  observations: r.observations,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

type ActivityColumns = Omit<ActivityInput, 'series' | 'customFields'>;

export interface RecordTimestamps {
  createdAt: string;
  updatedAt: string;
}

export async function insertActivity(
  db: SQLiteDatabase,
  weekId: number,
  input: ActivityColumns,
  timestamps?: RecordTimestamps,
): Promise<number> {
  const now = nowTimestamp();
  const createdAt = timestamps?.createdAt ?? now;
  const updatedAt = timestamps?.updatedAt ?? now;
  const result = await db.runAsync(
    `INSERT INTO activities
       (week_id, name, date, status, scheduled_time, reminder_minutes, planned_duration, planned_intensity,
        duration, intensity, performance, difficulties, observations, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    weekId,
    input.name,
    input.date,
    input.status,
    input.scheduledTime,
    input.reminderMinutes,
    input.plannedDuration,
    input.plannedIntensity,
    input.duration,
    input.intensity,
    input.performance,
    input.difficulties,
    input.observations,
    createdAt,
    updatedAt,
  );
  return result.lastInsertRowId;
}

export async function updateActivity(
  db: SQLiteDatabase,
  id: number,
  weekId: number,
  input: ActivityColumns,
): Promise<boolean> {
  const result = await db.runAsync(
    `UPDATE activities
        SET week_id = ?, name = ?, date = ?, status = ?, scheduled_time = ?, reminder_minutes = ?,
            planned_duration = ?, planned_intensity = ?,
            duration = ?, intensity = ?, performance = ?, difficulties = ?, observations = ?,
            updated_at = ?
      WHERE id = ?`,
    weekId,
    input.name,
    input.date,
    input.status,
    input.scheduledTime,
    input.reminderMinutes,
    input.plannedDuration,
    input.plannedIntensity,
    input.duration,
    input.intensity,
    input.performance,
    input.difficulties,
    input.observations,
    nowTimestamp(),
    id,
  );
  return result.changes > 0;
}

export async function deleteActivity(db: SQLiteDatabase, id: number): Promise<boolean> {
  const result = await db.runAsync('DELETE FROM activities WHERE id = ?', id);
  return result.changes > 0;
}

export async function findActivityById(db: SQLiteDatabase, id: number): Promise<Activity | null> {
  const row = await db.getFirstAsync<ActivityRow>('SELECT * FROM activities WHERE id = ?', id);
  return row ? toActivity(row) : null;
}

function filterClause(f: HistoryFilters): { where: string; params: (string | number)[] } {
  const parts: string[] = [];
  const params: (string | number)[] = [];
  if (f.from) {
    parts.push('date >= ?');
    params.push(f.from);
  }
  if (f.to) {
    parts.push('date <= ?');
    params.push(f.to);
  }
  if (f.statuses.length) {
    parts.push(`status IN (${f.statuses.map(() => '?').join(', ')})`);
    params.push(...f.statuses);
  }
  if (f.name) {
    parts.push('name = ? COLLATE NOCASE');
    params.push(f.name);
  }
  if (f.onlyWithNotes) parts.push('(difficulties IS NOT NULL OR observations IS NOT NULL)');
  return { where: parts.length ? `WHERE ${parts.join(' AND ')}` : '', params };
}

export async function searchActivities(
  db: SQLiteDatabase,
  filters: HistoryFilters,
  limit: number,
  offset: number,
): Promise<Activity[]> {
  const { where, params } = filterClause(filters);
  const rows = await db.getAllAsync<ActivityRow>(
    `SELECT * FROM activities ${where} ORDER BY date DESC, scheduled_time IS NULL, scheduled_time DESC, created_at DESC, id DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );
  return rows.map(toActivity);
}

export async function listActivityNames(db: SQLiteDatabase): Promise<ActivityNameCount[]> {
  return db.getAllAsync<ActivityNameCount>(
    `SELECT name, COUNT(*) AS count FROM activities
      GROUP BY name COLLATE NOCASE ORDER BY count DESC, name COLLATE NOCASE`,
  );
}

export async function findFirstActivityDate(db: SQLiteDatabase): Promise<ISODate | null> {
  const row = await db.getFirstAsync<{ first: string | null }>('SELECT MIN(date) AS first FROM activities');
  return row?.first ?? null;
}

export async function findActivitiesBetween(
  db: SQLiteDatabase,
  start: ISODate,
  end: ISODate,
): Promise<Activity[]> {
  const rows = await db.getAllAsync<ActivityRow>(
    'SELECT * FROM activities WHERE date BETWEEN ? AND ? ORDER BY date ASC, scheduled_time IS NULL, scheduled_time ASC, created_at ASC, id ASC',
    start,
    end,
  );
  return rows.map(toActivity);
}

export async function findPendingReminders(db: SQLiteDatabase, fromDate: ISODate): Promise<Activity[]> {
  const rows = await db.getAllAsync<ActivityRow>(
    `SELECT * FROM activities
      WHERE status = 'planned' AND reminder_minutes IS NOT NULL AND scheduled_time IS NOT NULL AND date >= ?
      ORDER BY date ASC, scheduled_time ASC`,
    fromDate,
  );
  return rows.map(toActivity);
}
