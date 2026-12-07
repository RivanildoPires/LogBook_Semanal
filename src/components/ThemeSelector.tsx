import { Moon, Smartphone, Sun, type LucideIcon } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import { font, radius, spacing } from '@/constants/theme';
import { makeStyles, useTheme, type ThemePreference } from '@/theme';
import { getErrorMessage } from '@/types/errors';
import { useToast } from './ui/Toast';

const OPTIONS: { value: ThemePreference; label: string; hint: string; icon: LucideIcon }[] = [
  { value: 'dark', label: 'Escuro', hint: 'Padrão do aplicativo', icon: Moon },
  { value: 'light', label: 'Claro', hint: 'Fundo branco', icon: Sun },
  { value: 'system', label: 'Sistema', hint: 'Segue a configuração do celular', icon: Smartphone },
];

export function ThemeSelector() {
  const styles = useStyles();
  const { colors, preference, setPreference } = useTheme();
  const toast = useToast();

  return (
    <View style={styles.list} accessibilityRole="radiogroup">
      {OPTIONS.map((o) => {
        const selected = o.value === preference;
        return (
          <Pressable
            key={o.value}
            onPress={() => setPreference(o.value).catch((e) => toast.error(getErrorMessage(e)))}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={`Tema ${o.label}`}
            style={({ pressed }) => [styles.option, selected && styles.selected, pressed && styles.pressed]}
          >
            <o.icon size={18} color={selected ? colors.accent : colors.textMuted} />
            <View style={styles.texts}>
              <Text style={styles.label}>{o.label}</Text>
              <Text style={styles.hint}>{o.hint}</Text>
            </View>
            <View style={[styles.radio, selected && styles.radioOn]}>{selected && <View style={styles.dot} />}</View>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  list: { gap: spacing.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  selected: { borderColor: colors.accent, backgroundColor: colors.accentMuted },
  pressed: { opacity: 0.8 },
  texts: { flex: 1, gap: 2 },
  label: { color: colors.text, fontSize: font.md, fontWeight: '600' },
  hint: { color: colors.textMuted, fontSize: font.xs },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: colors.accent },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent },
}));
