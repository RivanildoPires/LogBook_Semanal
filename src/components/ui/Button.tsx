import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, Pressable, Text, type StyleProp, type ViewStyle } from 'react-native';
import { font, radius, spacing } from '@/constants/theme';
import type { ThemeColors } from '@/constants/theme';
import { makeStyles, useTheme, type ColorScheme } from '@/theme';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';

interface Props {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: LucideIcon;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

function variantColors(variant: Variant, colors: ThemeColors, scheme: ColorScheme) {
  switch (variant) {
    case 'primary':
      return { bg: colors.accent, fg: colors.onAccent, border: colors.accent };
    case 'secondary':
      return { bg: colors.surfaceElevated, fg: colors.text, border: colors.border };
    case 'danger':
      return { bg: 'transparent', fg: colors.dangerText, border: scheme === 'light' ? colors.danger : colors.dangerMuted };
    case 'ghost':
      return { bg: 'transparent', fg: colors.accent, border: 'transparent' };
  }
}

export function Button({ label, onPress, variant = 'primary', icon: Icon, loading, disabled, style }: Props) {
  const styles = useStyles();
  const { colors, scheme } = useTheme();
  const v = variantColors(variant, colors, scheme);
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: v.bg, borderColor: v.border },
        pressed && styles.pressed,
        inactive && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <>
          {Icon && <Icon size={18} color={v.fg} />}
          <Text style={[styles.label, { color: v.fg }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

export function LinkButton({ label, onPress }: { label: string; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" style={styles.link}>
      <Text style={styles.linkText}>{label}</Text>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  base: {
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
  },
  label: { fontSize: font.md, fontWeight: '600' },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.5 },
  link: { alignSelf: 'flex-start', paddingVertical: spacing.xs, paddingHorizontal: spacing.sm },
  linkText: { color: colors.accent, fontSize: font.md },
}));
