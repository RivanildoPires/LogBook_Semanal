import { Text, View } from 'react-native';
import { font, spacing } from '@/constants/theme';
import { makeStyles, useTheme } from '@/theme';

interface Row {
  label: string;
  value: number;
  display: string;
}

export function HorizontalBars({ rows, max, color }: { rows: Row[]; max?: number; color?: string }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const fill = color ?? colors.accent;
  const top = Math.max(1, max ?? Math.max(0, ...rows.map((r) => r.value)));
  return (
    <View style={styles.list}>
      {rows.map((r) => (
        <View key={r.label} style={styles.row} accessibilityLabel={`${r.label}: ${r.display}`}>
          <Text style={styles.label} numberOfLines={1}>
            {r.label}
          </Text>
          <View style={styles.track}>
            {r.value > 0 && <View style={[styles.bar, { width: `${(r.value / top) * 100}%`, backgroundColor: fill }]} />}
          </View>
          <Text style={styles.value}>{r.display}</Text>
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  list: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  label: { width: 64, color: colors.textMuted, fontSize: font.sm },
  track: { flex: 1, height: 10, justifyContent: 'center' },
  bar: { height: 8, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  value: { minWidth: 64, textAlign: 'right', color: colors.text, fontSize: font.sm },
}));
