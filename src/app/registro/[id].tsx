import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { CircleAlert, Pencil } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ComparisonTable } from '@/components/ComparisonTable';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SectionCard } from '@/components/ui/SectionCard';
import { font, spacing } from '@/constants/theme';
import { getActivityDetails } from '@/services/activityService';
import type { ActivityDetails } from '@/types/activity';
import { getErrorMessage } from '@/types/errors';
import { WEEKDAY_LONG, formatDateBR, weekLabel, weekdayIndex, startOfWeek } from '@/utils/date';
import { reminderLabel } from '@/utils/time';
import { makeStyles, useTheme } from '@/theme';

const formatTimestamp = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export default function RecordScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [state, setState] = useState<{ activity: ActivityDetails | null; error: string | null; loading: boolean }>({
    activity: null,
    error: null,
    loading: true,
  });

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      getActivityDetails(db, Number(id))
        .then((activity) => !cancelled && setState({ activity, error: null, loading: false }))
        .catch((e) => !cancelled && setState({ activity: null, error: getErrorMessage(e), loading: false }));
      return () => {
        cancelled = true;
      };
    }, [db, id]),
  );

  const a = state.activity;
  if (state.loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }
  if (!a) {
    return (
      <View style={styles.center}>
        <EmptyState icon={CircleAlert} title={state.error ?? 'Registro não encontrado.'}>
          <Button label="Voltar" variant="secondary" onPress={() => router.back()} />
        </EmptyState>
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}>
      <View style={styles.header}>
        <Text style={styles.name}>{a.name}</Text>
        <Text style={styles.date}>
          {WEEKDAY_LONG[weekdayIndex(a.date)]}, {formatDateBR(a.date)}
          {a.scheduledTime ? ` às ${a.scheduledTime}` : ''} · {weekLabel(startOfWeek(a.date))}
        </Text>
        {a.scheduledTime && a.reminderMinutes != null && (
          <Text style={styles.date}>Lembrete: {reminderLabel(a.reminderMinutes).toLowerCase()}</Text>
        )}
        <StatusBadge status={a.status} />
      </View>

      <SectionCard title="Planejado × realizado">
        <ComparisonTable activity={a} />
        {a.performance != null && (
          <Text style={styles.line}>
            Desempenho: <Text style={styles.value}>{a.performance}/5</Text>
          </Text>
        )}
      </SectionCard>

      {(a.difficulties || a.observations) && (
        <SectionCard title="Anotações">
          {a.difficulties ? <Note label="Dificuldades" text={a.difficulties} /> : null}
          {a.observations ? <Note label="Observações" text={a.observations} /> : null}
        </SectionCard>
      )}

      <Text style={styles.meta}>
        Criado em {formatTimestamp(a.createdAt)}
        {a.updatedAt !== a.createdAt ? ` · atualizado em ${formatTimestamp(a.updatedAt)}` : ''}
      </Text>

      <Button
        label="Editar registro"
        icon={Pencil}
        variant="secondary"
        onPress={() => router.push({ pathname: '/atividades/[id]', params: { id: String(a.id) } })}
      />
    </ScrollView>
  );
}

function Note({ label, text }: { label: string; text: string }) {
  const styles = useStyles();
  return (
    <View style={{ gap: 4 }}>
      <Text style={styles.noteLabel}>{label}</Text>
      <Text style={styles.noteText}>{text}</Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md },
  header: { gap: spacing.sm, paddingBottom: spacing.xs },
  name: { color: colors.text, fontSize: font.xl, fontWeight: '700' },
  date: { color: colors.textMuted, fontSize: font.sm },
  line: { color: colors.textMuted, fontSize: font.sm },
  value: { color: colors.text, fontWeight: '600' },
  noteLabel: { color: colors.textFaint, fontSize: font.xs },
  noteText: { color: colors.text, fontSize: font.md, lineHeight: 22 },
  meta: { color: colors.textFaint, fontSize: font.xs, textAlign: 'center' },
}));
