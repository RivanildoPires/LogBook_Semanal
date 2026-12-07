import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { font, radius, spacing } from '@/constants/theme';
import { makeStyles, useTheme } from '@/theme';
import { isValidTime, parseTime, toTime } from '@/utils/time';
import { useInputStyles } from './TextField';

interface Props {
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
}

const HOURS = Array.from({ length: 24 }, (_, h) => h);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);

export function TimeField({ value, onChange, invalid }: Props) {
  const inputStyles = useInputStyles();
  const styles = useStyles();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Horário: ${value || 'sem horário'}`}
        onPress={() => setOpen(true)}
        style={[inputStyles.base, styles.trigger, open && inputStyles.focused, invalid && inputStyles.invalid]}
      >
        <Text style={value ? styles.value : styles.placeholder}>{value || '—'}</Text>
        <ChevronDown size={18} color={colors.textMuted} />
      </Pressable>
      {open && (
        <TimeModal
          value={value}
          onClose={() => setOpen(false)}
          onSelect={(t) => {
            setOpen(false);
            onChange(t);
          }}
        />
      )}
    </>
  );
}

function TimeModal({
  value,
  onClose,
  onSelect,
}: {
  value: string;
  onClose: () => void;
  onSelect: (t: string) => void;
}) {
  const styles = useStyles();
  const initial = isValidTime(value) ? parseTime(value) : { hours: 7, minutes: 0 };
  const [hours, setHours] = useState(initial.hours);
  const [minutes, setMinutes] = useState(initial.minutes);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.preview}>
            <Spinner label="hora" value={hours} max={24} onChange={setHours} />
            <Text style={styles.previewText}>:</Text>
            <Spinner label="minutos" value={minutes} max={60} onChange={setMinutes} />
          </View>
          <ScrollView bounces={false} style={{ maxHeight: 420 }}>
            <Text style={styles.section}>Hora</Text>
            <Grid items={HOURS} selected={hours} onPress={setHours} />
            <Text style={styles.section}>Minutos (use as setas para ajustar de 1 em 1)</Text>
            <Grid items={MINUTES} selected={minutes} onPress={setMinutes} />
          </ScrollView>
          <View style={styles.actions}>
            <Pressable onPress={() => onSelect('')} hitSlop={8} accessibilityRole="button" style={styles.action}>
              <Text style={styles.secondaryText}>Sem horário</Text>
            </Pressable>
            <Pressable
              onPress={() => onSelect(toTime(hours, minutes))}
              hitSlop={8}
              accessibilityRole="button"
              style={[styles.action, styles.confirm]}
            >
              <Text style={styles.confirmText}>Confirmar</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function Spinner({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (n: number) => void;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const step = (delta: number) => onChange((value + delta + max) % max);
  return (
    <View
      style={styles.spinner}
      accessibilityRole="adjustable"
      accessibilityLabel={`${label}: ${value}`}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
    >
      <Pressable onPress={() => step(1)} hitSlop={6} style={styles.arrow} accessibilityLabel={`Aumentar ${label}`}>
        <ChevronUp size={22} color={colors.text} />
      </Pressable>
      <Text style={styles.previewText}>{String(value).padStart(2, '0')}</Text>
      <Pressable onPress={() => step(-1)} hitSlop={6} style={styles.arrow} accessibilityLabel={`Diminuir ${label}`}>
        <ChevronDown size={22} color={colors.text} />
      </Pressable>
    </View>
  );
}

function Grid({ items, selected, onPress }: { items: number[]; selected: number; onPress: (n: number) => void }) {
  const styles = useStyles();
  return (
    <View style={styles.grid}>
      {items.map((n) => {
        const active = n === selected;
        return (
          <Pressable
            key={n}
            onPress={() => onPress(n)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={styles.cell}
          >
            <View style={[styles.chip, active && styles.chipActive]}>
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{String(n).padStart(2, '0')}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  value: { color: colors.text, fontSize: font.lg },
  placeholder: { color: colors.textFaint, fontSize: font.lg },
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  sheet: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  previewText: {
    color: colors.text,
    fontSize: 34,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  spinner: { alignItems: 'center' },
  arrow: {
    width: 56,
    height: 32,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  section: {
    color: colors.textMuted,
    fontSize: font.sm,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 6}%`, alignItems: 'center', paddingVertical: 3 },
  chip: {
    width: 44,
    height: 36,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: colors.accent },
  chipText: { color: colors.text, fontSize: font.md },
  chipTextActive: { color: colors.onAccent, fontWeight: '700' },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  action: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  secondaryText: {
    color: colors.textMuted,
    fontSize: font.md,
    fontWeight: '600',
  },
  confirm: { backgroundColor: colors.accent },
  confirmText: { color: colors.onAccent, fontSize: font.md, fontWeight: '700' },
}));
