import { FileCheck2, Merge, RefreshCcw } from 'lucide-react-native';
import { Text, View } from 'react-native';
import { font, radius, spacing } from '@/constants/theme';
import type { BackupSummary } from '@/services/backupService';
import { formatDateBR } from '@/utils/date';
import { Button } from './ui/Button';
import { makeStyles, useTheme } from '@/theme';

interface Props {
  fileName: string;
  summary: BackupSummary;
  busy: boolean;
  onMerge: () => void;
  onReplace: () => void;
  onCancel: () => void;
}

const fmtTs = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
};

export function BackupPreview({ fileName, summary: s, busy, onMerge, onReplace, onCancel }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.box}>
      <View style={styles.header}>
        <FileCheck2 size={18} color={colors.accent} />
        <Text style={styles.title} numberOfLines={1}>
          {fileName}
        </Text>
      </View>
      <Text style={styles.line}>Arquivo válido. Nada foi alterado ainda.</Text>
      <Text style={styles.line}>
        {s.activities} atividades · {s.templates} modelos
        {s.firstDate && s.lastDate ? ` · de ${formatDateBR(s.firstDate)} a ${formatDateBR(s.lastDate)}` : ''}
      </Text>
      <Text style={styles.line}>Backup criado em {fmtTs(s.exportedAt)}</Text>

      <Button label="Adicionar aos dados atuais" icon={Merge} onPress={onMerge} loading={busy} />
      <Text style={styles.help}>
        Mantém tudo o que já está no app e adiciona apenas os registros que ainda não existem.
      </Text>
      <Button label="Substituir todos os dados" icon={RefreshCcw} variant="danger" onPress={onReplace} disabled={busy} />
      <Text style={styles.help}>
        Apaga os dados atuais e restaura exatamente o backup. Antes disso, uma cópia de segurança dos dados atuais é
        salva automaticamente.
      </Text>
      <Button label="Cancelar" variant="ghost" onPress={onCancel} disabled={busy} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  box: {
    backgroundColor: colors.background,
    borderColor: colors.accent,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { color: colors.text, fontSize: font.md, fontWeight: '600', flex: 1 },
  line: { color: colors.textMuted, fontSize: font.sm },
  help: { color: colors.textFaint, fontSize: font.xs, lineHeight: 17, marginBottom: spacing.xs },
}));
