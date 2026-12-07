import { Trash2 } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import { font, radius, spacing } from '@/constants/theme';
import type { WeeklyTemplate } from '@/types/planning';
import { WEEKDAY_SHORT } from '@/utils/date';
import { Button } from './ui/Button';
import { makeStyles, useTheme } from '@/theme';

interface Props {
  template: WeeklyTemplate;
  onApply: () => void;
  onDelete: () => void;
  disabled?: boolean;
}

export function TemplateCard({ template, onApply, onDelete, disabled }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const days = WEEKDAY_SHORT.map((label, weekday) => ({
    label,
    names: template.activities.filter((a) => a.weekday === weekday).map((a) => a.name),
  })).filter((d) => d.names.length);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.name} numberOfLines={1}>
          {template.name}
        </Text>
        <Pressable
          onPress={onDelete}
          disabled={disabled}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Excluir modelo ${template.name}`}
        >
          <Trash2 size={18} color={colors.textMuted} />
        </Pressable>
      </View>
      <View style={styles.days}>
        {days.map((d) => (
          <View key={d.label} style={styles.dayRow}>
            <Text style={styles.dayLabel}>{d.label}</Text>
            <Text style={styles.dayNames} numberOfLines={2}>
              {d.names.join(' · ')}
            </Text>
          </View>
        ))}
      </View>
      <Button label="Aplicar nesta semana" variant="secondary" onPress={onApply} disabled={disabled} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    backgroundColor: colors.background,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.md,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  name: { color: colors.text, fontSize: font.md, fontWeight: '600', flex: 1 },
  days: { gap: 4 },
  dayRow: { flexDirection: 'row', gap: spacing.sm },
  dayLabel: { color: colors.textFaint, fontSize: font.sm, width: 34 },
  dayNames: { color: colors.textMuted, fontSize: font.sm, flex: 1 },
}));
