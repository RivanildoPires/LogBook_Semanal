import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import type { SQLiteDatabase } from 'expo-sqlite';
import { initDatabase } from '@/database/connection';
import { runMigrations } from '@/database/migrations';
import { migration001 } from '@/database/migrations/001_initial';
import { migration002 } from '@/database/migrations/002_planned_vs_actual';
import { getSetting, getSettingSync, setSetting } from '@/database/repositories/settingsRepository';
import { createActivity, listAllActivityDetails } from '@/services/activityService';
import { createBackup, parseBackup, restoreBackup, serializeBackup } from '@/services/backupService';
import { darkColors, lightColors } from '@/constants/theme';
import { createTestDatabase } from './support/nodeSqliteAdapter';

let db: SQLiteDatabase;
beforeEach(async () => {
  db = createTestDatabase();
  await initDatabase(db);
});

describe('settings (theme preference)', () => {
  test('missing key reads as null; set then read (sync and async)', async () => {
    assert.equal(getSettingSync(db, 'theme'), null);
    await setSetting(db, 'theme', 'light');
    assert.equal(getSettingSync(db, 'theme'), 'light');
    await setSetting(db, 'theme', 'system');
    assert.equal(await getSetting(db, 'theme'), 'system');
  });

  test('migrating a v2 database keeps its data and adds the settings table', async () => {
    const legacy = createTestDatabase();
    await legacy.execAsync('PRAGMA foreign_keys = ON');
    await migration001.up(legacy);
    await migration002.up(legacy);
    await legacy.execAsync('PRAGMA user_version = 2');
    await legacy.execAsync(`
      INSERT INTO weeks (id, start_date, end_date, created_at) VALUES (1, '2026-11-09', '2026-11-15', '');
      INSERT INTO activities (week_id, name, date, status, created_at, updated_at)
      VALUES (1, 'Corrida', '2026-11-10', 'completed', '', '');
    `);
    await runMigrations(legacy);
    assert.equal((await listAllActivityDetails(legacy)).length, 1);
    assert.equal(getSettingSync(legacy, 'theme'), null, 'no preference yet: app falls back to dark');
  });

  test('restoring a backup with "replace" does not reset the theme preference', async () => {
    await setSetting(db, 'theme', 'light');
    await createActivity(db, {
      name: 'Yoga', date: '2026-11-12', status: 'planned', scheduledTime: null, reminderMinutes: null, plannedDuration: null, plannedIntensity: null,
      duration: null, intensity: null, performance: null, difficulties: null, observations: null,
      series: [], customFields: [],
    });
    const { backup } = parseBackup(serializeBackup(await createBackup(db)));
    await restoreBackup(db, backup, 'replace');
    assert.equal(getSettingSync(db, 'theme'), 'light');
  });
});

test('both palettes define the same tokens with valid colors', () => {
  assert.deepEqual(Object.keys(lightColors).sort(), Object.keys(darkColors).sort());
  const valid = /^(#[0-9A-F]{6}|rgba\(\d+,\d+,\d+,(0|1|0?\.\d+)\))$/i;
  for (const [k, v] of [...Object.entries(darkColors), ...Object.entries(lightColors)]) {
    assert.match(v, valid, `${k} = ${v}`);
  }
});
