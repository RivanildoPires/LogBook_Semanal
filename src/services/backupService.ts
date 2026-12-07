import type { SQLiteDatabase } from 'expo-sqlite';
import {
  ACTIVITY_STATUSES,
  STATUS_LABELS,
  DURATION_MAX_MINUTES,
  FIELD_NAME_MAX_LENGTH,
  FIELD_UNIT_MAX_LENGTH,
  NAME_MAX_LENGTH,
  REPS_MAX,
  TEXT_MAX_LENGTH,
} from '@/constants/activity';
import * as backupRepo from '@/database/repositories/backupRepository';
import { LATEST_VERSION } from '@/database/migrations';
import * as templateRepo from '@/database/repositories/templateRepository';
import type {
  ActivityCustomField,
  ActivityDetails,
  ActivitySeries,
  ActivityStatus,
  ISODate,
} from '@/types/activity';
import { AppError } from '@/types/errors';
import type { TemplateActivity } from '@/types/planning';
import { WEEKDAY_SHORT, isValidISODate, isoWeekNumber, nowTimestamp, weekdayIndex } from '@/utils/date';
import { isValidTime, REMINDER_MAX_MINUTES } from '@/utils/time';
import { insertActivityRecord, listAllActivityDetails } from './activityService';
import { emitDataChanged } from './dataEvents';

export const BACKUP_APP_ID = 'logbook-semanal';
export const BACKUP_FORMAT = 1;

export interface BackupActivity {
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
  series: ActivitySeries[];
  customFields: ActivityCustomField[];
}

export interface BackupTemplate {
  name: string;
  createdAt: string;
  activities: TemplateActivity[];
}

export interface BackupFile {
  app: typeof BACKUP_APP_ID;
  format: typeof BACKUP_FORMAT;
  schemaVersion: number;
  exportedAt: string;
  activities: BackupActivity[];
  templates: BackupTemplate[];
}

export interface BackupSummary {
  activities: number;
  templates: number;
  firstDate: ISODate | null;
  lastDate: ISODate | null;
  exportedAt: string;
}

export class BackupValidationError extends AppError {
  constructor(public readonly problems: string[]) {
    super(problems.length === 1 ? problems[0] : 'O arquivo de backup tem dados inválidos.');
    this.name = 'BackupValidationError';
  }
}

const toBackupActivity = (a: ActivityDetails): BackupActivity => ({
  name: a.name,
  date: a.date,
  status: a.status,
  scheduledTime: a.scheduledTime,
  reminderMinutes: a.reminderMinutes,
  plannedDuration: a.plannedDuration,
  plannedIntensity: a.plannedIntensity,
  duration: a.duration,
  intensity: a.intensity,
  performance: a.performance,
  difficulties: a.difficulties,
  observations: a.observations,
  createdAt: a.createdAt,
  updatedAt: a.updatedAt,
  series: a.series,
  customFields: a.customFields,
});

export async function createBackup(db: SQLiteDatabase): Promise<BackupFile> {
  try {
    const [activities, templates] = await Promise.all([
      listAllActivityDetails(db),
      templateRepo.findTemplates(db),
    ]);
    return {
      app: BACKUP_APP_ID,
      format: BACKUP_FORMAT,
      schemaVersion: LATEST_VERSION,
      exportedAt: nowTimestamp(),
      activities: activities.map(toBackupActivity),
      templates: templates.map((t) => ({ name: t.name, createdAt: t.createdAt, activities: t.activities })),
    };
  } catch (error) {
    console.error('[backupService] createBackup', error);
    throw new AppError('Não foi possível gerar o backup.', error);
  }
}

export const serializeBackup = (b: BackupFile) => JSON.stringify(b, null, 2);

export function backupFileName(kind: 'backup' | 'relatorio', date: ISODate, ext: 'json' | 'csv') {
  return `logbook-${kind}-${date}.${ext}`;
}

const MAX_PROBLEMS = 8;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

class Checker {
  problems: string[] = [];
  constructor(readonly where = '') {}

  at(where: string) {
    const c = new Checker(where);
    c.problems = this.problems;
    return c;
  }

  fail(msg: string): null {
    if (this.problems.length < MAX_PROBLEMS) this.problems.push(this.where ? `${this.where}: ${msg}` : msg);
    else if (this.problems.length === MAX_PROBLEMS) this.problems.push('… e outros problemas.');
    return null;
  }

  text(v: unknown, field: string, max: number, required: true): string | null;
  text(v: unknown, field: string, max: number, required?: false): string | null;
  text(v: unknown, field: string, max: number, required = false): string | null {
    if (v == null || (typeof v === 'string' && !v.trim())) return required ? this.fail(`${field} é obrigatório`) : null;
    if (typeof v !== 'string') return this.fail(`${field} deve ser texto`);
    if (v.trim().length > max) return this.fail(`${field} excede ${max} caracteres`);
    return v.trim();
  }

  int(v: unknown, field: string, min: number, max: number): number | null {
    if (v == null) return null;
    if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max)
      return this.fail(`${field} deve ser um inteiro entre ${min} e ${max}`);
    return v;
  }

  decimal(v: unknown, field: string): number | null {
    if (v == null) return null;
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) return this.fail(`${field} deve ser um número ≥ 0`);
    return v;
  }

  time(v: unknown, field: string): string | null {
    if (v == null || v === '') return null;
    if (typeof v !== 'string' || !isValidTime(v)) return this.fail(`${field} deve estar no formato HH:MM`);
    return v;
  }

  timestamp(v: unknown, fallback: string): string {
    return typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : fallback;
  }

  list(v: unknown, field: string): unknown[] {
    if (v == null) return [];
    if (!Array.isArray(v)) {
      this.fail(`${field} deve ser uma lista`);
      return [];
    }
    return v;
  }
}

function checkSeries(c: Checker, raw: unknown, planOnly: boolean): ActivitySeries[] {
  return c.list(raw, 'séries').flatMap((s, i) => {
    const sc = c.at(`${c.where} › série ${i + 1}`);
    if (!isObj(s)) return sc.fail('formato inválido') ?? [];
    return [{
      label: sc.text(s.label, 'identificação', FIELD_NAME_MAX_LENGTH),
      plannedReps: sc.int(s.plannedReps, 'repetições planejadas', 0, REPS_MAX),
      reps: planOnly ? null : sc.int(s.reps, 'repetições', 0, REPS_MAX),
      load: sc.decimal(s.load, 'carga'),
    }];
  });
}

function checkFields(c: Checker, raw: unknown, planOnly: boolean): ActivityCustomField[] {
  return c.list(raw, 'campos extras').flatMap((f, i) => {
    const fc = c.at(`${c.where} › campo ${i + 1}`);
    if (!isObj(f)) return fc.fail('formato inválido') ?? [];
    const name = fc.text(f.name, 'nome', FIELD_NAME_MAX_LENGTH, true);
    if (!name) return [];
    return [{
      name,
      unit: fc.text(f.unit, 'unidade', FIELD_UNIT_MAX_LENGTH),
      plannedValue: fc.decimal(f.plannedValue, 'valor planejado'),
      actualValue: planOnly ? null : fc.decimal(f.actualValue, 'valor realizado'),
    }];
  });
}

function checkActivity(root: Checker, raw: unknown, index: number, fallbackTs: string): BackupActivity | null {
  const label = isObj(raw) && typeof raw.name === 'string' ? ` (${raw.name})` : '';
  const c = root.at(`Atividade ${index + 1}${label}`);
  if (!isObj(raw)) return c.fail('formato inválido');

  const name = c.text(raw.name, 'nome', NAME_MAX_LENGTH, true);
  const date = typeof raw.date === 'string' && isValidISODate(raw.date) ? raw.date : c.fail('data inválida');
  const status = ACTIVITY_STATUSES.includes(raw.status as ActivityStatus)
    ? (raw.status as ActivityStatus)
    : c.fail('status inválido');
  const createdAt = c.timestamp(raw.createdAt, fallbackTs);

  const scheduledTime = c.time(raw.scheduledTime, 'horário');
  const activity = {
    name,
    date,
    status,
    scheduledTime,
    reminderMinutes: scheduledTime ? c.int(raw.reminderMinutes, 'lembrete', 0, REMINDER_MAX_MINUTES) : null,
    plannedDuration: c.int(raw.plannedDuration, 'duração planejada', 0, DURATION_MAX_MINUTES),
    plannedIntensity: c.int(raw.plannedIntensity, 'intensidade planejada', 1, 5),
    duration: c.int(raw.duration, 'duração', 0, DURATION_MAX_MINUTES),
    intensity: c.int(raw.intensity, 'intensidade', 1, 5),
    performance: c.int(raw.performance, 'desempenho', 1, 5),
    difficulties: c.text(raw.difficulties, 'dificuldades', TEXT_MAX_LENGTH),
    observations: c.text(raw.observations, 'observações', TEXT_MAX_LENGTH),
    createdAt,
    updatedAt: c.timestamp(raw.updatedAt, createdAt),
    series: checkSeries(c, raw.series, false),
    customFields: checkFields(c, raw.customFields, false),
  };
  return name && date && status ? { ...activity, name, date, status } : null;
}

function checkTemplate(root: Checker, raw: unknown, index: number, fallbackTs: string): BackupTemplate | null {
  const label = isObj(raw) && typeof raw.name === 'string' ? ` (${raw.name})` : '';
  const c = root.at(`Modelo ${index + 1}${label}`);
  if (!isObj(raw)) return c.fail('formato inválido');
  const name = c.text(raw.name, 'nome', FIELD_NAME_MAX_LENGTH, true);
  const activities = c.list(raw.activities, 'atividades').flatMap((a, i) => {
    const ac = c.at(`Modelo ${index + 1}${label} › atividade ${i + 1}`);
    if (!isObj(a)) return ac.fail('formato inválido') ?? [];
    const actName = ac.text(a.name, 'nome', NAME_MAX_LENGTH, true);
    if (a.weekday == null) ac.fail('dia da semana é obrigatório');
    const weekday = ac.int(a.weekday, 'dia da semana', 0, 6);
    if (!actName || weekday == null) return [];
    const scheduledTime = ac.time(a.scheduledTime, 'horário');
    return [{
      weekday,
      name: actName,
      scheduledTime,
      reminderMinutes: scheduledTime ? ac.int(a.reminderMinutes, 'lembrete', 0, REMINDER_MAX_MINUTES) : null,
      plannedDuration: ac.int(a.plannedDuration, 'duração planejada', 0, DURATION_MAX_MINUTES),
      plannedIntensity: ac.int(a.plannedIntensity, 'intensidade planejada', 1, 5),
      series: checkSeries(ac, a.series, true),
      customFields: checkFields(ac, a.customFields, true),
    }];
  });
  return name ? { name, createdAt: c.timestamp(raw.createdAt, fallbackTs), activities } : null;
}

export function parseBackup(text: string): { backup: BackupFile; summary: BackupSummary } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupValidationError(['O arquivo não é um JSON válido.']);
  }
  if (!isObj(raw) || raw.app !== BACKUP_APP_ID) {
    throw new BackupValidationError(['Este arquivo não é um backup do Logbook Semanal.']);
  }
  if (typeof raw.format !== 'number' || raw.format > BACKUP_FORMAT) {
    throw new BackupValidationError(['Backup criado por uma versão mais nova do aplicativo. Atualize o app para importá-lo.']);
  }

  const c = new Checker();
  const fallbackTs = c.timestamp(raw.exportedAt, nowTimestamp());
  const activities = c.list(raw.activities, 'atividades').map((a, i) => checkActivity(c, a, i, fallbackTs));
  const templates = c.list(raw.templates, 'modelos').map((t, i) => checkTemplate(c, t, i, fallbackTs));

  const seen = new Set<string>();
  for (const t of templates) {
    if (!t) continue;
    const key = backupRepo.foldName(t.name);
    if (seen.has(key)) c.fail(`Modelo "${t.name}" aparece mais de uma vez`);
    seen.add(key);
  }
  if (c.problems.length) throw new BackupValidationError(c.problems);

  const validActivities = activities as BackupActivity[];
  const dates = validActivities.map((a) => a.date).sort();
  return {
    backup: {
      app: BACKUP_APP_ID,
      format: BACKUP_FORMAT,
      schemaVersion: typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 0,
      exportedAt: fallbackTs,
      activities: validActivities,
      templates: templates as BackupTemplate[],
    },
    summary: {
      activities: validActivities.length,
      templates: templates.length,
      firstDate: dates[0] ?? null,
      lastDate: dates[dates.length - 1] ?? null,
      exportedAt: fallbackTs,
    },
  };
}

export type RestoreMode = 'merge' | 'replace';

export interface RestoreResult {
  activitiesAdded: number;
  activitiesSkipped: number;
  templatesAdded: number;
  templatesSkipped: number;
}

export async function restoreBackup(db: SQLiteDatabase, backup: BackupFile, mode: RestoreMode): Promise<RestoreResult> {
  const result: RestoreResult = { activitiesAdded: 0, activitiesSkipped: 0, templatesAdded: 0, templatesSkipped: 0 };
  try {
    await db.withTransactionAsync(async () => {
      if (mode === 'replace') await backupRepo.deleteAllData(db);
      const keys = mode === 'merge' ? await backupRepo.existingActivityKeys(db) : new Set<string>();
      const names = mode === 'merge' ? await backupRepo.existingTemplateNames(db) : new Set<string>();

      for (const a of backup.activities) {
        const key = backupRepo.activityKey(a.name, a.date, a.createdAt);
        if (keys.has(key)) {
          result.activitiesSkipped++;
          continue;
        }
        keys.add(key);
        const { createdAt, updatedAt, ...input } = a;
        await insertActivityRecord(db, input, { createdAt, updatedAt });
        result.activitiesAdded++;
      }
      for (const t of backup.templates) {
        const key = backupRepo.foldName(t.name);
        if (names.has(key)) {
          result.templatesSkipped++;
          continue;
        }
        names.add(key);
        await templateRepo.insertTemplate(db, t.name, t.activities, t.createdAt);
        result.templatesAdded++;
      }
    });
    emitDataChanged();
    return result;
  } catch (error) {
    console.error('[backupService] restoreBackup', error);
    throw new AppError('Não foi possível restaurar o backup. Nenhum dado foi alterado.', error);
  }
}

export function getDataCounts(db: SQLiteDatabase) {
  return backupRepo.countAll(db).catch((error) => {
    console.error('[backupService] getDataCounts', error);
    throw new AppError('Não foi possível ler as informações do banco.', error);
  });
}

const SEP = ';';

const cell = (v: string | number | null | undefined): string => {
  if (v == null) return '';
  const s = typeof v === 'number' ? String(v).replace('.', ',') : v;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const dec = (n: number) => String(n).replace('.', ',');

export function buildCsv(activities: ActivityDetails[]): string {
  const header = [
    'Data', 'Dia', 'Semana', 'Atividade', 'Status',
    'Duração planejada (min)', 'Duração realizada (min)',
    'Intensidade planejada', 'Intensidade realizada', 'Desempenho',
    'Séries (planejado → realizado)', 'Campos extras (planejado → realizado)',
    'Dificuldades', 'Observações',
  ];
  const rows = activities.map((a) => {
    const series = a.series
      .map((s, i) => {
        const load = s.load != null ? ` ${dec(s.load)} kg` : '';
        return `${s.label ?? `Série ${i + 1}`}: ${s.plannedReps ?? '—'} → ${s.reps ?? '—'} reps${load}`;
      })
      .join(' | ');
    const fields = a.customFields
      .map((f) => {
        const unit = f.unit ? ` ${f.unit}` : '';
        const v = (n: number | null) => (n == null ? '—' : dec(n));
        return `${f.name}: ${v(f.plannedValue)} → ${v(f.actualValue)}${unit}`;
      })
      .join(' | ');
    const [y, m, d] = a.date.split('-');
    return [
      `${d}/${m}/${y}`, WEEKDAY_SHORT[weekdayIndex(a.date)], isoWeekNumber(a.date), a.name, STATUS_LABELS[a.status],
      a.plannedDuration, a.duration, a.plannedIntensity, a.intensity, a.performance,
      series, fields, a.difficulties, a.observations,
    ].map(cell).join(SEP);
  });
  return '﻿' + [header.map(cell).join(SEP), ...rows].join('\r\n');
}

export async function createCsvReport(db: SQLiteDatabase): Promise<{ csv: string; rows: number }> {
  try {
    const activities = await listAllActivityDetails(db);
    return { csv: buildCsv(activities), rows: activities.length };
  } catch (error) {
    console.error('[backupService] createCsvReport', error);
    throw new AppError('Não foi possível gerar o relatório.', error);
  }
}
