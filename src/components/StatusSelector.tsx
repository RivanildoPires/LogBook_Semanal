import { ACTIVITY_STATUSES, STATUS_LABELS } from '@/constants/activity';
import type { ActivityStatus } from '@/types/activity';
import { Select, type SelectOption } from './ui/Select';

const STATUS_OPTIONS: SelectOption<ActivityStatus>[] = ACTIVITY_STATUSES.map((s) => ({
  value: s,
  label: STATUS_LABELS[s],
}));

export function StatusSelector({
  value,
  onChange,
}: {
  value: ActivityStatus;
  onChange: (value: ActivityStatus) => void;
}) {
  return <Select value={value} options={STATUS_OPTIONS} onChange={onChange} accessibilityLabel="Status" />;
}
