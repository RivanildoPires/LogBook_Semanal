import { ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { font, radius, spacing } from '@/constants/theme';
import { useInputStyles } from './TextField';
import { makeStyles, useTheme } from '@/theme';

export interface SelectOption<T> {
  value: T;
  label: string;
}

interface Props<T> {
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
  accessibilityLabel: string;
  invalid?: boolean;
}

export function Select<T>({ value, options, onChange, accessibilityLabel, invalid }: Props<T>) {
  const inputStyles = useInputStyles();
  const styles = useStyles();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${accessibilityLabel}: ${selected?.label ?? ''}`}
        onPress={() => setOpen(true)}
        style={[inputStyles.base, styles.trigger, open && inputStyles.focused, invalid && inputStyles.invalid]}
      >
        <Text style={styles.value} numberOfLines={1}>
          {selected?.label ?? ''}
        </Text>
        <ChevronDown size={18} color={colors.textMuted} />
      </Pressable>

      <OptionSheet
        visible={open}
        options={options}
        value={value}
        onClose={() => setOpen(false)}
        onSelect={(v) => {
          setOpen(false);
          onChange(v);
        }}
      />
    </>
  );
}

interface SheetProps<T> {
  visible: boolean;
  options: readonly SelectOption<T>[];
  value: T;
  onClose: () => void;
  onSelect: (value: T) => void;
}

function OptionSheet<T>({ visible, options, value, onClose, onSelect }: SheetProps<T>) {
  const styles = useStyles();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Fechar">
        <Pressable style={styles.sheet} onPress={() => {}}>
          <ScrollView bounces={false}>
            {options.map((option, i) => {
              const active = option.value === value;
              return (
                <Pressable
                  key={String(option.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  onPress={() => onSelect(option.value)}
                  style={({ pressed }) => [
                    styles.option,
                    i > 0 && styles.divider,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.optionText}>{option.label}</Text>
                  <View style={[styles.radio, active && styles.radioActive]}>
                    {active && <View style={styles.radioDot} />}
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  trigger: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  value: { color: colors.text, fontSize: font.lg, flex: 1 },
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  sheet: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.xl,
    maxHeight: '70%',
    overflow: 'hidden',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
  },
  divider: { borderTopColor: colors.borderStrong, borderTopWidth: StyleSheet.hairlineWidth },
  pressed: { backgroundColor: colors.border },
  optionText: { color: colors.text, fontSize: font.xl },
  radio: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: { borderColor: colors.info },
  radioDot: { width: 13, height: 13, borderRadius: 7, backgroundColor: colors.info },
}));
