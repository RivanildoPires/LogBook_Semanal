import { Pressable, ScrollView, Text } from 'react-native';
import { font, radius, spacing } from '@/constants/theme';
import { makeStyles } from '@/theme';

interface Chip<T> {
  value: T;
  label: string;
}

interface Props<T> {
  chips: readonly Chip<T>[];
  isSelected: (value: T) => boolean;
  onPress: (value: T) => void;
  accessibilityLabel: string;
}

export function ChipGroup<T>({ chips, isSelected, onPress, accessibilityLabel }: Props<T>) {
  const styles = useStyles();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityLabel={accessibilityLabel}
    >
      {chips.map((c) => {
        const selected = isSelected(c.value);
        return (
          <Pressable
            key={String(c.value)}
            onPress={() => onPress(c.value)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={({ pressed }) => [styles.chip, selected && styles.selected, pressed && styles.pressed]}
          >
            <Text style={[styles.text, selected && styles.selectedText]}>{c.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { gap: spacing.sm, paddingRight: spacing.lg },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  selected: { backgroundColor: colors.accentMuted, borderColor: colors.accent },
  pressed: { opacity: 0.8 },
  text: { color: colors.textMuted, fontSize: font.sm },
  selectedText: { color: colors.accent, fontWeight: '600' },
}));
