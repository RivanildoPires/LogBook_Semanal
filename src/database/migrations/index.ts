import type { SQLiteDatabase } from 'expo-sqlite';
import { migration001 } from './001_initial';
import { migration002 } from './002_planned_vs_actual';
import { migration003 } from './003_app_settings';
import { migration004 } from './004_activity_reminders';
import type { Migration } from './types';

export const MIGRATIONS: readonly Migration[] = [migration001, migration002, migration003, migration004];

export const LATEST_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;

export async function runMigrations(db: SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;

  if (current > LATEST_VERSION) {
    throw new Error(
      `O banco de dados (versão ${current}) é mais novo que o aplicativo (versão ${LATEST_VERSION}).`,
    );
  }

  for (const migration of MIGRATIONS) {
    if (migration.version <= current) continue;
    await db.withTransactionAsync(async () => {
      await migration.up(db);
      await db.execAsync(`PRAGMA user_version = ${migration.version}`);
    });
  }
}
