// Сутки приложения. SPEC.md, раздел «Сутки»: новый день начинается в 04:00 по времени планшета.

import type { DayKey } from '../model/types';

export const DAY_START_HOUR = 4;

const MS_PER_DAY = 86_400_000;
const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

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

// Дальше дни считаются как календарные даты в UTC: у UTC нет перевода часов,
// поэтому в каждых сутках ровно 24 часа и арифметика не сбивается.

/** Следующий день. */
export function nextDay(key: DayKey): DayKey {
  return fromUtc(toUtc(key) + MS_PER_DAY);
}

/** Предыдущий день. */
export function prevDay(key: DayKey): DayKey {
  return fromUtc(toUtc(key) - MS_PER_DAY);
}

/** Сколько дней от fromKey до toKey: 0 — тот же день, отрицательное — toKey раньше. */
export function daysBetween(fromKey: DayKey, toKey: DayKey): number {
  return Math.round((toUtc(toKey) - toUtc(fromKey)) / MS_PER_DAY);
}

/** День недели: 0 — воскресенье, …, 6 — суббота. */
export function weekday(key: DayKey): number {
  return new Date(toUtc(key)).getUTCDay();
}

function toUtc(key: DayKey): number {
  const m = DAY_RE.exec(key);
  if (!m) throw new Error(`Неверный день: ${key}`);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function fromUtc(ms: number): DayKey {
  return new Date(ms).toISOString().slice(0, 10);
}
