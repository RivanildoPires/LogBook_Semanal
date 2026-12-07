import type { Migration } from './types';

export const migration004: Migration = {
  version: 4,
  name: 'activity_reminders',
  async up(db) {
    await db.execAsync(`
      ALTER TABLE activities ADD COLUMN scheduled_time TEXT
        CHECK (scheduled_time IS NULL OR scheduled_time GLOB '[0-2][0-9]:[0-5][0-9]');
      ALTER TABLE activities ADD COLUMN reminder_minutes INTEGER
        CHECK (reminder_minutes IS NULL OR reminder_minutes BETWEEN 0 AND 1440);
      CREATE INDEX idx_activities_reminders ON activities(date) WHERE reminder_minutes IS NOT NULL;
    `);
  },
};
