import { useFocusEffect } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { getErrorMessage } from '@/types/errors';

interface QueryState<T> {
  data: T;
  loading: boolean;
  error: string | null;
}

export function useFocusedQuery<T>(query: (db: SQLiteDatabase) => Promise<T>, initial: T) {
  const db = useSQLiteContext();
  const [state, setState] = useState<QueryState<T>>({ data: initial, loading: true, error: null });
  const requestId = useRef(0);

  const reload = useCallback(async () => {
    const id = ++requestId.current;
    try {
      const data = await query(db);
      if (id === requestId.current) setState({ data, loading: false, error: null });
    } catch (e) {
      if (id === requestId.current) setState((s) => ({ ...s, loading: false, error: getErrorMessage(e) }));
    }
  }, [db, query]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  return { ...state, reload };
}
