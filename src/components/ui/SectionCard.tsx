import type { ReactNode } from 'react';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { font, radius, spacing } from '@/constants/theme';
import { makeStyles } from '@/theme';

interface Props {
  title?: string;
  hint?: string;
  action?: ReactNode;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

export function SectionCard({ title, hint, action, style, children }: Props) {
  const styles = useStyles();
  return (
    <View style={[styles.card, style]}>
      {(title || action) && (
        <View style={styles.header}>
          {title ? <Text style={styles.title}>{title}</Text> : <View />}
          {action}
        </View>
      )}
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      {children}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.xl, gap: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  title: { color: colors.text, fontSize: font.md, fontWeight: '700', letterSpacing: 0.2 },
  hint: { color: colors.textMuted, fontSize: font.sm, lineHeight: 19, marginTop: -spacing.sm },
}));
