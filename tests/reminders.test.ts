import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import type { SQLiteDatabase } from 'expo-sqlite';
import { initDatabase } from '@/database/connection';
import {
  createActivity,
  deleteActivity,
  emptyActivityForm,
  getActivityDetails,
  listWeekActivities,
  parseActivityForm,
  updateActivity,
} from '@/services/activityService';
import { createBackup, parseBackup, restoreBackup, serializeBackup } from '@/services/backupService';
import { onDataChanged } from '@/services/dataEvents';
import { copyWeek, applyTemplate, saveWeekAsTemplate } from '@/services/planningService';
import { ADVANCE_MESSAGES, ON_TIME_MESSAGES } from '@/constants/reminderMessages';
import { loadReminderPlan, MAX_SCHEDULED_REMINDERS, planReminders, reminderOutcome } from '@/services/reminderPlanner';
import type { Activity, ActivityInput } from '@/types/activity';
import { ValidationError } from '@/types/errors';
import { addDays } from '@/utils/date';
import { createTestDatabase } from './support/nodeSqliteAdapter';

const base = (over: Partial<ActivityInput> = {}): ActivityInput => ({
  name: 'Corrida',
  date: '2026-11-16',
  status: 'planned',
  scheduledTime: '07:30',
  reminderMinutes: 10,
  plannedDuration: 30,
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

const NOW = new Date(2026, 10, 15, 20, 0, 0);

let db: SQLiteDatabase;
beforeEach(async () => {
  db = createTestDatabase();
  await initDatabase(db);
});

describe('form: time and reminder', () => {
  const form = () => ({ ...emptyActivityForm('2026-11-16'), name: 'Corrida' });

  test('time and reminder are optional and persisted', async () => {
    const input = parseActivityForm({ ...form(), scheduledTime: '07:30', reminderMinutes: 30 });
    assert.deepEqual([input.scheduledTime, input.reminderMinutes], ['07:30', 30]);
    const id = await createActivity(db, input);
    const a = await getActivityDetails(db, id);
    assert.deepEqual([a?.scheduledTime, a?.reminderMinutes], ['07:30', 30]);
    assert.deepEqual([parseActivityForm(form()).scheduledTime, parseActivityForm(form()).reminderMinutes], [null, null]);
  });

  test('a reminder needs a time; invalid times are rejected', () => {
    assert.throws(
      () => parseActivityForm({ ...form(), reminderMinutes: 0 }),
      (e: unknown) => e instanceof ValidationError && /horário/.test(e.fieldErrors.scheduledTime),
    );
    assert.throws(
      () => parseActivityForm({ ...form(), scheduledTime: '24:00' }),
      (e: unknown) => e instanceof ValidationError && 'scheduledTime' in e.fieldErrors,
    );
  });

  test('the database rejects malformed times even if validation is bypassed', async () => {
    await assert.rejects(createActivity(db, base({ scheduledTime: '7h30' })));
  });

  test('activities of a day are ordered by time, untimed ones last', async () => {
    await createActivity(db, base({ name: 'Sem hora', scheduledTime: null, reminderMinutes: null }));
    await createActivity(db, base({ name: 'Noite', scheduledTime: '19:00' }));
    await createActivity(db, base({ name: 'Manhã', scheduledTime: '06:15' }));
    const day = await listWeekActivities(db, '2026-11-16');
    assert.deepEqual(day.map((a) => a.name), ['Manhã', 'Noite', 'Sem hora']);
  });
});

describe('reminder plan', () => {
  let nextId = 1;
  const act = (over: Partial<Activity>): Activity => ({
    ...base(), id: nextId++, weekId: 1, createdAt: '', updatedAt: '', ...over,
  } as Activity);

  test('fires the chosen minutes before the time, with a clear message', () => {
    const [r] = planReminders([act({ scheduledTime: '07:30', reminderMinutes: 10 })], NOW);
    assert.equal(r.fireAt.getTime(), new Date(2026, 10, 16, 7, 20).getTime());
    assert.equal(r.title, 'Corrida · 07:30');
    assert.match(r.body, /^Começa em 10 min. /);
    assert.ok(ADVANCE_MESSAGES.includes(r.body.replace('Começa em 10 min. ', '')));
    const [onTime] = planReminders([act({ reminderMinutes: 0 })], NOW);
    assert.ok(ON_TIME_MESSAGES.includes(onTime.body));
    const [hour] = planReminders([act({ reminderMinutes: 90 })], NOW);
    assert.match(hour.body, /^Começa em 1 h 30 min. /);
  });

  test('the phrase is stable for the same activity/day and varies across them', () => {
    const a = act({ id: 500, reminderMinutes: 0 });
    assert.equal(planReminders([a], NOW)[0].body, planReminders([a], NOW)[0].body);
    const bodies = new Set(
      Array.from({ length: 30 }, (_, i) => planReminders([act({ id: 1000 + i, reminderMinutes: 0 })], NOW)[0].body),
    );
    assert.ok(bodies.size > 3);
  });

  test('only planned activities with a time and reminder, in the future, nearest first', () => {
    const plan = planReminders(
      [
        act({ id: 1, date: '2026-11-17' }),
        act({ id: 2, date: '2026-11-16' }),
        act({ id: 3, status: 'completed' }),
        act({ id: 4, reminderMinutes: null }),
        act({ id: 5, scheduledTime: null }),
        act({ id: 6, date: '2026-11-15', scheduledTime: '19:00' }),
        act({ id: 8, date: '2026-11-15', scheduledTime: '20:30', reminderMinutes: 0 }),
        act({ id: 9, date: '2026-11-14', scheduledTime: '23:00', reminderMinutes: 0 }),
      ],
      NOW,
    );
    assert.deepEqual(plan.map((r) => r.activityId), [8, 2, 1]);
  });

  test('when the advance warning already passed but the activity has not, it fires at the activity time', () => {
    const [r] = planReminders([act({ date: '2026-11-15', scheduledTime: '20:05', reminderMinutes: 10 })], NOW);
    assert.equal(r.fireAt.getTime(), new Date(2026, 10, 15, 20, 5).getTime());
    assert.ok(ON_TIME_MESSAGES.includes(r.body));

    assert.equal(reminderOutcome('2026-11-15', '20:05', 10, NOW).kind, 'atStart');
    assert.equal(reminderOutcome('2026-11-15', '20:01', 0, NOW).kind, 'scheduled');
    assert.equal(reminderOutcome('2026-11-15', '20:30', 10, NOW).kind, 'scheduled');
    assert.equal(reminderOutcome('2026-11-15', '19:59', 0, NOW).kind, 'past');
    assert.equal(reminderOutcome('2026-11-14', '23:00', 0, NOW).kind, 'past');
  });

  test(`never schedules more than ${MAX_SCHEDULED_REMINDERS}`, () => {
    const many = Array.from({ length: 100 }, (_, i) => act({ date: addDays('2026-11-16', i) }));
    const plan = planReminders(many, NOW);
    assert.equal(plan.length, MAX_SCHEDULED_REMINDERS);
    assert.equal(plan[0].fireAt.getTime() < plan[59].fireAt.getTime(), true);
  });

  test('database view: completing or deleting an activity removes its reminder', async () => {
    const a = await createActivity(db, base());
    const b = await createActivity(db, base({ name: 'Yoga', scheduledTime: '18:00' }));
    assert.equal((await loadReminderPlan(db, NOW)).length, 2);
    await updateActivity(db, a, base({ status: 'completed', duration: 30 }));
    await deleteActivity(db, b);
    assert.equal((await loadReminderPlan(db, NOW)).length, 0);
  });
});

describe('time and reminder survive copies, templates and backups', () => {
  test('copy week and apply template keep time and reminder', async () => {
    await createActivity(db, base({ date: '2026-11-09' }));
    await copyWeek(db, '2026-11-09', '2026-11-16');
    const id = await saveWeekAsTemplate(db, '2026-11-09', 'Base');
    await applyTemplate(db, id, '2026-11-23');
    const plan = await loadReminderPlan(db, NOW);
    assert.deepEqual(plan.map((r) => r.fireAt.getDate()), [16, 23]);
  });

  test('backup round trip keeps them; older backups without them still import', async () => {
    await createActivity(db, base());
    const { backup } = parseBackup(serializeBackup(await createBackup(db)));
    assert.deepEqual([backup.activities[0].scheduledTime, backup.activities[0].reminderMinutes], ['07:30', 10]);

    const old = parseBackup(JSON.stringify({
      app: 'logbook-semanal', format: 1,
      activities: [{ name: 'Yoga', date: '2026-11-12', status: 'planned' }],
    }));
    assert.deepEqual([old.backup.activities[0].scheduledTime, old.backup.activities[0].reminderMinutes], [null, null]);
    assert.throws(() => parseBackup(JSON.stringify({
      app: 'logbook-semanal', format: 1,
      activities: [{ name: 'Yoga', date: '2026-11-12', status: 'planned', scheduledTime: '25:00' }],
    })), /horário deve estar no formato HH:MM/);
  });

  test('every committed change notifies the reminder scheduler', async () => {
    let calls = 0;
    const off = onDataChanged(() => calls++);
    try {
      const id = await createActivity(db, base());
      await updateActivity(db, id, base({ scheduledTime: '08:00' }));
      await copyWeek(db, '2026-11-16', '2026-11-23');
      const { backup } = parseBackup(serializeBackup(await createBackup(db)));
      await restoreBackup(db, backup, 'merge');
      await deleteActivity(db, id);
      assert.equal(calls, 5);
    } finally {
      off();
    }
  });
});
