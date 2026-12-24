import { describe, expect, it } from 'vitest';
import { isNewYear, isWinter } from './season';

const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min).getTime();

describe('isWinter', () => {
  it('начинается 1 декабря в 04:00', () => {
    expect(isWinter(at(2026, 11, 30))).toBe(false);
    expect(isWinter(at(2026, 12, 1, 3, 59))).toBe(false);
    expect(isWinter(at(2026, 12, 1, 4))).toBe(true);
  });

  it('идёт через Новый год', () => {
    expect(isWinter(at(2026, 12, 31, 23, 59))).toBe(true);
    expect(isWinter(at(2027, 1, 1, 0, 0))).toBe(true);
    expect(isWinter(at(2027, 1, 31))).toBe(true);
  });

  it('кончается после последнего дня февраля', () => {
    expect(isWinter(at(2027, 2, 28))).toBe(true);
    expect(isWinter(at(2027, 3, 1, 3, 59))).toBe(true);
    expect(isWinter(at(2027, 3, 1, 4))).toBe(false);
  });

  it('в високосный год 29 февраля — ещё зима', () => {
    expect(isWinter(at(2028, 2, 29))).toBe(true);
    expect(isWinter(at(2028, 3, 1))).toBe(false);
  });

  it('с марта по ноябрь зимы нет', () => {
    for (let m = 3; m <= 11; m++) expect(isWinter(at(2027, m, 15))).toBe(false);
  });
});

describe('isNewYear', () => {
  it('с 04:00 31 декабря до 04:00 2 января', () => {
    expect(isNewYear(at(2026, 12, 31, 3, 59))).toBe(false);
    expect(isNewYear(at(2026, 12, 31, 4))).toBe(true);
    expect(isNewYear(at(2027, 1, 1, 0, 0))).toBe(true);
    expect(isNewYear(at(2027, 1, 1, 23))).toBe(true);
    expect(isNewYear(at(2027, 1, 2, 3, 59))).toBe(true);
    expect(isNewYear(at(2027, 1, 2, 4))).toBe(false);
  });

  it('в другие дни — нет', () => {
    expect(isNewYear(at(2026, 12, 24))).toBe(false);
    expect(isNewYear(at(2027, 1, 31))).toBe(false);
    expect(isNewYear(at(2027, 12, 1))).toBe(false);
  });
});
