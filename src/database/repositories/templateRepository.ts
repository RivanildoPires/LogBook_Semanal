import type { SQLiteDatabase } from 'expo-sqlite';
import type { ActivityCustomField, ActivitySeries } from '@/types/activity';
import type { TemplateActivity, WeeklyTemplate } from '@/types/planning';
import { nowTimestamp } from '@/utils/date';
import { isValidTime, REMINDER_MAX_MINUTES } from '@/utils/time';

interface TemplateRow {
  id: number;
  name: string;
  created_at: string;
}

interface TemplateActivityRow {
  template_id: number;
  weekday: number;
  activity_name: string;
  duration: number | null;
  additional_data: string | null;
}

interface AdditionalData {
  scheduledTime: string | null;
  reminderMinutes: number | null;
  plannedIntensity: number | null;
  series: ActivitySeries[];
  customFields: ActivityCustomField[];
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

function parseAdditionalData(raw: string | null): AdditionalData {
  const empty: AdditionalData = { scheduledTime: null, reminderMinutes: null, plannedIntensity: null, series: [], customFields: [] };
  if (!raw) return empty;
  try {
    const data = JSON.parse(raw) as Record<string, unknown>;
    const intensity = num(data.plannedIntensity);
    const time = typeof data.scheduledTime === 'string' && isValidTime(data.scheduledTime) ? data.scheduledTime : null;
    const reminder = num(data.reminderMinutes);
    return {
      scheduledTime: time,
      reminderMinutes: time && reminder != null && Number.isInteger(reminder) && reminder <= REMINDER_MAX_MINUTES ? reminder : null,
      plannedIntensity: intensity != null && intensity >= 1 && intensity <= 5 ? Math.round(intensity) : null,
      series: (Array.isArray(data.series) ? data.series : [])
        .map((s: Record<string, unknown>) => ({
          label: str(s?.label),
          plannedReps: num(s?.plannedReps),
          reps: null,
          load: num(s?.load),
        }))
        .filter((s) => s.plannedReps != null || s.load != null || s.label != null),
      customFields: (Array.isArray(data.customFields) ? data.customFields : [])
        .map((f: Record<string, unknown>) => ({
          name: str(f?.name) ?? '',
          unit: str(f?.unit),
          plannedValue: num(f?.plannedValue),
          actualValue: null,
        }))
        .filter((f) => f.name),
    };
  } catch {
    return empty;
  }
}

const toTemplateActivity = (r: TemplateActivityRow): TemplateActivity => {
  const extra = parseAdditionalData(r.additional_data);
  return {
    weekday: r.weekday,
    name: r.activity_name,
    scheduledTime: extra.scheduledTime,
    reminderMinutes: extra.reminderMinutes,
    plannedDuration: r.duration,
    plannedIntensity: extra.plannedIntensity,
    series: extra.series,
    customFields: extra.customFields,
  };
};

export async function findTemplateIdByName(db: SQLiteDatabase, name: string): Promise<number | null> {
  const row = await db.getFirstAsync<{ id: number }>(
    'SELECT id FROM weekly_templates WHERE name = ? COLLATE NOCASE',
    name,
  );
  return row?.id ?? null;
}

export async function insertTemplate(
  db: SQLiteDatabase,
  name: string,
  activities: TemplateActivity[],
  createdAt: string = nowTimestamp(),
): Promise<number> {
  const { lastInsertRowId: templateId } = await db.runAsync(
    'INSERT INTO weekly_templates (name, created_at) VALUES (?, ?)',
    name,
    createdAt,
  );
  for (let i = 0; i < activities.length; i++) {
    const a = activities[i];
    const extra: AdditionalData = {
      scheduledTime: a.scheduledTime,
      reminderMinutes: a.reminderMinutes,
      plannedIntensity: a.plannedIntensity,
      series: a.series,
      customFields: a.customFields,
    };
    await db.runAsync(
      `INSERT INTO template_activities (template_id, weekday, position, activity_name, duration, additional_data)
       VALUES (?, ?, ?, ?, ?, ?)`,
      templateId,
      a.weekday,
      i,
      a.name,
      a.plannedDuration,
      JSON.stringify(extra),
    );
  }
  return templateId;
}

export async function deleteTemplate(db: SQLiteDatabase, id: number): Promise<boolean> {
  const result = await db.runAsync('DELETE FROM weekly_templates WHERE id = ?', id);
  return result.changes > 0;
}

export async function findTemplates(db: SQLiteDatabase): Promise<WeeklyTemplate[]> {
  const [templates, activities] = await Promise.all([
    db.getAllAsync<TemplateRow>('SELECT * FROM weekly_templates ORDER BY name COLLATE NOCASE'),
    db.getAllAsync<TemplateActivityRow>(
      `SELECT template_id, weekday, activity_name, duration, additional_data
         FROM template_activities ORDER BY template_id, weekday, position, id`,
    ),
  ]);
  return templates.map((t) => ({
    id: t.id,
    name: t.name,
    createdAt: t.created_at,
    activities: activities.filter((a) => a.template_id === t.id).map(toTemplateActivity),
  }));
}

export async function findTemplateById(db: SQLiteDatabase, id: number): Promise<WeeklyTemplate | null> {
  const t = await db.getFirstAsync<TemplateRow>('SELECT * FROM weekly_templates WHERE id = ?', id);
  if (!t) return null;
  const rows = await db.getAllAsync<TemplateActivityRow>(
    `SELECT template_id, weekday, activity_name, duration, additional_data
       FROM template_activities WHERE template_id = ? ORDER BY weekday, position, id`,
    id,
  );
  return { id: t.id, name: t.name, createdAt: t.created_at, activities: rows.map(toTemplateActivity) };
}
