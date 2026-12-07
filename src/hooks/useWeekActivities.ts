import { useCallback, useMemo } from 'react';
import type { SQLiteDatabase } from 'expo-sqlite';
import { listWeekActivities, listWeekDetails } from '@/services/activityService';
import { computeWeekSummary, getWeekOverviews } from '@/services/statisticsService';
import { listTemplates } from '@/services/planningService';
import type { Activity, ActivityDetails, ISODate, WeekOverview } from '@/types/activity';
import type { WeeklyTemplate } from '@/types/planning';
import { today } from '@/utils/date';
import { useFocusedQuery } from './useFocusedQuery';

const NO_ACTIVITIES: Activity[] = [];
const NO_DETAILS: ActivityDetails[] = [];
const NO_WEEKS: WeekOverview[] = [];
const NO_TEMPLATES: WeeklyTemplate[] = [];

export function useWeekActivities(weekStart: ISODate) {
  const query = useCallback((db: SQLiteDatabase) => listWeekActivities(db, weekStart), [weekStart]);
  const result = useFocusedQuery(query, NO_ACTIVITIES);
  const summary = useMemo(
    () => computeWeekSummary(weekStart, result.data, today()),
    [weekStart, result.data],
  );
  return { activities: result.data, summary, loading: result.loading, error: result.error };
}

export function useWeekDetails(weekStart: ISODate) {
  const query = useCallback((db: SQLiteDatabase) => listWeekDetails(db, weekStart), [weekStart]);
  const result = useFocusedQuery(query, NO_DETAILS);
  const summary = useMemo(
    () => computeWeekSummary(weekStart, result.data, today()),
    [weekStart, result.data],
  );
  return { activities: result.data, summary, loading: result.loading, error: result.error };
}

export function useWeekOverviews() {
  const query = useCallback((db: SQLiteDatabase) => getWeekOverviews(db, today()), []);
  const result = useFocusedQuery(query, NO_WEEKS);
  return { weeks: result.data, loading: result.loading, error: result.error, reload: result.reload };
}

const listTemplatesQuery = (db: SQLiteDatabase) => listTemplates(db);

export function useTemplates() {
  const result = useFocusedQuery(listTemplatesQuery, NO_TEMPLATES);
  return { templates: result.data, loading: result.loading, error: result.error, reload: result.reload };
}
