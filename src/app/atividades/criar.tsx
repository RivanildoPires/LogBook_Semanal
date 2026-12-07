import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useMemo } from 'react';
import { ActivityForm } from '@/components/ActivityForm';
import { useSaveActivity } from '@/hooks/useSaveActivity';
import { createActivity, emptyActivityForm } from '@/services/activityService';
import { isValidISODate, today } from '@/utils/date';

export default function CreateActivityScreen() {
  const db = useSQLiteContext();
  const saveActivity = useSaveActivity();
  const { date } = useLocalSearchParams<{ date?: string }>();
  const initialValues = useMemo(
    () => emptyActivityForm(date && isValidISODate(date) ? date : today()),
    [date],
  );

  return (
    <ActivityForm
      initialValues={initialValues}
      submitLabel="Salvar atividade"
      onSubmit={(input) => saveActivity(input, async () => void (await createActivity(db, input)), 'Atividade salva.')}
    />
  );
}
