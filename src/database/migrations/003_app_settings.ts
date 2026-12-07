import type { Migration } from './types';

export const migration003: Migration = {
  version: 3,
  name: 'app_settings',
  async up(db) {
    await db.execAsync(`
      CREATE TABLE app_settings (
        key    TEXT PRIMARY KEY NOT NULL,
        value  TEXT NOT NULL
      );
    `);
  },
};
