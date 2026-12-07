import { X } from 'lucide-react-native';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { font, radius, spacing } from '@/constants/theme';
import { TextField } from './ui/TextField';
import { makeStyles, useTheme } from '@/theme';

export function RowCard({ children, errors }: { children: ReactNode; errors: string[] }) {
  const styles = useStyles();
  return (
    <View style={styles.rowCard}>
      {children}
      {errors.map((e) => (
        <Text key={e} style={styles.error}>
          {e}
        </Text>
      ))}
    </View>
  );
}

export function RowLine({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return <View style={styles.line}>{children}</View>;
}

type InputProps = ComponentProps<typeof TextField> & { caption?: string; flex?: number };

export function RowInput({ caption, flex = 1, style, ...rest }: InputProps) {
  const styles = useStyles();
  return (
    <View style={{ flex, gap: 4 }}>
      {caption ? (
        <Text style={styles.caption} numberOfLines={1}>
          {caption}
        </Text>
      ) : null}
      <TextField style={[styles.input, style]} {...rest} />
    </View>
  );
}

export function RemoveRowButton({ onPress, label }: { onPress: () => void; label: string }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.remove, pressed && { backgroundColor: colors.border }]}
    >
      <X size={16} color={colors.textMuted} />
    </Pressable>
  );
}

export function rowErrors(errors: Record<string, string>, prefix: string): string[] {
  return [
    ...new Set(
      Object.entries(errors)
        .filter(([k]) => k.startsWith(`${prefix}.`))
        .map(([, v]) => v),
    ),
  ];
}

export const hasRowError = (errors: Record<string, string>, key: string) => key in errors;

const useStyles = makeStyles((colors) => ({
  rowCard: {
    backgroundColor: colors.background,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  line: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  caption: { color: colors.textFaint, fontSize: font.xs },
  input: { minHeight: 46, fontSize: font.md, paddingHorizontal: spacing.md },
  remove: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  error: { color: colors.danger, fontSize: font.xs },
}));
