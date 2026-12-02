import { afterEach, describe, expect, it } from 'vitest';
import { getOffset, nextLocalTime, now, offsetText, setOffset } from './clock';
import { dayKey } from './days';

const at = (y: number, m: number, d: number, h = 0, min = 0, s = 0) => new Date(y, m - 1, d, h, min, s).getTime();
const HOUR = 3_600_000;

afterEach(() => setOffset(0));

describe('now', () => {
  it('без сдвига — настоящие часы', () => {
    const before = Date.now();
    const t = now();
    expect(t).toBeGreaterThanOrEqual(before);
    expect(t).toBeLessThanOrEqual(Date.now());
  });

  it('со сдвигом — часы впереди на сдвиг', () => {
    setOffset(24 * HOUR);
    expect(getOffset()).toBe(24 * HOUR);
    expect(now() - Date.now()).toBeGreaterThan(24 * HOUR - 1000);
  });

  it('негодный сдвиг — ноль', () => {
    setOffset(Number.NaN);
    expect(getOffset()).toBe(0);
  });
});

describe('nextLocalTime', () => {
  it('днём — сегодня в 03:59 уже прошло, значит завтра', () => {
    expect(nextLocalTime(at(2026, 12, 2, 14, 0), 3, 59)).toBe(at(2026, 12, 3, 3, 59));
  });

  it('ночью до 03:59 — в эту же ночь', () => {
    expect(nextLocalTime(at(2026, 12, 3, 1, 30), 3, 59)).toBe(at(2026, 12, 3, 3, 59));
  });

  it('ровно в 03:59 — следующая ночь, иначе кнопка ничего бы не делала', () => {
    expect(nextLocalTime(at(2026, 12, 3, 3, 59), 3, 59)).toBe(at(2026, 12, 4, 3, 59));
  });

  it('03:59 — ещё вчерашний день приложения', () => {
    const t = nextLocalTime(at(2026, 12, 2, 14, 0), 3, 59);
    expect(dayKey(t)).toBe('2026-12-02');
    expect(dayKey(t + 60_000)).toBe('2026-12-03');
  });

  it('через перевод часов весной и осенью — по-прежнему 03:59 по местному времени', () => {
    const spring = nextLocalTime(at(2026, 3, 26, 12, 0), 3, 59);
    expect(new Date(spring).getHours()).toBe(3);
    expect(new Date(spring).getMinutes()).toBe(59);
    expect(spring - at(2026, 3, 26, 12, 0)).toBe(15 * HOUR - HOUR + 59 * 60_000); // сутки короче на час
    const autumn = nextLocalTime(at(2026, 10, 24, 12, 0), 3, 59);
    expect(new Date(autumn).getHours()).toBe(3);
    expect(autumn - at(2026, 10, 24, 12, 0)).toBe(15 * HOUR + HOUR + 59 * 60_000); // сутки длиннее на час
  });
});

describe('offsetText', () => {
  it('понятная запись сдвига', () => {
    expect(offsetText(0)).toBe('без сдвига');
    expect(offsetText(HOUR)).toBe('+1 ч');
    expect(offsetText(26 * HOUR + 5 * 60_000)).toBe('+1 д 2 ч 05 мин');
    expect(offsetText(7 * 60_000)).toBe('+7 мин');
    expect(offsetText(-2 * HOUR)).toBe('−2 ч');
  });
});
