import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import type { SQLiteDatabase } from 'expo-sqlite';
import { initDatabase } from '@/database/connection';
import { createActivity } from '@/services/activityService';
import {
  getFirstActivityDate,
  HISTORY_PAGE_SIZE,
  listActivityNames,
  searchHistory,
} from '@/services/historyService';
import { copyWeek } from '@/services/planningService';
import { computePeriodStats, getPeriodStats } from '@/services/statisticsService';
import type { Activity, ActivityInput } from '@/types/activity';
import type { HistoryFilters } from '@/types/history';
import { addDays } from '@/utils/date';
import { presetRange } from '@/utils/period';
import { createTestDatabase } from './support/nodeSqliteAdapter';

const base = (over: Partial<ActivityInput> = {}): ActivityInput => ({
  name: 'Corrida',
  date: '2026-11-09',
  status: 'completed',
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

const ALL: HistoryFilters = { from: null, to: null, statuses: [], name: null, onlyWithNotes: false };

let db: SQLiteDatabase;
beforeEach(async () => {
  db = createTestDatabase();
  await initDatabase(db);
});

describe('history search', () => {
  beforeEach(async () => {
    await createActivity(db, base({ date: '2026-10-05', status: 'completed', difficulties: 'Calor' }));
    await createActivity(db, base({ name: 'Musculação', date: '2026-10-20', status: 'partial' }));
    await createActivity(db, base({ name: 'musculação', date: '2026-11-03', status: 'missed', observations: 'Gripe' }));
    await createActivity(db, base({ date: '2026-11-10', status: 'planned' }));
  });

  test('newest first, every record kept', async () => {
    const rows = await searchHistory(db, ALL, 0);
    assert.deepEqual(rows.map((a) => a.date), ['2026-11-10', '2026-11-03', '2026-10-20', '2026-10-05']);
  });

  test('combines period, status, type (case-insensitive) and notes filters', async () => {
    const byPeriod = await searchHistory(db, { ...ALL, from: '2026-10-15', to: '2026-11-05' }, 0);
    assert.deepEqual(byPeriod.map((a) => a.date), ['2026-11-03', '2026-10-20']);

    const byStatus = await searchHistory(db, { ...ALL, statuses: ['partial', 'missed'] }, 0);
    assert.equal(byStatus.length, 2);

    const byType = await searchHistory(db, { ...ALL, name: 'MUSCULAÇÃO'.toLowerCase() }, 0);
    assert.equal(byType.length, 2, 'name match ignores case');

    const withNotes = await searchHistory(db, { ...ALL, onlyWithNotes: true }, 0);
    assert.deepEqual(withNotes.map((a) => a.difficulties ?? a.observations), ['Gripe', 'Calor']);

    const combined = await searchHistory(db, { ...ALL, name: 'Corrida', statuses: ['completed'], from: '2026-10-01' }, 0);
    assert.equal(combined.length, 1);
  });

  test('rejects an inverted period', async () => {
    await assert.rejects(searchHistory(db, { ...ALL, from: '2026-11-10', to: '2026-11-01' }, 0), /data inicial/);
  });

  test('activity types merge case variants and are ordered by frequency', async () => {
    const names = await listActivityNames(db);
    assert.equal(names.length, 2);
    assert.deepEqual(names.map((n) => n.count), [2, 2]);
    assert.equal(await getFirstActivityDate(db), '2026-10-05');
  });

  test('copying a week adds new history and keeps the old records intact', async () => {
    const before = JSON.stringify(await searchHistory(db, { ...ALL, to: '2026-11-08' }, 0));
    await copyWeek(db, '2026-11-02', '2026-11-16');
    assert.equal(JSON.stringify(await searchHistory(db, { ...ALL, to: '2026-11-08' }, 0)), before);
    assert.equal((await searchHistory(db, ALL, 0)).length, 5);
  });
});

test('history paginates without gaps or duplicates', async () => {
  const total = HISTORY_PAGE_SIZE + 7;
  await db.withTransactionAsync(async () => {
    for (let i = 0; i < total; i++) {
      await db.runAsync(
        `INSERT OR IGNORE INTO weeks (start_date, end_date, created_at) VALUES ('2026-01-05', '2026-01-11', '')`,
      );
      await db.runAsync(
        `INSERT INTO activities (week_id, name, date, status, created_at, updated_at)
         VALUES (1, 'A' || ?, '2026-01-05', 'completed', '', '')`,
        i,
      );
    }
  });
  const first = await searchHistory(db, ALL, 0);
  const second = await searchHistory(db, ALL, 1);
  assert.equal(first.length, HISTORY_PAGE_SIZE);
  assert.equal(second.length, 7);
  assert.equal(new Set([...first, ...second].map((a) => a.id)).size, total);
});

let nextId = 1;
const act = (date: string, status: Activity['status'], duration: number | null = null): Activity => ({
  id: nextId++, weekId: 1, name: 'X', date, status, scheduledTime: null, reminderMinutes: null, plannedDuration: null, plannedIntensity: null,
  duration, intensity: null, performance: null, difficulties: null, observations: null, createdAt: '', updatedAt: '',
});

describe('period statistics', () => {
  const today = '2026-11-14';

  test('totals: rate ignores pending, time counts only executed, average per executed activity', () => {
    const s = computePeriodStats(
      [
        act('2026-10-27', 'completed', 40),
        act('2026-10-28', 'partial', 20),
        act('2026-10-29', 'missed', 30),
        act('2026-11-10', 'planned', 99),
        act('2026-11-11', 'completed', null),
      ],
      '2026-10-26',
      today,
    );
    assert.deepEqual([s.total, s.completed, s.partial, s.missed, s.pending, s.evaluated], [5, 2, 1, 1, 1, 4]);
    assert.equal(s.completionRate, 0.5);
    assert.equal(s.doneMinutes, 60);
    assert.equal(s.avgDuration, 30, 'activities without a duration are not averaged as zero');
  });

  test('weekly and monthly buckets include empty periods', () => {
    const s = computePeriodStats([act('2026-10-27', 'completed', 30), act('2026-11-12', 'missed')], '2026-10-26', today);
    assert.deepEqual(s.weeks.map((w) => w.weekStart), ['2026-10-26', '2026-11-02', '2026-11-09']);
    assert.deepEqual(s.weeks.map((w) => w.total), [1, 0, 1]);
    assert.deepEqual(s.months.map((m) => [m.month, m.completionRate]), [['2026-10', 1], ['2026-11', 0]]);
  });

  test('regularity: active weeks, streaks and weekday distribution', () => {
    const s = computePeriodStats(
      [
        act('2026-10-05', 'completed'),
        act('2026-10-12', 'partial'),
        act('2026-10-13', 'completed'),
        act('2026-10-26', 'completed'),
        act('2026-11-02', 'completed'),
        act('2026-11-03', 'missed'),
      ],
      '2026-10-05',
      today,
    );
    const r = s.regularity;
    assert.equal(r.weeks, 6);
    assert.equal(r.activeWeeks, 4);
    assert.equal(r.bestStreak, 2);
    assert.equal(r.currentStreak, 2);
    assert.equal(r.activeDays, 5);
    assert.deepEqual(r.byWeekday, [4, 1, 0, 0, 0, 0, 0]);
  });

  test('empty data yields zeros and nulls, not NaN', () => {
    const s = computePeriodStats([], null, today);
    assert.equal(s.completionRate, null);
    assert.equal(s.avgDuration, null);
    assert.equal(s.regularity.activeWeekRate, null);
    assert.deepEqual(s.weeks, []);
  });

  test('getPeriodStats loads only the range and the chosen type; future plans stay out', async () => {
    await createActivity(db, base({ date: '2026-11-02', duration: 30 }));
    await createActivity(db, base({ name: 'Yoga', date: '2026-11-03', duration: 60 }));
    await createActivity(db, base({ date: '2026-11-20', status: 'planned' }));
    const range = presetRange('4weeks', today, await getFirstActivityDate(db));
    assert.deepEqual(range, { from: addDays('2026-11-09', -21), to: today });
    const all = await getPeriodStats(db, range, null);
    assert.equal(all.total, 2);
    const corrida = await getPeriodStats(db, range, 'corrida');
    assert.equal(corrida.total, 1);
    assert.equal(corrida.doneMinutes, 30);
  });
});
