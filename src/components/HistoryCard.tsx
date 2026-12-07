import { ChevronRight, Clock, MessageSquareText } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { EXECUTED_STATUSES, STATUS_LABELS } from '@/constants/activity';
import { font, radius, spacing } from '@/constants/theme';
import type { Activity } from '@/types/activity';
import { WEEKDAY_SHORT, formatDayMonth, formatMinutes, weekdayIndex } from '@/utils/date';
import { StatusBadge } from './StatusBadge';
import { makeStyles, useTheme } from '@/theme';

interface Props {
  activity: Activity;
  onPress: (activity: Activity) => void;
}

export const HistoryCard = memo(function HistoryCard({ activity: a, onPress }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const executed = EXECUTED_STATUSES.includes(a.status);
  const minutes = executed ? a.duration : a.plannedDuration;
  const note = [a.difficulties && `Dificuldades: ${a.difficulties}`, a.observations && `Obs.: ${a.observations}`]
    .filter(Boolean)
    .join('  ·  ');

  return (
    <Pressable
      onPress={() => onPress(a)}
      accessibilityRole="button"
      accessibilityLabel={`${a.name}, ${formatDayMonth(a.date)}, ${STATUS_LABELS[a.status]}`}
      style={({ pressed }) => [styles.card, pressed && { backgroundColor: colors.surfaceElevated }]}
    >
      <View style={styles.date}>
        <Text style={styles.weekday}>{WEEKDAY_SHORT[weekdayIndex(a.date)]}</Text>
        <Text style={styles.day}>{formatDayMonth(a.date)}</Text>
      </View>
      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={1}>
          {a.name}
        </Text>
        <View style={styles.meta}>
          <StatusBadge status={a.status} />
          {minutes != null && (
            <View style={styles.metaItem}>
              <Clock size={13} color={colors.textMuted} />
              <Text style={styles.metaText}>
                {formatMinutes(minutes)}
                {executed ? '' : ' plan.'}
              </Text>
            </View>
          )}
        </View>
        {note ? (
          <View style={styles.note}>
            <MessageSquareText size={13} color={colors.textFaint} />
            <Text style={styles.noteText} numberOfLines={2}>
              {note}
            </Text>
          </View>
        ) : null}
      </View>
      <ChevronRight size={18} color={colors.textFaint} />
    </Pressable>
  );
});

const useStyles = makeStyles((colors) => ({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  date: { width: 44, alignItems: 'center' },
  weekday: { color: colors.textFaint, fontSize: font.xs },
  day: { color: colors.text, fontSize: font.sm, fontWeight: '600' },
  body: { flex: 1, gap: 6 },
  name: { color: colors.text, fontSize: font.md, fontWeight: '600' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flexWrap: 'wrap' },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { color: colors.textMuted, fontSize: font.xs },
  note: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  noteText: { color: colors.textMuted, fontSize: font.xs, flex: 1, lineHeight: 16 },
}));
