import type { ReactNode } from 'react';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { font, spacing } from '@/constants/theme';
import { makeStyles } from '@/theme';

interface Props {
  label: string;
  error?: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

export function FormField({ label, error, style, children }: Props) {
  const styles = useStyles();
  return (
    <View style={[styles.field, style]}>
      <Text style={styles.label}>{label}</Text>
      {children}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

export function FormRow({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return <View style={styles.row}>{children}</View>;
}

const useStyles = makeStyles((colors) => ({
  field: { gap: spacing.sm, flex: 1 },
  row: { flexDirection: 'row', gap: spacing.lg },
  label: { color: colors.textMuted, fontSize: font.sm },
  error: { color: colors.danger, fontSize: font.xs },
}));
