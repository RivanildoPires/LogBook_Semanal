import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { HISTORY_PAGE_SIZE, searchHistory } from '@/services/historyService';
import type { Activity } from '@/types/activity';
import { getErrorMessage } from '@/types/errors';
import type { HistoryFilters } from '@/types/history';

interface State {
  items: Activity[];
  pages: number;
  done: boolean;
  loading: boolean;
  error: string | null;
}

const INITIAL: State = { items: [], pages: 0, done: false, loading: true, error: null };

export function useHistory(filters: HistoryFilters) {
  const db = useSQLiteContext();
  const [state, setState] = useState<State>(INITIAL);
  const requestId = useRef(0);
  const loadedPages = useRef(0);
  const key = JSON.stringify(filters);
  const lastKey = useRef(key);

  const fetchPages = useCallback(
    async (fromPage: number, count: number) => {
      const id = ++requestId.current;
      const f = JSON.parse(key) as HistoryFilters;
      setState((s) => ({ ...s, loading: true }));
      try {
        const rows = await searchHistory(db, f, fromPage, count);
        if (id !== requestId.current) return;
        const pages = fromPage + count;
        loadedPages.current = pages;
        setState((s) => ({
          items: fromPage === 0 ? rows : [...s.items, ...rows],
          pages,
          done: rows.length < count * HISTORY_PAGE_SIZE,
          loading: false,
          error: null,
        }));
      } catch (e) {
        if (id === requestId.current) setState((s) => ({ ...s, loading: false, error: getErrorMessage(e) }));
      }
    },
    [db, key],
  );

  useFocusEffect(
    useCallback(() => {
      const filtersChanged = lastKey.current !== key;
      lastKey.current = key;
      void fetchPages(0, filtersChanged ? 1 : Math.max(1, loadedPages.current));
    }, [fetchPages, key]),
  );

  const loadMore = useCallback(() => {
    if (state.loading || state.done) return;
    void fetchPages(state.pages, 1);
  }, [state.loading, state.done, state.pages, fetchPages]);

  return { items: state.items, loading: state.loading, error: state.error, done: state.done, loadMore };
}
