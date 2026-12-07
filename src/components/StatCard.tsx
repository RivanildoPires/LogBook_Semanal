import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { font, radius, spacing } from '@/constants/theme';
import { makeStyles, useTheme } from '@/theme';

interface Props {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
}

export function StatCard({ icon: Icon, title, children }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Icon size={16} color={colors.accent} />
        <Text style={styles.title}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

export function PlannedDoneValues({ planned, done }: { planned: string; done: string }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.pair}>
      <View style={styles.pairItem}>
        <Text style={styles.caption}>Planejado</Text>
        <Text style={styles.value}>{planned}</Text>
      </View>
      <View style={styles.pairItem}>
        <Text style={styles.caption}>Realizado</Text>
        <Text style={[styles.value, { color: colors.accent }]}>{done}</Text>
      </View>
    </View>
  );
}

export function StatNote({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return <Text style={styles.note}>{children}</Text>;
}

const useStyles = makeStyles((colors) => ({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { color: colors.text, fontSize: font.md, fontWeight: '700' },
  pair: { flexDirection: 'row', gap: spacing.lg },
  pairItem: { flex: 1, gap: 2 },
  caption: { color: colors.textMuted, fontSize: font.xs },
  value: { color: colors.text, fontSize: font.xl, fontWeight: '700' },
  note: { color: colors.textMuted, fontSize: font.xs, lineHeight: 17 },
}));
