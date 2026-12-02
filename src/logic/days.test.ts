import { describe, expect, it } from 'vitest';
import { daysBetween, dayKey, nextDay, prevDay, weekday } from './days';

describe('weekday', () => {
  it('0 — воскресенье, 5 — пятница, 6 — суббота', () => {
    expect(weekday('2026-12-06')).toBe(0);
    expect(weekday('2026-12-04')).toBe(5);
    expect(weekday('2026-12-05')).toBe(6);
    expect(weekday('2028-02-29')).toBe(2);
  });
});

/** Момент по местным часам (часовой пояс тестов — Asia/Jerusalem, см. vite.config.ts). */
const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min).getTime();
const HOUR = 3_600_000;

describe('dayKey: сутки начинаются в 04:00', () => {
  it('03:59 — ещё вчера, 04:00 — уже сегодня', () => {
    expect(dayKey(at(2026, 12, 2, 3, 59))).toBe('2026-12-01');
    expect(dayKey(at(2026, 12, 2, 4, 0))).toBe('2026-12-02');
    expect(dayKey(at(2026, 12, 2, 4, 0) - 1)).toBe('2026-12-01');
  });

  it('полночь не меняет день, 23:59 — тот же день', () => {
    expect(dayKey(at(2026, 12, 1, 23, 59))).toBe('2026-12-01');
    expect(dayKey(at(2026, 12, 2, 0, 0))).toBe('2026-12-01');
  });

  it('ночь на 1 января и на 1 марта — ещё прошлый год и прошлый месяц', () => {
    expect(dayKey(at(2027, 1, 1, 3, 0))).toBe('2026-12-31');
    expect(dayKey(at(2028, 3, 1, 2, 0))).toBe('2028-02-29');
  });
});

describe('dayKey в дни перевода часов (Израиль)', () => {
  it('тесты действительно идут в поясе с переводом часов', () => {
    const offset = (t: number) => new Date(t).getTimezoneOffset();
    expect(offset(at(2026, 1, 15))).toBe(-120);
    expect(offset(at(2026, 7, 15))).toBe(-180);
  });

  it('весна, 27.03.2026 (в 02:00 часы переводят на 03:00): граница остаётся в 04:00', () => {
    expect(dayKey(at(2026, 3, 27, 3, 59))).toBe('2026-03-26');
    expect(dayKey(at(2026, 3, 27, 4, 0))).toBe('2026-03-27');
    // День приложения 26.03 короче на час: 23 часа.
    expect(at(2026, 3, 27, 4, 0) - at(2026, 3, 26, 4, 0)).toBe(23 * HOUR);
    expect(dayKey(at(2026, 3, 26, 4, 0) + 23 * HOUR - 1)).toBe('2026-03-26');
  });

  it('осень, 25.10.2026 (в 02:00 часы переводят на 01:00): граница остаётся в 04:00', () => {
    expect(dayKey(at(2026, 10, 25, 3, 59))).toBe('2026-10-24');
    expect(dayKey(at(2026, 10, 25, 4, 0))).toBe('2026-10-25');
    // День приложения 24.10 длиннее на час: 25 часов. Через 24 часа после начала — ещё он.
    const start = at(2026, 10, 24, 4, 0);
    expect(at(2026, 10, 25, 4, 0) - start).toBe(25 * HOUR);
    expect(dayKey(start + 24 * HOUR)).toBe('2026-10-24');
    // 01:30 бывает дважды, оба раза — ещё 24.10.
    const first = at(2026, 10, 25, 0, 30) + HOUR;
    expect(dayKey(first)).toBe('2026-10-24');
    expect(dayKey(first + HOUR)).toBe('2026-10-24');
    expect(new Date(first + HOUR).getHours()).toBe(1);
  });
});

describe('nextDay, prevDay', () => {
  it('конец месяца, года, високосный год', () => {
    expect(nextDay('2026-12-01')).toBe('2026-12-02');
    expect(nextDay('2026-11-30')).toBe('2026-12-01');
    expect(nextDay('2026-12-31')).toBe('2027-01-01');
    expect(nextDay('2027-02-28')).toBe('2027-03-01');
    expect(nextDay('2028-02-28')).toBe('2028-02-29');
    expect(prevDay('2027-01-01')).toBe('2026-12-31');
    expect(prevDay('2028-03-01')).toBe('2028-02-29');
  });

  it('дни перевода часов — обычные дни', () => {
    expect(nextDay('2026-03-26')).toBe('2026-03-27');
    expect(nextDay('2026-03-27')).toBe('2026-03-28');
    expect(nextDay('2026-10-24')).toBe('2026-10-25');
    expect(nextDay('2026-10-25')).toBe('2026-10-26');
    expect(prevDay('2026-10-26')).toBe('2026-10-25');
  });

  it('неверный ключ — ошибка', () => {
    expect(() => nextDay('1.12.2026')).toThrow();
  });
});

describe('daysBetween', () => {
  it('считает целые дни в обе стороны', () => {
    expect(daysBetween('2026-12-01', '2026-12-01')).toBe(0);
    expect(daysBetween('2026-12-01', '2026-12-08')).toBe(7);
    expect(daysBetween('2026-12-08', '2026-12-01')).toBe(-7);
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2);
  });

  it('через перевод часов — без сдвига', () => {
    expect(daysBetween('2026-03-26', '2026-03-28')).toBe(2);
    expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2);
    expect(daysBetween('2026-01-01', '2027-01-01')).toBe(365);
  });
});
