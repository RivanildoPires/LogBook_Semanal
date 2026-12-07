import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { font, spacing } from '@/constants/theme';
import { makeStyles, useTheme } from '@/theme';

interface Props {
  icon: LucideIcon;
  title: string;
  description?: string;
  children?: ReactNode;
}

export function EmptyState({ icon: Icon, title, description, children }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.container}>
      <Icon size={36} color={colors.textFaint} strokeWidth={1.5} />
      <Text style={styles.title}>{title}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
      {children}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  container: { alignItems: 'center', justifyContent: 'center', padding: spacing.xxl, gap: spacing.sm },
  title: { color: colors.text, fontSize: font.lg, fontWeight: '600', textAlign: 'center' },
  description: { color: colors.textMuted, fontSize: font.md, textAlign: 'center', lineHeight: 21 },
}));
