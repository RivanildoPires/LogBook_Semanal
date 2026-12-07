import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { font, radius, spacing } from '@/constants/theme';
import type { ISODate } from '@/types/activity';
import { MONTHS, formatDateBR, startOfWeek, addDays, toISODate, today, WEEKDAY_SHORT } from '@/utils/date';
import { useInputStyles } from './TextField';
import { makeStyles, useTheme } from '@/theme';

interface Props {
  value: ISODate;
  onChange: (value: ISODate) => void;
  invalid?: boolean;
}

export function DateField({ value, onChange, invalid }: Props) {
  const inputStyles = useInputStyles();
  const styles = useStyles();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Dia: ${formatDateBR(value)}`}
        onPress={() => setOpen(true)}
        style={[inputStyles.base, styles.trigger, open && inputStyles.focused, invalid && inputStyles.invalid]}
      >
        <Text style={styles.value}>{formatDateBR(value)}</Text>
        <ChevronDown size={18} color={colors.textMuted} />
      </Pressable>
      {open && (
        <CalendarModal
          value={value}
          onClose={() => setOpen(false)}
          onSelect={(d) => {
            setOpen(false);
            onChange(d);
          }}
        />
      )}
    </>
  );
}

function CalendarModal({
  value,
  onClose,
  onSelect,
}: {
  value: ISODate;
  onClose: () => void;
  onSelect: (d: ISODate) => void;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [year, setYear] = useState(() => Number(value.slice(0, 4)));
  const [month, setMonth] = useState(() => Number(value.slice(5, 7)) - 1);
  const todayIso = today();

  const days = useMemo(() => {
    const first = toISODate(new Date(year, month, 1, 12));
    const gridStart = startOfWeek(first);
    return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  }, [year, month]);

  const shiftMonth = (delta: number) => {
    const d = new Date(year, month + delta, 1, 12);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  };

  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.header}>
            <Pressable hitSlop={12} onPress={() => shiftMonth(-1)} accessibilityLabel="Mês anterior">
              <ChevronLeft size={22} color={colors.text} />
            </Pressable>
            <Text style={styles.title}>
              {MONTHS[month]} {year}
            </Text>
            <Pressable hitSlop={12} onPress={() => shiftMonth(1)} accessibilityLabel="Próximo mês">
              <ChevronRight size={22} color={colors.text} />
            </Pressable>
          </View>

          <View style={styles.grid}>
            {WEEKDAY_SHORT.map((w) => (
              <Text key={w} style={[styles.cell, styles.weekday]}>
                {w.charAt(0)}
              </Text>
            ))}
            {days.map((d) => {
              const inMonth = d.startsWith(monthPrefix);
              const selected = d === value;
              const isToday = d === todayIso;
              return (
                <Pressable
                  key={d}
                  onPress={() => onSelect(d)}
                  accessibilityLabel={formatDateBR(d)}
                  accessibilityState={{ selected }}
                  style={styles.cell}
                >
                  <View style={[styles.day, isToday && styles.today, selected && styles.selected]}>
                    <Text
                      style={[
                        styles.dayText,
                        !inMonth && styles.outside,
                        selected && styles.selectedText,
                      ]}
                    >
                      {Number(d.slice(8))}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>

          <Pressable style={styles.todayButton} onPress={() => onSelect(todayIso)}>
            <Text style={styles.todayButtonText}>Hoje</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  trigger: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  value: { color: colors.text, fontSize: font.lg },
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'center', padding: spacing.lg },
  sheet: { backgroundColor: colors.surfaceElevated, borderRadius: radius.xl, padding: spacing.lg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
    marginBottom: spacing.md,
  },
  title: { color: colors.text, fontSize: font.lg, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 3 },
  weekday: { color: colors.textFaint, fontSize: font.xs, textAlign: 'center', paddingVertical: spacing.sm },
  day: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  today: { borderWidth: 1, borderColor: colors.accent },
  selected: { backgroundColor: colors.accent, borderWidth: 0 },
  dayText: { color: colors.text, fontSize: font.md },
  outside: { color: colors.textFaint },
  selectedText: { color: colors.onAccent, fontWeight: '700' },
  todayButton: { alignSelf: 'center', marginTop: spacing.md, padding: spacing.sm },
  todayButtonText: { color: colors.accent, fontSize: font.md, fontWeight: '600' },
}));
