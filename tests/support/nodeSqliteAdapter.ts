import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';

type Param = string | number | null;

export function createTestDatabase(path = ':memory:'): SQLiteDatabase {
  const db = new DatabaseSync(path);
  const bind = (params: (Param | Param[])[]) =>
    (params.length === 1 && Array.isArray(params[0]) ? params[0] : params) as SQLInputValue[];

  const adapter = {
    async execAsync(sql: string) {
      db.exec(sql);
    },
    async runAsync(sql: string, ...params: (Param | Param[])[]) {
      const r = db.prepare(sql).run(...bind(params));
      return { changes: Number(r.changes), lastInsertRowId: Number(r.lastInsertRowid) };
    },
    async getFirstAsync<T>(sql: string, ...params: (Param | Param[])[]) {
      return (db.prepare(sql).get(...bind(params)) ?? null) as T | null;
    },
    getFirstSync<T>(sql: string, ...params: (Param | Param[])[]) {
      return (db.prepare(sql).get(...bind(params)) ?? null) as T | null;
    },
    async getAllAsync<T>(sql: string, ...params: (Param | Param[])[]) {
      return db.prepare(sql).all(...bind(params)) as T[];
    },
    async withTransactionAsync(task: () => Promise<void>) {
      db.exec('BEGIN');
      try {
        await task();
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
    async closeAsync() {
      db.close();
    },
  };
  return adapter as unknown as SQLiteDatabase;
}
