import type { SQLiteDatabase } from 'expo-sqlite';
import { useMemo, useState } from 'react';
import { getFirstActivityDate, listActivityNames } from '@/services/historyService';
import type { ISODate } from '@/types/activity';
import type { ActivityNameCount, PeriodPreset } from '@/types/history';
import { addDays, today } from '@/utils/date';
import { presetRange } from '@/utils/period';
import { useFocusedQuery } from './useFocusedQuery';

const firstDateQuery = (db: SQLiteDatabase) => getFirstActivityDate(db);
const namesQuery = (db: SQLiteDatabase) => listActivityNames(db);
const NO_NAMES: ActivityNameCount[] = [];

export function usePeriodFilter(initial: PeriodPreset) {
  const [preset, setPreset] = useState<PeriodPreset>(initial);
  const todayIso = today();
  const [customFrom, setCustomFrom] = useState<ISODate>(() => addDays(todayIso, -30));
  const [customTo, setCustomTo] = useState<ISODate>(todayIso);
  const { data: firstDate } = useFocusedQuery(firstDateQuery, null);

  const range = useMemo(
    () => (preset === 'custom' ? { from: customFrom, to: customTo } : presetRange(preset, todayIso, firstDate)),
    [preset, customFrom, customTo, todayIso, firstDate],
  );

  return { preset, setPreset, customFrom, setCustomFrom, customTo, setCustomTo, range };
}

export type PeriodFilterState = ReturnType<typeof usePeriodFilter>;

export function useActivityNames() {
  return useFocusedQuery(namesQuery, NO_NAMES).data;
}
