import type { Migration } from './types';

export const migration002: Migration = {
  version: 2,
  name: 'planned_vs_actual',
  async up(db) {
    await db.execAsync(`
      ALTER TABLE activities ADD COLUMN planned_duration INTEGER
        CHECK (planned_duration IS NULL OR planned_duration >= 0);
      ALTER TABLE activities ADD COLUMN planned_intensity INTEGER
        CHECK (planned_intensity IS NULL OR planned_intensity BETWEEN 1 AND 5);

      ALTER TABLE activity_series ADD COLUMN planned_repetitions INTEGER
        CHECK (planned_repetitions IS NULL OR planned_repetitions >= 0);

      ALTER TABLE activity_custom_fields ADD COLUMN unit TEXT;
      ALTER TABLE activity_custom_fields ADD COLUMN planned_value REAL;
      ALTER TABLE activity_custom_fields ADD COLUMN actual_value REAL;

      UPDATE activities
         SET planned_duration = duration, duration = NULL
       WHERE status = 'planned' AND duration IS NOT NULL;
      UPDATE activities
         SET planned_intensity = intensity, intensity = NULL
       WHERE status = 'planned' AND intensity IS NOT NULL;

      UPDATE activity_custom_fields
         SET actual_value = CAST(trim(field_value) AS REAL), field_type = 'number'
       WHERE field_value IS NOT NULL
         AND trim(field_value) <> ''
         AND trim(field_value) GLOB '[0-9]*'
         AND trim(field_value) NOT GLOB '*[^0-9.]*';
    `);
  },
};
