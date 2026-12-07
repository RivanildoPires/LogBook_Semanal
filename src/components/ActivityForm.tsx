import { Save, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EXECUTED_STATUSES, NAME_MAX_LENGTH } from '@/constants/activity';
import { spacing } from '@/constants/theme';
import {
  fillActualFromPlanned,
  parseActivityForm,
  type ActivityFormValues,
} from '@/services/activityService';
import type { ActivityInput } from '@/types/activity';
import { ValidationError } from '@/types/errors';
import { sanitizeIntegerInput } from '@/utils/number';
import { CustomFields } from './CustomFields';
import { RatingSelector } from './RatingSelector';
import { SeriesFields } from './SeriesFields';
import { StatusSelector } from './StatusSelector';
import { Button, LinkButton } from './ui/Button';
import { DateField } from './ui/DateField';
import { FormField, FormRow } from './ui/FormField';
import { KeyboardAwareScroll } from './ui/KeyboardAwareScroll';
import { Select } from './ui/Select';
import { TimeField } from './ui/TimeField';
import { REMINDER_CHOICES } from '@/utils/time';
import { SectionCard } from './ui/SectionCard';
import { TextField } from './ui/TextField';

interface Props {
  initialValues: ActivityFormValues;
  submitLabel: string;
  onSubmit: (input: ActivityInput) => Promise<void>;
  onDelete?: () => void;
}

const hasPlannedValues = (v: ActivityFormValues) =>
  !!v.plannedDuration.trim() ||
  v.plannedIntensity != null ||
  v.series.some((s) => s.plannedReps.trim()) ||
  v.customFields.some((f) => f.plannedValue.trim());

export function ActivityForm({ initialValues, submitLabel, onSubmit, onDelete }: Props) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const insets = useSafeAreaInsets();

  const set = <K extends keyof ActivityFormValues>(key: K, value: ActivityFormValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((prev) => {
      const next = Object.fromEntries(
        Object.entries(prev).filter(([k]) => k !== key && !k.startsWith(`${key}.`)),
      );
      return Object.keys(next).length === Object.keys(prev).length ? prev : next;
    });
  };

  const handleSubmit = async () => {
    let input: ActivityInput;
    try {
      input = parseActivityForm(values);
    } catch (e) {
      if (e instanceof ValidationError) {
        setErrors(e.fieldErrors);
        return;
      }
      throw e;
    }
    setSubmitting(true);
    try {
      await onSubmit(input);
    } finally {
      setSubmitting(false);
    }
  };

  const executed = EXECUTED_STATUSES.includes(values.status);

  return (
    <KeyboardAwareScroll contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}>
        <SectionCard>
          <FormField label="Atividade" error={errors.name} style={styles.noFlex}>
            <TextField
              value={values.name}
              onChangeText={(t) => set('name', t)}
              placeholder="Ex.: Treino A, corrida, yoga"
              maxLength={NAME_MAX_LENGTH}
              invalid={!!errors.name}
              autoCapitalize="sentences"
              returnKeyType="done"
            />
          </FormField>
          <FormRow>
            <FormField label="Dia" error={errors.date}>
              <DateField value={values.date} onChange={(d) => set('date', d)} invalid={!!errors.date} />
            </FormField>
            <FormField label="Status" error={errors.status}>
              <StatusSelector value={values.status} onChange={(s) => set('status', s)} />
            </FormField>
          </FormRow>
          <FormRow>
            <FormField label="Horário" error={errors.scheduledTime}>
              <TimeField
                value={values.scheduledTime}
                invalid={!!errors.scheduledTime}
                onChange={(t) => {
                  if (t && !values.scheduledTime && values.reminderMinutes == null) set('reminderMinutes', 0);
                  if (!t) set('reminderMinutes', null);
                  set('scheduledTime', t);
                }}
              />
            </FormField>
            <FormField label="Lembrete" error={errors.reminderMinutes}>
              <Select
                value={values.reminderMinutes}
                options={REMINDER_CHOICES}
                onChange={(m) => set('reminderMinutes', m)}
                accessibilityLabel="Lembrete"
                invalid={!!errors.reminderMinutes}
              />
            </FormField>
          </FormRow>
        </SectionCard>

        <SectionCard title="Planejamento">
          <FormRow>
            <FormField label="Duração (min)" error={errors.plannedDuration}>
              <TextField
                value={values.plannedDuration}
                onChangeText={(t) => set('plannedDuration', sanitizeIntegerInput(t))}
                keyboardType="number-pad"
                maxLength={4}
                invalid={!!errors.plannedDuration}
                accessibilityLabel="Duração planejada em minutos"
              />
            </FormField>
            <FormField label="Intensidade (1–5)" error={errors.plannedIntensity}>
              <RatingSelector
                label="Intensidade planejada"
                value={values.plannedIntensity}
                onChange={(v) => set('plannedIntensity', v)}
              />
            </FormField>
          </FormRow>
        </SectionCard>

        <SectionCard
          title="Execução"
          hint={
            executed
              ? undefined
              : 'Registre o que foi realizado. Esses valores entram no resumo quando o status for Concluída ou Parcial.'
          }
          action={
            hasPlannedValues(values) ? (
              <LinkButton label="Usar planejado" onPress={() => setValues(fillActualFromPlanned)} />
            ) : undefined
          }
        >
          <FormRow>
            <FormField label="Duração (min)" error={errors.duration}>
              <TextField
                value={values.duration}
                onChangeText={(t) => set('duration', sanitizeIntegerInput(t))}
                keyboardType="number-pad"
                maxLength={4}
                invalid={!!errors.duration}
                accessibilityLabel="Duração realizada em minutos"
              />
            </FormField>
            <FormField label="Intensidade (1–5)" error={errors.intensity}>
              <RatingSelector
                label="Intensidade realizada"
                value={values.intensity}
                onChange={(v) => set('intensity', v)}
              />
            </FormField>
          </FormRow>
          <FormRow>
            <FormField label="Desempenho (1–5)" error={errors.performance}>
              <RatingSelector label="Desempenho" value={values.performance} onChange={(v) => set('performance', v)} />
            </FormField>
            <View style={styles.flex} />
          </FormRow>
        </SectionCard>

        <SectionCard title="Séries (repetições e carga)">
          <SeriesFields rows={values.series} onChange={(rows) => set('series', rows)} errors={errors} />
        </SectionCard>

        <SectionCard title="Campos extras" hint="Distância, velocidade, elevação ou qualquer outra métrica numérica.">
          <CustomFields rows={values.customFields} onChange={(rows) => set('customFields', rows)} errors={errors} />
        </SectionCard>

        <SectionCard>
          <FormField label="Dificuldades" error={errors.difficulties} style={styles.noFlex}>
            <TextField
              value={values.difficulties}
              onChangeText={(t) => set('difficulties', t)}
              multiline
              invalid={!!errors.difficulties}
              accessibilityLabel="Dificuldades"
            />
          </FormField>
          <FormField label="Observações" error={errors.observations} style={styles.noFlex}>
            <TextField
              value={values.observations}
              onChangeText={(t) => set('observations', t)}
              multiline
              invalid={!!errors.observations}
              accessibilityLabel="Observações"
            />
          </FormField>
        </SectionCard>

        <Button label={submitLabel} icon={Save} onPress={handleSubmit} loading={submitting} />
        {onDelete && (
          <Button label="Excluir atividade" icon={Trash2} variant="danger" onPress={onDelete} disabled={submitting} />
        )}
    </KeyboardAwareScroll>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  noFlex: { flex: 0 },
  content: { padding: spacing.lg, gap: spacing.md },
});
