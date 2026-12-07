import { Text, View } from 'react-native';
import { font, spacing } from '@/constants/theme';
import { buildComparison } from '@/services/statisticsService';
import type { ActivityDetails } from '@/types/activity';
import { makeStyles } from '@/theme';

export function ComparisonTable({ activity }: { activity: ActivityDetails }) {
  const styles = useStyles();
  const lines = buildComparison(activity);
  if (!lines.length) return <Text style={styles.missing}>Sem valores planejados ou registrados.</Text>;
  return (
    <View style={styles.table}>
      <View style={styles.row}>
        <Text style={[styles.label, styles.head]} />
        <Text style={[styles.cell, styles.head]}>Planejado</Text>
        <Text style={[styles.cell, styles.head]}>Realizado</Text>
      </View>
      {lines.map((l, i) => (
        <View key={`${l.label}-${i}`} style={styles.row}>
          <Text style={styles.label} numberOfLines={1}>
            {l.label}
          </Text>
          <Text style={styles.cell}>{l.planned ?? '—'}</Text>
          <Text style={[styles.cell, l.done ? styles.done : styles.missing]}>{l.done ?? '—'}</Text>
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  table: { gap: 6 },
  row: { flexDirection: 'row', gap: spacing.sm },
  label: { flex: 1.3, color: colors.textMuted, fontSize: font.sm },
  cell: { flex: 1, color: colors.text, fontSize: font.sm },
  head: { color: colors.textFaint, fontSize: font.xs },
  done: { color: colors.text, fontWeight: '600' },
  missing: { color: colors.textFaint, fontSize: font.sm },
}));
