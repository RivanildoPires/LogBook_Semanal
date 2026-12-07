import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback } from 'react';
import { computePeriodStats, getPeriodStats, type PeriodStats } from '@/services/statisticsService';
import type { ISODate } from '@/types/activity';
import { today } from '@/utils/date';
import { useFocusedQuery } from './useFocusedQuery';

const EMPTY = computePeriodStats([], null, today());

export function useStatistics(range: { from: ISODate | null; to: ISODate }, name: string | null) {
  const { from, to } = range;
  const valid = !from || from <= to;
  const query = useCallback(
    (db: SQLiteDatabase): Promise<PeriodStats> =>
      valid ? getPeriodStats(db, { from, to }, name) : Promise.resolve(EMPTY),
    [from, to, name, valid],
  );
  const { data, loading, error } = useFocusedQuery(query, EMPTY);
  return { stats: data, loading, error };
}
