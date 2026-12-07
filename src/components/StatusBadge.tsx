import { StyleSheet, Text, View } from 'react-native';
import { font, radius, spacing } from '@/constants/theme';
import { useStatusMeta } from '@/theme';
import type { ActivityStatus } from '@/types/activity';

export function StatusBadge({ status }: { status: ActivityStatus }) {
  const meta = useStatusMeta()[status];
  return (
    <View style={[styles.badge, { backgroundColor: meta.background }]}>
      <View style={[styles.dot, { backgroundColor: meta.color }]} />
      <Text style={[styles.text, { color: meta.text }]}>{meta.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  text: { fontSize: font.xs, fontWeight: '600' },
});
