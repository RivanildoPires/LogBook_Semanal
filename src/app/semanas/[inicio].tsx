import { router, Stack, useLocalSearchParams } from 'expo-router';
import { CalendarPlus, CircleAlert, Clock, Flame, Gauge, Repeat, TrendingUp } from 'lucide-react-native';
import { useCallback } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActivityComparisonCard } from '@/components/ActivityComparisonCard';
import { PlannedDoneValues, StatCard, StatNote } from '@/components/StatCard';
import { ValueBar } from '@/components/StatusProgressBar';
import { WeekCalendar } from '@/components/WeekCalendar';
import { WeekNavigator } from '@/components/WeekNavigator';
import { WeekSummaryCard } from '@/components/WeekSummaryCard';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { font, radius, spacing } from '@/constants/theme';
import { useWeekDetails } from '@/hooks/useWeekActivities';
import { buildInsights, type WeekSummary } from '@/services/statisticsService';
import type { ActivityDetails, ISODate } from '@/types/activity';
import { formatMinutes, isValidISODate, startOfWeek, today, weekLabel } from '@/utils/date';
import { formatNumber } from '@/utils/number';
import { makeStyles, useTheme } from '@/theme';

const fmtAvg = (v: number | null) => (v == null ? '—' : `${formatNumber(v)}/5`);

export default function WeekDetailScreen() {
  const styles = useStyles();
  const { inicio } = useLocalSearchParams<{ inicio: string }>();
  const weekStart = startOfWeek(inicio && isValidISODate(inicio) ? inicio : today());
  const { activities, summary, loading, error } = useWeekDetails(weekStart);
  const insets = useSafeAreaInsets();

  const goToWeek = useCallback((start: ISODate) => router.setParams({ inicio: start }), []);
  const openActivity = useCallback(
    (a: ActivityDetails) => router.push({ pathname: '/atividades/[id]', params: { id: String(a.id) } }),
    [],
  );
  const notes = activities.filter((a) => a.difficulties || a.observations);

  return (
    <>
      <Stack.Screen options={{ title: weekLabel(weekStart) }} />
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
      >
        <WeekNavigator weekStart={weekStart} onChange={goToWeek} />
        {error ? <Text style={styles.error}>{error}</Text> : null}

        {!loading && summary.total === 0 ? (
          <EmptyState
            icon={CalendarPlus}
            title="Nenhuma atividade nesta semana"
            description="Planeje atividades para acompanhar o desempenho da semana."
          >
            <Button
              label="Planejar atividade"
              onPress={() => router.push({ pathname: '/atividades/criar', params: { date: weekStart } })}
              style={{ marginTop: spacing.md }}
            />
          </EmptyState>
        ) : (
          <>
            <WeekSummaryCard summary={summary} />
            <WeekCalendar days={summary.days} />

            <SectionTitle>Fatores de acompanhamento</SectionTitle>
            <TimeCard summary={summary} />
            <StatCard icon={Flame} title="Intensidade">
              <PlannedDoneValues planned={fmtAvg(summary.avgPlannedIntensity)} done={fmtAvg(summary.avgIntensity)} />
              <StatNote>Média das atividades. O realizado considera apenas as concluídas e parciais.</StatNote>
            </StatCard>
            <StatCard icon={Gauge} title="Desempenho">
              <Text style={styles.big}>{fmtAvg(summary.avgPerformance)}</Text>
              <StatNote>Avaliação média das atividades executadas na semana.</StatNote>
            </StatCard>
            {summary.comparableReps && (
              <StatCard icon={Repeat} title="Repetições">
                <PlannedDoneValues
                  planned={String(summary.comparableReps.planned)}
                  done={String(summary.comparableReps.done)}
                />
                <ValueBar ratio={summary.comparableReps.planned ? summary.comparableReps.done / summary.comparableReps.planned : 0} />
                <StatNote>Somente séries executadas com repetições planejadas e realizadas.</StatNote>
              </StatCard>
            )}

            <Insights summary={summary} />

            <SectionTitle>Planejado × realizado</SectionTitle>
            {activities.map((a) => (
              <ActivityComparisonCard key={a.id} activity={a} onPress={openActivity} />
            ))}

            {notes.length > 0 && (
              <>
                <SectionTitle>Dificuldades e observações</SectionTitle>
                {notes.map((a) => (
                  <View key={a.id} style={styles.noteCard}>
                    <Text style={styles.noteTitle}>{a.name}</Text>
                    {a.difficulties ? <Text style={styles.noteText}>Dificuldades: {a.difficulties}</Text> : null}
                    {a.observations ? <Text style={styles.noteText}>Observações: {a.observations}</Text> : null}
                  </View>
                ))}
              </>
            )}
          </>
        )}
      </ScrollView>
    </>
  );
}

function TimeCard({ summary: s }: { summary: WeekSummary }) {
  const cmp = s.comparableMinutes;
  return (
    <StatCard icon={Clock} title="Tempo">
      <PlannedDoneValues planned={formatMinutes(s.plannedMinutes)} done={formatMinutes(s.doneMinutes)} />
      {cmp && cmp.planned > 0 ? (
        <>
          <ValueBar ratio={cmp.done / cmp.planned} />
          <StatNote>
            Nas atividades executadas que tinham duração planejada: {formatMinutes(cmp.done)} de{' '}
            {formatMinutes(cmp.planned)} ({Math.round((cmp.done / cmp.planned) * 100)}%).
          </StatNote>
        </>
      ) : (
        <StatNote>Planejado inclui todas as atividades da semana; realizado, apenas concluídas e parciais.</StatNote>
      )}
    </StatCard>
  );
}

function Insights({ summary }: { summary: WeekSummary }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const insights = buildInsights(summary);
  if (!insights.length) return null;
  return (
    <>
      <SectionTitle>Destaques da semana</SectionTitle>
      <View style={styles.insights}>
        {insights.map((i) => {
          const Icon = i.tone === 'positive' ? TrendingUp : CircleAlert;
          const color = i.tone === 'positive' ? colors.accent : colors.warning;
          return (
            <View key={i.text} style={styles.insight}>
              <Icon size={16} color={color} />
              <Text style={styles.insightText}>{i.text}</Text>
            </View>
          );
        })}
      </View>
    </>
  );
}

function SectionTitle({ children }: { children: string }) {
  const styles = useStyles();
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md },
  error: { color: colors.danger },
  sectionTitle: {
    color: colors.textMuted,
    fontSize: font.sm,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: spacing.md,
  },
  big: { color: colors.text, fontSize: font.xl, fontWeight: '700' },
  insights: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  insight: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  insightText: { color: colors.text, fontSize: font.sm, flex: 1, lineHeight: 19 },
  noteCard: { backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.lg, gap: 4 },
  noteTitle: { color: colors.text, fontSize: font.md, fontWeight: '600' },
  noteText: { color: colors.textMuted, fontSize: font.sm, lineHeight: 19 },
}));
