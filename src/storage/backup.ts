// Резервная копия: состояние в JSON-файл и обратно. SPEC.md, раздел «Хранение и установка».

import { formatDate } from '../logic/days';
import type { ZooState } from '../model/types';
import { migrate, StateError } from './migrate';

const APP = 'maya-zoo';

export interface BackupFile {
  app: typeof APP;
  /** Когда сделана копия (ISO). */
  exportedAt: string;
  state: ZooState;
}

export interface ImportSummary {
  animals: number;
  /** Когда сделана копия, мс. */
  exportedAt: number;
}

export type ImportCheck = { ok: true; summary: ImportSummary; state: ZooState } | { ok: false; error: string };

/** Ошибка загрузки копии; message можно показывать пользователю. */
export class BackupError extends Error {}

const NOT_A_BACKUP = 'Этот файл не похож на копию Зоопарка Майи.';
const DAMAGED = 'Копия повреждена, её нельзя загрузить.';

export function exportState(state: ZooState, now: number): string {
  const file: BackupFile = { app: APP, exportedAt: new Date(now).toISOString(), state };
  return JSON.stringify(file, null, 2);
}

/** Проверяет текст файла копии. Ничего не меняет и не бросает исключений. */
export function validateImport(json: string): ImportCheck {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { ok: false, error: NOT_A_BACKUP };
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return { ok: false, error: NOT_A_BACKUP };
  const file = raw as Record<string, unknown>;
  if (file.app !== APP) return { ok: false, error: NOT_A_BACKUP };
  const exportedAt = typeof file.exportedAt === 'string' ? Date.parse(file.exportedAt) : NaN;
  if (!Number.isFinite(exportedAt)) return { ok: false, error: DAMAGED };

  try {
    const state = migrate(file.state);
    return { ok: true, summary: { animals: state.animals.length, exportedAt }, state };
  } catch (e) {
    if (!(e instanceof StateError)) throw e;
    console.warn('Копия не прошла проверку:', e.message, e.detail);
    return { ok: false, error: e.reason === 'newer' ? e.message : DAMAGED };
  }
}

/** Состояние из файла копии, приведённое к текущему формату. Бросает BackupError, если копия не подходит. */
export function importState(json: string): ZooState {
  const check = validateImport(json);
  if (!check.ok) throw new BackupError(check.error);
  return check.state;
}

/**
 * Имя файла копии по местной дате: maya-zoo-2026-12-01.json.
 * Копия отладочного зоопарка — maya-zoo-debug-2026-12-01.json, чтобы не спутать с настоящей.
 */
export function backupFileName(now: number, debug = false): string {
  return `${APP}${debug ? '-debug' : ''}-${formatDate(new Date(now))}.json`;
}
