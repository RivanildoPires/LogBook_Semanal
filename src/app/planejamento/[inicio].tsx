import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ChevronRight, Copy, LayoutTemplate, Save } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TemplateCard } from '@/components/TemplateCard';
import { Button } from '@/components/ui/Button';
import { useDialog } from '@/components/ui/Dialog';
import { KeyboardAwareScroll } from '@/components/ui/KeyboardAwareScroll';
import { SectionCard } from '@/components/ui/SectionCard';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/Toast';
import { font, radius, spacing } from '@/constants/theme';
import { useTemplates, useWeekOverviews } from '@/hooks/useWeekActivities';
import {
  applyTemplate,
  copyWeek,
  deleteTemplate,
  saveWeekAsTemplate,
  TEMPLATE_NAME_MAX_LENGTH,
} from '@/services/planningService';
import type { WeekOverview } from '@/types/activity';
import { getErrorMessage } from '@/types/errors';
import type { WeeklyTemplate } from '@/types/planning';
import { addDays, formatWeekRange, isValidISODate, startOfWeek, today, weekLabel } from '@/utils/date';
import { makeStyles, useTheme } from '@/theme';

const plural = (n: number) => `${n} ${n === 1 ? 'atividade' : 'atividades'}`;

export default function PlanWeekScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const db = useSQLiteContext();
  const toast = useToast();
  const dialog = useDialog();
  const insets = useSafeAreaInsets();
  const { inicio } = useLocalSearchParams<{ inicio: string }>();
  const target = startOfWeek(inicio && isValidISODate(inicio) ? inicio : today());
  const targetName = weekLabel(target);

  const { weeks, reload: reloadWeeks } = useWeekOverviews();
  const { templates, reload: reloadTemplates } = useTemplates();
  const [templateName, setTemplateName] = useState('');
  const [busy, setBusy] = useState(false);

  const targetCount = weeks.find((w) => w.startDate === target)?.total ?? 0;
  const sources = weeks.filter((w) => w.startDate !== target && w.total > 0);
  const previous = sources.find((w) => w.startDate === addDays(target, -7));

  const run = async (op: () => Promise<string>, after?: () => void) => {
    setBusy(true);
    try {
      toast.success(await op());
      after?.();
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const targetDetail = {
    label: 'Destino',
    value: `${targetName} · ${formatWeekRange(target)}`,
  };
  const keepNote =
    targetCount > 0
      ? `A ${targetName} já tem ${plural(targetCount)}; elas serão mantidas e as novas entram como planejadas.`
      : 'As novas atividades entram como planejadas, com horários e lembretes.';

  const confirmCopy = async (source: WeekOverview) => {
    const ok = await dialog.confirm({
      tone: 'info',
      icon: Copy,
      title: 'Copiar semana?',
      message: 'A semana de origem não é alterada e os resultados registrados nela não são copiados.',
      details: [
        {
          label: 'Origem',
          value: `${weekLabel(source.startDate)} · ${formatWeekRange(source.startDate)}`,
        },
        targetDetail,
        { label: 'Atividades', value: String(source.total) },
      ],
      note: keepNote,
      confirmLabel: 'Copiar',
    });
    if (!ok) return;
    void run(async () => {
      const n = await copyWeek(db, source.startDate, target);
      return `${plural(n)} copiadas para a ${targetName}.`;
    }, router.back);
  };

  const confirmApply = async (t: WeeklyTemplate) => {
    const ok = await dialog.confirm({
      tone: 'info',
      icon: LayoutTemplate,
      title: 'Aplicar modelo?',
      details: [
        { label: 'Modelo', value: t.name },
        targetDetail,
        { label: 'Atividades', value: String(t.activities.length) },
      ],
      note: keepNote,
      confirmLabel: 'Aplicar',
    });
    if (!ok) return;
    void run(async () => {
      const n = await applyTemplate(db, t.id, target);
      return `${plural(n)} criadas a partir de "${t.name}".`;
    }, router.back);
  };

  const confirmDelete = async (t: WeeklyTemplate) => {
    const ok = await dialog.confirm({
      tone: 'danger',
      title: 'Excluir modelo?',
      message: 'O modelo deixa de aparecer na lista de modelos salvos.',
      details: [
        { label: 'Modelo', value: t.name },
        { label: 'Atividades', value: String(t.activities.length) },
      ],
      note: 'As semanas em que ele já foi aplicado não serão alteradas. Esta ação não pode ser desfeita.',
      confirmLabel: 'Excluir',
    });
    if (!ok) return;
    void run(async () => {
      await deleteTemplate(db, t.id);
      return `Modelo "${t.name}" excluído.`;
    }, reloadTemplates);
  };

  const saveTemplate = () =>
    run(
      async () => {
        await saveWeekAsTemplate(db, target, templateName);
        return `Modelo "${templateName.trim()}" salvo.`;
      },
      () => {
        setTemplateName('');
        void reloadTemplates();
        void reloadWeeks();
      },
    );

  return (
    <KeyboardAwareScroll contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}>
      <View style={styles.target}>
        <Text style={styles.targetTitle}>{targetName}</Text>
        <Text style={styles.targetSub}>
          {formatWeekRange(target)} · {targetCount ? plural(targetCount) : 'nenhuma atividade'}
        </Text>
      </View>

      <SectionCard
        title="Copiar de outra semana"
        hint="Cria novas atividades planejadas nos mesmos dias da semana. A semana original não é alterada."
      >
        {previous && (
          <Button
            label={`Copiar semana anterior (${weekLabel(previous.startDate)})`}
            icon={Copy}
            onPress={() => confirmCopy(previous)}
            disabled={busy}
          />
        )}
        {sources.length === 0 ? (
          <Text style={styles.empty}>Nenhuma outra semana com atividades.</Text>
        ) : (
          sources.map((w) => (
            <Pressable
              key={w.startDate}
              onPress={() => confirmCopy(w)}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel={`Copiar ${weekLabel(w.startDate)}`}
              style={({ pressed }) => [styles.weekRow, pressed && { backgroundColor: colors.surfaceElevated }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.weekTitle}>{weekLabel(w.startDate)}</Text>
                <Text style={styles.weekSub}>
                  {formatWeekRange(w.startDate)} · {plural(w.total)}
                </Text>
              </View>
              <ChevronRight size={18} color={colors.textFaint} />
            </Pressable>
          ))
        )}
      </SectionCard>

      <SectionCard title="Modelos" hint="Planejamentos salvos para reutilizar em qualquer semana.">
        {templates.length === 0 ? (
          <Text style={styles.empty}>Nenhum modelo salvo ainda.</Text>
        ) : (
          templates.map((t) => (
            <TemplateCard
              key={t.id}
              template={t}
              disabled={busy}
              onApply={() => confirmApply(t)}
              onDelete={() => confirmDelete(t)}
            />
          ))
        )}
      </SectionCard>

      <SectionCard
        title="Salvar esta semana como modelo"
        hint={
          targetCount
            ? 'Guarda o planejamento desta semana. Resultados registrados não fazem parte do modelo.'
            : 'Adicione atividades nesta semana para poder salvá-la como modelo.'
        }
      >
        <TextField
          value={templateName}
          onChangeText={setTemplateName}
          placeholder="Ex.: Semana de treino padrão"
          maxLength={TEMPLATE_NAME_MAX_LENGTH}
          editable={targetCount > 0}
          accessibilityLabel="Nome do modelo"
          returnKeyType="done"
        />
        <Button
          label="Salvar modelo"
          icon={Save}
          onPress={saveTemplate}
          disabled={busy || targetCount === 0 || !templateName.trim()}
        />
      </SectionCard>
    </KeyboardAwareScroll>
  );
}

const useStyles = makeStyles((colors) => ({
  content: { padding: spacing.lg, gap: spacing.md },
  target: { gap: 2, paddingBottom: spacing.xs },
  targetTitle: { color: colors.text, fontSize: font.xl, fontWeight: '700' },
  targetSub: { color: colors.textMuted, fontSize: font.sm },
  empty: { color: colors.textFaint, fontSize: font.sm },
  weekRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  weekTitle: { color: colors.text, fontSize: font.md, fontWeight: '600' },
  weekSub: { color: colors.textMuted, fontSize: font.xs },
}));
