import type { ActivityStatus, ISODate } from './activity';

export interface HistoryFilters {
  from: ISODate | null;
  to: ISODate | null;
  statuses: ActivityStatus[];
  name: string | null;
  onlyWithNotes: boolean;
}

export interface ActivityNameCount {
  name: string;
  count: number;
}

export type PeriodPreset = 'week' | '4weeks' | '3months' | 'year' | 'all' | 'custom';
