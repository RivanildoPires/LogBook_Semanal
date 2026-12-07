import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import type { SQLiteDatabase } from 'expo-sqlite';
import { initDatabase } from '@/database/connection';
import { createActivity, listAllActivityDetails } from '@/services/activityService';
import {
  BackupValidationError,
  buildCsv,
  createBackup,
  getDataCounts,
  parseBackup,
  restoreBackup,
  serializeBackup,
} from '@/services/backupService';
import { listTemplates, saveWeekAsTemplate } from '@/services/planningService';
import type { ActivityInput } from '@/types/activity';
import { createTestDatabase } from './support/nodeSqliteAdapter';

const base = (over: Partial<ActivityInput> = {}): ActivityInput => ({
  name: 'Supino',
  date: '2026-11-09',
  status: 'completed',
  scheduledTime: null,
  reminderMinutes: null,
  plannedDuration: 60,
  plannedIntensity: 4,
  duration: 55,
  intensity: 4,
  performance: 5,
  difficulties: 'Ombro; "travado"',
  observations: null,
  series: [{ label: 'S1', plannedReps: 12, reps: 10, load: 42.5 }],
  customFields: [{ name: 'Distância', unit: 'km', plannedValue: 5, actualValue: 4.2 }],
  ...over,
});

let db: SQLiteDatabase;
beforeEach(async () => {
  db = createTestDatabase();
  await initDatabase(db);
  await createActivity(db, base());
  await createActivity(db, base({ name: 'Corrida', date: '2026-11-11', status: 'planned', duration: null, series: [], customFields: [] }));
  await saveWeekAsTemplate(db, '2026-11-09', 'Semana padrão');
});

const strip = (list: Awaited<ReturnType<typeof listAllActivityDetails>>) =>
  list.map(({ id: _id, weekId: _w, ...rest }) => rest);

const freshDb = async () => {
  const other = createTestDatabase();
  await initDatabase(other);
  return other;
};

describe('backup round trip', () => {
  test('export → parse → restore into an empty database reproduces everything', async () => {
    const text = serializeBackup(await createBackup(db));
    const { backup, summary } = parseBackup(text);
    assert.deepEqual(summary, {
      activities: 2, templates: 1, firstDate: '2026-11-09', lastDate: '2026-11-11', exportedAt: backup.exportedAt,
    });

    const other = await freshDb();
    const result = await restoreBackup(other, backup, 'merge');
    assert.deepEqual(result, { activitiesAdded: 2, activitiesSkipped: 0, templatesAdded: 1, templatesSkipped: 0 });
    assert.deepEqual(strip(await listAllActivityDetails(other)), strip(await listAllActivityDetails(db)),
      'values, series, fields and original timestamps preserved');
    assert.deepEqual((await listTemplates(other))[0].activities, (await listTemplates(db))[0].activities);
  });

  test('merging the same backup twice adds nothing the second time', async () => {
    const { backup } = parseBackup(serializeBackup(await createBackup(db)));
    const result = await restoreBackup(db, backup, 'merge');
    assert.deepEqual(result, { activitiesAdded: 0, activitiesSkipped: 2, templatesAdded: 0, templatesSkipped: 1 });
    assert.equal((await getDataCounts(db)).activities, 2);
  });

  test('merge keeps records created after the backup', async () => {
    const { backup } = parseBackup(serializeBackup(await createBackup(db)));
    await createActivity(db, base({ name: 'Yoga', date: '2026-11-20' }));
    await restoreBackup(db, backup, 'merge');
    assert.equal((await getDataCounts(db)).activities, 3);
  });

  test('replace restores exactly the backup contents', async () => {
    const { backup } = parseBackup(serializeBackup(await createBackup(db)));
    await createActivity(db, base({ name: 'Yoga', date: '2026-11-20' }));
    const result = await restoreBackup(db, backup, 'replace');
    assert.equal(result.activitiesAdded, 2);
    const counts = await getDataCounts(db);
    assert.deepEqual([counts.activities, counts.templates], [2, 1]);
    assert.ok(!(await listAllActivityDetails(db)).some((a) => a.name === 'Yoga'));
  });
});

describe('import validation', () => {
  const valid = async () => JSON.parse(serializeBackup(await createBackup(db)));

  test('rejects non-JSON, foreign files and newer formats with clear messages', () => {
    assert.throws(() => parseBackup('not json'), /JSON válido/);
    assert.throws(() => parseBackup('{"hello":1}'), /não é um backup do Logbook/);
    assert.throws(() => parseBackup('{"app":"logbook-semanal","format":99}'), /versão mais nova/);
  });

  test('lists every invalid field with its location and imports nothing', async () => {
    const data = await valid();
    data.activities[0].date = '2026-02-30';
    data.activities[0].intensity = 9;
    data.activities[1].status = 'done';
    data.activities[0].series[0].reps = -1;
    data.templates[0].activities[0].weekday = 8;
    try {
      parseBackup(JSON.stringify(data));
      assert.fail('should throw');
    } catch (e) {
      assert.ok(e instanceof BackupValidationError);
      const all = e.problems.join('\n');
      assert.match(all, /Atividade 1 \(Supino\): data inválida/);
      assert.match(all, /Atividade 1 \(Supino\): intensidade/);
      assert.match(all, /Atividade 2 \(Corrida\): status inválido/);
      assert.match(all, /série 1: repetições/);
      assert.match(all, /Modelo 1 \(Semana padrão\) › atividade 1: dia da semana/);
    }
  });

  test('a failure in the middle of a restore rolls everything back', async () => {
    const { backup } = parseBackup(serializeBackup(await createBackup(db)));
    backup.activities[1] = { ...backup.activities[1], performance: 42 };
    const before = await listAllActivityDetails(db);
    await assert.rejects(restoreBackup(db, backup, 'replace'), /Nenhum dado foi alterado/);
    assert.deepEqual(await listAllActivityDetails(db), before, 'replace did not wipe data');
  });

  test('missing optional sections and timestamps are tolerated', () => {
    const { backup } = parseBackup(JSON.stringify({
      app: 'logbook-semanal', format: 1,
      activities: [{ name: 'Yoga', date: '2026-11-12', status: 'planned' }],
    }));
    assert.equal(backup.templates.length, 0);
    assert.deepEqual(backup.activities[0].series, []);
    assert.ok(backup.activities[0].createdAt);
  });
});

describe('CSV report', () => {
  test('one row per activity, semicolon separated, decimal comma, quoted when needed', async () => {
    const csv = buildCsv(await listAllActivityDetails(db));
    assert.ok(csv.startsWith('﻿'), 'BOM for spreadsheet apps');
    const lines = csv.slice(1).split('\r\n');
    assert.equal(lines.length, 3);
    assert.match(lines[0], /^Data;Dia;Semana;Atividade;Status;/);
    assert.match(lines[1], /^09\/11\/2026;Seg;46;Supino;Concluída;60;55;4;4;5;/);
    assert.match(lines[1], /S1: 12 → 10 reps 42,5 kg/);
    assert.match(lines[1], /Distância: 5 → 4,2 km/);
    assert.match(lines[1], /;"Ombro; ""travado""";/);
    assert.match(lines[2], /^11\/11\/2026;Qua;46;Corrida;Planejada;60;;4;4;5;;;/);
  });
});
