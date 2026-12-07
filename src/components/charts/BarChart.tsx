import { Pressable, StyleSheet, Text, View } from 'react-native';
import { font, spacing } from '@/constants/theme';
import { makeStyles } from '@/theme';

export interface BarSegment {
  value: number;
  color: string;
}

export interface BarDatum {
  key: string;
  label: string;
  segments: BarSegment[];
}

interface Props {
  data: BarDatum[];
  selectedKey: string | null;
  onSelect: (key: string | null) => void;
  height?: number;
  formatValue?: (v: number) => string;
  accessibilityLabel: string;
}

const GAP = 2;
const RADIUS = 4;

export function BarChart({ data, selectedKey, onSelect, height = 140, formatValue = String, accessibilityLabel }: Props) {
  const styles = useStyles();
  const totals = data.map((d) => d.segments.reduce((s, x) => s + x.value, 0));
  const max = Math.max(1, ...totals);
  const labelEvery = data.length > 12 ? Math.ceil(data.length / 8) : 1;

  return (
    <View accessibilityLabel={accessibilityLabel}>
      <View style={styles.gridRow}>
        <Text style={styles.gridLabel}>{formatValue(max)}</Text>
        <View style={styles.gridLine} />
      </View>
      <View style={[styles.plot, { height }]}>
        {data.map((d, i) => {
          const selected = d.key === selectedKey;
          const dim = selectedKey != null && !selected;
          const visible = d.segments.filter((s) => s.value > 0);
          return (
            <Pressable
              key={d.key}
              onPress={() => onSelect(selected ? null : d.key)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${d.label}: ${formatValue(totals[i])}`}
              hitSlop={{ top: 8, bottom: 8 }}
              style={styles.slot}
            >
              <View style={[styles.stack, { opacity: dim ? 0.35 : 1 }]}>
                {visible.map((s, j) => {
                  const isTop = j === visible.length - 1;
                  const h = (s.value / max) * height;
                  return (
                    <View
                      key={j}
                      style={{
                        height: Math.max(2, h - (isTop ? 0 : GAP)),
                        marginTop: isTop ? 0 : GAP,
                        backgroundColor: s.color,
                        borderTopLeftRadius: isTop ? RADIUS : 0,
                        borderTopRightRadius: isTop ? RADIUS : 0,
                      }}
                    />
                  );
                })}
              </View>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.baseline} />
      <View style={styles.labels}>
        {data.map((d, i) => (
          <Text
            key={d.key}
            style={[styles.axisLabel, d.key === selectedKey && styles.axisLabelSelected]}
            numberOfLines={1}
          >
            {i % labelEvery === 0 || d.key === selectedKey ? d.label : ''}
          </Text>
        ))}
      </View>
    </View>
  );
}

export function Legend({ items }: { items: { color: string; label: string }[] }) {
  const styles = useStyles();
  return (
    <View style={styles.legend}>
      {items.map((it) => (
        <View key={it.label} style={styles.legendItem}>
          <View style={[styles.legendSwatch, { backgroundColor: it.color }]} />
          <Text style={styles.legendText}>{it.label}</Text>
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  gridRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  gridLabel: { color: colors.textFaint, fontSize: 10 },
  gridLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  plot: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  slot: { flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  stack: { width: '72%', maxWidth: 22, flexDirection: 'column-reverse' },
  baseline: { height: 1, backgroundColor: colors.borderStrong },
  labels: { flexDirection: 'row', gap: 4, marginTop: 4 },
  axisLabel: { flex: 1, color: colors.textFaint, fontSize: 10, textAlign: 'center' },
  axisLabelSelected: { color: colors.text, fontWeight: '600' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.lg, rowGap: spacing.xs },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendSwatch: { width: 10, height: 10, borderRadius: 2 },
  legendText: { color: colors.textMuted, fontSize: font.xs },
}));
