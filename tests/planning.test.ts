import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import type { SQLiteDatabase } from 'expo-sqlite';
import { initDatabase } from '@/database/connection';
import {
  createActivity,
  deleteActivity,
  getActivityDetails,
  listWeekDetails,
  updateActivity,
} from '@/services/activityService';
import {
  applyTemplate,
  copyWeek,
  deleteTemplate,
  listTemplates,
  saveWeekAsTemplate,
} from '@/services/planningService';
import type { ActivityInput } from '@/types/activity';
import { AppError } from '@/types/errors';
import { createTestDatabase } from './support/nodeSqliteAdapter';

const base = (over: Partial<ActivityInput> = {}): ActivityInput => ({
  name: 'Treino A',
  date: '2026-11-09',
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

const SOURCE = '2026-11-09';
const TARGET = '2026-11-16';

let db: SQLiteDatabase;
let executedId: number;

beforeEach(async () => {
  db = createTestDatabase();
  await initDatabase(db);
  executedId = await createActivity(db, base({
    name: 'Supino', date: '2026-11-09', status: 'completed',
    plannedDuration: 60, duration: 50, plannedIntensity: null, intensity: 4, performance: 5,
    difficulties: 'Ombro', observations: 'Bom treino',
    series: [
      { label: 'S1', plannedReps: 12, reps: 12, load: 40 },
      { label: null, plannedReps: null, reps: 8, load: 50 },
    ],
    customFields: [{ name: 'Distância', unit: 'km', plannedValue: null, actualValue: 4.2 }],
  }));
  await createActivity(db, base({ name: 'Corrida', date: '2026-11-11', plannedDuration: 30 }));
});

const snapshot = async () => JSON.stringify(await listWeekDetails(db, SOURCE));

describe('copy week', () => {
  test('creates new planned records in the same weekdays without execution data', async () => {
    const before = await snapshot();
    assert.equal(await copyWeek(db, SOURCE, TARGET), 2);

    const copies = await listWeekDetails(db, TARGET);
    assert.deepEqual(copies.map((a) => [a.name, a.date]), [['Supino', '2026-11-16'], ['Corrida', '2026-11-18']]);
    const supino = copies[0];
    assert.notEqual(supino.id, executedId, 'new id');
    assert.equal(supino.status, 'planned');
    assert.equal(supino.plannedDuration, 60, 'plan kept');
    assert.equal(supino.plannedIntensity, 4, 'missing plan falls back to the recorded value');
    assert.equal(supino.duration, null);
    assert.equal(supino.intensity, null);
    assert.equal(supino.performance, null);
    assert.equal(supino.difficulties, null);
    assert.equal(supino.observations, null);
    assert.deepEqual(supino.series, [
      { label: 'S1', plannedReps: 12, reps: null, load: 40 },
      { label: null, plannedReps: 8, reps: null, load: 50 },
    ]);
    assert.deepEqual(supino.customFields, [{ name: 'Distância', unit: 'km', plannedValue: 4.2, actualValue: null }]);

    assert.equal(await snapshot(), before, 'source week is untouched');
  });

  test('editing or deleting the copy never changes the original', async () => {
    await copyWeek(db, SOURCE, TARGET);
    const before = await snapshot();
    const [copy] = await listWeekDetails(db, TARGET);
    await updateActivity(db, copy.id, base({ name: 'Supino editado', date: copy.date, series: [] }));
    await deleteActivity(db, copy.id);
    assert.equal(await snapshot(), before);
    assert.equal((await getActivityDetails(db, executedId))?.series.length, 2);
  });

  test('keeps existing target activities and can be repeated', async () => {
    await createActivity(db, base({ name: 'Yoga', date: '2026-11-20' }));
    await copyWeek(db, SOURCE, TARGET);
    await copyWeek(db, SOURCE, TARGET);
    assert.equal((await listWeekDetails(db, TARGET)).length, 5);
  });

  test('rejects copying a week onto itself or copying an empty week', async () => {
    await assert.rejects(copyWeek(db, SOURCE, '2026-11-12'), /semana diferente/);
    await assert.rejects(copyWeek(db, '2026-11-02', TARGET), (e: unknown) => e instanceof AppError && /não tem atividades/.test(e.message));
  });
});

describe('templates', () => {
  test('save, list and apply create independent new records', async () => {
    const id = await saveWeekAsTemplate(db, SOURCE, '  Semana padrão ');
    const [template] = await listTemplates(db);
    assert.equal(template.name, 'Semana padrão');
    assert.deepEqual(template.activities.map((a) => [a.weekday, a.name]), [[0, 'Supino'], [2, 'Corrida']]);

    assert.equal(await applyTemplate(db, id, '2026-11-25'), 2, 'any day of the target week works');
    const applied = await listWeekDetails(db, '2026-11-23');
    assert.deepEqual(applied.map((a) => a.date), ['2026-11-23', '2026-11-25']);
    assert.equal(applied[0].series[1].plannedReps, 8);
    assert.ok(applied.every((a) => a.status === 'planned' && a.duration == null));
  });

  test('template is a snapshot: later edits to the week do not change it', async () => {
    const id = await saveWeekAsTemplate(db, SOURCE, 'Base');
    await updateActivity(db, executedId, base({ name: 'Outro', date: SOURCE }));
    await applyTemplate(db, id, TARGET);
    assert.equal((await listWeekDetails(db, TARGET))[0].name, 'Supino');
  });

  test('deleting a template keeps the weeks it was applied to', async () => {
    const id = await saveWeekAsTemplate(db, SOURCE, 'Base');
    await applyTemplate(db, id, TARGET);
    await deleteTemplate(db, id);
    assert.equal((await listTemplates(db)).length, 0);
    assert.equal((await listWeekDetails(db, TARGET)).length, 2);
    await assert.rejects(applyTemplate(db, id, TARGET), /não existe mais/);
  });

  test('validates names (required, unique ignoring case) and empty weeks', async () => {
    await saveWeekAsTemplate(db, SOURCE, 'Base');
    await assert.rejects(saveWeekAsTemplate(db, SOURCE, '   '), /nome/);
    await assert.rejects(saveWeekAsTemplate(db, SOURCE, 'BASE'), /Já existe/);
    await assert.rejects(saveWeekAsTemplate(db, '2026-11-30', 'Vazia'), /não tem atividades/);
  });

  test('malformed stored extras do not break applying the template', async () => {
    const id = await saveWeekAsTemplate(db, SOURCE, 'Base');
    await db.runAsync("UPDATE template_activities SET additional_data = '{oops' WHERE template_id = ?", id);
    assert.equal(await applyTemplate(db, id, TARGET), 2);
    const [supino] = await listWeekDetails(db, TARGET);
    assert.equal(supino.plannedDuration, 60);
    assert.deepEqual(supino.series, []);
  });
});
