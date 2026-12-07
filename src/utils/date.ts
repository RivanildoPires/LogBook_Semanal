import type { ISODate } from '@/types/activity';

const pad = (n: number) => String(n).padStart(2, '0');

export const WEEKDAY_SHORT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'] as const;
export const WEEKDAY_LONG = [
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
  'Domingo',
] as const;
export const MONTHS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
] as const;

export function toISODate(date: Date): ISODate {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidISODate(value: string): boolean {
  const m = ISO_RE.exec(value);
  if (!m) return false;
  const d = parseISODate(value);
  return toISODate(d) === value;
}

export function parseISODate(value: ISODate): Date {
  const m = ISO_RE.exec(value);
  if (!m) throw new Error(`Data inválida: ${value}`);
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0, 0);
}

export function today(): ISODate {
  return toISODate(new Date());
}

export function addDays(value: ISODate, days: number): ISODate {
  const d = parseISODate(value);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function weekdayIndex(value: ISODate): number {
  return (parseISODate(value).getDay() + 6) % 7;
}

export function startOfWeek(value: ISODate): ISODate {
  return addDays(value, -weekdayIndex(value));
}

export function endOfWeek(value: ISODate): ISODate {
  return addDays(startOfWeek(value), 6);
}

export function weekDays(weekStart: ISODate): ISODate[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
}

export function formatDateBR(value: ISODate): string {
  const [y, m, d] = value.split('-');
  return `${d}/${m}/${y}`;
}

export function formatDayMonth(value: ISODate): string {
  const [, m, d] = value.split('-');
  return `${d}/${m}`;
}

export function formatWeekRange(weekStart: ISODate): string {
  const end = addDays(weekStart, 6);
  return `${formatDayMonth(weekStart)} – ${formatDateBR(end)}`;
}

export function isoWeekNumber(value: ISODate): number {
  const thursday = parseISODate(addDays(startOfWeek(value), 3));
  const jan1 = new Date(thursday.getFullYear(), 0, 1, 12);
  const dayOfYear = Math.round((thursday.getTime() - jan1.getTime()) / 86400000);
  return Math.floor(dayOfYear / 7) + 1;
}

export function weekLabel(weekStart: ISODate): string {
  return `Semana ${String(isoWeekNumber(weekStart)).padStart(2, '0')}`;
}

export function formatMinutes(total: number): string {
  if (total < 60) return `${total} min`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

export function nowTimestamp(): string {
  return new Date().toISOString();
}
