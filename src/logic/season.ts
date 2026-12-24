// Время года в вольере. SPEC.md, раздел «Зима».

import { dayKey } from './days';

/** Зима — с 1 декабря по последний день февраля, по дням приложения: они начинаются в 04:00. */
export function isWinter(now: number): boolean {
  const month = Number(dayKey(now).slice(5, 7));
  return month === 12 || month <= 2;
}

/** Новый год — 31 декабря и 1 января, по дням приложения: до 04:00 2 января. */
export function isNewYear(now: number): boolean {
  const day = dayKey(now).slice(5);
  return day === '12-31' || day === '01-01';
}
