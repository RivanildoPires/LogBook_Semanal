import type { SQLiteDatabase } from 'expo-sqlite';
import { FIELD_NAME_MAX_LENGTH } from '@/constants/activity';
import * as templateRepo from '@/database/repositories/templateRepository';
import type { ActivityDetails, ActivityInput, ISODate } from '@/types/activity';
import { AppError } from '@/types/errors';
import type { TemplateActivity, WeeklyTemplate } from '@/types/planning';
import { addDays, startOfWeek, weekdayIndex, weekLabel } from '@/utils/date';
import { insertActivityRecord, listWeekDetails } from './activityService';
import { emitDataChanged } from './dataEvents';

export const TEMPLATE_NAME_MAX_LENGTH = FIELD_NAME_MAX_LENGTH;

export function toTemplateActivity(a: ActivityDetails): TemplateActivity {
  return {
    weekday: weekdayIndex(a.date),
    name: a.name,
    scheduledTime: a.scheduledTime,
    reminderMinutes: a.reminderMinutes,
    plannedDuration: a.plannedDuration ?? a.duration,
    plannedIntensity: a.plannedIntensity ?? a.intensity,
    series: a.series.map((s) => ({ label: s.label, plannedReps: s.plannedReps ?? s.reps, reps: null, load: s.load })),
    customFields: a.customFields.map((f) => ({
      name: f.name,
      unit: f.unit,
      plannedValue: f.plannedValue ?? f.actualValue,
      actualValue: null,
    })),
  };
}

export function planToInput(plan: TemplateActivity, weekStart: ISODate): ActivityInput {
  return {
    name: plan.name,
    date: addDays(weekStart, plan.weekday),
    status: 'planned',
    scheduledTime: plan.scheduledTime,
    reminderMinutes: plan.scheduledTime ? plan.reminderMinutes : null,
    plannedDuration: plan.plannedDuration,
    plannedIntensity: plan.plannedIntensity,
    duration: null,
    intensity: null,
    performance: null,
    difficulties: null,
    observations: null,
    series: plan.series.map((s) => ({ ...s, reps: null })),
    customFields: plan.customFields.map((f) => ({ ...f, actualValue: null })),
  };
}

async function guard<T>(message: string, op: () => Promise<T>): Promise<T> {
  try {
    return await op();
  } catch (error) {
    if (error instanceof AppError) throw error;
    console.error(`[planningService] ${message}`, error);
    throw new AppError(message, error);
  }
}

async function insertPlans(db: SQLiteDatabase, plans: TemplateActivity[], targetWeekStart: ISODate) {
  await db.withTransactionAsync(async () => {
    for (const plan of plans) await insertActivityRecord(db, planToInput(plan, targetWeekStart));
  });
  emitDataChanged();
  return plans.length;
}

export function copyWeek(db: SQLiteDatabase, sourceWeek: ISODate, targetWeek: ISODate): Promise<number> {
  return guard('Não foi possível copiar a semana.', async () => {
    const source = startOfWeek(sourceWeek);
    const target = startOfWeek(targetWeek);
    if (source === target) throw new AppError('Escolha uma semana diferente da atual.');
    const activities = await listWeekDetails(db, source);
    if (!activities.length) throw new AppError(`A ${weekLabel(source)} não tem atividades para copiar.`);
    return insertPlans(db, activities.map(toTemplateActivity), target);
  });
}

export function validateTemplateName(raw: string): string {
  const name = raw.trim();
  if (!name) throw new AppError('Dê um nome ao modelo.');
  if (name.length > TEMPLATE_NAME_MAX_LENGTH) throw new AppError(`Use até ${TEMPLATE_NAME_MAX_LENGTH} caracteres.`);
  return name;
}

export function saveWeekAsTemplate(db: SQLiteDatabase, weekStart: ISODate, rawName: string): Promise<number> {
  return guard('Não foi possível salvar o modelo.', async () => {
    const name = validateTemplateName(rawName);
    if (await templateRepo.findTemplateIdByName(db, name)) {
      throw new AppError(`Já existe um modelo chamado "${name}".`);
    }
    const activities = await listWeekDetails(db, weekStart);
    if (!activities.length) throw new AppError('Esta semana não tem atividades para salvar.');
    let id = 0;
    await db.withTransactionAsync(async () => {
      id = await templateRepo.insertTemplate(db, name, activities.map(toTemplateActivity));
    });
    return id;
  });
}

export function applyTemplate(db: SQLiteDatabase, templateId: number, targetWeek: ISODate): Promise<number> {
  return guard('Não foi possível aplicar o modelo.', async () => {
    const template = await templateRepo.findTemplateById(db, templateId);
    if (!template) throw new AppError('Este modelo não existe mais.');
    if (!template.activities.length) throw new AppError('Este modelo não tem atividades.');
    return insertPlans(db, template.activities, startOfWeek(targetWeek));
  });
}

export function listTemplates(db: SQLiteDatabase): Promise<WeeklyTemplate[]> {
  return guard('Não foi possível carregar os modelos.', () => templateRepo.findTemplates(db));
}

export function deleteTemplate(db: SQLiteDatabase, id: number): Promise<void> {
  return guard('Não foi possível excluir o modelo.', async () => {
    if (!(await templateRepo.deleteTemplate(db, id))) throw new AppError('Este modelo já havia sido excluído.');
  });
}
