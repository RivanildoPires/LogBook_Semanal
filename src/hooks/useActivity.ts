import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { getActivityDetails } from '@/services/activityService';
import type { ActivityDetails } from '@/types/activity';
import { getErrorMessage } from '@/types/errors';

interface LoadState {
  id: number;
  activity: ActivityDetails | null;
  error: string | null;
}

export function useActivity(id: number) {
  const db = useSQLiteContext();
  const [state, setState] = useState<LoadState | null>(null);

  useEffect(() => {
    let cancelled = false;
    getActivityDetails(db, id)
      .then((activity) => !cancelled && setState({ id, activity, error: null }))
      .catch((e) => !cancelled && setState({ id, activity: null, error: getErrorMessage(e) }));
    return () => {
      cancelled = true;
    };
  }, [db, id]);

  const current = state?.id === id ? state : null;
  return { activity: current?.activity ?? null, loading: !current, error: current?.error ?? null };
}
