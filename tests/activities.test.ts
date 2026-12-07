import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import type { SQLiteDatabase } from 'expo-sqlite';
import { initDatabase } from '@/database/connection';
import { runMigrations, LATEST_VERSION } from '@/database/migrations';
import {
  createActivity,
  deleteActivity,
  emptyActivityForm,
  getActivityDetails as getActivity,
  listWeekActivities,
  parseActivityForm,
  updateActivity,
} from '@/services/activityService';
import type { ActivityInput } from '@/types/activity';
import { AppError, ValidationError } from '@/types/errors';
import { isoWeekNumber, startOfWeek } from '@/utils/date';
import { createTestDatabase } from './support/nodeSqliteAdapter';

const input = (over: Partial<ActivityInput> = {}): ActivityInput => ({
  name: 'Treino A',
  date: '2026-11-11',
  status: 'planned',
  scheduledTime: null,
  reminderMinutes: null,
  plannedDuration: null,
  plannedIntensity: null,
  duration: null,
  intensity: null,
  performance: null,
  difficulties: null,
  observations: null,
  series: [],
  customFields: [],
  ...over,
});

let db: SQLiteDatabase;
beforeEach(async () => {
  db = createTestDatabase();
  await initDatabase(db);
});

describe('migrations', () => {
  test('sets user_version and is idempotent', async () => {
    const v = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    assert.equal(v?.user_version, LATEST_VERSION);
    await runMigrations(db);
    const tables = await db.getAllAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    );
    assert.deepEqual(
      tables.map((t) => t.name),
      ['activities', 'activity_custom_fields', 'activity_series', 'app_settings', 'template_activities', 'weekly_templates', 'weeks'],
    );
  });

  test('enforces foreign keys and CHECK constraints', async () => {
    await assert.rejects(
      db.runAsync(
        "INSERT INTO activities (week_id, name, date, created_at, updated_at) VALUES (999, 'x', '2026-01-01', '', '')",
      ),
    );
    await assert.rejects(createActivity(db, input({ intensity: 7 })), AppError);
  });
});

describe('activity CRUD', () => {
  test('create assigns the Monday-based week and reads back', async () => {
    const id = await createActivity(db, input({ duration: 45, intensity: 3, status: 'completed' }));
    const a = await getActivity(db, id);
    assert.ok(a);
    assert.equal(a.name, 'Treino A');
    assert.equal(a.duration, 45);
    const week = await db.getFirstAsync<{ start_date: string }>('SELECT start_date FROM weeks WHERE id = ?', a.weekId);
    assert.equal(week?.start_date, '2026-11-09');
  });

  test('activities in the same week share one week row', async () => {
    await createActivity(db, input({ date: '2026-11-09' }));
    await createActivity(db, input({ date: '2026-11-15' }));
    const count = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM weeks');
    assert.equal(count?.n, 1);
    assert.equal((await listWeekActivities(db, '2026-11-12')).length, 2);
  });

  test('update moving the date moves the activity to the other week', async () => {
    const id = await createActivity(db, input());
    await updateActivity(db, id, input({ date: '2026-11-17', status: 'partial', duration: 20 }));
    const a = await getActivity(db, id);
    assert.equal(a?.status, 'partial');
    assert.equal((await listWeekActivities(db, '2026-11-11')).length, 0);
    assert.equal((await listWeekActivities(db, '2026-11-17')).length, 1);
  });

  test('update of a missing activity reports a clear error', async () => {
    await assert.rejects(updateActivity(db, 12345, input()), /não existe mais/);
  });

  test('delete removes the activity and cascades to child rows', async () => {
    const id = await createActivity(db, input());
    await db.runAsync(
      "INSERT INTO activity_series (activity_id, exercise_name, repetitions, load, created_at) VALUES (?, 'Supino', 12, 40, '')",
      id,
    );
    await db.runAsync(
      "INSERT INTO activity_custom_fields (activity_id, field_name, field_value) VALUES (?, 'Distância', '5')",
      id,
    );
    await deleteActivity(db, id);
    assert.equal(await getActivity(db, id), null);
    const series = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM activity_series');
    const fields = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM activity_custom_fields');
    assert.equal(series?.n, 0);
    assert.equal(fields?.n, 0);
    await assert.rejects(deleteActivity(db, id), /já havia sido excluída/);
  });

  test('a failed write inside the transaction leaves no orphan week', async () => {
    await assert.rejects(createActivity(db, input({ date: '2030-01-02', performance: 9 })));
    const count = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM weeks');
    assert.equal(count?.n, 0);
  });
});

describe('form validation', () => {
  test('requires a name and accepts empty optional fields', () => {
    assert.throws(
      () => parseActivityForm(emptyActivityForm('2026-11-11')),
      (e: unknown) => e instanceof ValidationError && 'name' in e.fieldErrors,
    );
    const parsed = parseActivityForm({ ...emptyActivityForm('2026-11-11'), name: '  Corrida  ' });
    assert.equal(parsed.name, 'Corrida');
    assert.equal(parsed.duration, null);
    assert.equal(parsed.observations, null);
  });

  test('rejects invalid duration and date', () => {
    assert.throws(
      () => parseActivityForm({ ...emptyActivityForm('2026-02-30'), name: 'x', duration: '2000' }),
      (e: unknown) =>
        e instanceof ValidationError && 'duration' in e.fieldErrors && 'date' in e.fieldErrors,
    );
  });
});

describe('date utils', () => {
  test('week starts on Monday and ISO week numbers are correct', () => {
    assert.equal(startOfWeek('2026-11-15'), '2026-11-09');
    assert.equal(startOfWeek('2026-11-09'), '2026-11-09');
    assert.equal(isoWeekNumber('2026-11-14'), 46);
    assert.equal(isoWeekNumber('2021-01-03'), 53);
    assert.equal(isoWeekNumber('2024-12-30'), 1);
  });
});
