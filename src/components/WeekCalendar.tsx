import { Pressable, Text, View } from 'react-native';
import { font, radius, spacing } from '@/constants/theme';
import type { ISODate } from '@/types/activity';
import type { DaySummary } from '@/services/statisticsService';
import { WEEKDAY_SHORT, WEEKDAY_LONG, formatDateBR, today } from '@/utils/date';
import { makeStyles, useStatusMeta } from '@/theme';

const MAX_DOTS = 4;

interface Props {
  days: DaySummary[];
  selectedDate?: ISODate | null;
  onDayPress?: (date: ISODate) => void;
}

export function WeekCalendar({ days, selectedDate, onDayPress }: Props) {
  const statusMeta = useStatusMeta();
  const styles = useStyles();
  const todayIso = today();
  return (
    <View style={styles.row}>
      {days.map((d, i) => {
        const isToday = d.date === todayIso;
        const isSelected = d.date === selectedDate;
        const extra = d.statuses.length - MAX_DOTS;
        return (
          <Pressable
            key={d.date}
            onPress={() => onDayPress?.(d.date)}
            disabled={!onDayPress}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={`${WEEKDAY_LONG[i]}, ${formatDateBR(d.date)}: ${d.statuses.length} atividade(s)`}
            style={({ pressed }) => [
              styles.day,
              isToday && styles.today,
              isSelected && styles.selected,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.weekday, isToday && styles.todayText]}>{WEEKDAY_SHORT[i]}</Text>
            <Text style={[styles.number, isToday && styles.todayText]}>{Number(d.date.slice(8))}</Text>
            <View style={styles.dots}>
              {d.statuses.slice(0, MAX_DOTS).map((s, j) => (
                <View key={j} style={[styles.dot, { backgroundColor: statusMeta[s].color }]} />
              ))}
              {extra > 0 && <Text style={styles.more}>+{extra}</Text>}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: 'row', gap: spacing.xs },
  day: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  today: { borderWidth: 1, borderColor: colors.accent },
  selected: { borderWidth: 1.5, borderColor: colors.text, backgroundColor: colors.surfaceElevated },
  pressed: { backgroundColor: colors.surfaceElevated },
  weekday: { color: colors.textMuted, fontSize: font.xs },
  number: { color: colors.text, fontSize: font.lg, fontWeight: '600' },
  todayText: { color: colors.accent },
  dots: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 3, minHeight: 6, paddingHorizontal: 2 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  more: { color: colors.textMuted, fontSize: 9, lineHeight: 10 },
}));
