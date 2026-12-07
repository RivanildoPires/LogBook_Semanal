import { router } from 'expo-router';
import { CalendarRange, ChevronRight } from 'lucide-react-native';
import { memo } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { StatusProgressBar } from '@/components/StatusProgressBar';
import { EmptyState } from '@/components/ui/EmptyState';
import { font, radius, spacing } from '@/constants/theme';
import { useWeekOverviews } from '@/hooks/useWeekActivities';
import type { WeekOverview } from '@/types/activity';
import { formatMinutes, formatWeekRange, startOfWeek, today, weekLabel } from '@/utils/date';
import { makeStyles, useTheme } from '@/theme';

export default function WeeksScreen() {
  const styles = useStyles();
  const { weeks, loading, error } = useWeekOverviews();
  const current = startOfWeek(today());

  return (
    <View style={styles.screen}>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <FlatList
        data={weeks}
        keyExtractor={(w) => w.startDate}
        renderItem={({ item }) => <WeekRow week={item} isCurrent={item.startDate === current} />}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        ListEmptyComponent={loading ? undefined : <EmptyState icon={CalendarRange} title="Nenhuma semana registrada" />}
      />
    </View>
  );
}

const WeekRow = memo(function WeekRow({ week: w, isCurrent }: { week: WeekOverview; isCurrent: boolean }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const evaluated = w.completed + w.partial + w.missed;
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/semanas/[inicio]', params: { inicio: w.startDate } })}
      accessibilityRole="button"
      accessibilityLabel={`${weekLabel(w.startDate)}, ${formatWeekRange(w.startDate)}`}
      style={({ pressed }) => [styles.card, pressed && { backgroundColor: colors.surfaceElevated }]}
    >
      <View style={styles.top}>
        <View style={{ flex: 1 }}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>{weekLabel(w.startDate)}</Text>
            {isCurrent && <Text style={styles.tag}>Atual</Text>}
          </View>
          <Text style={styles.range}>{formatWeekRange(w.startDate)}</Text>
        </View>
        <ChevronRight size={18} color={colors.textFaint} />
      </View>
      <StatusProgressBar completed={w.completed} partial={w.partial} missed={w.missed} total={w.total} height={6} />
      <Text style={styles.meta}>
        {w.total === 0
          ? 'Nenhuma atividade planejada'
          : `${w.completed} de ${w.total} concluídas · ${evaluated} registradas · ${formatMinutes(w.doneMinutes)} realizados`}
      </Text>
    </Pressable>
  );
});

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  error: { color: colors.danger, padding: spacing.lg },
  list: { padding: spacing.lg, flexGrow: 1 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  top: { flexDirection: 'row', alignItems: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { color: colors.text, fontSize: font.lg, fontWeight: '700' },
  tag: {
    color: colors.accent,
    backgroundColor: colors.accentMuted,
    fontSize: font.xs,
    fontWeight: '600',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  range: { color: colors.textMuted, fontSize: font.sm },
  meta: { color: colors.textMuted, fontSize: font.xs },
}));
