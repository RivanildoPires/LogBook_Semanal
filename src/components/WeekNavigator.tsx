import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import { font, radius, spacing } from '@/constants/theme';
import type { ISODate } from '@/types/activity';
import { addDays, formatWeekRange, startOfWeek, today, weekLabel } from '@/utils/date';
import { makeStyles, useTheme } from '@/theme';

interface Props {
  weekStart: ISODate;
  onChange: (weekStart: ISODate) => void;
}

export function WeekNavigator({ weekStart, onChange }: Props) {
  const styles = useStyles();
  const current = startOfWeek(today());
  const isCurrent = weekStart === current;
  return (
    <View style={styles.row}>
      <NavButton label="Semana anterior" onPress={() => onChange(addDays(weekStart, -7))} direction="prev" />
      <View style={styles.center}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{weekLabel(weekStart)}</Text>
          {isCurrent ? (
            <Text style={styles.currentTag}>Atual</Text>
          ) : (
            <Pressable
              onPress={() => onChange(current)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Voltar para a semana atual"
            >
              <Text style={styles.todayLink}>Hoje</Text>
            </Pressable>
          )}
        </View>
        <Text style={styles.range}>{formatWeekRange(weekStart)}</Text>
      </View>
      <NavButton label="Próxima semana" onPress={() => onChange(addDays(weekStart, 7))} direction="next" />
    </View>
  );
}

function NavButton({ label, onPress, direction }: { label: string; onPress: () => void; direction: 'prev' | 'next' }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const Icon = direction === 'prev' ? ChevronLeft : ChevronRight;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.nav, pressed && { backgroundColor: colors.surfaceElevated }]}
    >
      <Icon size={22} color={colors.text} />
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  center: { flex: 1, alignItems: 'center', gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { color: colors.text, fontSize: font.xl, fontWeight: '700' },
  range: { color: colors.textMuted, fontSize: font.sm },
  currentTag: {
    color: colors.accent,
    backgroundColor: colors.accentMuted,
    fontSize: font.xs,
    fontWeight: '600',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  todayLink: { color: colors.accent, fontSize: font.sm, fontWeight: '600' },
  nav: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
