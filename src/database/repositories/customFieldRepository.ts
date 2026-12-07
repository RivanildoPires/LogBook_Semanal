import type { SQLiteDatabase } from 'expo-sqlite';
import type { ActivityCustomField, ISODate } from '@/types/activity';

interface CustomFieldRow {
  activity_id: number;
  field_name: string;
  unit: string | null;
  planned_value: number | null;
  actual_value: number | null;
}

const SELECT_COLUMNS = 'f.activity_id, f.field_name, f.unit, f.planned_value, f.actual_value';

const toField = (r: CustomFieldRow): ActivityCustomField => ({
  name: r.field_name,
  unit: r.unit,
  plannedValue: r.planned_value,
  actualValue: r.actual_value,
});

export async function replaceCustomFields(
  db: SQLiteDatabase,
  activityId: number,
  fields: ActivityCustomField[],
): Promise<void> {
  await db.runAsync('DELETE FROM activity_custom_fields WHERE activity_id = ?', activityId);
  for (let i = 0; i < fields.length; i++) {
    const f = fields[i];
    await db.runAsync(
      `INSERT INTO activity_custom_fields
         (activity_id, position, field_name, field_type, unit, planned_value, actual_value, field_value)
       VALUES (?, ?, ?, 'number', ?, ?, ?, ?)`,
      activityId,
      i,
      f.name,
      f.unit,
      f.plannedValue,
      f.actualValue,
      f.actualValue == null ? null : String(f.actualValue),
    );
  }
}

export async function findCustomFieldsByActivity(
  db: SQLiteDatabase,
  activityId: number,
): Promise<ActivityCustomField[]> {
  const rows = await db.getAllAsync<CustomFieldRow>(
    `SELECT ${SELECT_COLUMNS} FROM activity_custom_fields f WHERE f.activity_id = ? ORDER BY f.position, f.id`,
    activityId,
  );
  return rows.map(toField);
}

export async function findCustomFieldsBetween(
  db: SQLiteDatabase,
  start: ISODate,
  end: ISODate,
): Promise<Map<number, ActivityCustomField[]>> {
  const rows = await db.getAllAsync<CustomFieldRow>(
    `SELECT ${SELECT_COLUMNS}
       FROM activity_custom_fields f JOIN activities a ON a.id = f.activity_id
      WHERE a.date BETWEEN ? AND ?
      ORDER BY f.activity_id, f.position, f.id`,
    start,
    end,
  );
  const map = new Map<number, ActivityCustomField[]>();
  for (const r of rows) {
    const list = map.get(r.activity_id) ?? [];
    list.push(toField(r));
    map.set(r.activity_id, list);
  }
  return map;
}
