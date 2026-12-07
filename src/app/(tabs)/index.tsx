import { router } from 'expo-router';
import { CalendarRange, CopyPlus, Plus, X, type LucideIcon } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, SectionList, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityCard } from '@/components/ActivityCard';
import { WeekCalendar } from '@/components/WeekCalendar';
import { WeekNavigator } from '@/components/WeekNavigator';
import { WeekSummaryCard } from '@/components/WeekSummaryCard';
import { font, radius, spacing } from '@/constants/theme';
import { useWeekActivities } from '@/hooks/useWeekActivities';
import type { Activity, ISODate } from '@/types/activity';
import { WEEKDAY_LONG, formatDayMonth, startOfWeek, today, weekDays, weekdayIndex } from '@/utils/date';
import { makeStyles, useTheme } from '@/theme';

interface DaySection {
  date: ISODate;
  index: number;
  data: Activity[];
}

const openActivity = (a: Activity) =>
  router.push({ pathname: '/atividades/[id]', params: { id: String(a.id) } });

const createOn = (date: ISODate) => router.push({ pathname: '/atividades/criar', params: { date } });

function HeaderButton({ icon: Icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.iconButton, pressed && { backgroundColor: colors.surfaceElevated }]}
    >
      <Icon size={20} color={colors.text} />
    </Pressable>
  );
}

export default function WeekScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(today()));
  const [selectedDay, setSelectedDay] = useState<ISODate | null>(null);
  const { activities, summary, error } = useWeekActivities(weekStart);

  const sections = useMemo<DaySection[]>(
    () =>
      weekDays(weekStart)
        .map((date, index) => ({ date, index, data: activities.filter((a) => a.date === date) }))
        .filter((s) => !selectedDay || s.date === selectedDay),
    [weekStart, activities, selectedDay],
  );

  const changeWeek = useCallback((start: ISODate) => {
    setWeekStart(start);
    setSelectedDay(null);
  }, []);

  const toggleDay = useCallback((date: ISODate) => setSelectedDay((d) => (d === date ? null : date)), []);

  const openSummary = () => router.push({ pathname: '/semanas/[inicio]', params: { inicio: weekStart } });
  const todayIso = today();
  const defaultDate =
    selectedDay ?? (weekDays(weekStart).includes(todayIso) ? todayIso : weekStart);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>Logbook Semanal</Text>
          <View style={styles.actions}>
            <HeaderButton
              icon={CopyPlus}
              label="Planejar semana: copiar semana ou aplicar modelo"
              onPress={() => router.push({ pathname: '/planejamento/[inicio]', params: { inicio: weekStart } })}
            />
            <HeaderButton icon={CalendarRange} label="Todas as semanas" onPress={() => router.push('/semanas')} />
          </View>
        </View>
        <WeekNavigator weekStart={weekStart} onChange={changeWeek} />
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <SectionList
        sections={sections}
        keyExtractor={(a) => String(a.id)}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <WeekSummaryCard summary={summary} onPress={openSummary} />
            <WeekCalendar days={summary.days} selectedDate={selectedDay} onDayPress={toggleDay} />
            {selectedDay && (
              <View style={styles.filterBar}>
                <Text style={styles.filterText}>
                  Mostrando só {WEEKDAY_LONG[weekdayIndex(selectedDay)].toLowerCase()}
                </Text>
                <Pressable
                  onPress={() => setSelectedDay(null)}
                  hitSlop={8}
                  accessibilityRole="button"
                  style={styles.filterButton}
                >
                  <Text style={styles.filterButtonText}>Ver semana toda</Text>
                  <X size={14} color={colors.accent} />
                </Pressable>
              </View>
            )}
          </View>
        }
        renderSectionHeader={({ section }) => (
          <View style={styles.dayHeader}>
            <Text style={[styles.dayTitle, section.date === todayIso && { color: colors.accent }]}>
              {WEEKDAY_LONG[section.index]}
              <Text style={styles.dayDate}>  {formatDayMonth(section.date)}</Text>
            </Text>
            <Pressable
              onPress={() => createOn(section.date)}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={`Adicionar atividade em ${WEEKDAY_LONG[section.index]}`}
            >
              <Plus size={18} color={colors.textMuted} />
            </Pressable>
          </View>
        )}
        renderItem={({ item }) => (
          <View style={styles.item}>
            <ActivityCard activity={item} onPress={openActivity} />
          </View>
        )}
        renderSectionFooter={({ section }) =>
          section.data.length === 0 ? (
            <Text style={styles.emptyDay}>
              {selectedDay ? 'Nenhuma atividade neste dia. Toque em + para adicionar.' : 'Sem atividades'}
            </Text>
          ) : null
        }
      />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Nova atividade"
        onPress={() => createOn(defaultDate)}
        style={({ pressed }) => [styles.fab, pressed && { opacity: 0.85 }]}
      >
        <Plus size={26} color={colors.onAccent} />
      </Pressable>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: spacing.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: colors.text, fontSize: font.xl, fontWeight: '700', flexShrink: 1 },
  actions: { flexDirection: 'row', gap: spacing.sm },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  error: { color: colors.danger, paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  list: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: 120 },
  listHeader: { gap: spacing.md, marginBottom: spacing.sm },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  dayTitle: { color: colors.text, fontSize: font.md, fontWeight: '600' },
  dayDate: { color: colors.textFaint, fontWeight: '400' },
  item: { marginBottom: spacing.sm },
  filterBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  filterText: { color: colors.textMuted, fontSize: font.sm, flexShrink: 1 },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.accentMuted,
  },
  filterButtonText: { color: colors.accent, fontSize: font.sm, fontWeight: '600' },
  emptyDay: { color: colors.textFaint, fontSize: font.sm, paddingBottom: spacing.xs },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    width: 58,
    height: 58,
    borderRadius: radius.lg,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
}));
