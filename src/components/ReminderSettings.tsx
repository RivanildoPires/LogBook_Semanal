import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { AlarmClock, BellRing, CircleAlert, CircleCheck } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { font, spacing } from '@/constants/theme';
import {
  ensureReminderPermission,
  getExactAlarmState,
  getReminderPermission,
  openSystemSettings,
  requestExactAlarm,
  syncReminders,
  type ExactAlarmState,
  type ReminderPermission,
} from '@/services/notificationService';
import { makeStyles, useTheme } from '@/theme';
import { getErrorMessage } from '@/types/errors';
import { Button } from './ui/Button';
import { useToast } from './ui/Toast';

interface Status {
  permission: ReminderPermission;
  exact: ExactAlarmState;
  scheduled: number;
}

export function ReminderSettings() {
  const styles = useStyles();
  const { colors } = useTheme();
  const db = useSQLiteContext();
  const toast = useToast();
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const [permission, exact, scheduled] = await Promise.all([
      getReminderPermission(),
      getExactAlarmState(),
      syncReminders(db),
    ]);
    setStatus({ permission, exact, scheduled });
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      refresh().catch((e) => toast.error(getErrorMessage(e)));
    }, [refresh, toast]),
  );

  const run = async (op: () => Promise<void>) => {
    setBusy(true);
    try {
      await op();
      await refresh();
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!status) return <Text style={styles.muted}>Verificando notificações…</Text>;

  const granted = status.permission.state === 'granted';
  const StateIcon = granted ? CircleCheck : CircleAlert;

  return (
    <View style={styles.box}>
      <View style={styles.row}>
        <StateIcon size={16} color={granted ? colors.success : colors.warning} />
        <Text style={styles.text}>
          {granted
            ? 'Notificações permitidas'
            : status.permission.state === 'undetermined'
              ? 'Notificações ainda não permitidas'
              : 'Notificações bloqueadas'}
        </Text>
      </View>
      {granted ? (
        <Text style={styles.muted}>
          {status.scheduled === 0
            ? 'Nenhum lembrete agendado. Defina um horário e um lembrete ao planejar uma atividade.'
            : `${status.scheduled} ${status.scheduled === 1 ? 'lembrete agendado' : 'lembretes agendados'}.`}
        </Text>
      ) : status.permission.canAskAgain ? (
        <Button
          label="Permitir notificações"
          icon={BellRing}
          onPress={() => run(async () => void (await ensureReminderPermission()))}
          loading={busy}
        />
      ) : (
        <>
          <Text style={styles.muted}>Ative as notificações do Logbook nas configurações do celular.</Text>
          <Button label="Abrir configurações" variant="secondary" onPress={() => run(openSystemSettings)} disabled={busy} />
        </>
      )}

      {status.exact === 'denied' && (
        <>
          <View style={styles.row}>
            <AlarmClock size={16} color={colors.warning} />
            <Text style={styles.text}>Horário aproximado</Text>
          </View>
          <Text style={styles.muted}>
            Sem a permissão de alarmes exatos, o Android pode atrasar os lembretes em alguns minutos.
          </Text>
          <Button
            label="Permitir horário exato"
            variant="secondary"
            onPress={() => run(async () => void (await requestExactAlarm()))}
            disabled={busy}
          />
        </>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  box: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  text: { color: colors.text, fontSize: font.md, fontWeight: '600' },
  muted: { color: colors.textMuted, fontSize: font.sm, lineHeight: 19 },
}));
