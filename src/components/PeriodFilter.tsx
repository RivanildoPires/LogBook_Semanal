import { Text, View } from 'react-native';
import { font, spacing } from '@/constants/theme';
import type { PeriodFilterState } from '@/hooks/usePeriodFilter';
import type { ActivityNameCount, PeriodPreset } from '@/types/history';
import { PERIOD_LABELS } from '@/utils/period';
import { ChipGroup } from './ui/ChipGroup';
import { DateField } from './ui/DateField';
import { FormField, FormRow } from './ui/FormField';
import { Select, type SelectOption } from './ui/Select';
import { makeStyles } from '@/theme';

const PRESETS = (Object.keys(PERIOD_LABELS) as PeriodPreset[]).map((value) => ({
  value,
  label: PERIOD_LABELS[value],
}));

export function PeriodFilter({ period }: { period: PeriodFilterState }) {
  const styles = useStyles();
  const invalid = period.preset === 'custom' && period.customFrom > period.customTo;
  return (
    <View style={styles.block}>
      <ChipGroup
        chips={PRESETS}
        isSelected={(v) => v === period.preset}
        onPress={period.setPreset}
        accessibilityLabel="Período"
      />
      {period.preset === 'custom' && (
        <FormRow>
          <FormField label="De" error={invalid ? 'Data inicial após a final.' : undefined}>
            <DateField value={period.customFrom} onChange={period.setCustomFrom} invalid={invalid} />
          </FormField>
          <FormField label="Até">
            <DateField value={period.customTo} onChange={period.setCustomTo} invalid={invalid} />
          </FormField>
        </FormRow>
      )}
    </View>
  );
}

export function ActivityTypeSelect({
  names,
  value,
  onChange,
}: {
  names: ActivityNameCount[];
  value: string | null;
  onChange: (name: string | null) => void;
}) {
  const styles = useStyles();
  const options: SelectOption<string | null>[] = [
    { value: null, label: 'Todas as atividades' },
    ...names.map((n) => ({ value: n.name, label: `${n.name} (${n.count})` })),
  ];
  const current = value && names.some((n) => n.name === value) ? value : null;
  return (
    <View style={styles.block}>
      <Text style={styles.label}>Tipo de atividade</Text>
      <Select value={current} options={options} onChange={onChange} accessibilityLabel="Tipo de atividade" />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  block: { gap: spacing.sm },
  label: { color: colors.textMuted, fontSize: font.sm },
}));
