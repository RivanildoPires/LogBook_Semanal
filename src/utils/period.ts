import type { ISODate } from '@/types/activity';
import type { PeriodPreset } from '@/types/history';
import { addDays, startOfWeek } from './date';

export const PERIOD_LABELS: Record<PeriodPreset, string> = {
  week: 'Esta semana',
  '4weeks': '4 semanas',
  '3months': '3 meses',
  year: '12 meses',
  all: 'Tudo',
  custom: 'Personalizado',
};

export function presetRange(
  preset: Exclude<PeriodPreset, 'custom'>,
  today: ISODate,
  firstDate: ISODate | null,
): { from: ISODate | null; to: ISODate } {
  switch (preset) {
    case 'week':
      return { from: startOfWeek(today), to: today };
    case '4weeks':
      return { from: addDays(startOfWeek(today), -21), to: today };
    case '3months':
      return { from: addDays(startOfWeek(today), -7 * 12), to: today };
    case 'year':
      return { from: addDays(startOfWeek(today), -7 * 51), to: today };
    case 'all':
      return { from: firstDate, to: today };
  }
}
