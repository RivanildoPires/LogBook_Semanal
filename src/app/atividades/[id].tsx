import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { CircleAlert } from 'lucide-react-native';
import { ActivityIndicator, View } from 'react-native';
import { ActivityForm } from '@/components/ActivityForm';
import { Button } from '@/components/ui/Button';
import { useDialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import { useActivity } from '@/hooks/useActivity';
import { useSaveActivity } from '@/hooks/useSaveActivity';
import { activityToForm, deleteActivity, updateActivity } from '@/services/activityService';
import { STATUS_LABELS } from '@/constants/activity';
import { getErrorMessage } from '@/types/errors';
import { WEEKDAY_LONG, formatDateBR, weekdayIndex } from '@/utils/date';
import { makeStyles, useTheme } from '@/theme';

export default function EditActivityScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const db = useSQLiteContext();
  const toast = useToast();
  const dialog = useDialog();
  const saveActivity = useSaveActivity();
  const { id: rawId } = useLocalSearchParams<{ id: string }>();
  const id = Number(rawId);
  const { activity, loading, error } = useActivity(id);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  if (!activity) {
    return (
      <View style={styles.center}>
        <EmptyState icon={CircleAlert} title={error ?? 'Atividade não encontrada.'}>
          <Button label="Voltar" variant="secondary" onPress={() => router.back()} />
        </EmptyState>
      </View>
    );
  }

  const confirmDelete = async () => {
    const hasReminder = activity.status === 'planned' && activity.scheduledTime && activity.reminderMinutes != null;
    const ok = await dialog.confirm({
      tone: 'danger',
      title: 'Excluir atividade?',
      message: 'O registro e tudo o que foi anotado nele serão removidos do seu logbook.',
      details: [
        { label: 'Atividade', value: activity.name },
        {
          label: 'Data',
          value: `${WEEKDAY_LONG[weekdayIndex(activity.date)]}, ${formatDateBR(activity.date)}`,
        },
        ...(activity.scheduledTime ? [{ label: 'Horário', value: activity.scheduledTime }] : []),
        { label: 'Status', value: STATUS_LABELS[activity.status] },
      ],
      note: `Séries, campos extras e anotações também serão apagados${hasReminder ? ', e o lembrete será cancelado' : ''}. Esta ação não pode ser desfeita.`,
      confirmLabel: 'Excluir',
    });
    if (!ok) return;
    try {
      await deleteActivity(db, activity.id);
      toast.success(`Atividade "${activity.name}" excluída.`);
      router.back();
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
  };

  return (
    <ActivityForm
      key={activity.id}
      initialValues={activityToForm(activity)}
      submitLabel="Salvar alterações"
      onDelete={confirmDelete}
      onSubmit={(input) => saveActivity(input, () => updateActivity(db, activity.id, input), 'Alterações salvas.')}
    />
  );
}

const useStyles = makeStyles((colors) => ({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
}));
