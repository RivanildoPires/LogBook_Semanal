import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { font, radius, spacing } from '@/constants/theme';
import type { ActivityDetails } from '@/types/activity';
import { WEEKDAY_SHORT, formatDayMonth, weekdayIndex } from '@/utils/date';
import { ComparisonTable } from './ComparisonTable';
import { StatusBadge } from './StatusBadge';
import { makeStyles, useTheme } from '@/theme';

interface Props {
  activity: ActivityDetails;
  onPress: (activity: ActivityDetails) => void;
}

export const ActivityComparisonCard = memo(function ActivityComparisonCard({ activity: a, onPress }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => onPress(a)}
      accessibilityRole="button"
      accessibilityLabel={`Editar ${a.name}`}
      style={({ pressed }) => [styles.card, pressed && { backgroundColor: colors.surfaceElevated }]}
    >
      <View style={styles.header}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.name} numberOfLines={1}>
            {a.name}
          </Text>
          <Text style={styles.date}>
            {WEEKDAY_SHORT[weekdayIndex(a.date)]} · {formatDayMonth(a.date)}
          </Text>
        </View>
        <StatusBadge status={a.status} />
      </View>
      <ComparisonTable activity={a} />
    </Pressable>
  );
});

const useStyles = makeStyles((colors) => ({
  card: { backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.lg, gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  name: { color: colors.text, fontSize: font.md, fontWeight: '600' },
  date: { color: colors.textMuted, fontSize: font.xs },
}));
