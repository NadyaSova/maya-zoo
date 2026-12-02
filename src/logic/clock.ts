// Часы приложения. Всё время суток приложение берёт отсюда (clock.now()), а не из Date.now():
// в отладочном режиме часы можно перевести вперёд, чтобы проверить смену дней, не дожидаясь настоящих суток.
// Вне отладки сдвиг всегда 0. Где хранится сдвиг между перезагрузками — storage/debugMode.ts.
//
// performance.now() (паузы после сцен, кадры анимации) — не время суток, его часы не касаются.

let offsetMs = 0;

/** Время приложения, мс: настоящие часы плюс сдвиг. */
export function now(): number {
  return Date.now() + offsetMs;
}

/** Сдвиг часов, мс. */
export function getOffset(): number {
  return offsetMs;
}

export function setOffset(ms: number): void {
  offsetMs = Number.isFinite(ms) ? ms : 0;
}

/**
 * Ближайший момент hour:minute:00 по местному времени, строго позже t.
 * Через перевод часов: следующий день берётся по календарю, а не прибавлением 24 часов.
 */
export function nextLocalTime(t: number, hour: number, minute: number): number {
  const d = new Date(t);
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour, minute);
  if (target.getTime() > t) return target.getTime();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, hour, minute).getTime();
}

/** Сдвиг в виде «+1 д 3 ч 05 мин» для отладочной панели. */
export function offsetText(ms: number): string {
  if (ms === 0) return 'без сдвига';
  const sign = ms < 0 ? '−' : '+';
  let min = Math.round(Math.abs(ms) / 60_000);
  const days = Math.floor(min / 1440);
  min -= days * 1440;
  const hours = Math.floor(min / 60);
  min -= hours * 60;
  const parts: string[] = [];
  if (days) parts.push(`${days} д`);
  if (hours) parts.push(`${hours} ч`);
  if (min || parts.length === 0) parts.push(`${String(min).padStart(parts.length ? 2 : 1, '0')} мин`);
  return `${sign}${parts.join(' ')}`;
}
