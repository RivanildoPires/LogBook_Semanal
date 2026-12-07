import type { ActivityStatus } from '@/types/activity';

export const ACTIVITY_STATUSES: readonly ActivityStatus[] = [
  'planned',
  'completed',
  'partial',
  'missed',
] as const;

export const STATUS_LABELS: Record<ActivityStatus, string> = {
  planned: 'Planejada',
  completed: 'Concluída',
  partial: 'Parcial',
  missed: 'Não realizada',
};

export const RATING_MIN = 1;
export const RATING_MAX = 5;
export const NAME_MAX_LENGTH = 80;
export const TEXT_MAX_LENGTH = 2000;
export const DURATION_MAX_MINUTES = 24 * 60;
export const REPS_MAX = 9999;
export const FIELD_NAME_MAX_LENGTH = 40;
export const FIELD_UNIT_MAX_LENGTH = 12;

export const EXECUTED_STATUSES: readonly ActivityStatus[] = ['completed', 'partial'];
