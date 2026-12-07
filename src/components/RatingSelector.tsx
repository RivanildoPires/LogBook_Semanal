import { RATING_MAX, RATING_MIN } from '@/constants/activity';
import { Select, type SelectOption } from './ui/Select';

const RATING_OPTIONS: SelectOption<number | null>[] = [
  { value: null, label: '—' },
  ...Array.from({ length: RATING_MAX - RATING_MIN + 1 }, (_, i) => ({
    value: RATING_MIN + i,
    label: String(RATING_MIN + i),
  })),
];

export function RatingSelector({
  value,
  onChange,
  label,
  invalid,
}: {
  value: number | null;
  onChange: (value: number | null) => void;
  label: string;
  invalid?: boolean;
}) {
  return (
    <Select value={value} options={RATING_OPTIONS} onChange={onChange} accessibilityLabel={label} invalid={invalid} />
  );
}
