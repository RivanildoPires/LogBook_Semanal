import { View } from 'react-native';
import { FIELD_NAME_MAX_LENGTH, FIELD_UNIT_MAX_LENGTH } from '@/constants/activity';
import { spacing } from '@/constants/theme';
import { emptyCustomFieldRow, type CustomFieldFormRow } from '@/services/activityService';
import { sanitizeDecimalInput } from '@/utils/number';
import { RemoveRowButton, RowCard, RowInput, RowLine, hasRowError, rowErrors } from './DynamicRow';
import { LinkButton } from './ui/Button';

interface Props {
  rows: CustomFieldFormRow[];
  onChange: (rows: CustomFieldFormRow[]) => void;
  errors: Record<string, string>;
}

export function CustomFields({ rows, onChange, errors }: Props) {
  const update = (key: string, patch: Partial<CustomFieldFormRow>) =>
    onChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  return (
    <View style={{ gap: spacing.sm }}>
      {rows.map((row, i) => {
        const p = `customFields.${i}`;
        const name = row.name.trim() || `campo ${i + 1}`;
        return (
          <RowCard key={row.key} errors={rowErrors(errors, p)}>
            <RowLine>
              <RowInput
                flex={2}
                value={row.name}
                onChangeText={(t) => update(row.key, { name: t })}
                placeholder="Campo (ex.: distância)"
                accessibilityLabel={`Nome do campo ${i + 1}`}
                invalid={hasRowError(errors, `${p}.name`)}
                maxLength={FIELD_NAME_MAX_LENGTH}
                autoCapitalize="sentences"
              />
              <RowInput
                value={row.unit}
                onChangeText={(t) => update(row.key, { unit: t })}
                placeholder="Unid."
                accessibilityLabel={`Unidade de ${name}`}
                invalid={hasRowError(errors, `${p}.unit`)}
                maxLength={FIELD_UNIT_MAX_LENGTH}
                autoCapitalize="none"
              />
              <RemoveRowButton
                label={`Remover ${name}`}
                onPress={() => onChange(rows.filter((r) => r.key !== row.key))}
              />
            </RowLine>
            <RowLine>
              <RowInput
                caption="Planejado"
                value={row.plannedValue}
                onChangeText={(t) => update(row.key, { plannedValue: sanitizeDecimalInput(t) })}
                keyboardType="decimal-pad"
                placeholder="Número"
                maxLength={10}
                accessibilityLabel={`${name}: valor planejado`}
                invalid={hasRowError(errors, `${p}.plannedValue`)}
              />
              <RowInput
                caption="Realizado"
                value={row.actualValue}
                onChangeText={(t) => update(row.key, { actualValue: sanitizeDecimalInput(t) })}
                keyboardType="decimal-pad"
                placeholder="Número"
                maxLength={10}
                accessibilityLabel={`${name}: valor realizado`}
                invalid={hasRowError(errors, `${p}.actualValue`)}
              />
            </RowLine>
          </RowCard>
        );
      })}
      <LinkButton label="+ Adicionar campo" onPress={() => onChange([...rows, emptyCustomFieldRow()])} />
    </View>
  );
}
