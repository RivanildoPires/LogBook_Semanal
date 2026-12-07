import { router } from 'expo-router';
import { ChevronRight, History, SlidersHorizontal } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, SectionList, Text, View } from 'react-native';
import { HistoryCard } from '@/components/HistoryCard';
import { ActivityTypeSelect, PeriodFilter } from '@/components/PeriodFilter';
import { ChipGroup } from '@/components/ui/ChipGroup';
import { EmptyState } from '@/components/ui/EmptyState';
import { ACTIVITY_STATUSES, STATUS_LABELS } from '@/constants/activity';
import { font, radius, spacing } from '@/constants/theme';
import { useHistory } from '@/hooks/useHistory';
import { useActivityNames, usePeriodFilter } from '@/hooks/usePeriodFilter';
import type { Activity, ActivityStatus, ISODate } from '@/types/activity';
import type { HistoryFilters } from '@/types/history';
import { formatWeekRange, startOfWeek, weekLabel } from '@/utils/date';
import { makeStyles, useTheme } from '@/theme';

const STATUS_CHIPS = [
  { value: 'all' as const, label: 'Todos' },
  ...ACTIVITY_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] })),
];
type StatusChip = (typeof STATUS_CHIPS)[number]['value'];
const NOTES_CHIP = [{ value: 'notes' as const, label: 'Com dificuldades ou observações' }];

interface WeekSection {
  weekStart: ISODate;
  data: Activity[];
}

const openRecord = (a: Activity) => router.push({ pathname: '/registro/[id]', params: { id: String(a.id) } });
const openWeek = (weekStart: ISODate) => router.push({ pathname: '/semanas/[inicio]', params: { inicio: weekStart } });

export default function HistoryScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const period = usePeriodFilter('all');
  const names = useActivityNames();
  const [statuses, setStatuses] = useState<ActivityStatus[]>([]);
  const [name, setName] = useState<string | null>(null);
  const [onlyWithNotes, setOnlyWithNotes] = useState(false);
  const [showFilters, setShowFilters] = useState(true);

  const rangeInvalid = !!period.range.from && period.range.from > period.range.to;
  const filters = useMemo<HistoryFilters>(
    () => ({
      from: rangeInvalid ? null : period.range.from,
      to: period.range.to,
      statuses,
      name,
      onlyWithNotes,
    }),
    [period.range, rangeInvalid, statuses, name, onlyWithNotes],
  );
  const { items, loading, error, done, loadMore } = useHistory(filters);

  const sections = useMemo<WeekSection[]>(() => {
    const out: WeekSection[] = [];
    for (const a of items) {
      const weekStart = startOfWeek(a.date);
      const last = out[out.length - 1];
      if (last?.weekStart === weekStart) last.data.push(a);
      else out.push({ weekStart, data: [a] });
    }
    return out;
  }, [items]);

  const toggleStatus = useCallback((v: StatusChip) => {
    if (v === 'all') setStatuses([]);
    else setStatuses((cur) => (cur.includes(v) ? cur.filter((s) => s !== v) : [...cur, v]));
  }, []);

  const activeFilterCount = statuses.length + (name ? 1 : 0) + (onlyWithNotes ? 1 : 0);

  return (
    <View style={styles.screen}>
      <SectionList
        sections={sections}
        keyExtractor={(a) => String(a.id)}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.list}
        onEndReached={loadMore}
        onEndReachedThreshold={0.4}
        ListHeaderComponent={
          <View style={styles.filters}>
            <Pressable
              onPress={() => setShowFilters((v) => !v)}
              accessibilityRole="button"
              accessibilityState={{ expanded: showFilters }}
              style={styles.filterToggle}
            >
              <SlidersHorizontal size={16} color={colors.textMuted} />
              <Text style={styles.filterToggleText}>
                {showFilters ? 'Ocultar filtros' : 'Filtros'}
                {activeFilterCount ? ` (${activeFilterCount} ativos)` : ''}
              </Text>
            </Pressable>
            {showFilters && (
              <>
                <PeriodFilter period={period} />
                <ChipGroup
                  chips={STATUS_CHIPS}
                  isSelected={(v) => (v === 'all' ? statuses.length === 0 : statuses.includes(v))}
                  onPress={toggleStatus}
                  accessibilityLabel="Status"
                />
                <ChipGroup
                  chips={NOTES_CHIP}
                  isSelected={() => onlyWithNotes}
                  onPress={() => setOnlyWithNotes((v) => !v)}
                  accessibilityLabel="Somente com anotações"
                />
                <ActivityTypeSelect names={names} value={name} onChange={setName} />
              </>
            )}
            {error ? <Text style={styles.error}>{error}</Text> : null}
          </View>
        }
        renderSectionHeader={({ section }) => (
          <Pressable
            onPress={() => openWeek(section.weekStart)}
            accessibilityRole="button"
            accessibilityLabel={`Resumo da ${weekLabel(section.weekStart)}`}
            style={styles.weekHeader}
          >
            <Text style={styles.weekTitle}>
              {weekLabel(section.weekStart)}
              <Text style={styles.weekRange}>  {formatWeekRange(section.weekStart)}</Text>
            </Text>
            <View style={styles.weekLink}>
              <Text style={styles.weekLinkText}>Resumo</Text>
              <ChevronRight size={14} color={colors.accent} />
            </View>
          </Pressable>
        )}
        renderItem={({ item }) => (
          <View style={styles.item}>
            <HistoryCard activity={item} onPress={openRecord} />
          </View>
        )}
        ListEmptyComponent={
          loading ? undefined : (
            <EmptyState
              icon={History}
              title="Nenhum registro encontrado"
              description={activeFilterCount || period.preset !== 'all' ? 'Ajuste os filtros para ver mais registros.' : 'As atividades cadastradas aparecem aqui.'}
            />
          )
        }
        ListFooterComponent={
          loading && items.length > 0 && !done ? <ActivityIndicator color={colors.accent} style={styles.footer} /> : undefined
        }
      />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  list: { padding: spacing.lg, paddingBottom: spacing.xxl, flexGrow: 1 },
  filters: { gap: spacing.md, marginBottom: spacing.sm },
  filterToggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, alignSelf: 'flex-start' },
  filterToggleText: { color: colors.textMuted, fontSize: font.sm },
  error: { color: colors.danger, fontSize: font.sm },
  weekHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
    gap: spacing.md,
  },
  weekTitle: { color: colors.text, fontSize: font.md, fontWeight: '700', flexShrink: 1 },
  weekRange: { color: colors.textFaint, fontWeight: '400', fontSize: font.sm },
  weekLink: { flexDirection: 'row', alignItems: 'center', gap: 2, borderRadius: radius.pill },
  weekLinkText: { color: colors.accent, fontSize: font.sm, fontWeight: '600' },
  item: { marginBottom: spacing.sm },
  footer: { marginVertical: spacing.lg },
}));
