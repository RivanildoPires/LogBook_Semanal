import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, test } from 'node:test';
import type { SQLiteDatabase } from 'expo-sqlite';
import { initDatabase } from '@/database/connection';
import { runMigrations } from '@/database/migrations';
import { migration001 } from '@/database/migrations/001_initial';
import {
  activityToForm,
  createActivity,
  emptyActivityForm,
  emptyCustomFieldRow,
  emptySeriesRow,
  fillActualFromPlanned,
  getActivityDetails,
  listWeekDetails,
  parseActivityForm,
  updateActivity,
} from '@/services/activityService';
import { buildComparison, buildInsights, computeWeekSummary, getWeekOverviews } from '@/services/statisticsService';
import type { ActivityInput } from '@/types/activity';
import { ValidationError } from '@/types/errors';
import { addDays } from '@/utils/date';
import { createTestDatabase } from './support/nodeSqliteAdapter';

const base = (over: Partial<ActivityInput> = {}): ActivityInput => ({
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

describe('migration v2 (compatibility with stage-2 records)', () => {
  test('moves duration/intensity of still-planned activities to the planned columns', async () => {
    const legacy = createTestDatabase();
    await legacy.execAsync('PRAGMA foreign_keys = ON');
    await migration001.up(legacy);
    await legacy.execAsync('PRAGMA user_version = 1');
    await legacy.execAsync(`
      INSERT INTO weeks (id, start_date, end_date, created_at) VALUES (1, '2026-11-09', '2026-11-15', '');
      INSERT INTO activities (id, week_id, name, date, status, duration, intensity, performance, created_at, updated_at)
      VALUES (1, 1, 'Corrida', '2026-11-10', 'planned', 30, 3, NULL, '', ''),
             (2, 1, 'Treino',  '2026-11-11', 'completed', 50, 4, 5, '', '');
      INSERT INTO activity_custom_fields (activity_id, field_name, field_value) VALUES (2, 'Distância', '5.5');
    `);

    await runMigrations(legacy);

    const planned = await getActivityDetails(legacy, 1);
    assert.equal(planned?.plannedDuration, 30);
    assert.equal(planned?.duration, null);
    assert.equal(planned?.plannedIntensity, 3);
    assert.equal(planned?.intensity, null);

    const done = await getActivityDetails(legacy, 2);
    assert.equal(done?.duration, 50, 'executed values of completed activities are untouched');
    assert.equal(done?.intensity, 4);
    assert.equal(done?.plannedDuration, null);
    assert.deepEqual(done?.customFields, [{ name: 'Distância', unit: null, plannedValue: null, actualValue: 5.5 }]);
  });
});

describe('series and custom fields', () => {
  const supino = base({
    name: 'Supino reto',
    series: [
      { label: null, plannedReps: 12, reps: null, load: 40 },
      { label: null, plannedReps: 10, reps: null, load: 45 },
      { label: 'Série final', plannedReps: 8, reps: null, load: 50 },
    ],
    customFields: [{ name: 'Distância', unit: 'km', plannedValue: 5, actualValue: null }],
  });

  test('are persisted in order with the activity', async () => {
    const id = await createActivity(db, supino);
    const a = await getActivityDetails(db, id);
    assert.deepEqual(a?.series, supino.series);
    assert.deepEqual(a?.customFields, supino.customFields);
  });

  test('editing replaces rows: add, remove and record executed values', async () => {
    const id = await createActivity(db, supino);
    await updateActivity(db, id, {
      ...supino,
      status: 'partial',
      series: [
        { label: null, plannedReps: 12, reps: 12, load: 40 },
        { label: null, plannedReps: 10, reps: 7, load: 45 },
      ],
      customFields: [
        { name: 'Distância', unit: 'km', plannedValue: 5, actualValue: 4.2 },
        { name: 'Elevação', unit: 'm', plannedValue: null, actualValue: 150 },
      ],
    });
    const a = await getActivityDetails(db, id);
    assert.equal(a?.series.length, 2);
    assert.equal(a?.series[1].plannedReps, 10, 'planned value preserved');
    assert.equal(a?.series[1].reps, 7, 'executed value stored separately');
    assert.equal(a?.customFields[0].actualValue, 4.2);
    assert.equal(a?.customFields[1].name, 'Elevação');
    const rows = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM activity_series');
    assert.equal(rows?.n, 2, 'removed series is deleted, not orphaned');
  });

  test('custom fields are independent per activity', async () => {
    const a = await createActivity(db, supino);
    const b = await createActivity(db, base({ name: 'Yoga', customFields: [{ name: 'Tipo', unit: null, plannedValue: 1, actualValue: null }] }));
    await updateActivity(db, b, base({ name: 'Yoga', customFields: [] }));
    assert.equal((await getActivityDetails(db, a))?.customFields.length, 1);
    assert.equal((await getActivityDetails(db, b))?.customFields.length, 0);
  });
});

describe('form parsing', () => {
  const form = () => ({ ...emptyActivityForm('2026-11-11'), name: 'Corrida' });

  test('ignores untouched rows and accepts decimal comma', () => {
    const parsed = parseActivityForm({
      ...form(),
      series: [emptySeriesRow(), { ...emptySeriesRow(), plannedReps: '12', load: '42,5' }],
      customFields: [emptyCustomFieldRow(), { ...emptyCustomFieldRow(), name: ' Distância ', unit: 'km', plannedValue: '5,5' }],
    });
    assert.deepEqual(parsed.series, [{ label: null, plannedReps: 12, reps: null, load: 42.5 }]);
    assert.deepEqual(parsed.customFields, [{ name: 'Distância', unit: 'km', plannedValue: 5.5, actualValue: null }]);
  });

  test('reports row errors with indexed keys', () => {
    try {
      parseActivityForm({
        ...form(),
        series: [{ ...emptySeriesRow(), label: 'Supino' }],
        customFields: [
          { ...emptyCustomFieldRow(), plannedValue: '3' },
          { ...emptyCustomFieldRow(), name: 'Tempo', actualValue: 'abc' },
          { ...emptyCustomFieldRow(), name: 'tempo', actualValue: '2' },
        ],
      });
      assert.fail('should throw');
    } catch (e) {
      assert.ok(e instanceof ValidationError);
      assert.ok(e.fieldErrors['series.0.plannedReps'], 'series without reps');
      assert.ok(e.fieldErrors['customFields.0.name'], 'value without name');
      assert.ok(e.fieldErrors['customFields.1.actualValue'], 'non-numeric value');
      assert.ok(e.fieldErrors['customFields.2.name'], 'duplicate name (case-insensitive)');
    }
  });

  test('fillActualFromPlanned copies only empty executed values', () => {
    const filled = fillActualFromPlanned({
      ...form(),
      plannedDuration: '30',
      plannedIntensity: 3,
      intensity: 4,
      series: [
        { ...emptySeriesRow(), plannedReps: '12' },
        { ...emptySeriesRow(), plannedReps: '10', reps: '8' },
      ],
      customFields: [{ ...emptyCustomFieldRow(), name: 'Distância', plannedValue: '5' }],
    });
    assert.equal(filled.duration, '30');
    assert.equal(filled.intensity, 4, 'typed value kept');
    assert.deepEqual(filled.series.map((s) => s.reps), ['12', '8']);
    assert.equal(filled.customFields[0].actualValue, '5');
  });

  test('form round-trip keeps every value', async () => {
    const id = await createActivity(db, base({
      plannedDuration: 40, duration: 35, status: 'completed',
      series: [{ label: 'S1', plannedReps: 10, reps: 9, load: 22.5 }],
      customFields: [{ name: 'Distância', unit: 'km', plannedValue: 5, actualValue: 4.5 }],
    }));
    const details = await getActivityDetails(db, id);
    assert.ok(details);
    const reparsed = parseActivityForm(activityToForm(details));
    assert.deepEqual(reparsed.series, details.series);
    assert.deepEqual(reparsed.customFields, details.customFields);
    assert.equal(reparsed.duration, 35);
    assert.equal(reparsed.plannedDuration, 40);
  });
});

describe('weekly summary', () => {
  const today = '2026-11-13';

  test('counts statuses, ignores pending in completion rate and compares like-for-like', async () => {
    await createActivity(db, base({ date: '2026-11-09', status: 'completed', scheduledTime: null, reminderMinutes: null, plannedDuration: 60, duration: 50, plannedIntensity: 4, intensity: 3, performance: 4,
      series: [{ label: null, plannedReps: 12, reps: 12, load: null }, { label: null, plannedReps: 10, reps: 8, load: null }] }));
    await createActivity(db, base({ date: '2026-11-10', status: 'partial', scheduledTime: null, reminderMinutes: null, plannedDuration: 40, duration: 20, performance: 2 }));
    await createActivity(db, base({ date: '2026-11-11', status: 'missed', scheduledTime: null, reminderMinutes: null, plannedDuration: 30, duration: 99 }));
    await createActivity(db, base({ date: '2026-11-12', status: 'planned', scheduledTime: null, reminderMinutes: null, plannedDuration: 45 }));
    await createActivity(db, base({ date: '2026-11-15', status: 'planned', scheduledTime: null, reminderMinutes: null, plannedDuration: 45, duration: 10 }));
    await createActivity(db, base({ date: '2026-11-16', status: 'completed', duration: 999 }));

    const s = computeWeekSummary('2026-11-09', await listWeekDetails(db, '2026-11-09'), today);
    assert.equal(s.total, 5);
    assert.deepEqual([s.completed, s.partial, s.missed, s.pending, s.overdue], [1, 1, 1, 2, 1]);
    assert.equal(s.completionRate, 1 / 3, 'pending activities do not lower the rate');
    assert.equal(s.progress, 3 / 5);
    assert.equal(s.plannedMinutes, 60 + 40 + 30 + 45 + 45);
    assert.equal(s.doneMinutes, 70, 'only completed/partial executed minutes; missed/planned ignored');
    assert.deepEqual(s.comparableMinutes, { planned: 100, done: 70 });
    assert.deepEqual(s.comparableReps, { planned: 22, done: 20 });
    assert.equal(s.avgIntensity, 3);
    assert.equal(s.avgPerformance, 3);
    assert.deepEqual(s.days.map((d) => d.statuses.length), [1, 1, 1, 1, 0, 0, 1]);

    const insights = buildInsights(s).map((i) => i.text);
    assert.ok(insights.some((t) => t.includes('1 atividade não realizada')));
    assert.ok(insights.some((t) => t.includes('ficou em 70% do planejado')));
    assert.ok(insights.some((t) => t.includes('Repetições abaixo do planejado: 20 de 22')));
  });

  test('summary updates after the user records execution', async () => {
    const id = await createActivity(db, base({ status: 'planned', scheduledTime: null, reminderMinutes: null, plannedDuration: 30 }));
    let s = computeWeekSummary('2026-11-09', await listWeekDetails(db, '2026-11-11'), today);
    assert.equal(s.completionRate, null);
    assert.equal(s.doneMinutes, 0);

    await updateActivity(db, id, base({ status: 'completed', scheduledTime: null, reminderMinutes: null, plannedDuration: 30, duration: 35 }));
    s = computeWeekSummary('2026-11-09', await listWeekDetails(db, '2026-11-11'), today);
    assert.equal(s.completionRate, 1);
    assert.equal(s.doneMinutes, 35);
    assert.ok(buildInsights(s).some((i) => i.tone === 'positive'));
  });

  test('comparison lines hide executed values for activities not executed', async () => {
    const id = await createActivity(db, base({ status: 'missed', scheduledTime: null, reminderMinutes: null, plannedDuration: 30, duration: 20 }));
    const lines = buildComparison((await getActivityDetails(db, id))!);
    assert.deepEqual(lines, [{ label: 'Duração', planned: '30 min', done: null }]);
  });
});

describe('weeks list and navigation', () => {
  test('lists weeks with activities newest first and always includes the current week', async () => {
    await createActivity(db, base({ date: '2026-10-28', status: 'completed', duration: 30 }));
    await createActivity(db, base({ date: '2026-11-11', status: 'missed' }));
    const weeks = await getWeekOverviews(db, '2026-11-25');
    assert.deepEqual(weeks.map((w) => w.startDate), ['2026-11-23', '2026-11-09', '2026-10-26']);
    assert.equal(weeks[0].total, 0);
    assert.equal(weeks[2].doneMinutes, 30);
  });

  test('navigating ±7 days moves between Monday-based weeks', () => {
    assert.equal(addDays('2026-11-09', 7), '2026-11-16');
    assert.equal(addDays('2026-11-09', -7), '2026-11-02');
    assert.equal(addDays('2026-12-28', 7), '2027-01-04');
  });
});

describe('persistence', () => {
  test('data survives closing and reopening the database', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'logbook-'));
    const file = join(dir, 'logbook.db');
    try {
      const first = createTestDatabase(file);
      await initDatabase(first);
      const id = await createActivity(first, base({ series: [{ label: null, plannedReps: 5, reps: 5, load: 10 }] }));
      await first.closeAsync();

      const reopened = createTestDatabase(file);
      await initDatabase(reopened);
      const a = await getActivityDetails(reopened, id);
      assert.equal(a?.name, 'Treino A');
      assert.equal(a?.series.length, 1);
      await reopened.closeAsync();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
