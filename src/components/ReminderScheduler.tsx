import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { onDataChanged } from '@/services/dataEvents';
import { syncReminders } from '@/services/notificationService';

const DEBOUNCE_MS = 400;

export function ReminderScheduler() {
  const db = useSQLiteContext();
  const lastResponse = Notifications.useLastNotificationResponse();

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void syncReminders(db), DEBOUNCE_MS);
    };

    void syncReminders(db);
    const offData = onDataChanged(schedule);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') schedule();
    });
    return () => {
      if (timer) clearTimeout(timer);
      offData();
      appState.remove();
    };
  }, [db]);

  useEffect(() => {
    if (!lastResponse || lastResponse.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const id = Number(lastResponse.notification.request.content.data?.activityId);
    void Notifications.clearLastNotificationResponseAsync();
    if (Number.isInteger(id) && id > 0) {
      router.push({ pathname: '/registro/[id]', params: { id: String(id) } });
    }
  }, [lastResponse]);

  return null;
}
