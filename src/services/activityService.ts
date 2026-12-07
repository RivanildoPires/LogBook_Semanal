import type { SQLiteDatabase } from 'expo-sqlite';
import {
  ACTIVITY_STATUSES,
  DURATION_MAX_MINUTES,
  FIELD_NAME_MAX_LENGTH,
  FIELD_UNIT_MAX_LENGTH,
  NAME_MAX_LENGTH,
  RATING_MAX,
  RATING_MIN,
  REPS_MAX,
  TEXT_MAX_LENGTH,
} from '@/constants/activity';
import * as activityRepo from '@/database/repositories/activityRepository';
import * as fieldRepo from '@/database/repositories/customFieldRepository';
import * as seriesRepo from '@/database/repositories/seriesRepository';
import { getOrCreateWeek } from '@/database/repositories/weekRepository';
import type {
  Activity,
  ActivityCustomField,
  ActivityDetails,
  ActivityInput,
  ActivitySeries,
  ActivityStatus,
  ISODate,
} from '@/types/activity';
import { AppError, ValidationError } from '@/types/errors';
import { emitDataChanged } from './dataEvents';
import { endOfWeek, isValidISODate, startOfWeek } from '@/utils/date';
import { numberToInput, parseDecimal, parseInteger } from '@/utils/number';
import { isValidTime, REMINDER_MAX_MINUTES } from '@/utils/time';

export interface SeriesFormRow {
  key: string;
  label: string;
  plannedReps: string;
  reps: string;
  load: string;
}

export interface CustomFieldFormRow {
  key: string;
  name: string;
  unit: string;
  plannedValue: string;
  actualValue: string;
}

export interface ActivityFormValues {
  name: string;
  date: ISODate;
  status: ActivityStatus;
  scheduledTime: string;
  reminderMinutes: number | null;
  plannedDuration: string;
  plannedIntensity: number | null;
  duration: string;
  intensity: number | null;
  performance: number | null;
  difficulties: string;
  observations: string;
  series: SeriesFormRow[];
  customFields: CustomFieldFormRow[];
}

let keySeq = 0;
const newKey = () => `r${Date.now().toString(36)}_${keySeq++}`;

export const emptySeriesRow = (): SeriesFormRow => ({
  key: newKey(),
  label: '',
  plannedReps: '',
  reps: '',
  load: '',
});

export const emptyCustomFieldRow = (): CustomFieldFormRow => ({
  key: newKey(),
  name: '',
  unit: '',
  plannedValue: '',
  actualValue: '',
});

export function emptyActivityForm(date: ISODate): ActivityFormValues {
  return {
    name: '',
    date,
    status: 'planned',
    scheduledTime: '',
    reminderMinutes: null,
    plannedDuration: '',
    plannedIntensity: null,
    duration: '',
    intensity: null,
    performance: null,
    difficulties: '',
    observations: '',
    series: [],
    customFields: [],
  };
}

export function activityToForm(a: ActivityDetails): ActivityFormValues {
  return {
    name: a.name,
    date: a.date,
    status: a.status,
    scheduledTime: a.scheduledTime ?? '',
    reminderMinutes: a.reminderMinutes,
    plannedDuration: numberToInput(a.plannedDuration),
    plannedIntensity: a.plannedIntensity,
    duration: numberToInput(a.duration),
    intensity: a.intensity,
    performance: a.performance,
    difficulties: a.difficulties ?? '',
    observations: a.observations ?? '',
    series: a.series.map((s) => ({
      key: newKey(),
      label: s.label ?? '',
      plannedReps: numberToInput(s.plannedReps),
      reps: numberToInput(s.reps),
      load: numberToInput(s.load),
    })),
    customFields: a.customFields.map((f) => ({
      key: newKey(),
      name: f.name,
      unit: f.unit ?? '',
      plannedValue: numberToInput(f.plannedValue),
      actualValue: numberToInput(f.actualValue),
    })),
  };
}

export function fillActualFromPlanned(v: ActivityFormValues): ActivityFormValues {
  return {
    ...v,
    duration: v.duration.trim() ? v.duration : v.plannedDuration,
    intensity: v.intensity ?? v.plannedIntensity,
    series: v.series.map((s) => ({ ...s, reps: s.reps.trim() ? s.reps : s.plannedReps })),
    customFields: v.customFields.map((f) => ({
      ...f,
      actualValue: f.actualValue.trim() ? f.actualValue : f.plannedValue,
    })),
  };
}

const optionalText = (v: string): string | null => {
  const t = v.trim();
  return t.length ? t : null;
};

const isRating = (v: number | null) =>
  v == null || (Number.isInteger(v) && v >= RATING_MIN && v <= RATING_MAX);

function parseDuration(raw: string, key: string, errors: Record<string, string>): number | null {
  const value = parseInteger(raw);
  if (value == null) return null;
  if (Number.isNaN(value)) errors[key] = 'Use apenas minutos inteiros.';
  else if (value > DURATION_MAX_MINUTES) errors[key] = 'Duração acima de 24 horas.';
  return Number.isNaN(value) ? null : value;
}

function parseSeries(rows: SeriesFormRow[], errors: Record<string, string>): ActivitySeries[] {
  const result: ActivitySeries[] = [];
  rows.forEach((row, i) => {
    const isBlank = !row.label.trim() && !row.plannedReps.trim() && !row.reps.trim() && !row.load.trim();
    if (isBlank) return;

    const plannedReps = parseInteger(row.plannedReps);
    const reps = parseInteger(row.reps);
    const load = parseDecimal(row.load);
    const prefix = `series.${i}`;

    if (Number.isNaN(plannedReps) || (plannedReps ?? 0) > REPS_MAX)
      errors[`${prefix}.plannedReps`] = 'Repetições inválidas.';
    if (Number.isNaN(reps) || (reps ?? 0) > REPS_MAX) errors[`${prefix}.reps`] = 'Repetições inválidas.';
    if (Number.isNaN(load)) errors[`${prefix}.load`] = 'Carga inválida.';
    if (plannedReps == null && reps == null)
      errors[`${prefix}.plannedReps`] ??= 'Informe as repetições planejadas ou realizadas.';
    if (row.label.length > FIELD_NAME_MAX_LENGTH) errors[`${prefix}.label`] = 'Identificação muito longa.';

    result.push({ label: optionalText(row.label), plannedReps, reps, load });
  });
  return result;
}

function parseCustomFields(
  rows: CustomFieldFormRow[],
  errors: Record<string, string>,
): ActivityCustomField[] {
  const result: ActivityCustomField[] = [];
  const seen = new Set<string>();
  rows.forEach((row, i) => {
    const name = row.name.trim();
    const isBlank = !name && !row.unit.trim() && !row.plannedValue.trim() && !row.actualValue.trim();
    if (isBlank) return;

    const prefix = `customFields.${i}`;
    const plannedValue = parseDecimal(row.plannedValue);
    const actualValue = parseDecimal(row.actualValue);

    if (!name) errors[`${prefix}.name`] = 'Informe o nome do campo.';
    else if (name.length > FIELD_NAME_MAX_LENGTH) errors[`${prefix}.name`] = 'Nome muito longo.';
    else if (seen.has(name.toLocaleLowerCase('pt-BR'))) errors[`${prefix}.name`] = 'Campo repetido.';
    seen.add(name.toLocaleLowerCase('pt-BR'));

    if (row.unit.trim().length > FIELD_UNIT_MAX_LENGTH) errors[`${prefix}.unit`] = 'Unidade muito longa.';
    if (Number.isNaN(plannedValue)) errors[`${prefix}.plannedValue`] = 'Número inválido.';
    if (Number.isNaN(actualValue)) errors[`${prefix}.actualValue`] = 'Número inválido.';
    if (plannedValue == null && actualValue == null)
      errors[`${prefix}.plannedValue`] ??= 'Informe o valor planejado ou realizado.';

    result.push({ name, unit: optionalText(row.unit), plannedValue, actualValue });
  });
  return result;
}

export function parseActivityForm(values: ActivityFormValues): ActivityInput {
  const errors: Record<string, string> = {};

  const name = values.name.trim();
  if (!name) errors.name = 'Informe o nome da atividade.';
  else if (name.length > NAME_MAX_LENGTH) errors.name = `Use até ${NAME_MAX_LENGTH} caracteres.`;

  if (!isValidISODate(values.date)) errors.date = 'Data inválida.';
  if (!ACTIVITY_STATUSES.includes(values.status)) errors.status = 'Status inválido.';

  const scheduledTime = values.scheduledTime.trim() || null;
  if (scheduledTime && !isValidTime(scheduledTime)) errors.scheduledTime = 'Horário inválido.';
  const reminderMinutes = values.reminderMinutes;
  if (reminderMinutes != null) {
    if (!Number.isInteger(reminderMinutes) || reminderMinutes < 0 || reminderMinutes > REMINDER_MAX_MINUTES)
      errors.reminderMinutes = 'Lembrete inválido.';
    else if (!scheduledTime) errors.scheduledTime = 'Defina o horário para receber o lembrete.';
  }

  const plannedDuration = parseDuration(values.plannedDuration, 'plannedDuration', errors);
  const duration = parseDuration(values.duration, 'duration', errors);

  if (!isRating(values.plannedIntensity)) errors.plannedIntensity = 'Escolha de 1 a 5.';
  if (!isRating(values.intensity)) errors.intensity = 'Escolha de 1 a 5.';
  if (!isRating(values.performance)) errors.performance = 'Escolha de 1 a 5.';
  if (values.difficulties.length > TEXT_MAX_LENGTH) errors.difficulties = 'Texto muito longo.';
  if (values.observations.length > TEXT_MAX_LENGTH) errors.observations = 'Texto muito longo.';

  const series = parseSeries(values.series, errors);
  const customFields = parseCustomFields(values.customFields, errors);

  if (Object.keys(errors).length) throw new ValidationError(errors);

  return {
    name,
    date: values.date,
    status: values.status,
    scheduledTime,
    reminderMinutes: scheduledTime ? reminderMinutes : null,
    plannedDuration,
    plannedIntensity: values.plannedIntensity,
    duration,
    intensity: values.intensity,
    performance: values.performance,
    difficulties: optionalText(values.difficulties),
    observations: optionalText(values.observations),
    series,
    customFields,
  };
}

async function persist<T>(message: string, op: () => Promise<T>): Promise<T> {
  try {
    return await op();
  } catch (error) {
    if (error instanceof AppError) throw error;
    console.error(`[activityService] ${message}`, error);
    throw new AppError(message, error);
  }
}

export async function insertActivityRecord(
  db: SQLiteDatabase,
  input: ActivityInput,
  timestamps?: activityRepo.RecordTimestamps,
): Promise<number> {
  const week = await getOrCreateWeek(db, startOfWeek(input.date));
  const id = await activityRepo.insertActivity(db, week.id, input, timestamps);
  await seriesRepo.replaceSeries(db, id, input.series);
  await fieldRepo.replaceCustomFields(db, id, input.customFields);
  return id;
}

export function createActivity(db: SQLiteDatabase, input: ActivityInput): Promise<number> {
  return persist('Não foi possível salvar a atividade.', async () => {
    let id = 0;
    await db.withTransactionAsync(async () => {
      id = await insertActivityRecord(db, input);
    });
    emitDataChanged();
    return id;
  });
}

export function updateActivity(db: SQLiteDatabase, id: number, input: ActivityInput): Promise<void> {
  return persist('Não foi possível atualizar a atividade.', async () => {
    let found = false;
    await db.withTransactionAsync(async () => {
      const week = await getOrCreateWeek(db, startOfWeek(input.date));
      found = await activityRepo.updateActivity(db, id, week.id, input);
      if (!found) return;
      await seriesRepo.replaceSeries(db, id, input.series);
      await fieldRepo.replaceCustomFields(db, id, input.customFields);
    });
    if (!found) throw new AppError('Esta atividade não existe mais.');
    emitDataChanged();
  });
}

export function deleteActivity(db: SQLiteDatabase, id: number): Promise<void> {
  return persist('Não foi possível excluir a atividade.', async () => {
    const found = await activityRepo.deleteActivity(db, id);
    if (!found) throw new AppError('Esta atividade já havia sido excluída.');
    emitDataChanged();
  });
}

export function getActivityDetails(db: SQLiteDatabase, id: number): Promise<ActivityDetails | null> {
  return persist('Não foi possível carregar a atividade.', async () => {
    const activity = await activityRepo.findActivityById(db, id);
    if (!activity) return null;
    const [series, customFields] = await Promise.all([
      seriesRepo.findSeriesByActivity(db, id),
      fieldRepo.findCustomFieldsByActivity(db, id),
    ]);
    return { ...activity, series, customFields };
  });
}

export function listWeekActivities(db: SQLiteDatabase, anyDateInWeek: ISODate): Promise<Activity[]> {
  return persist('Não foi possível carregar as atividades da semana.', () =>
    activityRepo.findActivitiesBetween(db, startOfWeek(anyDateInWeek), endOfWeek(anyDateInWeek)),
  );
}

async function loadDetailsBetween(db: SQLiteDatabase, start: ISODate, end: ISODate): Promise<ActivityDetails[]> {
  const [activities, series, fields] = await Promise.all([
    activityRepo.findActivitiesBetween(db, start, end),
    seriesRepo.findSeriesBetween(db, start, end),
    fieldRepo.findCustomFieldsBetween(db, start, end),
  ]);
  return activities.map((a) => ({
    ...a,
    series: series.get(a.id) ?? [],
    customFields: fields.get(a.id) ?? [],
  }));
}

export function listWeekDetails(db: SQLiteDatabase, anyDateInWeek: ISODate): Promise<ActivityDetails[]> {
  return persist('Não foi possível carregar a semana.', () =>
    loadDetailsBetween(db, startOfWeek(anyDateInWeek), endOfWeek(anyDateInWeek)),
  );
}

export function listAllActivityDetails(db: SQLiteDatabase): Promise<ActivityDetails[]> {
  return persist('Não foi possível carregar as atividades.', () =>
    loadDetailsBetween(db, '0000-01-01', '9999-12-31'),
  );
}
