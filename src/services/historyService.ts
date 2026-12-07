import type { SQLiteDatabase } from 'expo-sqlite';
import * as activityRepo from '@/database/repositories/activityRepository';
import type { Activity, ISODate } from '@/types/activity';
import { AppError } from '@/types/errors';
import type { ActivityNameCount, HistoryFilters } from '@/types/history';

export const HISTORY_PAGE_SIZE = 50;

async function guard<T>(message: string, op: () => Promise<T>): Promise<T> {
  try {
    return await op();
  } catch (error) {
    console.error(`[historyService] ${message}`, error);
    throw new AppError(message, error);
  }
}

export function validateFilters(f: HistoryFilters): void {
  if (f.from && f.to && f.from > f.to) throw new AppError('A data inicial deve ser anterior à final.');
}

export async function searchHistory(
  db: SQLiteDatabase,
  filters: HistoryFilters,
  page: number,
  pages = 1,
): Promise<Activity[]> {
  validateFilters(filters);
  return guard('Não foi possível carregar o histórico.', () =>
    activityRepo.searchActivities(db, filters, HISTORY_PAGE_SIZE * pages, page * HISTORY_PAGE_SIZE),
  );
}

export function listActivityNames(db: SQLiteDatabase): Promise<ActivityNameCount[]> {
  return guard('Não foi possível carregar os tipos de atividade.', () => activityRepo.listActivityNames(db));
}

export function getFirstActivityDate(db: SQLiteDatabase): Promise<ISODate | null> {
  return guard('Não foi possível carregar o histórico.', () => activityRepo.findFirstActivityDate(db));
}
