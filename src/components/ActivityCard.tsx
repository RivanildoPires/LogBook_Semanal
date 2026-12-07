import { Bell, ChevronRight, Clock, Flame, Gauge } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { EXECUTED_STATUSES } from '@/constants/activity';
import { font, radius, spacing } from '@/constants/theme';
import type { Activity } from '@/types/activity';
import { formatMinutes } from '@/utils/date';
import { StatusBadge } from './StatusBadge';
import { makeStyles, useTheme, useStatusMeta } from '@/theme';

interface Props {
  activity: Activity;
  onPress: (activity: Activity) => void;
}

export const ActivityCard = memo(function ActivityCard({ activity, onPress }: Props) {
  const statusMeta = useStatusMeta();
  const styles = useStyles();
  const { colors } = useTheme();
  const accent = statusMeta[activity.status].color;
  const executed = EXECUTED_STATUSES.includes(activity.status);
  const minutes = executed ? activity.duration : activity.plannedDuration;
  const intensity = executed ? activity.intensity : activity.plannedIntensity;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${activity.name}, ${statusMeta[activity.status].label}`}
      onPress={() => onPress(activity)}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={[styles.stripe, { backgroundColor: accent }]} />
      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={1}>
          {activity.name}
        </Text>
        <View style={styles.meta}>
          <StatusBadge status={activity.status} />
          {minutes != null && (
            <Meta
              icon={<Clock size={13} color={colors.textMuted} />}
              text={`${formatMinutes(minutes)}${executed ? '' : ' plan.'}`}
            />
          )}
          {intensity != null && (
            <Meta icon={<Flame size={13} color={colors.textMuted} />} text={`${intensity}/5`} />
          )}
          {executed && activity.performance != null && (
            <Meta icon={<Gauge size={13} color={colors.textMuted} />} text={`${activity.performance}/5`} />
          )}
        </View>
      </View>
      {activity.scheduledTime && (
        <View
          style={styles.time}
          accessibilityLabel={`Às ${activity.scheduledTime}${activity.reminderMinutes != null ? ', com lembrete' : ''}`}
        >
          {activity.reminderMinutes != null && activity.status === 'planned' && (
            <Bell size={12} color={colors.accent} />
          )}
          <Text style={styles.timeText}>{activity.scheduledTime}</Text>
        </View>
      )}
      <ChevronRight size={18} color={colors.textFaint} />
    </Pressable>
  );
});

function Meta({ icon, text }: { icon: React.ReactNode; text: string }) {
  const styles = useStyles();
  return (
    <View style={styles.metaItem}>
      {icon}
      <Text style={styles.metaText}>{text}</Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingRight: spacing.md,
    overflow: 'hidden',
    minHeight: 64,
  },
  pressed: { backgroundColor: colors.surfaceElevated },
  stripe: { width: 3, alignSelf: 'stretch' },
  body: { flex: 1, paddingVertical: spacing.md, paddingHorizontal: spacing.md, gap: 6 },
  name: { color: colors.text, fontSize: font.md, fontWeight: '600' },
  time: {
    marginRight: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceElevated,
  },
  timeText: { color: colors.text, fontSize: font.xs, fontWeight: '700', fontVariant: ['tabular-nums'] },
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.md },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { color: colors.textMuted, fontSize: font.xs },
}));
