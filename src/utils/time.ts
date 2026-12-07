import type { ISODate } from '@/types/activity';
import { parseISODate } from './date';

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidTime(value: string): boolean {
  return TIME_RE.test(value);
}

export function toTime(hours: number, minutes: number): string {
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function parseTime(value: string): { hours: number; minutes: number } {
  const m = TIME_RE.exec(value);
  if (!m) throw new Error(`Horário inválido: ${value}`);
  return { hours: Number(m[1]), minutes: Number(m[2]) };
}

export function activityStart(date: ISODate, time: string): Date {
  const { hours, minutes } = parseTime(time);
  const d = parseISODate(date);
  d.setHours(hours, minutes, 0, 0);
  return d;
}

export function reminderMoment(date: ISODate, time: string, minutesBefore: number): Date {
  return new Date(activityStart(date, time).getTime() - minutesBefore * 60_000);
}

export const REMINDER_MAX_MINUTES = 24 * 60;

export const REMINDER_CHOICES: readonly { value: number | null; label: string }[] = [
  { value: null, label: 'Sem lembrete' },
  { value: 0, label: 'Na hora' },
  { value: 10, label: '10 min antes' },
  { value: 30, label: '30 min antes' },
  { value: 60, label: '1 h antes' },
  { value: 120, label: '2 h antes' },
];

export function reminderLabel(minutes: number | null): string {
  const known = REMINDER_CHOICES.find((c) => c.value === minutes);
  if (known) return known.label;
  if (minutes == null) return 'Sem lembrete';
  return minutes % 60 === 0 ? `${minutes / 60} h antes` : `${minutes} min antes`;
}
