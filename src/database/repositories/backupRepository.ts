import type { SQLiteDatabase } from 'expo-sqlite';

export interface DataCounts {
  activities: number;
  weeks: number;
  templates: number;
  schemaVersion: number;
}

export async function countAll(db: SQLiteDatabase): Promise<DataCounts> {
  const row = await db.getFirstAsync<{ activities: number; weeks: number; templates: number }>(
    `SELECT (SELECT COUNT(*) FROM activities)       AS activities,
            (SELECT COUNT(DISTINCT week_id) FROM activities) AS weeks,
            (SELECT COUNT(*) FROM weekly_templates) AS templates`,
  );
  const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  return {
    activities: row?.activities ?? 0,
    weeks: row?.weeks ?? 0,
    templates: row?.templates ?? 0,
    schemaVersion: version?.user_version ?? 0,
  };
}

export const foldName = (name: string) => name.trim().toLocaleLowerCase('pt-BR');

export const activityKey = (name: string, date: string, createdAt: string) =>
  `${foldName(name)}|${date}|${createdAt}`;

export async function existingActivityKeys(db: SQLiteDatabase): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ name: string; date: string; created_at: string }>(
    'SELECT name, date, created_at FROM activities',
  );
  return new Set(rows.map((r) => activityKey(r.name, r.date, r.created_at)));
}

export async function existingTemplateNames(db: SQLiteDatabase): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ name: string }>('SELECT name FROM weekly_templates');
  return new Set(rows.map((r) => foldName(r.name)));
}

export async function deleteAllData(db: SQLiteDatabase): Promise<void> {
  await db.runAsync('DELETE FROM activities');
  await db.runAsync('DELETE FROM weeks');
  await db.runAsync('DELETE FROM weekly_templates');
}
