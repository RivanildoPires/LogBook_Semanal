export type ActivityStatus = 'planned' | 'completed' | 'partial' | 'missed';

export type ISODate = string;

export interface Activity {
  id: number;
  weekId: number;
  name: string;
  date: ISODate;
  status: ActivityStatus;
  scheduledTime: string | null;
  reminderMinutes: number | null;
  plannedDuration: number | null;
  plannedIntensity: number | null;
  duration: number | null;
  intensity: number | null;
  performance: number | null;
  difficulties: string | null;
  observations: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ActivitySeries {
  label: string | null;
  plannedReps: number | null;
  reps: number | null;
  load: number | null;
}

export interface ActivityCustomField {
  name: string;
  unit: string | null;
  plannedValue: number | null;
  actualValue: number | null;
}

export interface ActivityDetails extends Activity {
  series: ActivitySeries[];
  customFields: ActivityCustomField[];
}

export interface ActivityInput {
  name: string;
  date: ISODate;
  status: ActivityStatus;
  scheduledTime: string | null;
  reminderMinutes: number | null;
  plannedDuration: number | null;
  plannedIntensity: number | null;
  duration: number | null;
  intensity: number | null;
  performance: number | null;
  difficulties: string | null;
  observations: string | null;
  series: ActivitySeries[];
  customFields: ActivityCustomField[];
}

export interface Week {
  id: number;
  startDate: ISODate;
  endDate: ISODate;
  createdAt: string;
}

export interface WeekOverview {
  startDate: ISODate;
  total: number;
  completed: number;
  partial: number;
  missed: number;
  plannedMinutes: number;
  doneMinutes: number;
}
