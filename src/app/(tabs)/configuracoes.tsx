import Constants from 'expo-constants';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { Download, FileSpreadsheet, FileWarning, History, ShieldCheck, Upload } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { BackupPreview } from '@/components/BackupPreview';
import { ReminderSettings } from '@/components/ReminderSettings';
import { ThemeSelector } from '@/components/ThemeSelector';
import { Button } from '@/components/ui/Button';
import { useDialog } from '@/components/ui/Dialog';
import { SectionCard } from '@/components/ui/SectionCard';
import { useToast } from '@/components/ui/Toast';
import { FEATURES } from '@/constants/features';
import { font, spacing } from '@/constants/theme';
import { useFocusedQuery } from '@/hooks/useFocusedQuery';
import {
  BackupValidationError,
  backupFileName,
  createBackup,
  createCsvReport,
  getDataCounts,
  parseBackup,
  restoreBackup,
  serializeBackup,
  type BackupFile,
  type BackupSummary,
  type RestoreMode,
} from '@/services/backupService';
import { listSafetyCopies, pickTextFile, readFileText, saveSafetyCopy, shareTextFile } from '@/services/fileService';
import { getErrorMessage } from '@/types/errors';
import { formatDateBR, today } from '@/utils/date';
import { makeStyles, useTheme } from '@/theme';

const countsQuery = (db: SQLiteDatabase) => getDataCounts(db);
const NO_COUNTS = { activities: 0, weeks: 0, templates: 0, schemaVersion: 0 };

interface Pending {
  fileName: string;
  backup: BackupFile;
  summary: BackupSummary;
}

export default function SettingsScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const db = useSQLiteContext();
  const toast = useToast();
  const dialog = useDialog();
  const { data: counts, reload } = useFocusedQuery(countsQuery, NO_COUNTS);
  const [busy, setBusy] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [safetyCopies, setSafetyCopies] = useState(listSafetyCopies);

  const run = async (key: string, op: () => Promise<void>) => {
    setBusy(key);
    try {
      await op();
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const exportBackup = () =>
    run('export', async () => {
      const backup = await createBackup(db);
      await shareTextFile(
        backupFileName('backup', today(), 'json'),
        serializeBackup(backup),
        'application/json',
        'Salvar backup do Logbook',
      );
    });

  const exportCsv = () =>
    run('csv', async () => {
      const { csv, rows } = await createCsvReport(db);
      if (!rows) {
        toast.error('Não há atividades para exportar.');
        return;
      }
      await shareTextFile(backupFileName('relatorio', today(), 'csv'), csv, 'text/csv', 'Exportar relatório CSV');
    });

  const loadForRestore = (fileName: string, text: string) => {
    try {
      const { backup, summary } = parseBackup(text);
      setPending({ fileName, backup, summary });
    } catch (e) {
      if (e instanceof BackupValidationError) {
        void dialog.alert({
          tone: 'danger',
          icon: FileWarning,
          title: 'Backup não importado',
          message: `O arquivo "${fileName}" não pôde ser usado. Problemas encontrados:`,
          items: e.problems,
          note: 'Nenhum dado do aplicativo foi alterado.',
        });
      } else {
        toast.error(getErrorMessage(e));
      }
    }
  };

  const pickBackup = () =>
    run('import', async () => {
      const picked = await pickTextFile();
      if (picked) loadForRestore(picked.name, picked.text);
    });

  const openSafetyCopy = (copy: { name: string; uri: string }) =>
    run('import', async () => loadForRestore(copy.name, await readFileText(copy.uri)));

  const restore = (mode: RestoreMode) =>
    run('restore', async () => {
      if (!pending) return;
      if (mode === 'replace') {
        const current = serializeBackup(await createBackup(db));
        const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
        await saveSafetyCopy(`antes-de-restaurar-${stamp}.json`, current);
        setSafetyCopies(listSafetyCopies());
      }
      const r = await restoreBackup(db, pending.backup, mode);
      setPending(null);
      void reload();
      const skipped = r.activitiesSkipped + r.templatesSkipped;
      toast.success(
        `${r.activitiesAdded} atividades e ${r.templatesAdded} modelos restaurados` +
          (skipped ? ` (${skipped} já existiam).` : '.'),
      );
    });

  const confirmReplace = async () => {
    if (!pending) return;
    const { summary } = pending;
    const range =
      summary.firstDate && summary.lastDate
        ? `${formatDateBR(summary.firstDate)} a ${formatDateBR(summary.lastDate)}`
        : '—';
    const ok = await dialog.confirm({
      tone: 'danger',
      title: 'Substituir todos os dados?',
      message: 'Tudo o que está no aplicativo será apagado e trocado pelo conteúdo do backup.',
      details: [
        {
          label: 'Será apagado',
          value: `${counts.activities} atividades · ${counts.templates} modelos`,
        },
        {
          label: 'Entra no lugar',
          value: `${summary.activities} atividades · ${summary.templates} modelos`,
        },
        { label: 'Período do backup', value: range },
      ],
      note: 'Antes de substituir, uma cópia de segurança dos dados atuais é salva no aparelho. Você pode restaurá-la depois em “Cópias de segurança automáticas”, nesta tela.',
      confirmLabel: 'Substituir',
    });
    if (ok) void restore('replace');
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <SectionCard title="Aparência">
        <ThemeSelector />
      </SectionCard>

      <SectionCard
        title="Lembretes"
        hint="Avisos no celular no horário planejado das atividades."
      >
        <ReminderSettings />
      </SectionCard>

      <SectionCard
        title="Backup"
        hint="Gera um arquivo JSON com todas as atividades, séries, campos extras e modelos. Guarde-o no Drive, e-mail ou outro local seguro."
      >
        <Button
          label="Exportar backup (JSON)"
          icon={Download}
          onPress={exportBackup}
          loading={busy === 'export'}
          disabled={!!busy && busy !== 'export'}
        />
      </SectionCard>

      <SectionCard title="Restaurar backup" hint="O arquivo é verificado por completo antes de qualquer alteração.">
        {pending ? (
          <BackupPreview
            fileName={pending.fileName}
            summary={pending.summary}
            busy={busy === 'restore'}
            onMerge={() => restore('merge')}
            onReplace={confirmReplace}
            onCancel={() => setPending(null)}
          />
        ) : (
          <Button
            label="Escolher arquivo de backup"
            icon={Upload}
            variant="secondary"
            onPress={pickBackup}
            loading={busy === 'import'}
            disabled={!!busy && busy !== 'import'}
          />
        )}
        {safetyCopies.length > 0 && !pending && (
          <View style={styles.copies}>
            <View style={styles.row}>
              <History size={14} color={colors.textMuted} />
              <Text style={styles.subTitle}>Cópias de segurança automáticas</Text>
            </View>
            {safetyCopies.slice(0, 3).map((c) => (
              <Button
                key={c.uri}
                label={c.name.replace('.json', '')}
                variant="ghost"
                onPress={() => openSafetyCopy(c)}
                disabled={!!busy}
              />
            ))}
          </View>
        )}
      </SectionCard>

      {FEATURES.csvReport && (
        <SectionCard
          title="Relatório"
          hint="Planilha CSV com uma linha por atividade: planejado, realizado, séries, campos extras e anotações. Abre no Excel, Google Planilhas ou LibreOffice."
        >
          <Button
            label="Exportar relatório (CSV)"
            icon={FileSpreadsheet}
            variant="secondary"
            onPress={exportCsv}
            loading={busy === 'csv'}
            disabled={!!busy && busy !== 'csv'}
          />
        </SectionCard>
      )}

      <SectionCard title="Sobre o aplicativo">
        <Info label="Versão" value={Constants.expoConfig?.version ?? '—'} />
        <Info label="Atividades registradas" value={String(counts.activities)} />
        <Info label="Semanas com atividades" value={String(counts.weeks)} />
        <Info label="Modelos salvos" value={String(counts.templates)} />
        <Info label="Versão do banco de dados" value={String(counts.schemaVersion)} />
        <View style={[styles.row, { marginTop: spacing.xs }]}>
          <ShieldCheck size={16} color={colors.accent} />
          <Text style={[styles.muted, { flex: 1 }]}>
            Funciona sem internet e sem conta. Seus dados ficam apenas neste aparelho; faça backups regularmente.
          </Text>
        </View>
      </SectionCard>
    </ScrollView>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  const styles = useStyles();
  return (
    <View style={styles.info}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={styles.text}>{value}</Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  text: { color: colors.text, fontSize: font.md },
  muted: { color: colors.textMuted, fontSize: font.sm, lineHeight: 19 },
  subTitle: { color: colors.textMuted, fontSize: font.sm, fontWeight: '600' },
  copies: { gap: spacing.xs },
  info: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
}));
