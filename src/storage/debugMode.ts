// Отладочный режим: отдельный зоопарк и переводимые часы, чтобы проверить приложение прямо на планшете,
// в установленном виде, не трогая настоящий зоопарк Майи.
//
// - Включается в настройках паролем (DEBUG_PASSWORD). Выключается там же или кнопкой на отладочной панели.
// - Отладочный зоопарк живёт в своей базе maya-zoo-debug. Настоящая база (maya-zoo) в отладке не открывается
//   на запись: из неё можно только взять копию в отладочный зоопарк.
// - Включено ли и на сколько переведены часы — в sessionStorage. Он переживает перезагрузку страницы
//   (в том числе на новую версию, src/pwa.ts), но не закрытие приложения: закрыли — отладка кончилась.
// - Отладочная база стирается при выходе из отладки и при каждом запуске не в отладке:
//   так она не остаётся, даже если приложение закрыли, не выйдя из отладки.
// - Вход и выход перезагружают страницу: приложение заново открывает нужную базу, очередь сцен и таймеры
//   старого зоопарка не переходят в новый.

import { deleteDB } from 'idb';
import * as clock from '../logic/clock';
import type { ZooState } from '../model/types';
import { DB_NAME, openZooDb } from './db';
import { migrate } from './migrate';
import { STATE_KEY } from './repo';

export const DEBUG_DB_NAME = 'maya-zoo-debug';

/** Пароль отладки. Большие и маленькие буквы не различаются, пробелы по краям не считаются. */
export const DEBUG_PASSWORD = 'zookeeper';

const FLAG_KEY = 'maya-zoo-debug';
const OFFSET_KEY = 'maya-zoo-clock-offset';

export function checkPassword(text: string): boolean {
  return text.trim().toLowerCase() === DEBUG_PASSWORD;
}

export function isDebugMode(): boolean {
  try {
    return sessionStorage.getItem(FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * При запуске: какую базу открыть. В отладке — отладочную, часы переводятся на сохранённый сдвиг.
 * Не в отладке — настоящую, а остатки отладочной стираются (не дожидаясь: базы разные и друг другу не мешают).
 */
export function startupDbName(): string {
  if (isDebugMode()) {
    clock.setOffset(loadClockOffset());
    return DEBUG_DB_NAME;
  }
  clock.setOffset(0);
  void deleteDB(DEBUG_DB_NAME).catch((e: unknown) => console.warn('Отладочная база не стёрлась', e));
  return DB_NAME;
}

/** Войти в отладку: пустой отладочный зоопарк, часы без сдвига. Страница перезагружается. */
export async function enterDebugMode(): Promise<void> {
  await deleteDB(DEBUG_DB_NAME);
  sessionStorage.setItem(FLAG_KEY, '1');
  sessionStorage.removeItem(OFFSET_KEY);
  window.location.reload();
}

/** Выйти из отладки: вернуть настоящий зоопарк. Отладочная база стирается при перезапуске (startupDbName). */
export function leaveDebugMode(): void {
  try {
    sessionStorage.removeItem(FLAG_KEY);
    sessionStorage.removeItem(OFFSET_KEY);
  } catch {
    // sessionStorage недоступен — тогда и отладка не включалась бы
  }
  window.location.reload();
}

/** Перевести часы приложения: новый сдвиг сразу действует и переживает перезагрузку страницы. */
export function setClockOffset(ms: number): void {
  clock.setOffset(ms);
  try {
    if (ms === 0) sessionStorage.removeItem(OFFSET_KEY);
    else sessionStorage.setItem(OFFSET_KEY, String(ms));
  } catch {
    // не сохранился — сдвиг действует до перезагрузки
  }
}

function loadClockOffset(): number {
  try {
    const n = Number(sessionStorage.getItem(OFFSET_KEY) ?? 0);
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

/** Копия настоящего зоопарка — только чтение. null, если настоящего зоопарка ещё нет. */
export async function readRealZoo(): Promise<ZooState | null> {
  const db = await openZooDb(DB_NAME);
  try {
    const raw = await db.get('kv', STATE_KEY);
    return raw === undefined ? null : migrate(raw);
  } finally {
    db.close();
  }
}
