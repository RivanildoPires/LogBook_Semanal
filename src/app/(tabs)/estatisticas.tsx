import { ChartColumn, Flame, Repeat2, Table2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { BarChart, Legend, type BarDatum } from '@/components/charts/BarChart';
import { HorizontalBars } from '@/components/charts/HorizontalBars';
import { ActivityTypeSelect, PeriodFilter } from '@/components/PeriodFilter';
import { EmptyState } from '@/components/ui/EmptyState';
import { SectionCard } from '@/components/ui/SectionCard';
import { font, radius, spacing } from '@/constants/theme';
import { useActivityNames, usePeriodFilter } from '@/hooks/usePeriodFilter';
import { useStatistics } from '@/hooks/useStatistics';
import type { PeriodStats, WeekBucket } from '@/services/statisticsService';
import { MONTHS, WEEKDAY_SHORT, formatMinutes, formatWeekRange, isoWeekNumber, weekLabel } from '@/utils/date';
import { formatNumber } from '@/utils/number';
import { makeStyles, useStatusMeta, useTheme } from '@/theme';

const CHART_WEEKS = 12;
const CHART_MONTHS = 12;

const pct = (ratio: number | null) => (ratio == null ? '—' : `${Math.round(ratio * 100)}%`);
const monthLabel = (key: string) => `${MONTHS[Number(key.slice(5, 7)) - 1].slice(0, 3)}/${key.slice(2, 4)}`;

export default function StatisticsScreen() {
  const styles = useStyles();
  const period = usePeriodFilter('3months');
  const names = useActivityNames();
  const [name, setName] = useState<string | null>(null);
  const { stats, loading, error } = useStatistics(period.range, name);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.filters}>
        <PeriodFilter period={period} />
        <ActivityTypeSelect names={names} value={name} onChange={setName} />
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {!loading && stats.total === 0 ? (
        <EmptyState
          icon={ChartColumn}
          title="Sem dados no período"
          description="As estatísticas aparecem quando houver atividades registradas no período escolhido."
        />
      ) : (
        <>
          <Indicators stats={stats} />
          <WeeklyCharts weeks={stats.weeks.slice(-CHART_WEEKS)} />
          <MonthlyEvolution stats={stats} />
          <RegularityCard stats={stats} />
          <Text style={styles.footnote}>
            O período termina hoje: atividades futuras não entram nos cálculos. Cumprimento = concluídas ÷ atividades já
            registradas (concluídas, parciais e não realizadas). Tempo considera a duração realizada.
          </Text>
        </>
      )}
    </ScrollView>
  );
}

function Indicators({ stats: s }: { stats: PeriodStats }) {
  const styles = useStyles();
  const statusMeta = useStatusMeta();
  const tiles = [
    { label: 'Cumprimento', value: pct(s.completionRate), hint: `${s.completed} de ${s.evaluated} registradas` },
    { label: 'Tempo realizado', value: formatMinutes(s.doneMinutes) },
    { label: 'Média por atividade', value: s.avgDuration == null ? '—' : formatMinutes(Math.round(s.avgDuration)) },
    { label: 'Planejadas', value: String(s.total), hint: s.pending ? `${s.pending} ainda pendentes` : undefined },
    { label: 'Concluídas', value: String(s.completed), color: statusMeta.completed.color },
    { label: 'Parciais', value: String(s.partial), color: statusMeta.partial.color },
    { label: 'Não realizadas', value: String(s.missed), color: statusMeta.missed.color },
  ];
  return (
    <View style={styles.tiles}>
      {tiles.map((t) => (
        <View key={t.label} style={styles.tile}>
          <View style={styles.tileLabelRow}>
            {t.color && <View style={[styles.swatch, { backgroundColor: t.color }]} />}
            <Text style={styles.tileLabel}>{t.label}</Text>
          </View>
          <Text style={styles.tileValue}>{t.value}</Text>
          {t.hint ? <Text style={styles.tileHint}>{t.hint}</Text> : null}
        </View>
      ))}
    </View>
  );
}

function WeeklyCharts({ weeks }: { weeks: WeekBucket[] }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const statusMeta = useStatusMeta();
  const pendingColor = colors.borderStrong;
  const statusLegend = [
    { color: statusMeta.completed.color, label: 'Concluídas' },
    { color: statusMeta.partial.color, label: 'Parciais' },
    { color: statusMeta.missed.color, label: 'Não realizadas' },
    { color: pendingColor, label: 'Pendentes' },
  ];
  const [selected, setSelected] = useState<string | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [showTable, setShowTable] = useState(false);

  const statusData = useMemo<BarDatum[]>(
    () =>
      weeks.map((w) => ({
        key: w.weekStart,
        label: `S${isoWeekNumber(w.weekStart)}`,
        segments: [
          { value: w.completed, color: statusMeta.completed.color },
          { value: w.partial, color: statusMeta.partial.color },
          { value: w.missed, color: statusMeta.missed.color },
          { value: w.pending, color: pendingColor },
        ],
      })),
    [weeks, statusMeta, pendingColor],
  );
  const timeData = useMemo<BarDatum[]>(
    () =>
      weeks.map((w) => ({
        key: w.weekStart,
        label: `S${isoWeekNumber(w.weekStart)}`,
        segments: [{ value: w.doneMinutes, color: colors.accent }],
      })),
    [weeks, colors],
  );

  const sel = weeks.find((w) => w.weekStart === selected);
  const selTime = weeks.find((w) => w.weekStart === selectedTime);

  return (
    <>
      <SectionCard
        title="Evolução semanal"
        action={
          <Pressable onPress={() => setShowTable((v) => !v)} hitSlop={8} accessibilityRole="button" style={styles.tableToggle}>
            <Table2 size={14} color={colors.accent} />
            <Text style={styles.link}>{showTable ? 'Ver gráfico' : 'Ver tabela'}</Text>
          </Pressable>
        }
      >
        {showTable ? (
          <WeekTable weeks={weeks} />
        ) : (
          <>
            <Text style={styles.detail}>
              {sel
                ? `${weekLabel(sel.weekStart)} (${formatWeekRange(sel.weekStart)}): ${sel.completed} concluídas, ${sel.partial} parciais, ${sel.missed} não realizadas, ${sel.pending} pendentes · cumprimento ${pct(sel.completionRate)}`
                : 'Atividades por semana e status. Toque numa barra para ver os detalhes.'}
            </Text>
            <BarChart
              data={statusData}
              selectedKey={selected}
              onSelect={setSelected}
              accessibilityLabel="Atividades por semana e status"
            />
            <Legend items={statusLegend} />
          </>
        )}
      </SectionCard>

      <SectionCard title="Tempo realizado por semana">
        <Text style={styles.detail}>
          {selTime
            ? `${weekLabel(selTime.weekStart)}: ${formatMinutes(selTime.doneMinutes)} realizados`
            : 'Duração registrada nas atividades concluídas e parciais.'}
        </Text>
        <BarChart
          data={timeData}
          selectedKey={selectedTime}
          onSelect={setSelectedTime}
          formatValue={formatMinutes}
          accessibilityLabel="Tempo realizado por semana"
        />
      </SectionCard>
    </>
  );
}

function WeekTable({ weeks }: { weeks: WeekBucket[] }) {
  const styles = useStyles();
  const head = ['Semana', 'Conc.', 'Parc.', 'Não', 'Pend.', 'Tempo'];
  return (
    <View style={styles.table}>
      <View style={styles.tr}>
        {head.map((h, i) => (
          <Text key={h} style={[styles.th, i === 0 && styles.firstCol]}>
            {h}
          </Text>
        ))}
      </View>
      {[...weeks].reverse().map((w) => (
        <View key={w.weekStart} style={styles.tr}>
          <Text style={[styles.td, styles.firstCol]}>{weekLabel(w.weekStart).replace('Semana ', 'S')}</Text>
          <Text style={styles.td}>{w.completed}</Text>
          <Text style={styles.td}>{w.partial}</Text>
          <Text style={styles.td}>{w.missed}</Text>
          <Text style={styles.td}>{w.pending}</Text>
          <Text style={styles.td}>{formatMinutes(w.doneMinutes)}</Text>
        </View>
      ))}
    </View>
  );
}

function MonthlyEvolution({ stats }: { stats: PeriodStats }) {
  const months = stats.months.slice(-CHART_MONTHS).reverse();
  return (
    <SectionCard title="Evolução mensal" hint="Cumprimento e tempo realizado em cada mês.">
      <HorizontalBars
        max={100}
        rows={months.map((m) => ({
          label: monthLabel(m.month),
          value: m.completionRate == null ? 0 : m.completionRate * 100,
          display: m.total ? `${pct(m.completionRate)} · ${formatMinutes(m.doneMinutes)}` : 'sem registros',
        }))}
      />
    </SectionCard>
  );
}

function RegularityCard({ stats }: { stats: PeriodStats }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const r = stats.regularity;
  const items = [
    { icon: ChartColumn, label: 'Semanas ativas', value: `${r.activeWeeks} de ${r.weeks}`, hint: pct(r.activeWeekRate) },
    { icon: Flame, label: 'Sequência atual', value: `${r.currentStreak} ${r.currentStreak === 1 ? 'semana' : 'semanas'}` },
    { icon: Repeat2, label: 'Melhor sequência', value: `${r.bestStreak} ${r.bestStreak === 1 ? 'semana' : 'semanas'}` },
    {
      icon: ChartColumn,
      label: 'Dias ativos por semana',
      value: r.avgActiveDaysPerWeek == null ? '—' : formatNumber(Math.round(r.avgActiveDaysPerWeek * 10) / 10),
      hint: `${r.activeDays} dias no total`,
    },
  ];
  return (
    <SectionCard
      title="Regularidade"
      hint="Uma semana é ativa quando tem ao menos uma atividade concluída ou parcial."
    >
      <View style={styles.tiles}>
        {items.map((it) => (
          <View key={it.label} style={[styles.tile, styles.innerTile]}>
            <View style={styles.tileLabelRow}>
              <it.icon size={14} color={colors.textMuted} />
              <Text style={styles.tileLabel}>{it.label}</Text>
            </View>
            <Text style={styles.tileValue}>{it.value}</Text>
            {it.hint ? <Text style={styles.tileHint}>{it.hint}</Text> : null}
          </View>
        ))}
      </View>
      <Text style={styles.subTitle}>Atividades realizadas por dia da semana</Text>
      <HorizontalBars
        rows={r.byWeekday.map((n, i) => ({ label: WEEKDAY_SHORT[i], value: n, display: String(n) }))}
      />
    </SectionCard>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  filters: { gap: spacing.md },
  error: { color: colors.danger, fontSize: font.sm },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: {
    flexGrow: 1,
    flexBasis: '45%',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 4,
  },
  innerTile: { backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border },
  tileLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 8, height: 8, borderRadius: 2 },
  tileLabel: { color: colors.textMuted, fontSize: font.xs },
  tileValue: { color: colors.text, fontSize: font.xl, fontWeight: '700' },
  tileHint: { color: colors.textFaint, fontSize: font.xs },
  detail: { color: colors.textMuted, fontSize: font.sm, lineHeight: 19, minHeight: 38 },
  tableToggle: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  link: { color: colors.accent, fontSize: font.sm, fontWeight: '600' },
  table: { gap: 6 },
  tr: { flexDirection: 'row' },
  th: { flex: 1, color: colors.textFaint, fontSize: font.xs, textAlign: 'right' },
  td: { flex: 1, color: colors.text, fontSize: font.sm, textAlign: 'right' },
  firstCol: { flex: 1.1, textAlign: 'left' },
  subTitle: { color: colors.textMuted, fontSize: font.sm, fontWeight: '600' },
  footnote: { color: colors.textFaint, fontSize: font.xs, lineHeight: 17 },
}));
