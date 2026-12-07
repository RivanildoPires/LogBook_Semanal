import { View } from 'react-native';
import { radius } from '@/constants/theme';
import { makeStyles, useStatusMeta, useTheme } from '@/theme';

interface Props {
  completed: number;
  partial: number;
  missed: number;
  total: number;
  height?: number;
}

export function StatusProgressBar({ completed, partial, missed, total, height = 8 }: Props) {
  const statusMeta = useStatusMeta();
  const styles = useStyles();
  const segments = [
    { value: completed, color: statusMeta.completed.color },
    { value: partial, color: statusMeta.partial.color },
    { value: missed, color: statusMeta.missed.color },
  ];
  return (
    <View
      style={[styles.track, { height, borderRadius: height / 2 }]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: total, now: completed + partial + missed }}
    >
      {total > 0 &&
        segments.map((s, i) =>
          s.value > 0 ? (
            <View key={i} style={{ width: `${(s.value / total) * 100}%`, backgroundColor: s.color }} />
          ) : null,
        )}
    </View>
  );
}

export function ValueBar({ ratio, color }: { ratio: number; color?: string }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const width = `${Math.max(0, Math.min(1, ratio)) * 100}%` as const;
  return (
    <View style={[styles.track, { height: 6, borderRadius: radius.pill }]}>
      <View style={{ width, backgroundColor: color ?? colors.accent }} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  track: { flexDirection: 'row', overflow: 'hidden', backgroundColor: colors.border },
}));
