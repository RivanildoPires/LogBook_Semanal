import type { ActivityCustomField, ActivitySeries } from './activity';

export interface TemplateActivity {
  weekday: number;
  name: string;
  scheduledTime: string | null;
  reminderMinutes: number | null;
  plannedDuration: number | null;
  plannedIntensity: number | null;
  series: ActivitySeries[];
  customFields: ActivityCustomField[];
}

export interface WeeklyTemplate {
  id: number;
  name: string;
  createdAt: string;
  activities: TemplateActivity[];
}
