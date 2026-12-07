import type { Migration } from './types';

export const migration001: Migration = {
  version: 1,
  name: 'initial_schema',
  async up(db) {
    await db.execAsync(`
      CREATE TABLE weeks (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        start_date  TEXT NOT NULL UNIQUE,
        end_date    TEXT NOT NULL,
        created_at  TEXT NOT NULL
      );

      CREATE TABLE activities (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        week_id       INTEGER NOT NULL REFERENCES weeks(id) ON DELETE RESTRICT,
        name          TEXT NOT NULL CHECK (length(trim(name)) > 0),
        date          TEXT NOT NULL,
        status        TEXT NOT NULL DEFAULT 'planned'
                      CHECK (status IN ('planned', 'completed', 'partial', 'missed')),
        duration      INTEGER CHECK (duration IS NULL OR duration >= 0),
        intensity     INTEGER CHECK (intensity IS NULL OR intensity BETWEEN 1 AND 5),
        performance   INTEGER CHECK (performance IS NULL OR performance BETWEEN 1 AND 5),
        difficulties  TEXT,
        observations  TEXT,
        created_at    TEXT NOT NULL,
        updated_at    TEXT NOT NULL
      );
      CREATE INDEX idx_activities_week ON activities(week_id);
      CREATE INDEX idx_activities_date ON activities(date);
      CREATE INDEX idx_activities_name ON activities(name COLLATE NOCASE);

      CREATE TABLE activity_series (
        id             INTEGER PRIMARY KEY AUTOINCREMENT,
        activity_id    INTEGER NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
        position       INTEGER NOT NULL DEFAULT 0,
        exercise_name  TEXT,
        repetitions    INTEGER CHECK (repetitions IS NULL OR repetitions >= 0),
        load           REAL CHECK (load IS NULL OR load >= 0),
        load_unit      TEXT NOT NULL DEFAULT 'kg',
        created_at     TEXT NOT NULL
      );
      CREATE INDEX idx_series_activity ON activity_series(activity_id);

      CREATE TABLE activity_custom_fields (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        activity_id  INTEGER NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
        position     INTEGER NOT NULL DEFAULT 0,
        field_name   TEXT NOT NULL CHECK (length(trim(field_name)) > 0),
        field_value  TEXT,
        field_type   TEXT NOT NULL DEFAULT 'text'
                     CHECK (field_type IN ('text', 'number', 'boolean'))
      );
      CREATE INDEX idx_custom_fields_activity ON activity_custom_fields(activity_id);

      CREATE TABLE weekly_templates (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        name        TEXT NOT NULL UNIQUE CHECK (length(trim(name)) > 0),
        created_at  TEXT NOT NULL
      );

      CREATE TABLE template_activities (
        id               INTEGER PRIMARY KEY AUTOINCREMENT,
        template_id      INTEGER NOT NULL REFERENCES weekly_templates(id) ON DELETE CASCADE,
        weekday          INTEGER NOT NULL CHECK (weekday BETWEEN 0 AND 6),
        position         INTEGER NOT NULL DEFAULT 0,
        activity_name    TEXT NOT NULL CHECK (length(trim(activity_name)) > 0),
        duration         INTEGER CHECK (duration IS NULL OR duration >= 0),
        additional_data  TEXT
      );
      CREATE INDEX idx_template_activities_template ON template_activities(template_id);
    `);
  },
};
