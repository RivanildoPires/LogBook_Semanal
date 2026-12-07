import { ChevronRight } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import { font, radius, spacing } from '@/constants/theme';
import type { WeekSummary } from '@/services/statisticsService';
import { formatMinutes } from '@/utils/date';
import { StatusProgressBar } from './StatusProgressBar';
import { makeStyles, useTheme, useStatusMeta } from '@/theme';

interface Props {
  summary: WeekSummary;
  onPress?: () => void;
}

export function WeekSummaryCard({ summary: s, onPress }: Props) {
  const statusMeta = useStatusMeta();
  const styles = useStyles();
  const { colors } = useTheme();
  const rate = s.completionRate == null ? '—' : `${Math.round(s.completionRate * 100)}%`;
  const content = (
    <>
      <View style={styles.top}>
        <View>
          <Text style={styles.rate}>{rate}</Text>
          <Text style={styles.caption}>cumprimento</Text>
        </View>
        <View style={styles.right}>
          <Text style={styles.progress}>
            {s.evaluated} de {s.total} registradas
          </Text>
          <Text style={styles.caption}>
            {formatMinutes(s.doneMinutes)} realizados
            {s.plannedMinutes > 0 ? ` · ${formatMinutes(s.plannedMinutes)} planejados` : ''}
          </Text>
        </View>
      </View>
      <StatusProgressBar completed={s.completed} partial={s.partial} missed={s.missed} total={s.total} />
      <View style={styles.legend}>
        <Legend color={statusMeta.completed.color} label="Concluídas" value={s.completed} />
        <Legend color={statusMeta.partial.color} label="Parciais" value={s.partial} />
        <Legend color={statusMeta.missed.color} label="Não realizadas" value={s.missed} />
        <Legend color={colors.borderStrong} label="Pendentes" value={s.pending} />
      </View>
      {onPress && (
        <View style={styles.more}>
          <Text style={styles.moreText}>Ver resumo da semana</Text>
          <ChevronRight size={16} color={colors.accent} />
        </View>
      )}
    </>
  );

  if (!onPress) return <View style={styles.card}>{content}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Resumo da semana: ${rate} de cumprimento`}
      style={({ pressed }) => [styles.card, pressed && { backgroundColor: colors.surfaceElevated }]}
    >
      {content}
    </Pressable>
  );
}

function Legend({ color, label, value }: { color: string; label: string; value: number }) {
  const styles = useStyles();
  return (
    <View style={styles.legendItem}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={styles.legendText}>
        {value} {label}
      </Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: spacing.md },
  right: { alignItems: 'flex-end', flexShrink: 1 },
  rate: { color: colors.text, fontSize: font.xxl, fontWeight: '700' },
  progress: { color: colors.text, fontSize: font.md, fontWeight: '600' },
  caption: { color: colors.textMuted, fontSize: font.xs, textAlign: 'right' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.lg, rowGap: spacing.xs },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { color: colors.textMuted, fontSize: font.xs },
  more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 2 },
  moreText: { color: colors.accent, fontSize: font.sm, fontWeight: '600' },
}));
