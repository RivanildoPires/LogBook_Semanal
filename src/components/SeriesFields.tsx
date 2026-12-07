import { View } from 'react-native';
import { spacing } from '@/constants/theme';
import { emptySeriesRow, type SeriesFormRow } from '@/services/activityService';
import { sanitizeDecimalInput, sanitizeIntegerInput } from '@/utils/number';
import { RemoveRowButton, RowCard, RowInput, RowLine, hasRowError, rowErrors } from './DynamicRow';
import { LinkButton } from './ui/Button';

interface Props {
  rows: SeriesFormRow[];
  onChange: (rows: SeriesFormRow[]) => void;
  errors: Record<string, string>;
}

export function SeriesFields({ rows, onChange, errors }: Props) {
  const update = (key: string, patch: Partial<SeriesFormRow>) =>
    onChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  return (
    <View style={{ gap: spacing.sm }}>
      {rows.map((row, i) => {
        const p = `series.${i}`;
        const name = row.label.trim() || `Série ${i + 1}`;
        return (
          <RowCard key={row.key} errors={rowErrors(errors, p)}>
            <RowLine>
              <RowInput
                value={row.label}
                onChangeText={(t) => update(row.key, { label: t })}
                placeholder={`Série ${i + 1}`}
                accessibilityLabel={`Identificação da série ${i + 1}`}
                invalid={hasRowError(errors, `${p}.label`)}
                maxLength={40}
              />
              <RemoveRowButton
                label={`Remover ${name}`}
                onPress={() => onChange(rows.filter((r) => r.key !== row.key))}
              />
            </RowLine>
            <RowLine>
              <RowInput
                caption="Reps planejadas"
                value={row.plannedReps}
                onChangeText={(t) => update(row.key, { plannedReps: sanitizeIntegerInput(t) })}
                keyboardType="number-pad"
                placeholder="Reps"
                maxLength={4}
                accessibilityLabel={`${name}: repetições planejadas`}
                invalid={hasRowError(errors, `${p}.plannedReps`)}
              />
              <RowInput
                caption="Reps feitas"
                value={row.reps}
                onChangeText={(t) => update(row.key, { reps: sanitizeIntegerInput(t) })}
                keyboardType="number-pad"
                placeholder="Reps"
                maxLength={4}
                accessibilityLabel={`${name}: repetições realizadas`}
                invalid={hasRowError(errors, `${p}.reps`)}
              />
              <RowInput
                caption="Carga (kg)"
                value={row.load}
                onChangeText={(t) => update(row.key, { load: sanitizeDecimalInput(t) })}
                keyboardType="decimal-pad"
                placeholder="Número"
                maxLength={7}
                accessibilityLabel={`${name}: carga em kg`}
                invalid={hasRowError(errors, `${p}.load`)}
              />
            </RowLine>
          </RowCard>
        );
      })}
      <LinkButton label="+ Adicionar série" onPress={() => onChange([...rows, emptySeriesRow()])} />
    </View>
  );
}
