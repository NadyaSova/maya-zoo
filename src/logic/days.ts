// Сутки приложения. SPEC.md, раздел «Сутки»: новый день начинается в 04:00 по времени планшета.

import type { DayKey } from '../model/types';

export const DAY_START_HOUR = 4;

/**
 * Ключ дня YYYY-MM-DD. До 04:00 по местным часам — ещё вчерашний день.
 * Считается по показаниям часов, а не вычитанием 4 часов из момента времени:
 * так в день перевода часов граница всё равно остаётся ровно в 04:00.
 */
export function dayKey(now: number): DayKey {
  const d = new Date(now);
  const date = d.getHours() < DAY_START_HOUR ? new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1) : d;
  return formatDate(date);
}

/** Местная дата в виде YYYY-MM-DD. */
export function formatDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
