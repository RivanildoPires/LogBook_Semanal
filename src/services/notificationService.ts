import * as Notifications from 'expo-notifications';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Linking, Platform } from 'react-native';
import { AppError } from '@/types/errors';
import { loadReminderPlan } from './reminderPlanner';

export const REMINDER_CHANNEL_ID = 'lembretes';

let configured: Promise<void> | null = null;

export function configureNotifications(): Promise<void> {
  configured ??= (async () => {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    if (Platform.OS === 'android') {
      try {
        await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
          name: 'Lembretes de atividades',
          description: 'Avisos no horário planejado das atividades',
          // eslint-disable-next-line import/namespace
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 200, 250],
        });
      } catch (error) {
        console.warn('[notificationService] setNotificationChannelAsync', error);
      }
    }
  })();
  return configured;
}

export type PermissionState = 'granted' | 'denied' | 'undetermined';

export interface ReminderPermission {
  state: PermissionState;
  canAskAgain: boolean;
}

const toPermission = (p: Notifications.NotificationPermissionsStatus): ReminderPermission => ({
  state: p.granted ? 'granted' : p.status === 'undetermined' ? 'undetermined' : 'denied',
  canAskAgain: p.canAskAgain,
});

export async function getReminderPermission(): Promise<ReminderPermission> {
  await configureNotifications();
  return toPermission(await Notifications.getPermissionsAsync());
}

export async function ensureReminderPermission(): Promise<boolean> {
  try {
    const current = await getReminderPermission();
    if (current.state === 'granted') return true;
    if (!current.canAskAgain) return false;
    return toPermission(await Notifications.requestPermissionsAsync()).state === 'granted';
  } catch (error) {
    console.error('[notificationService] ensureReminderPermission', error);
    return false;
  }
}

export function openSystemSettings(): Promise<void> {
  return Linking.openSettings();
}

export type ExactAlarmState = 'granted' | 'denied' | 'unsupported';

export async function getExactAlarmState(): Promise<ExactAlarmState> {
  if (Platform.OS !== 'android') return 'unsupported';
  try {
    return (await Notifications.getExactAlarmPermissionsAsync()).granted ? 'granted' : 'denied';
  } catch {
    return 'unsupported';
  }
}

export async function requestExactAlarm(): Promise<ExactAlarmState> {
  try {
    return (await Notifications.requestExactAlarmPermissionsAsync()).granted ? 'granted' : 'denied';
  } catch (error) {
    console.warn('[notificationService] requestExactAlarm', error);
    throw new AppError('Este ambiente não permite alarmes exatos. No APK do app essa opção funciona.');
  }
}

let running: Promise<number> | null = null;
let pending = false;

async function doSync(db: SQLiteDatabase): Promise<number> {
  await configureNotifications();
  await Notifications.cancelAllScheduledNotificationsAsync();
  if ((await getReminderPermission()).state !== 'granted') return 0;

  const plan = await loadReminderPlan(db, new Date());
  for (const r of plan) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: r.title,
        body: r.body,
        data: { activityId: r.activityId },
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: r.fireAt,
        channelId: REMINDER_CHANNEL_ID,
        delivery: 'alarmClock',
      },
    });
  }
  return plan.length;
}

export function syncReminders(db: SQLiteDatabase): Promise<number> {
  if (running) {
    pending = true;
    return running;
  }
  running = (async () => {
    let count = 0;
    try {
      do {
        pending = false;
        count = await doSync(db);
      } while (pending);
      return count;
    } catch (error) {
      console.error('[notificationService] syncReminders', error);
      return count;
    } finally {
      running = null;
    }
  })();
  return running;
}

export async function countScheduledReminders(): Promise<number> {
  try {
    return (await Notifications.getAllScheduledNotificationsAsync()).length;
  } catch {
    return 0;
  }
}
