import type { SQLiteDatabase } from 'expo-sqlite';
import { ADVANCE_MESSAGES, ON_TIME_MESSAGES, pickMessage } from '@/constants/reminderMessages';
import { findPendingReminders } from '@/database/repositories/activityRepository';
import type { Activity } from '@/types/activity';
import { AppError } from '@/types/errors';
import { toISODate } from '@/utils/date';
import { activityStart, reminderMoment } from '@/utils/time';

export const MAX_SCHEDULED_REMINDERS = 60;

export interface PlannedReminder {
  activityId: number;
  fireAt: Date;
  title: string;
  body: string;
}

function lead(minutes: number): string {
  if (minutes < 60) return `em ${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `em ${h} h ${m} min` : `em ${h} h`;
}

export function reminderText(a: Pick<Activity, 'id' | 'name' | 'date'>, time: string, minutesBefore: number) {
  const key = `${a.id}|${a.date}`;
  return {
    title: `${a.name} · ${time}`,
    body:
      minutesBefore === 0
        ? pickMessage(ON_TIME_MESSAGES, key)
        : `Começa ${lead(minutesBefore)}. ${pickMessage(ADVANCE_MESSAGES, key)}`,
  };
}

export function planReminders(activities: Activity[], now: Date): PlannedReminder[] {
  return activities
    .filter((a) => a.status === 'planned' && a.scheduledTime && a.reminderMinutes != null)
    .map((a) => {
      const time = a.scheduledTime as string;
      let minutes = a.reminderMinutes as number;
      let fireAt = reminderMoment(a.date, time, minutes);
      if (fireAt.getTime() <= now.getTime() && minutes > 0) {
        minutes = 0;
        fireAt = activityStart(a.date, time);
      }
      return { activityId: a.id, fireAt, ...reminderText(a, time, minutes) };
    })
    .filter((r) => r.fireAt.getTime() > now.getTime())
    .sort((x, y) => x.fireAt.getTime() - y.fireAt.getTime())
    .slice(0, MAX_SCHEDULED_REMINDERS);
}

export async function loadReminderPlan(db: SQLiteDatabase, now: Date): Promise<PlannedReminder[]> {
  try {
    return planReminders(await findPendingReminders(db, toISODate(now)), now);
  } catch (error) {
    console.error('[reminderPlanner] loadReminderPlan', error);
    throw new AppError('Não foi possível ler os lembretes.', error);
  }
}

export type ReminderOutcome =
  | { kind: 'scheduled'; fireAt: Date }
  | { kind: 'atStart'; fireAt: Date }
  | { kind: 'past'; start: Date };

export function reminderOutcome(date: string, time: string, minutesBefore: number, now: Date): ReminderOutcome {
  const fireAt = reminderMoment(date, time, minutesBefore);
  if (fireAt.getTime() > now.getTime()) return { kind: 'scheduled', fireAt };
  const start = activityStart(date, time);
  return start.getTime() > now.getTime() ? { kind: 'atStart', fireAt: start } : { kind: 'past', start };
}
